from sqlalchemy import String, Integer, DateTime, ForeignKey, func, Float
from sqlalchemy.orm import mapped_column, relationship
from app.database import Base


class GameSession(Base):
    __tablename__ = "game_sessions"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    room_id = mapped_column(Integer, ForeignKey("game_rooms.id"), nullable=False)
    user_id = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    team_id = mapped_column(Integer, nullable=True)
    team_color = mapped_column(String(20), nullable=True)
    final_score = mapped_column(Integer, default=0, nullable=False)
    kills = mapped_column(Integer, default=0, nullable=False)
    deaths = mapped_column(Integer, default=0, nullable=False)
    survived_time = mapped_column(Float, default=0.0, nullable=False)
    exp_gained = mapped_column(Integer, default=0, nullable=False)
    created_at = mapped_column(DateTime, server_default=func.now(), nullable=False)
    
    room = relationship("GameRoom", back_populates="game_sessions")
    user = relationship("User", back_populates="game_sessions")

