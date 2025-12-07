import axios from 'axios'

// 使用相对路径，通过 Vite proxy 转发
const API_URL = '/api'

export interface GameConfig {
  // 玩家初始属性
  initialHp: number
  maxHp: number
  initialStamina: number
  maxStamina: number
  
  // 精力消耗和恢复
  snowballStaminaCost: number
  staminaRegenRate: number
  hpRegenRate: number
  
  // 移动速度
  baseSpeed: number
  minSpeedRatio: number
  
  // 雪球属性
  snowballSpeed: number
  snowballLifespan: number
  snowballCooldown: number
  
  // 伤害计算
  baseDamage: number
  headDamageMultiplier: number
  bodyDamageMultiplier: number
  legsDamageMultiplier: number
  distanceDamageDecay: number
  
  // 复活设置
  respawnTime: number
  respawnInvincibleTime: number
  
  // 积分设置
  killScore: number
  assistScore: number
  deathScoreLoss: number
  
  // 等级经验设置
  expPerKill: number
  expPerHit: number
  levelExpBase: number
  levelExpMultiplier: number
  maxLevel: number
  
  // 等级属性加成
  hpPerLevel: number
  staminaPerLevel: number
  defensePerLevel: number
  speedPerLevel: number
  
  // 地图设置
  mapWidth: number
  mapHeight: number
  spawnMargin: number
}

// 默认配置（用于离线或加载失败时）
export const defaultGameConfig: GameConfig = {
  initialHp: 100,
  maxHp: 100,
  initialStamina: 100,
  maxStamina: 100,
  snowballStaminaCost: 20,
  staminaRegenRate: 10.0,
  hpRegenRate: 0.0,
  baseSpeed: 200,
  minSpeedRatio: 0.5,
  snowballSpeed: 300,
  snowballLifespan: 1600,
  snowballCooldown: 300,
  baseDamage: 15,
  headDamageMultiplier: 2.0,
  bodyDamageMultiplier: 1.0,
  legsDamageMultiplier: 0.5,
  distanceDamageDecay: 0.001,
  respawnTime: 10,
  respawnInvincibleTime: 2000,
  killScore: 100,
  assistScore: 50,
  deathScoreLoss: 0,
  expPerKill: 50,
  expPerHit: 5,
  levelExpBase: 100,
  levelExpMultiplier: 1.5,
  maxLevel: 100,
  hpPerLevel: 5,
  staminaPerLevel: 2,
  defensePerLevel: 1,
  speedPerLevel: 0.5,
  mapWidth: 2000,
  mapHeight: 1200,
  spawnMargin: 150
}

// 缓存配置
let cachedConfig: GameConfig | null = null

export async function fetchGameConfig(): Promise<GameConfig> {
  if (cachedConfig) {
    return cachedConfig
  }
  
  try {
    const response = await axios.get(`${API_URL}/game-config`)
    cachedConfig = response.data
    return cachedConfig!
  } catch (error) {
    console.warn('Failed to fetch game config, using defaults:', error)
    return defaultGameConfig
  }
}

export function getGameConfig(): GameConfig {
  return cachedConfig || defaultGameConfig
}

export function clearConfigCache(): void {
  cachedConfig = null
}

