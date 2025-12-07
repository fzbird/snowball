from sqlalchemy import String, Integer, JSON, Float
from sqlalchemy.orm import mapped_column, relationship
from app.database import Base


class Map(Base):
    __tablename__ = "maps"
    
    id = mapped_column(Integer, primary_key=True, index=True)
    name = mapped_column(String(100), unique=True, nullable=False)
    description = mapped_column(String(500), nullable=True)
    width = mapped_column(Integer, nullable=False)
    height = mapped_column(Integer, nullable=False)
    scene_type = mapped_column(String(50), nullable=False, default="snow")
    obstacle_count = mapped_column(Integer, nullable=False, default=15)
    obstacle_size_factor = mapped_column(Float, nullable=False, default=1.0)
    obstacle_min_size = mapped_column(Integer, nullable=False, default=40)
    obstacle_max_size = mapped_column(Integer, nullable=False, default=120)
    spawn_points = mapped_column(JSON, nullable=True)
    obstacles = mapped_column(JSON, nullable=True)
    
    game_rooms = relationship("GameRoom", back_populates="map")

