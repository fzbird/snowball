from sqlalchemy import String, Integer, DateTime, ForeignKey, func, Enum as SQLEnum
from sqlalchemy.orm import mapped_column, relationship
from enum import Enum
from app.database import Base


class FriendStatus(str, Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    BLOCKED = "blocked"


class Friend(Base):
    __tablename__ = "friends"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    user_id = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    friend_id = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    status = mapped_column(SQLEnum(FriendStatus), default=FriendStatus.PENDING, nullable=False)
    created_at = mapped_column(DateTime, server_default=func.now(), nullable=False)
    
    user = relationship("User", foreign_keys=[user_id], back_populates="friends_as_user")
    friend = relationship("User", foreign_keys=[friend_id], back_populates="friends_as_friend")

