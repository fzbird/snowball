from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models.user import User
from app.models.game_session import GameSession
from app.models.game_room import GameRoom, RoomStatus
from app.models.map import Map
from app.schemas.map import MapCreate, MapUpdate, MapResponse
from app.services.map_service import generate_map_obstacles, pick_scene
from app.utils.dependencies import get_current_user

router = APIRouter()


async def check_admin(current_user: User) -> None:
    if current_user.username != "admin":
        raise HTTPException(status_code=403, detail="Not enough permissions")


@router.get("/users")
async def get_all_users(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(select(User).offset(skip).limit(limit))
    users = result.scalars().all()
    return [{"id": u.id, "username": u.username, "email": u.email, "nickname": u.nickname, "level": u.level} for u in users]


@router.put("/users/{user_id}")
async def update_user_admin(
    user_id: int,
    level: int | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if level is not None:
        user.level = level
    
    await db.commit()
    await db.refresh(user)
    return {"id": user.id, "username": user.username, "level": user.level}


@router.delete("/users/{user_id}")
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    await db.delete(user)
    await db.commit()
    return {"message": "User deleted successfully"}


@router.get("/games")
async def get_game_records(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(
        select(GameSession, User.username, GameRoom.name)
        .join(User, GameSession.user_id == User.id)
        .join(GameRoom, GameSession.room_id == GameRoom.id)
        .order_by(GameSession.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    rows = result.all()
    
    games = []
    for session, username, room_name in rows:
        games.append({
            "id": session.id,
            "room_name": room_name,
            "username": username,
            "kills": session.kills,
            "deaths": session.deaths,
            "final_score": session.final_score,
            "created_at": session.created_at
        })
    
    return games


@router.get("/stats")
async def get_system_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    user_count = await db.execute(select(func.count(User.id)))
    total_users = user_count.scalar()
    
    game_count = await db.execute(select(func.count(GameSession.id)))
    total_games = game_count.scalar()
    
    room_count = await db.execute(select(func.count(GameRoom.id)))
    total_rooms = room_count.scalar()
    
    active_rooms = await db.execute(
        select(func.count(GameRoom.id))
        .where(GameRoom.status == "playing")
    )
    active_rooms_count = active_rooms.scalar()
    
    return {
        "total_users": total_users,
        "total_games": total_games,
        "total_rooms": total_rooms,
        "active_rooms": active_rooms_count
    }


# 房间管理
@router.get("/rooms")
async def get_all_rooms(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(
        select(GameRoom)
        .order_by(GameRoom.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    rooms = result.scalars().all()
    
    room_list = []
    for room in rooms:
        count_result = await db.execute(
            select(func.count(GameSession.id))
            .where(GameSession.room_id == room.id)
        )
        current_players = count_result.scalar() or 0
        
        room_list.append({
            "id": room.id,
            "name": room.name,
            "mode": room.mode.value if hasattr(room.mode, 'value') else room.mode,
            "max_players": room.max_players,
            "map_id": room.map_id,
            "status": room.status.value if hasattr(room.status, 'value') else room.status,
            "ignore_level": bool(room.ignore_level),
            "current_players": current_players,
            "created_at": room.created_at,
            "started_at": room.started_at,
            "ended_at": room.ended_at
        })
    
    return room_list


@router.post("/rooms")
async def create_room_admin(
    room_data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    from app.models.game_room import GameMode
    
    mode_str = room_data.get("mode", "free_for_all")
    mode = GameMode(mode_str) if isinstance(mode_str, str) else mode_str
    
    new_room = GameRoom(
        name=room_data.get("name", "新房间"),
        mode=mode,
        max_players=room_data.get("max_players", 10),
        map_id=room_data.get("map_id"),
        ignore_level=1 if room_data.get("ignore_level", False) else 0,
        status=RoomStatus.WAITING
    )
    db.add(new_room)
    await db.commit()
    await db.refresh(new_room)
    
    return {
        "id": new_room.id,
        "name": new_room.name,
        "mode": new_room.mode.value if hasattr(new_room.mode, 'value') else new_room.mode,
        "max_players": new_room.max_players,
        "map_id": new_room.map_id,
        "status": new_room.status.value if hasattr(new_room.status, 'value') else new_room.status,
        "ignore_level": bool(new_room.ignore_level),
        "current_players": 0,
        "created_at": new_room.created_at,
        "started_at": new_room.started_at,
        "ended_at": new_room.ended_at
    }


@router.put("/rooms/{room_id}")
async def update_room_admin(
    room_id: int,
    room_data: dict,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(select(GameRoom).where(GameRoom.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    
    from app.models.game_room import GameMode
    
    if "name" in room_data:
        room.name = room_data["name"]
    if "mode" in room_data:
        mode_str = room_data["mode"]
        room.mode = GameMode(mode_str) if isinstance(mode_str, str) else mode_str
    if "max_players" in room_data:
        room.max_players = room_data["max_players"]
    if "map_id" in room_data:
        room.map_id = room_data["map_id"]
    if "ignore_level" in room_data:
        room.ignore_level = 1 if room_data["ignore_level"] else 0
    if "status" in room_data:
        status_str = room_data["status"]
        room.status = RoomStatus(status_str) if isinstance(status_str, str) else status_str
    
    await db.commit()
    await db.refresh(room)
    
    count_result = await db.execute(
        select(func.count(GameSession.id))
        .where(GameSession.room_id == room.id)
    )
    current_players = count_result.scalar() or 0
    
    return {
        "id": room.id,
        "name": room.name,
        "mode": room.mode.value if hasattr(room.mode, 'value') else room.mode,
        "max_players": room.max_players,
        "map_id": room.map_id,
        "status": room.status.value if hasattr(room.status, 'value') else room.status,
        "ignore_level": bool(room.ignore_level),
        "current_players": current_players,
        "created_at": room.created_at,
        "started_at": room.started_at,
        "ended_at": room.ended_at
    }


@router.delete("/rooms/{room_id}")
async def delete_room(
    room_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(select(GameRoom).where(GameRoom.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    
    # 删除房间相关的会话
    sessions_result = await db.execute(
        select(GameSession).where(GameSession.room_id == room_id)
    )
    sessions = sessions_result.scalars().all()
    for session in sessions:
        await db.delete(session)
    
    await db.delete(room)
    await db.commit()
    return {"message": "Room deleted successfully"}


# 地图管理
@router.get("/maps", response_model=list[MapResponse])
async def get_all_maps(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(
        select(Map)
        .order_by(Map.id.desc())
        .offset(skip)
        .limit(limit)
    )
    maps = result.scalars().all()
    return [MapResponse.model_validate(m) for m in maps]


@router.post("/maps", response_model=MapResponse, status_code=status.HTTP_201_CREATED)
async def create_map(
    map_data: MapCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    # 检查名称是否已存在
    existing = await db.execute(select(Map).where(Map.name == map_data.name))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Map name already exists")
    
    scene_type = pick_scene(map_data.scene_type)
    obstacles = map_data.obstacles
    if map_data.auto_generate_obstacles or not obstacles:
        obstacles = generate_map_obstacles(
            map_data.width,
            map_data.height,
            scene_type,
            map_data.obstacle_count,
            map_data.obstacle_min_size,
            map_data.obstacle_max_size,
            map_data.obstacle_size_factor
        )
    
    new_map = Map(
        name=map_data.name,
        description=map_data.description,
        width=map_data.width,
        height=map_data.height,
        scene_type=scene_type,
        obstacle_count=map_data.obstacle_count,
        obstacle_min_size=map_data.obstacle_min_size,
        obstacle_max_size=map_data.obstacle_max_size,
        obstacle_size_factor=map_data.obstacle_size_factor,
        spawn_points=map_data.spawn_points,
        obstacles=obstacles
    )
    db.add(new_map)
    await db.commit()
    await db.refresh(new_map)
    return MapResponse.model_validate(new_map)


@router.put("/maps/{map_id}", response_model=MapResponse)
async def update_map(
    map_id: int,
    map_data: MapUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(select(Map).where(Map.id == map_id))
    map_obj = result.scalar_one_or_none()
    if not map_obj:
        raise HTTPException(status_code=404, detail="Map not found")
    
    if map_data.name is not None:
        # 检查新名称是否与其他地图冲突
        existing = await db.execute(
            select(Map).where(Map.name == map_data.name).where(Map.id != map_id)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Map name already exists")
        map_obj.name = map_data.name
    
    settings_changed = False
    
    if map_data.description is not None:
        map_obj.description = map_data.description
    if map_data.width is not None:
        map_obj.width = map_data.width
        settings_changed = True
    if map_data.height is not None:
        map_obj.height = map_data.height
        settings_changed = True
    if map_data.scene_type is not None:
        map_obj.scene_type = pick_scene(map_data.scene_type)
        settings_changed = True
    if map_data.obstacle_count is not None:
        map_obj.obstacle_count = map_data.obstacle_count
        settings_changed = True
    if map_data.obstacle_min_size is not None:
        map_obj.obstacle_min_size = map_data.obstacle_min_size
        settings_changed = True
    if map_data.obstacle_max_size is not None:
        map_obj.obstacle_max_size = map_data.obstacle_max_size
        settings_changed = True
    if map_data.obstacle_size_factor is not None:
        map_obj.obstacle_size_factor = map_data.obstacle_size_factor
        settings_changed = True
    if map_data.spawn_points is not None:
        map_obj.spawn_points = map_data.spawn_points
    
    if map_data.obstacles is not None:
        map_obj.obstacles = map_data.obstacles
    else:
        should_regenerate = map_data.regenerate_obstacles or settings_changed
        if should_regenerate:
            map_obj.obstacles = generate_map_obstacles(
                map_obj.width,
                map_obj.height,
                pick_scene(map_obj.scene_type),
                map_obj.obstacle_count,
                map_obj.obstacle_min_size,
                map_obj.obstacle_max_size,
                map_obj.obstacle_size_factor
            )
    
    await db.commit()
    await db.refresh(map_obj)
    return MapResponse.model_validate(map_obj)


@router.delete("/maps/{map_id}")
async def delete_map(
    map_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    await check_admin(current_user)
    
    result = await db.execute(select(Map).where(Map.id == map_id))
    map_obj = result.scalar_one_or_none()
    if not map_obj:
        raise HTTPException(status_code=404, detail="Map not found")
    
    # 检查是否有房间使用此地图
    rooms_result = await db.execute(
        select(GameRoom).where(GameRoom.map_id == map_id)
    )
    rooms = rooms_result.scalars().all()
    if rooms:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete map: {len(rooms)} room(s) are using this map"
        )
    
    await db.delete(map_obj)
    await db.commit()
    return {"message": "Map deleted successfully"}

