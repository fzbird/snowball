from sqlalchemy import String, Integer, DateTime, func
from sqlalchemy.orm import mapped_column, relationship
from datetime import datetime
from app.database import Base


class User(Base):
    __tablename__ = "users"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    username = mapped_column(String(50), unique=True, nullable=False, index=True)
    email = mapped_column(String(100), unique=True, nullable=False, index=True)
    password_hash = mapped_column(String(255), nullable=False)
    nickname = mapped_column(String(50), nullable=False)
    level = mapped_column(Integer, default=1, nullable=False)
    exp = mapped_column(Integer, default=0, nullable=False)
    hp_base = mapped_column(Integer, default=100, nullable=False)
    stamina_base = mapped_column(Integer, default=100, nullable=False)
    defense_base = mapped_column(Integer, default=10, nullable=False)
    speed_base = mapped_column(Integer, default=100, nullable=False)
    created_at = mapped_column(DateTime, server_default=func.now(), nullable=False)
    last_login = mapped_column(DateTime, nullable=True)
    
    game_sessions = relationship("GameSession", back_populates="user")
    friends_as_user = relationship("Friend", foreign_keys="Friend.user_id", back_populates="user")
    friends_as_friend = relationship("Friend", foreign_keys="Friend.friend_id", back_populates="friend")
    team_memberships = relationship("TeamMember", back_populates="user")
    chat_messages = relationship("ChatMessage", back_populates="user")

