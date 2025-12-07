from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from app.models.game_room import GameMode, RoomStatus


class GameRoomCreate(BaseModel):
    name: str
    mode: GameMode
    max_players: int = 10
    map_id: Optional[int] = None
    ignore_level: bool = False


class RoomJoinRequest(BaseModel):
    team_id: Optional[int] = None


class GameRoomResponse(BaseModel):
    id: int
    name: str
    mode: GameMode
    max_players: int
    map_id: Optional[int]
    status: RoomStatus
    ignore_level: bool
    created_at: datetime
    started_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None
    current_players: int = 0
    
    class Config:
        from_attributes = True

