from pydantic import BaseModel
from datetime import datetime
from typing import Optional
from app.models.friend import FriendStatus


class FriendRequest(BaseModel):
    friend_id: int


class FriendResponse(BaseModel):
    id: int
    user_id: int
    friend_id: int
    status: FriendStatus
    created_at: datetime
    friend_username: Optional[str] = None
    friend_nickname: Optional[str] = None
    
    class Config:
        from_attributes = True


class TeamCreate(BaseModel):
    name: str
    description: Optional[str] = None
    color: str


class TeamResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    leader_id: int
    color: str
    member_count: int
    created_at: datetime
    
    class Config:
        from_attributes = True

