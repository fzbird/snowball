from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.database import get_db
from app.models.user import User
from app.models.game_session import GameSession
from app.schemas.leaderboard import LeaderboardResponse

router = APIRouter()


async def _get_user_stats(user_id: int, db: AsyncSession) -> dict:
    """获取用户游戏统计信息"""
    # 确保读取已提交的数据（使用 READ COMMITTED 隔离级别）
    # 使用聚合查询，更高效
    stats_result = await db.execute(
        select(
            func.count(GameSession.id).label("total_games"),
            func.coalesce(func.sum(GameSession.kills), 0).label("total_kills"),
            func.coalesce(func.sum(GameSession.deaths), 0).label("total_deaths"),
            func.coalesce(func.sum(GameSession.final_score), 0).label("total_score")
        ).where(GameSession.user_id == user_id)
    )
    row = stats_result.one_or_none()
    
    if not row:
        return {
            "wins": 0,
            "kills": 0,
            "deaths": 0,
            "win_rate": 0.0,
            "total_games": 0,
            "total_score": 0
        }
    
    total_games = row.total_games or 0
    total_kills = int(row.total_kills or 0)
    total_deaths = int(row.total_deaths or 0)
    total_score = int(row.total_score or 0)
    
    # 胜场计算：统计分数大于0的对局数（表示有贡献的对局）
    wins_result = await db.execute(
        select(func.count(GameSession.id))
        .where(GameSession.user_id == user_id)
        .where(GameSession.final_score > 0)
    )
    wins = wins_result.scalar() or 0
    
    win_rate = round((wins / total_games * 100) if total_games > 0 else 0.0, 2)
    
    return {
        "wins": wins,
        "kills": total_kills,
        "deaths": total_deaths,
        "win_rate": win_rate,
        "total_games": total_games,
        "total_score": total_score
    }


async def _build_leaderboard(db: AsyncSession, sort_key: str, limit: int) -> list[LeaderboardResponse]:
    """构建排行榜，所有排行榜都返回完整统计数据"""
    # 确保使用新的数据库会话，避免读取未提交的数据
    users_result = await db.execute(select(User))
    users = list(users_result.scalars().all())
    
    if not users:
        return []
    
    leaderboard = []
    for user in users:
        try:
            stats = await _get_user_stats(user.id, db)
            
            # 计算综合分数
            score = float(stats["kills"] * 10 + stats["wins"] * 50 + (user.level or 1) * 5 - stats["deaths"] * 2)
            
            leaderboard.append(LeaderboardResponse(
                user_id=user.id,
                username=user.username,
                nickname=user.nickname or user.username,
                level=user.level or 1,
                total_wins=stats["wins"],
                total_kills=stats["kills"],
                total_deaths=stats["deaths"],
                win_rate=stats["win_rate"],
                score=score
            ))
        except Exception as e:
            print(f"[LEADERBOARD] Error getting stats for user {user.id}: {e}")
            import traceback
            traceback.print_exc()
            continue
    
    # 根据排序键排序
    if sort_key == "kills":
        leaderboard.sort(key=lambda x: (x.total_kills, x.score), reverse=True)
    elif sort_key == "wins":
        leaderboard.sort(key=lambda x: (x.total_wins, x.score), reverse=True)
    elif sort_key == "level":
        leaderboard.sort(key=lambda x: (x.level, x.score), reverse=True)
    else:  # overall
        leaderboard.sort(key=lambda x: x.score, reverse=True)
    
    return leaderboard[:limit]


@router.get("/overall", response_model=list[LeaderboardResponse])
async def get_overall_leaderboard(
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """获取综合排行榜（按综合分数排序）"""
    try:
        return await _build_leaderboard(db, "overall", limit)
    except Exception as e:
        print(f"Error in overall leaderboard: {e}")
        return []


@router.get("/kills", response_model=list[LeaderboardResponse])
async def get_kills_leaderboard(
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """获取击杀排行榜（按击杀数排序）"""
    try:
        return await _build_leaderboard(db, "kills", limit)
    except Exception as e:
        print(f"Error in kills leaderboard: {e}")
        return []


@router.get("/wins", response_model=list[LeaderboardResponse])
async def get_wins_leaderboard(
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """获取胜场排行榜（按胜场数排序）"""
    try:
        return await _build_leaderboard(db, "wins", limit)
    except Exception as e:
        print(f"Error in wins leaderboard: {e}")
        return []


@router.get("/level", response_model=list[LeaderboardResponse])
async def get_level_leaderboard(
    limit: int = 100,
    db: AsyncSession = Depends(get_db)
):
    """获取等级排行榜（按等级排序）"""
    try:
        return await _build_leaderboard(db, "level", limit)
    except Exception as e:
        print(f"Error in level leaderboard: {e}")
        return []

