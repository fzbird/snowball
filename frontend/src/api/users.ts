import api from './index'
import type { User, UserStats } from '@/types/user'

export async function getUser(userId: number): Promise<User> {
  const response = await api.get<User>(`/users/${userId}`)
  return response.data
}

export async function getUserStats(userId: number): Promise<UserStats> {
  const response = await api.get<UserStats>(`/users/${userId}/stats`)
  return response.data
}

export async function updateUser(userId: number, data: { nickname?: string; email?: string }): Promise<User> {
  const response = await api.put<User>(`/users/${userId}`, data)
  return response.data
}

