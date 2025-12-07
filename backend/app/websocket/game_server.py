from fastapi import WebSocket, WebSocketDisconnect, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Dict, List, Set, Optional, Tuple
import json
import asyncio
import logging
from datetime import datetime
from app.database import get_db
from app.models.user import User
from app.models.game_room import GameRoom, RoomStatus, GameMode
from app.models.game_session import GameSession
from app.models.map import Map
from app.services.game_service import calculate_damage, calculate_exp_gained, check_level_up
from app.utils.dependencies import decode_access_token
from app.config import settings

logger = logging.getLogger(__name__)

active_connections: Dict[int, Dict[str, WebSocket]] = {}
room_players: Dict[int, Set[str]] = {}
player_data: Dict[str, dict] = {}
# 记录玩家断开连接的时间，用于延迟删除玩家数据
player_disconnect_time: Dict[str, float] = {}
# 主动离开的玩家，用于避免重复广播
players_force_left: Set[str] = set()
# 玩家数据保留时间（秒），在此时间内重连不会丢失数据
PLAYER_DATA_RETAIN_TIME = 60
# 复活检查任务
respawn_check_tasks: Dict[int, asyncio.Task] = {}
# 服务器端雪球追踪
room_snowballs: Dict[int, List[dict]] = {}  # room_id -> [snowball_data]
# 房间血量恢复任务
room_hp_regen_tasks: Dict[int, asyncio.Task] = {}
room_modes: Dict[int, GameMode] = {}
# 房间障碍物数据
room_obstacles: Dict[int, List[dict]] = {}  # room_id -> [obstacle_data]
import random
import math


def check_obstacle_collision(x: float, y: float, obstacles: List[dict], radius: float = 8) -> bool:
    """检查点是否与障碍物碰撞
    
    Args:
        x, y: 雪球位置
        obstacles: 障碍物列表
        radius: 雪球半径
    
    Returns:
        True 如果碰撞，否则 False
    """
    for obs in obstacles:
        obs_type = obs.get("type", "circle")
        obs_x = obs.get("x", 0)
        obs_y = obs.get("y", 0)
        
        if obs_type == "circle":
            # 圆形障碍物：size 字段存储的是半径（与前端保持一致）
            obs_radius = obs.get("size", 50)  # size 已经是半径，不需要除以2
            dist = math.sqrt((x - obs_x) ** 2 + (y - obs_y) ** 2)
            # 使用 <= 确保边界情况也被检测
            if dist <= (obs_radius + radius):
                return True
        else:
            # 矩形障碍物：使用圆与矩形的精确碰撞检测
            obs_width = obs.get("width", 50)
            obs_height = obs.get("height", 50)
            
            # 矩形边界（障碍物中心为x,y）
            left = obs_x - obs_width / 2
            right = obs_x + obs_width / 2
            top = obs_y - obs_height / 2
            bottom = obs_y + obs_height / 2
            
            # 找到矩形上离圆心最近的点
            closest_x = max(left, min(x, right))
            closest_y = max(top, min(y, bottom))
            
            # 计算距离，使用 <= 确保边界情况也被检测
            dist = math.sqrt((x - closest_x) ** 2 + (y - closest_y) ** 2)
            if dist <= radius:
                return True
    
    return False


def check_line_obstacle_collision(
    x1: float, y1: float, 
    x2: float, y2: float, 
    obstacles: List[dict], 
    radius: float = 8,
    steps: int = 5
) -> Tuple[bool, float, float]:
    """检查线段是否与障碍物碰撞（用于射线检测）
    
    Args:
        x1, y1: 起点
        x2, y2: 终点
        obstacles: 障碍物列表
        radius: 碰撞半径
        steps: 检测细分步数
    
    Returns:
        (是否碰撞, 碰撞点x, 碰撞点y)
    """
    dx = x2 - x1
    dy = y2 - y1
    
    for i in range(steps + 1):
        t = i / steps
        check_x = x1 + dx * t
        check_y = y1 + dy * t
        
        if check_obstacle_collision(check_x, check_y, obstacles, radius):
            return (True, check_x, check_y)
    
    return (False, x2, y2)


def normalize_color(color: Optional[str]) -> str:
    if not color:
        return ""
    value = color.strip().lower()
    if value.startswith("#"):
        value = value[1:]
    return value


def generate_spawn_position(room_id: int, team_color: Optional[str]) -> Tuple[int, int]:
    """生成玩家出生位置，确保不与障碍物重叠"""
    margin = settings.game_spawn_margin
    width = settings.game_map_width
    height = settings.game_map_height
    mode = room_modes.get(room_id, GameMode.FREE_FOR_ALL)
    
    # 获取房间障碍物
    obstacles = room_obstacles.get(room_id, [])
    PLAYER_RADIUS = 18  # 玩家碰撞半径
    
    half_width = width // 2
    normalized_color = normalize_color(team_color)
    
    # 最大尝试次数，避免无限循环
    max_attempts = 100
    
    for attempt in range(max_attempts):
        if mode == GameMode.TEAM_BATTLE:
            # 红队靠左半场，蓝队靠右半场
            if normalized_color.startswith("ff0000"):
                max_x = max(margin, min(width - margin, half_width - margin))
                x = random.randint(margin, max_x)
            else:
                min_x = max(margin, min(width - margin, half_width + margin))
                x = random.randint(min_x, width - margin)
            y = random.randint(margin, height - margin)
        else:
            # 混战模式：完全随机
            x = random.randint(margin, width - margin)
            y = random.randint(margin, height - margin)
        
        # 检查位置是否与障碍物碰撞
        if not check_obstacle_collision(x, y, obstacles, PLAYER_RADIUS):
            return x, y
    
    # 如果所有尝试都失败，返回一个安全的位置（地图中心附近）
    print(f"[WARNING] Failed to find obstacle-free spawn position for room {room_id} after {max_attempts} attempts")
    return width // 2, height // 2


def schedule_respawn_invincibility(player_id: str):
    async def _clear():
        await asyncio.sleep(max(0, settings.game_respawn_invincible_time) / 1000)
        if player_id in player_data:
            player_data[player_id]["just_respawned"] = False
    asyncio.create_task(_clear())


async def get_user_from_token(token: str, db: AsyncSession) -> User:
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    
    username = payload.get("sub")
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    
    result = await db.execute(select(User).where(User.username == username))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    
    return user


async def game_websocket(websocket: WebSocket, room_id: int):
    await websocket.accept()
    
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return
    
    from app.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        try:
            user = await get_user_from_token(token, db)
            
            result = await db.execute(
                select(GameRoom).where(GameRoom.id == room_id)
            )
            room = result.scalar_one_or_none()
            if not room:
                await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Room not found")
                return
            room_modes[room_id] = room.mode
            
            # 加载房间地图的障碍物数据（如果还未加载）
            if room_id not in room_obstacles:
                if room.map_id:
                    map_result = await db.execute(
                        select(Map).where(Map.id == room.map_id)
                    )
                    map_obj = map_result.scalar_one_or_none()
                    if map_obj and map_obj.obstacles:
                        room_obstacles[room_id] = map_obj.obstacles
                    else:
                        room_obstacles[room_id] = []
                else:
                    room_obstacles[room_id] = []
            
            session_result = await db.execute(
                select(GameSession)
                .where(GameSession.room_id == room_id)
                .where(GameSession.user_id == user.id)
            )
            session = session_result.scalar_one_or_none()
            if not session:
                await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Not in room")
                return
            
            player_id = f"{room_id}_{user.id}"
            
            if room_id not in active_connections:
                active_connections[room_id] = {}
                room_players[room_id] = set()
            
            active_connections[room_id][player_id] = websocket
            room_players[room_id].add(player_id)
            
            # 确保房间状态同步任务正在运行
            # 检查任务是否存在且正在运行，如果不是则启动新任务
            task_exists = room_id in room_hp_regen_tasks
            task_done = task_exists and room_hp_regen_tasks[room_id].done()
            print(f"[SYNC] Room {room_id}: task_exists={task_exists}, task_done={task_done}")
            
            if not task_exists or task_done:
                room_hp_regen_tasks[room_id] = asyncio.create_task(
                    room_state_sync_task(room_id)
                )
                print(f"[SYNC] Started state sync task for room {room_id}")
            
            # 清除断开连接记录（如果有）
            if player_id in player_disconnect_time:
                del player_disconnect_time[player_id]
            
            # 检查玩家数据是否已存在（刷新页面的情况）
            is_reconnect = player_id in player_data
            
            if not is_reconnect:
                # 新玩家，初始化数据
                team_color = session.team_color or "#FF00FF"
                team_id = session.team_id
                spawn_x, spawn_y = generate_spawn_position(room_id, team_color)
                player_data[player_id] = {
                    "user_id": user.id,
                    "username": user.username,
                    "nickname": user.nickname,
                    "x": spawn_x,
                    "y": spawn_y,
                    "hp": settings.game_initial_hp,
                    "stamina": settings.game_initial_stamina,
                    "team_color": team_color,
                    "team_id": team_id,
                    "level": user.level,
                    "kills": session.kills if session else 0,
                    "deaths": session.deaths if session else 0,
                    "just_respawned": True
                }
                schedule_respawn_invincibility(player_id)
                # 新玩家广播加入消息
                await broadcast_to_room(room_id, {
                    "type": "player_joined",
                    "player_id": player_id,
                    "player_data": player_data[player_id]
                }, exclude_player=player_id)
            else:
                # 刷新的玩家，保留原有数据（hp、stamina、位置、死亡状态等）
                # 只更新可能变化的基础信息
                player_data[player_id]["username"] = user.username
                player_data[player_id]["nickname"] = user.nickname
                player_data[player_id]["level"] = user.level
                player_data[player_id]["team_color"] = session.team_color or player_data[player_id].get("team_color")
                player_data[player_id]["team_id"] = session.team_id
                # 从数据库更新击杀和死亡数
                player_data[player_id]["kills"] = session.kills if session else player_data[player_id].get("kills", 0)
                player_data[player_id]["deaths"] = session.deaths if session else player_data[player_id].get("deaths", 0)
            
            # 发送当前房间状态给连接的玩家
            await send_room_state(websocket, room_id)
            
            try:
                while True:
                    data = await websocket.receive_text()
                    message = json.loads(data)
                    await handle_game_message(room_id, player_id, message, db)
            except WebSocketDisconnect:
                await handle_player_disconnect(room_id, player_id)
        except Exception as e:
            print(f"WebSocket error: {e}")
            await websocket.close()


async def handle_game_message(room_id: int, player_id: str, message: dict, db: AsyncSession):
    msg_type = message.get("type")
    
    if msg_type == "move":
        x = message.get("x")
        y = message.get("y")
        if x is not None and y is not None:
            # 更新服务器端位置数据
            player_data[player_id]["x"] = x
            player_data[player_id]["y"] = y
            # 立即广播给其他玩家，确保同步
            await broadcast_to_room(room_id, {
                "type": "player_move",
                "player_id": player_id,
                "x": x,
                "y": y
            }, exclude_player=player_id)
    
    elif msg_type == "throw_snowball":
        target_x = message.get("target_x")
        target_y = message.get("target_y")
        if target_x is not None and target_y is not None:
            # 检查并消耗精力
            current_stamina = player_data[player_id].get("stamina", 0)
            stamina_cost = settings.game_snowball_stamina_cost
            
            if current_stamina < stamina_cost:
                print(f"[SNOWBALL] Player {player_id} stamina insufficient: {current_stamina} / {stamina_cost}")
                # 精力不足，不能扔雪球
                return
            
            # 消耗精力
            player_data[player_id]["stamina"] = current_stamina - stamina_cost
            
            start_x = player_data[player_id]["x"]
            start_y = player_data[player_id]["y"]
            
            # 广播雪球发射事件
            await broadcast_to_room(room_id, {
                "type": "snowball_thrown",
                "player_id": player_id,
                "start_x": start_x,
                "start_y": start_y,
                "target_x": target_x,
                "target_y": target_y
            })
            
            # 启动服务器端雪球碰撞检测
            asyncio.create_task(server_track_snowball(
                room_id, player_id, start_x, start_y, target_x, target_y, db
            ))
    
    elif msg_type == "hit":
        target_player_id = message.get("target_player_id")
        # 不能攻击自己，不能攻击已死亡的玩家
        if (target_player_id and 
            target_player_id in player_data and 
            target_player_id != player_id and  # 不能攻击自己
            not player_data[target_player_id].get("is_dead", False)):  # 不能攻击已死亡的玩家
            attacker_data = player_data[player_id]
            target_data = player_data[target_player_id]
            
            result = await db.execute(
                select(GameRoom).where(GameRoom.id == room_id)
            )
            room = result.scalar_one_or_none()
            ignore_level = bool(room.ignore_level) if room else False
            room_mode = room.mode if room else GameMode.FREE_FOR_ALL
            
            if room_mode == GameMode.TEAM_BATTLE:
                attacker_team = attacker_data.get("team_color")
                target_team = target_data.get("team_color")
                if (attacker_team and target_team and 
                    normalize_color(attacker_team) == normalize_color(target_team)):
                    return
            
            # 获取打击距离和位置
            hit_distance = message.get("hit_distance", 0.0)
            hit_position = message.get("hit_position", "body")
            
            damage = calculate_damage(
                attacker_data["level"],
                attacker_data.get("defense", 10),
                target_data["level"],
                target_data.get("defense", 10),
                ignore_level=ignore_level,
                hit_distance=hit_distance,
                hit_position=hit_position
            )
            
            target_data["hp"] = max(0, target_data["hp"] - damage)
            
            await broadcast_to_room(room_id, {
                "type": "player_hit",
                "attacker_id": player_id,
                "target_id": target_player_id,
                "damage": damage,
                "target_hp": target_data["hp"],
                "hit_position": hit_position
            })
            
            if target_data["hp"] <= 0:
                # 标记玩家为死亡状态，而不是立即删除
                target_data["hp"] = 0
                target_data["is_dead"] = True
                target_data["death_time"] = datetime.utcnow().timestamp()
                target_data["respawn_time"] = datetime.utcnow().timestamp() + settings.game_respawn_time
                
                await handle_player_eliminated(room_id, target_player_id, player_id, db)
    
    elif msg_type == "update_stats":
        # 只更新stamina，hp只能由服务器在hit事件中修改
        # 这样可以防止客户端发送错误的hp值导致意外死亡
        stamina = message.get("stamina")
        if stamina is not None:
            player_data[player_id]["stamina"] = max(0, min(settings.game_max_stamina, stamina))
    
    elif msg_type == "chat":
        chat_message = message.get("message")
        if chat_message:
            player_info = player_data.get(player_id, {})
            # 广播给其他玩家，排除发送者（发送者已经在前端立即显示了）
            await broadcast_to_room(room_id, {
                "type": "chat_message",
                "player_id": player_id,
                "nickname": player_info.get("nickname", "未知"),
                "message": chat_message
            }, exclude_player=player_id)
    
    elif msg_type == "respawn":
        # 处理玩家复活请求
        if player_id in player_data and player_data[player_id].get("is_dead"):
            current_time = datetime.utcnow().timestamp()
            respawn_time = player_data[player_id].get("respawn_time", 0)
            
            if current_time >= respawn_time:
                # 可以复活，使用 generate_spawn_position 生成不与障碍物重叠的位置
                team_color = player_data[player_id].get("team_color")
                spawn_x, spawn_y = generate_spawn_position(room_id, team_color)
                
                # 更新玩家数据
                player_data[player_id]["hp"] = settings.game_initial_hp
                player_data[player_id]["stamina"] = settings.game_initial_stamina
                player_data[player_id]["is_dead"] = False
                player_data[player_id]["x"] = spawn_x
                player_data[player_id]["y"] = spawn_y
                player_data[player_id].pop("death_time", None)
                player_data[player_id].pop("respawn_time", None)
                
                # 广播复活消息给所有玩家（包括自己）
                await broadcast_to_room(room_id, {
                    "type": "player_respawned",
                    "player_id": player_id,
                    "x": spawn_x,
                    "y": spawn_y,
                    "hp": settings.game_initial_hp,
                    "stamina": settings.game_initial_stamina,
                    "is_dead": False
                })
                
                # 广播完整的房间状态给所有玩家，确保状态同步
                for pid in list(active_connections.get(room_id, {}).keys()):
                    if pid in active_connections[room_id]:
                        try:
                            await send_room_state(active_connections[room_id][pid], room_id)
                        except:
                            pass
    
    elif msg_type == "leave_room":
        await handle_player_leave(room_id, player_id)


async def handle_player_eliminated(room_id: int, eliminated_id: str, killer_id: str, db: AsyncSession):
    eliminated_data = player_data[eliminated_id]
    killer_data = player_data[killer_id]
    
    session_result = await db.execute(
        select(GameSession)
        .where(GameSession.room_id == room_id)
        .where(GameSession.user_id == eliminated_data["user_id"])
    )
    session = session_result.scalar_one_or_none()
    if session:
        session.deaths += 1
        session.survived_time = (datetime.utcnow() - session.created_at).total_seconds()
        print(f"[STATS] User {eliminated_data['user_id']} (room {room_id}): deaths={session.deaths}")
    else:
        print(f"[STATS] WARNING: No session found for eliminated user {eliminated_data['user_id']} in room {room_id}")
    
    killer_session_result = await db.execute(
        select(GameSession)
        .where(GameSession.room_id == room_id)
        .where(GameSession.user_id == killer_data["user_id"])
    )
    killer_session = killer_session_result.scalar_one_or_none()
    if killer_session:
        killer_session.kills += 1
        # 更新内存中的击杀数
        if killer_id in player_data:
            player_data[killer_id]["kills"] = killer_session.kills
        print(f"[STATS] User {killer_data['user_id']} (room {room_id}): kills={killer_session.kills}")
    else:
        print(f"[STATS] WARNING: No session found for killer user {killer_data['user_id']} in room {room_id}")
    
    # 立即提交，确保数据持久化
    await db.commit()
    # 刷新会话以确保数据已保存
    if session:
        await db.refresh(session)
    if killer_session:
        await db.refresh(killer_session)
    
    # 更新内存中的死亡数
    if eliminated_id in player_data:
        player_data[eliminated_id]["deaths"] = session.deaths if session else 0
    
    # 确保死亡状态和复活时间已设置（在hit处理中已设置，这里确保一致性）
    if not eliminated_data.get("is_dead"):
        eliminated_data["is_dead"] = True
        eliminated_data["death_time"] = datetime.utcnow().timestamp()
        eliminated_data["respawn_time"] = datetime.utcnow().timestamp() + settings.game_respawn_time
    
    # 广播死亡消息，包含击杀者信息
    await broadcast_to_room(room_id, {
        "type": "player_eliminated",
        "eliminated_id": eliminated_id,
        "eliminated_nickname": eliminated_data.get("nickname", "未知"),
        "killer_id": killer_id,
        "killer_nickname": killer_data.get("nickname", "未知"),
        "respawn_time": eliminated_data["respawn_time"]
    })
    
    # 启动服务器主动复活任务
    asyncio.create_task(server_respawn_player(room_id, eliminated_id))


async def server_respawn_player(room_id: int, player_id: str):
    """服务器主动复活玩家（无需客户端请求）"""
    if player_id not in player_data:
        return
    
    respawn_time = player_data[player_id].get("respawn_time", 0)
    current_time = datetime.utcnow().timestamp()
    wait_time = max(0, respawn_time - current_time)
    
    # 等待复活时间
    if wait_time > 0:
        await asyncio.sleep(wait_time)
    
    # 再次检查玩家是否仍然死亡且在线
    if player_id not in player_data:
        return
    if not player_data[player_id].get("is_dead"):
        return  # 已经复活了（可能客户端请求成功了）
    if player_id not in active_connections.get(room_id, {}):
        return  # 玩家已离线
    
    # 执行复活
    team_color = player_data[player_id].get("team_color")
    spawn_x, spawn_y = generate_spawn_position(room_id, team_color)
    
    # 更新玩家数据
    player_data[player_id]["hp"] = settings.game_initial_hp
    player_data[player_id]["stamina"] = settings.game_initial_stamina
    player_data[player_id]["is_dead"] = False
    player_data[player_id]["x"] = spawn_x
    player_data[player_id]["y"] = spawn_y
    player_data[player_id]["just_respawned"] = True
    player_data[player_id].pop("death_time", None)
    player_data[player_id].pop("respawn_time", None)
    schedule_respawn_invincibility(player_id)
    
    # 广播复活消息给所有玩家
    await broadcast_to_room(room_id, {
        "type": "player_respawned",
        "player_id": player_id,
        "x": spawn_x,
        "y": spawn_y,
        "hp": settings.game_initial_hp,
        "stamina": settings.game_initial_stamina,
        "is_dead": False
    })
    
    # 广播完整的房间状态给所有玩家，确保状态同步
    for pid in list(active_connections.get(room_id, {}).keys()):
        if pid in active_connections.get(room_id, {}):
            try:
                await send_room_state(active_connections[room_id][pid], room_id)
            except:
                pass


async def room_state_sync_task(room_id: int):
    """房间状态同步任务 - 每秒同步所有玩家的血量、精力和位置"""
    hp_regen_rate = settings.game_hp_regen_rate  # 每秒回血量
    stamina_regen_rate = settings.game_stamina_regen_rate  # 每秒回精力量
    tick_interval = 1.0  # 每秒同步一次
    sync_count = 0  # 同步次数计数器
    
    print(f"[STATE_SYNC] Task started for room {room_id}, hp_regen={hp_regen_rate}, stamina_regen={stamina_regen_rate}")
    
    # 等待一小段时间确保玩家数据已初始化
    await asyncio.sleep(0.1)
    
    while True:
        try:
            # 检查房间是否还有玩家
            if room_id not in room_players or not room_players[room_id]:
                print(f"[STATE_SYNC] Room {room_id} has no players, stopping task")
                break
            
            # 检查是否有活跃连接
            if room_id not in active_connections or not active_connections[room_id]:
                print(f"[STATE_SYNC] Room {room_id} has no active connections, stopping task")
                break
            
            # 收集所有存活玩家的状态
            all_players_state = []
            
            for player_id in list(room_players.get(room_id, set())):
                if player_id not in player_data:
                    continue
                
                pdata = player_data[player_id]
                
                # 跳过死亡的玩家
                if pdata.get("is_dead", False):
                    continue
                
                current_hp = pdata.get("hp", 0)
                current_stamina = pdata.get("stamina", 0)
                max_hp = settings.game_max_hp
                max_stamina = settings.game_max_stamina
                
                # 如果配置了回血且血量未满，恢复血量
                if hp_regen_rate > 0 and current_hp < max_hp:
                    new_hp = min(max_hp, current_hp + hp_regen_rate)
                    pdata["hp"] = new_hp
                    current_hp = new_hp
                
                # 恢复精力
                if stamina_regen_rate > 0 and current_stamina < max_stamina:
                    new_stamina = min(max_stamina, current_stamina + stamina_regen_rate)
                    pdata["stamina"] = new_stamina
                    current_stamina = new_stamina
                
                all_players_state.append({
                    "player_id": player_id,
                    "hp": current_hp,
                    "stamina": current_stamina,
                    "x": pdata.get("x", 0),
                    "y": pdata.get("y", 0)
                })
            
            # 每秒广播所有玩家的状态（确保同步）
            if all_players_state:
                sync_count += 1
                # 每10次输出一次日志，避免日志过多
                if sync_count % 10 == 1:
                    print(f"[STATE_SYNC] Room {room_id}: broadcasting to {len(all_players_state)} players (sync #{sync_count})")
                await broadcast_to_room(room_id, {
                    "type": "state_sync",
                    "players": all_players_state
                })
            
            await asyncio.sleep(tick_interval)
            
        except asyncio.CancelledError:
            print(f"[STATE_SYNC] Task cancelled for room {room_id}")
            break
        except Exception as e:
            import traceback
            print(f"[STATE_SYNC] Error for room {room_id}: {e}")
            traceback.print_exc()
            await asyncio.sleep(tick_interval)
    
    # 清理任务引用
    if room_id in room_hp_regen_tasks:
        del room_hp_regen_tasks[room_id]
    if room_id not in room_players or not room_players.get(room_id):
        room_modes.pop(room_id, None)
    print(f"[STATE_SYNC] Task ended for room {room_id}, total syncs: {sync_count}")


async def server_track_snowball(
    room_id: int, 
    attacker_id: str, 
    start_x: float, 
    start_y: float, 
    target_x: float, 
    target_y: float,
    db: AsyncSession
):
    """服务器端追踪雪球并检测碰撞"""
    # 雪球参数
    SNOWBALL_SPEED = 400  # 像素/秒，与前端一致
    COLLISION_RADIUS = 26  # 雪球半径(8) + 玩家半径(18)
    MAX_DISTANCE = 800  # 最大飞行距离
    TICK_RATE = 0.016  # 约60fps，每帧16ms
    team_mode_enabled = room_modes.get(room_id) == GameMode.TEAM_BATTLE
    attacker_info = player_data.get(attacker_id, {})
    
    # 计算方向和距离
    dx = target_x - start_x
    dy = target_y - start_y
    distance_to_target = math.sqrt(dx * dx + dy * dy)
    
    if distance_to_target == 0:
        return
    
    # 单位方向向量
    dir_x = dx / distance_to_target
    dir_y = dy / distance_to_target
    
    # 当前位置
    current_x = start_x
    current_y = start_y
    traveled_distance = 0.0
    
    # 获取房间障碍物
    obstacles = room_obstacles.get(room_id, [])
    SNOWBALL_RADIUS = 8  # 雪球半径
    PLAYER_RADIUS = 18  # 玩家碰撞半径
    
    while traveled_distance < MAX_DISTANCE:
        # 保存上一帧位置
        prev_x = current_x
        prev_y = current_y
        
        # 移动雪球
        move_distance = SNOWBALL_SPEED * TICK_RATE
        current_x += dir_x * move_distance
        current_y += dir_y * move_distance
        traveled_distance += move_distance
        
        # 检查是否超出地图边界
        if (current_x < 0 or current_x > settings.game_map_width or 
            current_y < 0 or current_y > settings.game_map_height):
            break
        
        # 使用射线检测障碍物碰撞（在移动路径上细分检测）
        obstacle_hit = False
        if obstacles:
            hit, hit_x, hit_y = check_line_obstacle_collision(
                prev_x, prev_y, current_x, current_y, 
                obstacles, SNOWBALL_RADIUS, steps=4
            )
            if hit:
                obstacle_hit = True
                # 记录碰撞点，用于后续比较
                obstacle_hit_dist = math.sqrt((hit_x - start_x) ** 2 + (hit_y - start_y) ** 2)
        
        # 检查与所有玩家的碰撞
        hit_player_id = None
        hit_player_dist = float('inf')
        
        for pid, pdata in player_data.items():
            # 跳过攻击者自己、已死亡的玩家、刚复活的玩家
            if pid == attacker_id:
                continue
            if pdata.get("is_dead", False):
                continue
            if pdata.get("just_respawned", False):
                continue
            if team_mode_enabled:
                attacker_team = attacker_info.get("team_color")
                target_team = pdata.get("team_color")
                if (attacker_team and target_team and 
                    normalize_color(attacker_team) == normalize_color(target_team)):
                    continue
            
            # 检查该玩家是否在同一房间
            player_room = None
            for rid, players in room_players.items():
                if pid in players:
                    player_room = rid
                    break
            if player_room != room_id:
                continue
            
            # 计算玩家位置
            player_x = pdata.get("x", 0)
            player_y = pdata.get("y", 0)
            
            # 使用线段与圆的碰撞检测（检查移动路径是否穿过玩家）
            # 计算点到线段的最近距离
            line_len_sq = (current_x - prev_x) ** 2 + (current_y - prev_y) ** 2
            if line_len_sq > 0:
                t = max(0, min(1, ((player_x - prev_x) * (current_x - prev_x) + 
                                   (player_y - prev_y) * (current_y - prev_y)) / line_len_sq))
                closest_x = prev_x + t * (current_x - prev_x)
                closest_y = prev_y + t * (current_y - prev_y)
            else:
                closest_x, closest_y = prev_x, prev_y
            
            dist = math.sqrt((closest_x - player_x) ** 2 + (closest_y - player_y) ** 2)
            collision_dist = SNOWBALL_RADIUS + PLAYER_RADIUS
            
            if dist < collision_dist:
                # 计算碰撞点到起点的距离
                player_hit_dist = math.sqrt((closest_x - start_x) ** 2 + (closest_y - start_y) ** 2)
                if player_hit_dist < hit_player_dist:
                    hit_player_id = pid
                    hit_player_dist = player_hit_dist
        
        # 如果有障碍物碰撞，检查是否比玩家碰撞更近
        if obstacle_hit:
            if hit_player_id is None or obstacle_hit_dist < hit_player_dist:
                # 障碍物更近，雪球被阻挡
                break
        
        if hit_player_id:
            # 命中玩家！计算伤害
            await handle_server_hit(
                room_id, attacker_id, hit_player_id, 
                traveled_distance, current_x, current_y, db
            )
            break
        
        # 等待下一帧
        await asyncio.sleep(TICK_RATE)


async def handle_server_hit(
    room_id: int,
    attacker_id: str,
    target_id: str,
    hit_distance: float,
    hit_x: float,
    hit_y: float,
    db: AsyncSession
):
    """服务器端处理命中事件"""
    if attacker_id not in player_data or target_id not in player_data:
        return
    if player_data[target_id].get("is_dead", False):
        return
    
    attacker_data = player_data[attacker_id]
    target_data = player_data[target_id]
    
    # 获取房间设置
    result = await db.execute(
        select(GameRoom).where(GameRoom.id == room_id)
    )
    room = result.scalar_one_or_none()
    ignore_level = bool(room.ignore_level) if room else False
    room_mode = room.mode if room else GameMode.FREE_FOR_ALL
    
    if room_mode == GameMode.TEAM_BATTLE:
        attacker_team = attacker_data.get("team_color")
        target_team = target_data.get("team_color")
        if (attacker_team and target_team and 
            normalize_color(attacker_team) == normalize_color(target_team)):
            return
    
    # 计算打击位置（头部/身体/腿部）
    target_y = target_data.get("y", 0)
    relative_y = hit_y - target_y
    
    if relative_y < -22:
        hit_position = "head"
    elif relative_y < 0:
        hit_position = "body"
    else:
        hit_position = "legs"
    
    # 计算伤害
    damage = calculate_damage(
        attacker_data["level"],
        attacker_data.get("defense", 10),
        target_data["level"],
        target_data.get("defense", 10),
        ignore_level=ignore_level,
        hit_distance=hit_distance,
        hit_position=hit_position
    )
    
    target_data["hp"] = max(0, target_data["hp"] - damage)
    
    # 广播命中事件
    await broadcast_to_room(room_id, {
        "type": "player_hit",
        "attacker_id": attacker_id,
        "target_id": target_id,
        "damage": damage,
        "target_hp": target_data["hp"],
        "hit_position": hit_position
    })
    
    # 检查是否死亡
    if target_data["hp"] <= 0:
        target_data["hp"] = 0
        target_data["is_dead"] = True
        target_data["death_time"] = datetime.utcnow().timestamp()
        target_data["respawn_time"] = datetime.utcnow().timestamp() + settings.game_respawn_time
        
        await handle_player_eliminated(room_id, target_id, attacker_id, db)


async def handle_player_leave(room_id: int, player_id: str):
    """处理玩家主动退出房间"""
    players_force_left.add(player_id)
    
    # 移除活跃连接
    if room_id in active_connections and player_id in active_connections[room_id]:
        websocket = active_connections[room_id].pop(player_id, None)
        if websocket:
            try:
                await websocket.close()
            except Exception:
                pass
    
    # 从房间玩家列表中移除
    if room_id in room_players:
        room_players[room_id].discard(player_id)
    
    # 清除玩家数据及断线记录
    if player_id in player_data:
        del player_data[player_id]
    if player_id in player_disconnect_time:
        del player_disconnect_time[player_id]
    
    # 广播玩家离开消息，通知所有仍在房间的用户更新列表
    await broadcast_to_room(room_id, {
        "type": "player_left",
        "player_id": player_id
    })
    
    # 将最新房间状态发送给所有仍在线的玩家，确保界面立即刷新
    for pid, websocket in list(active_connections.get(room_id, {}).items()):
        try:
            await send_room_state(websocket, room_id)
        except Exception:
            pass


async def handle_player_disconnect(room_id: int, player_id: str):
    # 如果玩家已经主动离开且完成清理，就无需重复处理
    if player_id in players_force_left:
        players_force_left.remove(player_id)
        return
    
    if room_id in active_connections and player_id in active_connections[room_id]:
        del active_connections[room_id][player_id]
    
    # 记录断开连接时间，但不立即删除玩家数据
    # 这样玩家刷新页面后可以保留状态
    player_disconnect_time[player_id] = datetime.utcnow().timestamp()
    
    # 不立即从 room_players 中移除，也不删除 player_data
    # 让玩家有机会重新连接
    
    # 广播玩家暂时离开（但可能会重连）
    await broadcast_to_room(room_id, {
        "type": "player_disconnected",
        "player_id": player_id
    })
    
    # 启动延迟清理任务
    asyncio.create_task(delayed_player_cleanup(room_id, player_id))


async def delayed_player_cleanup(room_id: int, player_id: str):
    """延迟清理玩家数据，给玩家重连的机会"""
    await asyncio.sleep(PLAYER_DATA_RETAIN_TIME)
    
    # 检查玩家是否已经重新连接
    if player_id in active_connections.get(room_id, {}):
        # 玩家已重连，不清理
        if player_id in player_disconnect_time:
            del player_disconnect_time[player_id]
        return
    
    # 检查断开时间是否仍然是我们记录的时间（防止多次断开重连的情况）
    disconnect_time = player_disconnect_time.get(player_id, 0)
    current_time = datetime.utcnow().timestamp()
    
    if current_time - disconnect_time >= PLAYER_DATA_RETAIN_TIME:
        # 玩家确实没有重连，清理数据
        if room_id in room_players:
            room_players[room_id].discard(player_id)
        if player_id in player_data:
            del player_data[player_id]
        if player_id in player_disconnect_time:
            del player_disconnect_time[player_id]
        
        # 广播玩家真正离开
        await broadcast_to_room(room_id, {
            "type": "player_left",
            "player_id": player_id
        })


async def send_room_state(websocket: WebSocket, room_id: int):
    if room_id not in room_players:
        return
    
    players = {}
    for player_id in room_players[room_id]:
        if player_id in player_data:
            players[player_id] = player_data[player_id]
    
    await websocket.send_json({
        "type": "room_state",
        "players": players
    })


async def broadcast_to_room(room_id: int, message: dict, exclude_player: str = None):
    if room_id not in active_connections:
        return
    
    disconnected = []
    for player_id, websocket in active_connections[room_id].items():
        if player_id == exclude_player:
            continue
        try:
            await websocket.send_json(message)
        except:
            disconnected.append(player_id)
    
    for player_id in disconnected:
        await handle_player_disconnect(room_id, player_id)

