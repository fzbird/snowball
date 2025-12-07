import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getRooms, createRoom, joinRoom, leaveRoom } from '@/api/rooms'
import type { GameRoom } from '@/types/room'

export const useRoomStore = defineStore('room', () => {
  const rooms = ref<GameRoom[]>([])
  const currentRoom = ref<GameRoom | null>(null)

  async function fetchRooms() {
    rooms.value = await getRooms()
  }

  async function createNewRoom(roomData: any) {
    const newRoom = await createRoom(roomData)
    await fetchRooms()
    return newRoom
  }

  async function joinRoomById(roomId: number, teamId?: number) {
    await joinRoom(roomId, teamId)
    await fetchRooms()
  }

  async function leaveCurrentRoom(roomId: number) {
    await leaveRoom(roomId)
    currentRoom.value = null
    await fetchRooms()
  }

  return {
    rooms,
    currentRoom,
    fetchRooms,
    createNewRoom,
    joinRoomById,
    leaveCurrentRoom
  }
})

