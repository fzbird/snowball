from sqlalchemy import String, Integer, DateTime, ForeignKey, func, Enum as SQLEnum
from sqlalchemy.orm import mapped_column, relationship
from enum import Enum
from app.database import Base


class MessageType(str, Enum):
    TEXT = "text"
    SYSTEM = "system"
    GAME = "game"


class ChatMessage(Base):
    __tablename__ = "chat_messages"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    room_id = mapped_column(Integer, ForeignKey("game_rooms.id"), nullable=True)
    user_id = mapped_column(Integer, ForeignKey("users.id"), nullable=True)
    message = mapped_column(String(500), nullable=False)
    message_type = mapped_column(SQLEnum(MessageType), default=MessageType.TEXT, nullable=False)
    created_at = mapped_column(DateTime, server_default=func.now(), nullable=False)
    
    room = relationship("GameRoom", back_populates="chat_messages")
    user = relationship("User", back_populates="chat_messages")

