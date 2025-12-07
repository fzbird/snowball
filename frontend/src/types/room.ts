export type GameMode = 'free_for_all' | 'team_battle'
export type RoomStatus = 'waiting' | 'playing' | 'ended'

export interface GameRoom {
  id: number
  name: string
  mode: GameMode
  max_players: number
  map_id?: number
  status: RoomStatus
  ignore_level: boolean
  created_at: string
  started_at?: string
  ended_at?: string
  current_players: number
}

