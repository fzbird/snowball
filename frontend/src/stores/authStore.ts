import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { login, register, getCurrentUser } from '@/api/auth'
import type { User } from '@/types/user'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('token'))
  const user = ref<User | null>(null)

  const isAuthenticated = computed(() => !!token.value)

  async function loginUser(username: string, password: string) {
    const response = await login({ username, password })
    token.value = response.access_token
    localStorage.setItem('token', response.access_token)
    await fetchUser()
  }

  async function registerUser(username: string, email: string, password: string, nickname: string) {
    await register({ username, email, password, nickname })
    await loginUser(username, password)
  }

  async function fetchUser() {
    if (!token.value) return
    try {
      user.value = await getCurrentUser()
    } catch (error) {
      logout()
    }
  }

  function logout() {
    token.value = null
    user.value = null
    localStorage.removeItem('token')
  }

  if (token.value) {
    fetchUser()
  }

  return {
    token,
    user,
    isAuthenticated,
    loginUser,
    registerUser,
    fetchUser,
    logout
  }
})

