from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import get_db
from app.models.map import Map
from app.schemas.map import MapResponse

router = APIRouter()


@router.get("", response_model=list[MapResponse])
async def get_maps(db: AsyncSession = Depends(get_db)):
    """获取所有地图列表（公开接口）"""
    result = await db.execute(select(Map).order_by(Map.id))
    maps = result.scalars().all()
    return [MapResponse.model_validate(m) for m in maps]


@router.get("/{map_id}", response_model=MapResponse)
async def get_map(map_id: int, db: AsyncSession = Depends(get_db)):
    """获取指定地图详情"""
    result = await db.execute(select(Map).where(Map.id == map_id))
    map_obj = result.scalar_one_or_none()
    if not map_obj:
        from fastapi import HTTPException, status
        raise HTTPException(status_code=404, detail="Map not found")
    return MapResponse.model_validate(map_obj)

