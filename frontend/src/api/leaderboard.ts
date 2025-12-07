import api from './index'

export interface LeaderboardEntry {
  user_id: number
  username: string
  nickname: string
  level: number
  total_wins: number
  total_kills: number
  total_deaths: number
  win_rate: number
  score: number
}

export async function getOverallLeaderboard(): Promise<LeaderboardEntry[]> {
  const response = await api.get<LeaderboardEntry[]>('/leaderboard/overall')
  return response.data
}

export async function getKillsLeaderboard(): Promise<LeaderboardEntry[]> {
  const response = await api.get<LeaderboardEntry[]>('/leaderboard/kills')
  return response.data
}

export async function getWinsLeaderboard(): Promise<LeaderboardEntry[]> {
  const response = await api.get<LeaderboardEntry[]>('/leaderboard/wins')
  return response.data
}

export async function getLevelLeaderboard(): Promise<LeaderboardEntry[]> {
  const response = await api.get<LeaderboardEntry[]>('/leaderboard/level')
  return response.data
}

