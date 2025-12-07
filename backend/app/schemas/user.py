from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional


class UserCreate(BaseModel):
    username: str
    email: EmailStr
    password: str
    nickname: str


class UserUpdate(BaseModel):
    nickname: Optional[str] = None
    email: Optional[EmailStr] = None


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    nickname: str
    level: int
    exp: int
    hp_base: int
    stamina_base: int
    defense_base: int
    speed_base: int
    created_at: datetime
    last_login: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class UserStats(BaseModel):
    total_wins: int
    total_kills: int
    total_deaths: int
    win_rate: float
    highest_level_reached: int
    total_games: int

