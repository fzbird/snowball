from pydantic_settings import BaseSettings
from typing import Optional
import os


class Settings(BaseSettings):
    # 数据库和认证配置
    database_url: str = os.getenv("DATABASE_URL", "postgresql+asyncpg://snowball_user:snowball2025@localhost:5432/snowball")
    secret_key: str = os.getenv("SECRET_KEY", "your-secret-key-here-change-in-production")
    algorithm: str = os.getenv("ALGORITHM", "HS256")
    access_token_expire_minutes: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30"))
    
    # ========== 游戏配置参数 ==========
    # 玩家初始属性
    game_initial_hp: int = int(os.getenv("GAME_INITIAL_HP", "100"))
    game_max_hp: int = int(os.getenv("GAME_MAX_HP", "100"))
    game_initial_stamina: int = int(os.getenv("GAME_INITIAL_STAMINA", "100"))
    game_max_stamina: int = int(os.getenv("GAME_MAX_STAMINA", "100"))
    
    # 精力消耗和恢复
    game_snowball_stamina_cost: int = int(os.getenv("GAME_SNOWBALL_STAMINA_COST", "20"))
    game_stamina_regen_rate: float = float(os.getenv("GAME_STAMINA_REGEN_RATE", "10.0"))  # 每秒恢复
    game_hp_regen_rate: float = float(os.getenv("GAME_HP_REGEN_RATE", "0.0"))  # 每秒恢复（默认不恢复）
    
    # 移动速度
    game_base_speed: int = int(os.getenv("GAME_BASE_SPEED", "200"))
    game_min_speed_ratio: float = float(os.getenv("GAME_MIN_SPEED_RATIO", "0.5"))  # 血量最低时的速度比例
    
    # 雪球属性
    game_snowball_speed: int = int(os.getenv("GAME_SNOWBALL_SPEED", "300"))
    game_snowball_lifespan: int = int(os.getenv("GAME_SNOWBALL_LIFESPAN", "1600"))  # 毫秒
    game_snowball_cooldown: int = int(os.getenv("GAME_SNOWBALL_COOLDOWN", "300"))  # 毫秒
    
    # 伤害计算
    game_base_damage: int = int(os.getenv("GAME_BASE_DAMAGE", "15"))
    game_head_damage_multiplier: float = float(os.getenv("GAME_HEAD_DAMAGE_MULTIPLIER", "2.0"))
    game_body_damage_multiplier: float = float(os.getenv("GAME_BODY_DAMAGE_MULTIPLIER", "1.0"))
    game_legs_damage_multiplier: float = float(os.getenv("GAME_LEGS_DAMAGE_MULTIPLIER", "0.5"))
    game_distance_damage_decay: float = float(os.getenv("GAME_DISTANCE_DAMAGE_DECAY", "0.001"))  # 每像素衰减
    
    # 复活设置
    game_respawn_time: int = int(os.getenv("GAME_RESPAWN_TIME", "10"))  # 秒
    game_respawn_invincible_time: int = int(os.getenv("GAME_RESPAWN_INVINCIBLE_TIME", "2000"))  # 毫秒
    
    # 积分设置
    game_kill_score: int = int(os.getenv("GAME_KILL_SCORE", "100"))
    game_assist_score: int = int(os.getenv("GAME_ASSIST_SCORE", "50"))
    game_death_score_loss: int = int(os.getenv("GAME_DEATH_SCORE_LOSS", "0"))
    
    # 等级经验设置
    game_exp_per_kill: int = int(os.getenv("GAME_EXP_PER_KILL", "50"))
    game_exp_per_hit: int = int(os.getenv("GAME_EXP_PER_HIT", "5"))
    game_level_exp_base: int = int(os.getenv("GAME_LEVEL_EXP_BASE", "100"))  # 升级所需基础经验
    game_level_exp_multiplier: float = float(os.getenv("GAME_LEVEL_EXP_MULTIPLIER", "1.5"))  # 每级经验倍率
    game_max_level: int = int(os.getenv("GAME_MAX_LEVEL", "100"))
    
    # 等级属性加成（每级增加）
    game_hp_per_level: int = int(os.getenv("GAME_HP_PER_LEVEL", "5"))
    game_stamina_per_level: int = int(os.getenv("GAME_STAMINA_PER_LEVEL", "2"))
    game_defense_per_level: int = int(os.getenv("GAME_DEFENSE_PER_LEVEL", "1"))
    game_speed_per_level: float = float(os.getenv("GAME_SPEED_PER_LEVEL", "0.5"))
    
    # 地图设置
    game_map_width: int = int(os.getenv("GAME_MAP_WIDTH", "2000"))
    game_map_height: int = int(os.getenv("GAME_MAP_HEIGHT", "1200"))
    game_spawn_margin: int = int(os.getenv("GAME_SPAWN_MARGIN", "150"))
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8-sig"  # 处理BOM标记
        case_sensitive = False
        extra = "ignore"  # 忽略额外字段


settings = Settings()

