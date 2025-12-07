import api from './index'
import type { SceneType } from './maps'

export interface AdminUser {
  id: number
  username: string
  email: string
  nickname?: string
  level: number
}

export interface AdminRoom {
  id: number
  name: string
  mode: 'free_for_all' | 'team_battle'
  max_players: number
  map_id?: number
  status: 'waiting' | 'playing' | 'ended'
  ignore_level: boolean
  current_players: number
  created_at: string
  started_at?: string
  ended_at?: string
}

export interface CreateRoomPayload {
  name: string
  mode: 'free_for_all' | 'team_battle'
  max_players: number
  map_id?: number
  ignore_level: boolean
}

export interface UpdateRoomPayload extends Partial<CreateRoomPayload> {
  status?: 'waiting' | 'playing' | 'ended'
}

export interface AdminGame {
  id: number
  room_name: string
  username: string
  kills?: number
  deaths?: number
  final_score?: number
  created_at: string
}

export interface SystemStats {
  total_users: number
  total_games: number
  total_rooms: number
  active_rooms: number
}

export interface AdminMap {
  id: number
  name: string
  description?: string
  width: number
  height: number
  scene_type: SceneType
  obstacle_count: number
  obstacle_size_factor: number
  obstacle_min_size: number
  obstacle_max_size: number
  spawn_points?: any[]
  obstacles?: any[]
}

export interface CreateMapPayload {
  name: string
  description?: string
  width: number
  height: number
  scene_type: SceneType
  obstacle_count: number
  obstacle_size_factor: number
  obstacle_min_size: number
  obstacle_max_size: number
  auto_generate_obstacles?: boolean
  spawn_points?: any[]
  obstacles?: any[]
}

export interface UpdateMapPayload extends Partial<CreateMapPayload> {
  regenerate_obstacles?: boolean
}

// 用户管理
export async function getAdminUsers(): Promise<AdminUser[]> {
  const response = await api.get<AdminUser[]>('/admin/users')
  return response.data
}

export async function updateAdminUser(userId: number, level?: number): Promise<any> {
  const response = await api.put(`/admin/users/${userId}`, null, {
    params: { level }
  })
  return response.data
}

export async function deleteAdminUser(userId: number): Promise<void> {
  await api.delete(`/admin/users/${userId}`)
}

// 房间管理
export async function getAdminRooms(): Promise<AdminRoom[]> {
  const response = await api.get<AdminRoom[]>('/admin/rooms')
  return response.data
}

export async function createAdminRoom(roomData: CreateRoomPayload): Promise<AdminRoom> {
  const response = await api.post<AdminRoom>('/admin/rooms', roomData)
  return response.data
}

export async function updateAdminRoom(roomId: number, roomData: UpdateRoomPayload): Promise<AdminRoom> {
  const response = await api.put<AdminRoom>(`/admin/rooms/${roomId}`, roomData)
  return response.data
}

export async function deleteAdminRoom(roomId: number): Promise<void> {
  await api.delete(`/admin/rooms/${roomId}`)
}

// 游戏记录
export async function getAdminGames(): Promise<AdminGame[]> {
  const response = await api.get<AdminGame[]>('/admin/games')
  return response.data
}

// 系统统计
export async function getSystemStats(): Promise<SystemStats> {
  const response = await api.get<SystemStats>('/admin/stats')
  return response.data
}

// 地图管理
export async function getAdminMaps(): Promise<AdminMap[]> {
  const response = await api.get<AdminMap[]>('/admin/maps')
  return response.data
}

export async function createAdminMap(mapData: CreateMapPayload): Promise<AdminMap> {
  const response = await api.post<AdminMap>('/admin/maps', mapData)
  return response.data
}

export async function updateAdminMap(mapId: number, mapData: UpdateMapPayload): Promise<AdminMap> {
  const response = await api.put<AdminMap>(`/admin/maps/${mapId}`, mapData)
  return response.data
}

export async function deleteAdminMap(mapId: number): Promise<void> {
  await api.delete(`/admin/maps/${mapId}`)
}

