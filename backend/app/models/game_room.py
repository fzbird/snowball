from sqlalchemy import String, Integer, DateTime, ForeignKey, func, Enum as SQLEnum
from sqlalchemy.orm import mapped_column, relationship
from enum import Enum
from app.database import Base


class GameMode(str, Enum):
    FREE_FOR_ALL = "free_for_all"
    TEAM_BATTLE = "team_battle"


class RoomStatus(str, Enum):
    WAITING = "waiting"
    PLAYING = "playing"
    ENDED = "ended"


class GameRoom(Base):
    __tablename__ = "game_rooms"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    name = mapped_column(String(100), nullable=False)
    mode = mapped_column(SQLEnum(GameMode), nullable=False)
    max_players = mapped_column(Integer, default=10, nullable=False)
    map_id = mapped_column(Integer, ForeignKey("maps.id"), nullable=True)
    status = mapped_column(SQLEnum(RoomStatus), default=RoomStatus.WAITING, nullable=False)
    ignore_level = mapped_column(Integer, default=0, nullable=False)  # 0=否, 1=是
    created_at = mapped_column(DateTime, server_default=func.now(), nullable=False)
    started_at = mapped_column(DateTime, nullable=True)
    ended_at = mapped_column(DateTime, nullable=True)
    
    map = relationship("Map", back_populates="game_rooms")
    game_sessions = relationship("GameSession", back_populates="room")
    chat_messages = relationship("ChatMessage", back_populates="room")

