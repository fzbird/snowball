from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel


class SceneType(str, Enum):
    GRASSLAND = "grassland"
    DESERT = "desert"
    SNOW = "snow"
    CITY = "city"


class SpawnPoint(BaseModel):
    x: int
    y: int
    team_id: Optional[int] = None


class Obstacle(BaseModel):
    x: int
    y: int
    width: Optional[int] = None
    height: Optional[int] = None
    size: Optional[int] = None
    type: str = "circle"  # circle, rectangle
    color: Optional[str] = None
    alpha: Optional[float] = None


class MapCreate(BaseModel):
    name: str
    description: Optional[str] = None
    width: int
    height: int
    scene_type: SceneType = SceneType.SNOW
    obstacle_count: int = 15
    obstacle_size_factor: float = 1.0
    obstacle_min_size: int = 40
    obstacle_max_size: int = 120
    auto_generate_obstacles: bool = True
    spawn_points: Optional[List[Dict[str, Any]]] = None
    obstacles: Optional[List[Dict[str, Any]]] = None


class MapUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    scene_type: Optional[SceneType] = None
    obstacle_count: Optional[int] = None
    obstacle_size_factor: Optional[float] = None
    obstacle_min_size: Optional[int] = None
    obstacle_max_size: Optional[int] = None
    regenerate_obstacles: bool = False
    spawn_points: Optional[List[Dict[str, Any]]] = None
    obstacles: Optional[List[Dict[str, Any]]] = None


class MapResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    width: int
    height: int
    scene_type: SceneType
    obstacle_count: int
    obstacle_size_factor: float
    obstacle_min_size: int
    obstacle_max_size: int
    spawn_points: Optional[List[Dict[str, Any]]] = None
    obstacles: Optional[List[Dict[str, Any]]] = None
    
    class Config:
        from_attributes = True

