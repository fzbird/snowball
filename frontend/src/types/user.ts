export interface User {
  id: number
  username: string
  email: string
  nickname: string
  level: number
  exp: number
  hp_base: number
  stamina_base: number
  defense_base: number
  speed_base: number
  created_at: string
  last_login?: string
}

export interface UserStats {
  total_wins: number
  total_kills: number
  total_deaths: number
  win_rate: number
  highest_level_reached: number
  total_games: number
}

