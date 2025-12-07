import random
from typing import List, Dict
from app.schemas.map import SceneType


SCENE_PRESETS: dict[SceneType, dict] = {
    SceneType.GRASSLAND: {
        "background": "#9bd37d",
        "palette": ["#5c8a4a", "#78b159", "#4f6c3c"],
        "shapes": ["circle", "rectangle"]
    },
    SceneType.DESERT: {
        "background": "#e8c07d",
        "palette": ["#d98c3c", "#c46a2d", "#b5531a"],
        "shapes": ["rectangle", "rectangle", "circle"]
    },
    SceneType.SNOW: {
        "background": "#dff4ff",
        "palette": ["#a6c8ff", "#cfe8ff", "#9bb9ff"],
        "shapes": ["circle"]
    },
    SceneType.CITY: {
        "background": "#7f8c8d",
        "palette": ["#2c3e50", "#34495e", "#95a5a6"],
        "shapes": ["rectangle"]
    }
}


def pick_scene(scene: SceneType | str) -> SceneType:
    try:
        return SceneType(scene)
    except Exception:
        return SceneType.SNOW


def generate_map_obstacles(
    width: int,
    height: int,
    scene_type: SceneType,
    obstacle_count: int,
    min_size: int,
    max_size: int,
    size_factor: float
) -> List[Dict]:
    preset = SCENE_PRESETS.get(scene_type, SCENE_PRESETS[SceneType.SNOW])
    obstacles: List[Dict] = []
    margin = max(80, min(width, height) // 15)
    factor = max(0.25, min(size_factor or 1.0, 3.0))
    min_size = max(20, min_size)
    max_size = max(min_size + 5, max_size)
    
    for _ in range(max(1, obstacle_count)):
        shape = random.choice(preset["shapes"])
        base_size = random.randint(min_size, max_size)
        size = int(base_size * factor)
        x = random.randint(margin, max(margin + 1, width - margin))
        y = random.randint(margin, max(margin + 1, height - margin))
        color = random.choice(preset["palette"])
        obstacle = {
            "type": shape,
            "x": x,
            "y": y,
            "color": color,
            "alpha": 0.9
        }
        if shape == "circle":
            obstacle["size"] = size
        else:
            width_factor = random.uniform(0.8, 1.4)
            height_factor = random.uniform(0.5, 1.2)
            obstacle["width"] = int(size * width_factor)
            obstacle["height"] = int(size * height_factor)
        obstacles.append(obstacle)
    
    return obstacles

