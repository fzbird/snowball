from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models.user import User
from app.models.game_session import GameSession
from app.schemas.user import UserResponse, UserUpdate, UserStats
from app.utils.dependencies import get_current_user

router = APIRouter()


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: int,
    user_update: UserUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not enough permissions")
    
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if user_update.nickname:
        user.nickname = user_update.nickname
    if user_update.email:
        user.email = user_update.email
    
    await db.commit()
    await db.refresh(user)
    return user


@router.get("/{user_id}/stats", response_model=UserStats)
async def get_user_stats(user_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    sessions_result = await db.execute(
        select(
            func.count(GameSession.id).label("total_games"),
            func.sum(GameSession.kills).label("total_kills"),
            func.sum(GameSession.deaths).label("total_deaths"),
            func.max(User.level).label("highest_level")
        )
        .select_from(GameSession)
        .join(User, GameSession.user_id == User.id)
        .where(GameSession.user_id == user_id)
    )
    stats = sessions_result.first()
    
    total_games = stats.total_games or 0
    total_kills = stats.total_kills or 0
    total_deaths = stats.total_deaths or 0
    
    wins_result = await db.execute(
        select(func.count(GameSession.id))
        .where(GameSession.user_id == user_id)
        .where(GameSession.final_score > 0)
    )
    total_wins = wins_result.scalar() or 0
    
    win_rate = (total_wins / total_games * 100) if total_games > 0 else 0.0
    
    return UserStats(
        total_wins=total_wins,
        total_kills=total_kills,
        total_deaths=total_deaths,
        win_rate=round(win_rate, 2),
        highest_level_reached=stats.highest_level or user.level,
        total_games=total_games
    )

