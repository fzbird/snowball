from typing import List, Optional
from app.models.game_room import GameRoom, GameMode
import random


FFA_COLORS = [
    "#FF0000",  # 红色
    "#0000FF",  # 蓝色
    "#00FF00",  # 绿色
    "#FFFF00",  # 黄色
    "#FF00FF",  # 紫色
    "#00FFFF",  # 青色
]

TEAM_MODE_COLORS = [
    "#FF0000",  # 红队
    "#0000FF",  # 蓝队
]


def assign_team_color(
    room: GameRoom,
    existing_colors: Optional[List[str]] = None,
    team_id: Optional[int] = None
) -> str:
    """
    根据房间模式分配队伍颜色：
    - 混战模式：尽量使用不重复的颜色
    - 对战模式：限定为红/蓝两色，并根据队伍人数平衡
    """
    existing_lower = [
        color.lower() for color in (existing_colors or []) if isinstance(color, str)
    ]
    
    if room.mode == GameMode.FREE_FOR_ALL:
        available = [c for c in FFA_COLORS if c.lower() not in existing_lower]
        palette = available if available else FFA_COLORS
        return random.choice(palette)
    
    # 队伍模式：仅红蓝两队
    palette = TEAM_MODE_COLORS
    if team_id is not None:
        return palette[(team_id - 1) % len(palette)]
    
    red_count = existing_lower.count(palette[0].lower())
    blue_count = existing_lower.count(palette[1].lower())
    
    if red_count <= blue_count:
        return palette[0]
    return palette[1]

