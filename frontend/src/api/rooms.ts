import api from './index'
import type { GameRoom } from '@/types/room'

export interface CreateRoomRequest {
  name: string
  mode: 'free_for_all' | 'team_battle'
  max_players?: number
  map_id?: number
  ignore_level?: boolean
}

export async function getRooms(): Promise<GameRoom[]> {
  const response = await api.get<GameRoom[]>('/rooms')
  return response.data
}

export async function getRoom(roomId: number): Promise<GameRoom> {
  const response = await api.get<GameRoom>(`/rooms/${roomId}`)
  return response.data
}

export async function createRoom(data: CreateRoomRequest): Promise<GameRoom> {
  const response = await api.post<GameRoom>('/rooms', data)
  return response.data
}

export async function joinRoom(roomId: number, teamId?: number): Promise<void> {
  await api.post(`/rooms/${roomId}/join`, { team_id: teamId })
}

export async function leaveRoom(roomId: number): Promise<void> {
  await api.post(`/rooms/${roomId}/leave`)
}

