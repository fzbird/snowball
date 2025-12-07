from sqlalchemy import String, Integer, DateTime, ForeignKey, func
from sqlalchemy.orm import mapped_column, relationship
from app.database import Base


class Team(Base):
    __tablename__ = "teams"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    name = mapped_column(String(100), unique=True, nullable=False)
    description = mapped_column(String(500), nullable=True)
    leader_id = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    color = mapped_column(String(20), nullable=False)
    member_count = mapped_column(Integer, default=1, nullable=False)
    created_at = mapped_column(DateTime, server_default=func.now(), nullable=False)
    
    members = relationship("TeamMember", back_populates="team")


class TeamMember(Base):
    __tablename__ = "team_members"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    team_id = mapped_column(Integer, ForeignKey("teams.id"), nullable=False)
    user_id = mapped_column(Integer, ForeignKey("users.id"), nullable=False)
    role = mapped_column(String(20), default="member", nullable=False)  # member, admin, leader
    joined_at = mapped_column(DateTime, server_default=func.now(), nullable=False)
    
    team = relationship("Team", back_populates="members")
    user = relationship("User", back_populates="team_memberships")

