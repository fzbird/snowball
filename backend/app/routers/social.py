from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from app.database import get_db
from app.models.user import User
from app.models.friend import Friend, FriendStatus
from app.models.team import Team, TeamMember
from app.models.chat_message import ChatMessage
from app.schemas.social import FriendRequest, FriendResponse, TeamCreate, TeamResponse
from app.utils.dependencies import get_current_user

router = APIRouter()


@router.get("/friends", response_model=list[FriendResponse])
async def get_friends(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Friend, User.username, User.nickname)
        .join(User, Friend.friend_id == User.id)
        .where(Friend.user_id == current_user.id)
        .where(Friend.status == FriendStatus.ACCEPTED)
    )
    rows = result.all()
    
    friends = []
    for friend, username, nickname in rows:
        friends.append(FriendResponse(
            id=friend.id,
            user_id=friend.user_id,
            friend_id=friend.friend_id,
            status=friend.status,
            created_at=friend.created_at,
            friend_username=username,
            friend_nickname=nickname
        ))
    
    return friends


@router.post("/friends/request", response_model=FriendResponse)
async def send_friend_request(
    request: FriendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if request.friend_id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot add yourself as friend")
    
    result = await db.execute(select(User).where(User.id == request.friend_id))
    friend_user = result.scalar_one_or_none()
    if not friend_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    existing = await db.execute(
        select(Friend)
        .where(
            or_(
                (Friend.user_id == current_user.id) & (Friend.friend_id == request.friend_id),
                (Friend.user_id == request.friend_id) & (Friend.friend_id == current_user.id)
            )
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Friend relationship already exists")
    
    new_friend = Friend(
        user_id=current_user.id,
        friend_id=request.friend_id,
        status=FriendStatus.PENDING
    )
    db.add(new_friend)
    await db.commit()
    await db.refresh(new_friend)
    
    return FriendResponse(
        id=new_friend.id,
        user_id=new_friend.user_id,
        friend_id=new_friend.friend_id,
        status=new_friend.status,
        created_at=new_friend.created_at,
        friend_username=friend_user.username,
        friend_nickname=friend_user.nickname
    )


@router.put("/friends/{friend_id}", response_model=FriendResponse)
async def update_friend_request(
    friend_id: int,
    status: FriendStatus,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    result = await db.execute(
        select(Friend)
        .where(Friend.id == friend_id)
        .where(Friend.friend_id == current_user.id)
    )
    friend = result.scalar_one_or_none()
    if not friend:
        raise HTTPException(status_code=404, detail="Friend request not found")
    
    friend.status = status
    if status == FriendStatus.ACCEPTED:
        reverse_friend = Friend(
            user_id=current_user.id,
            friend_id=friend.user_id,
            status=FriendStatus.ACCEPTED
        )
        db.add(reverse_friend)
    
    await db.commit()
    await db.refresh(friend)
    
    friend_user_result = await db.execute(select(User).where(User.id == friend.user_id))
    friend_user = friend_user_result.scalar_one()
    
    return FriendResponse(
        id=friend.id,
        user_id=friend.user_id,
        friend_id=friend.friend_id,
        status=friend.status,
        created_at=friend.created_at,
        friend_username=friend_user.username,
        friend_nickname=friend_user.nickname
    )


@router.get("/teams", response_model=list[TeamResponse])
async def get_teams(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Team).order_by(Team.created_at.desc()))
    teams = result.scalars().all()
    return [TeamResponse.model_validate(team) for team in teams]


@router.post("/teams", response_model=TeamResponse, status_code=status.HTTP_201_CREATED)
async def create_team(
    team_data: TeamCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    existing = await db.execute(select(Team).where(Team.name == team_data.name))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Team name already exists")
    
    new_team = Team(
        name=team_data.name,
        description=team_data.description,
        leader_id=current_user.id,
        color=team_data.color,
        member_count=1
    )
    db.add(new_team)
    await db.commit()
    await db.refresh(new_team)
    
    member = TeamMember(
        team_id=new_team.id,
        user_id=current_user.id,
        role="leader"
    )
    db.add(member)
    await db.commit()
    
    return TeamResponse.model_validate(new_team)


@router.get("/chat/{room_id}")
async def get_chat_messages(
    room_id: int,
    limit: int = 50,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(ChatMessage, User.username, User.nickname)
        .join(User, ChatMessage.user_id == User.id)
        .where(ChatMessage.room_id == room_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(limit)
    )
    rows = result.all()
    
    messages = []
    for msg, username, nickname in rows:
        messages.append({
            "id": msg.id,
            "user_id": msg.user_id,
            "username": username,
            "nickname": nickname,
            "message": msg.message,
            "message_type": msg.message_type,
            "created_at": msg.created_at
        })
    
    return list(reversed(messages))

