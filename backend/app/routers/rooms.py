from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models.game_room import GameRoom, RoomStatus
from app.models.game_session import GameSession
from app.models.user import User
from app.schemas.room import GameRoomCreate, GameRoomResponse, RoomJoinRequest
from app.utils.dependencies import get_current_user

router = APIRouter()


@router.get("", response_model=list[GameRoomResponse])
async def get_rooms(
    status_filter: RoomStatus | None = None,
    db: AsyncSession = Depends(get_db)
):
    query = select(GameRoom)
    if status_filter:
        query = query.where(GameRoom.status == status_filter)
    query = query.order_by(GameRoom.created_at.desc())
    
    result = await db.execute(query)
    rooms = result.scalars().all()
    
    room_responses = []
    for room in rooms:
        count_result = await db.execute(
            select(func.count(GameSession.id))
            .where(GameSession.room_id == room.id)
        )
        current_players = count_result.scalar() or 0
        
        room_response = GameRoomResponse(
            id=room.id,
            name=room.name,
            mode=room.mode,
            max_players=room.max_players,
            map_id=room.map_id,
            status=room.status,
            ignore_level=bool(room.ignore_level),
            created_at=room.created_at,
            started_at=room.started_at,
            ended_at=room.ended_at,
            current_players=current_players
        )
        room_responses.append(room_response)
    
    return room_responses


@router.post("", response_model=GameRoomResponse, status_code=status.HTTP_201_CREATED)
async def create_room(
    room_data: GameRoomCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    new_room = GameRoom(
        name=room_data.name,
        mode=room_data.mode,
        max_players=room_data.max_players,
        map_id=room_data.map_id,
        ignore_level=1 if room_data.ignore_level else 0,
        status=RoomStatus.WAITING
    )
    db.add(new_room)
    await db.commit()
    await db.refresh(new_room)
    
    return GameRoomResponse(
        id=new_room.id,
        name=new_room.name,
        mode=new_room.mode,
        max_players=new_room.max_players,
        map_id=new_room.map_id,
        status=new_room.status,
        ignore_level=bool(new_room.ignore_level),
        created_at=new_room.created_at,
        started_at=new_room.started_at,
        ended_at=new_room.ended_at,
        current_players=0
    )


@router.get("/{room_id}", response_model=GameRoomResponse)
async def get_room(room_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(GameRoom).where(GameRoom.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    
    count_result = await db.execute(
        select(func.count(GameSession.id))
        .where(GameSession.room_id == room.id)
    )
    current_players = count_result.scalar() or 0
    
    return GameRoomResponse(
        id=room.id,
        name=room.name,
        mode=room.mode,
        max_players=room.max_players,
        map_id=room.map_id,
        status=room.status,
        ignore_level=bool(room.ignore_level),
        created_at=room.created_at,
        started_at=room.started_at,
        ended_at=room.ended_at,
        current_players=current_players
    )


@router.post("/{room_id}/join")
async def join_room(
    room_id: int,
    join_data: RoomJoinRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(select(GameRoom).where(GameRoom.id == room_id))
    room = result.scalar_one_or_none()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    
    if room.status != RoomStatus.WAITING:
        raise HTTPException(status_code=400, detail="Room is not accepting new players")
    
    # 检查用户是否已经在目标房间中
    existing_session_result = await db.execute(
        select(GameSession)
        .where(GameSession.room_id == room_id)
        .where(GameSession.user_id == current_user.id)
    )
    if existing_session_result.scalar_one_or_none():
        # 如果已经在目标房间，直接返回成功
        return {"message": "Already in this room", "team_color": None}
    
    # 检查用户是否在其他房间中
    # 注意：为了保留游戏统计数据，我们只删除没有游戏数据的等待中房间的会话
    other_session_result = await db.execute(
        select(GameSession)
        .where(GameSession.user_id == current_user.id)
        .where(GameSession.room_id != room_id)
    )
    other_sessions = other_session_result.scalars().all()
    has_deleted_sessions = False
    for session in other_sessions:
        other_room_result = await db.execute(
            select(GameRoom).where(GameRoom.id == session.room_id)
        )
        other_room = other_room_result.scalar_one_or_none()
        if other_room:
            if other_room.status == RoomStatus.WAITING:
                # 如果其他房间还在等待中，且会话没有游戏数据，可以删除
                if session.kills == 0 and session.deaths == 0:
                    await db.delete(session)
                    has_deleted_sessions = True
            # 如果其他房间正在游戏中或已结束，保留会话以保存统计数据
    
    # 如果删除了其他房间的session，先提交以确保计数准确
    if has_deleted_sessions:
        await db.commit()
    
    # 检查目标房间是否已满
    count_result = await db.execute(
        select(func.count(GameSession.id))
        .where(GameSession.room_id == room_id)
    )
    current_players = count_result.scalar() or 0
    if current_players >= room.max_players:
        raise HTTPException(status_code=400, detail="Room is full")
    
    from app.services.room_service import assign_team_color
    existing_colors_result = await db.execute(
        select(GameSession.team_color).where(GameSession.room_id == room_id)
    )
    existing_colors = [
        color for color in existing_colors_result.scalars().all() if color
    ]
    team_color = assign_team_color(room, existing_colors, join_data.team_id)
    
    new_session = GameSession(
        room_id=room_id,
        user_id=current_user.id,
        team_id=join_data.team_id,
        team_color=team_color
    )
    db.add(new_session)
    await db.commit()
    
    return {"message": "Joined room successfully", "team_color": team_color}


@router.post("/{room_id}/leave")
async def leave_room(
    room_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(GameSession)
        .where(GameSession.room_id == room_id)
        .where(GameSession.user_id == current_user.id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Not in this room")
    
    # 不删除 GameSession，保留作为历史记录
    # 这样排行榜可以正确统计所有游戏数据
    # 如果房间状态是 WAITING，可以考虑删除，但为了数据一致性，我们保留所有会话
    # await db.delete(session)
    # await db.commit()
    
    return {"message": "Left room successfully"}

