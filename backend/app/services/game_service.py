from typing import Optional
from app.models.user import User


def calculate_damage(
    attacker_level: int,
    attacker_defense: int,
    defender_level: int,
    defender_defense: int,
    base_damage: int = 20,
    ignore_level: bool = False,
    hit_distance: float = 0.0,  # 打击距离（像素）
    hit_position: str = "body"  # 打击位置: "head", "body", "legs"
) -> int:
    """
    计算伤害
    - hit_distance: 雪球飞行距离，距离越远伤害越高（最大1.5倍）
    - hit_position: 打击位置，头部伤害最高，身体次之，腿部最低
    """
    if ignore_level:
        attacker_level = 1
        defender_level = 1
        attacker_defense = 10
        defender_defense = 10
    
    # 等级因子
    level_factor = 1 + (attacker_level - defender_level) * 0.1
    
    # 距离因子：距离越远伤害越高（0-500像素，最大1.5倍）
    max_distance = 500.0
    distance_factor = 1.0 + min(hit_distance / max_distance, 1.0) * 0.5
    
    # 位置因子
    position_factors = {
        "head": 1.5,   # 头部：1.5倍伤害
        "body": 1.0,   # 身体：1.0倍伤害
        "legs": 0.7    # 腿部：0.7倍伤害
    }
    position_factor = position_factors.get(hit_position, 1.0)
    
    # 防御减免
    defense_reduction = defender_defense * 0.5
    
    # 最终伤害计算
    damage = base_damage * level_factor * distance_factor * position_factor - defense_reduction
    return max(1, int(damage))


def calculate_exp_gained(
    kills: int,
    survived_time: float,
    game_duration: float,
    base_exp: int = 50
) -> int:
    kill_bonus = kills * 20
    survival_bonus = int((survived_time / game_duration) * 30) if game_duration > 0 else 0
    return base_exp + kill_bonus + survival_bonus


def calculate_level_up_exp(level: int) -> int:
    return 100 * level * (level + 1) // 2


def check_level_up(user: User, exp_gained: int) -> tuple[bool, int]:
    new_exp = user.exp + exp_gained
    required_exp = calculate_level_up_exp(user.level)
    
    if new_exp >= required_exp:
        new_level = user.level + 1
        remaining_exp = new_exp - required_exp
        return True, new_level
    
    return False, user.level


def apply_level_bonuses(user: User) -> dict:
    level = user.level
    hp_bonus = level * 5
    stamina_bonus = level * 3
    defense_bonus = level * 1
    speed_bonus = level * 2
    
    return {
        "hp": user.hp_base + hp_bonus,
        "stamina": user.stamina_base + stamina_bonus,
        "defense": user.defense_base + defense_bonus,
        "speed": user.speed_base + speed_bonus,
    }

