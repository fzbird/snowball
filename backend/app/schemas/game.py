from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class GameSessionResponse(BaseModel):
    id: int
    room_id: int
    user_id: int
    team_id: Optional[int]
    team_color: Optional[str]
    final_score: int
    kills: int
    deaths: int
    survived_time: float
    exp_gained: int
    created_at: datetime
    
    class Config:
        from_attributes = True

