from fastapi import APIRouter
from app.config import settings

router = APIRouter(prefix="/api/game-config", tags=["game-config"])


@router.get("")
async def get_game_config():
    """获取游戏配置参数"""
    return {
        # 玩家初始属性
        "initialHp": settings.game_initial_hp,
        "maxHp": settings.game_max_hp,
        "initialStamina": settings.game_initial_stamina,
        "maxStamina": settings.game_max_stamina,
        
        # 精力消耗和恢复
        "snowballStaminaCost": settings.game_snowball_stamina_cost,
        "staminaRegenRate": settings.game_stamina_regen_rate,
        "hpRegenRate": settings.game_hp_regen_rate,
        
        # 移动速度
        "baseSpeed": settings.game_base_speed,
        "minSpeedRatio": settings.game_min_speed_ratio,
        
        # 雪球属性
        "snowballSpeed": settings.game_snowball_speed,
        "snowballLifespan": settings.game_snowball_lifespan,
        "snowballCooldown": settings.game_snowball_cooldown,
        
        # 伤害计算
        "baseDamage": settings.game_base_damage,
        "headDamageMultiplier": settings.game_head_damage_multiplier,
        "bodyDamageMultiplier": settings.game_body_damage_multiplier,
        "legsDamageMultiplier": settings.game_legs_damage_multiplier,
        "distanceDamageDecay": settings.game_distance_damage_decay,
        
        # 复活设置
        "respawnTime": settings.game_respawn_time,
        "respawnInvincibleTime": settings.game_respawn_invincible_time,
        
        # 积分设置
        "killScore": settings.game_kill_score,
        "assistScore": settings.game_assist_score,
        "deathScoreLoss": settings.game_death_score_loss,
        
        # 等级经验设置
        "expPerKill": settings.game_exp_per_kill,
        "expPerHit": settings.game_exp_per_hit,
        "levelExpBase": settings.game_level_exp_base,
        "levelExpMultiplier": settings.game_level_exp_multiplier,
        "maxLevel": settings.game_max_level,
        
        # 等级属性加成
        "hpPerLevel": settings.game_hp_per_level,
        "staminaPerLevel": settings.game_stamina_per_level,
        "defensePerLevel": settings.game_defense_per_level,
        "speedPerLevel": settings.game_speed_per_level,
        
        # 地图设置
        "mapWidth": settings.game_map_width,
        "mapHeight": settings.game_map_height,
        "spawnMargin": settings.game_spawn_margin
    }

