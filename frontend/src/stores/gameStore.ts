import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useGameStore = defineStore('game', () => {
  const currentRoomId = ref<number | null>(null)
  const players = ref<Record<string, any>>({})
  const gameStatus = ref<'waiting' | 'playing' | 'ended'>('waiting')

  function setRoom(roomId: number) {
    currentRoomId.value = roomId
  }

  function updatePlayers(newPlayers: Record<string, any>) {
    players.value = newPlayers
  }

  function setGameStatus(status: 'waiting' | 'playing' | 'ended') {
    gameStatus.value = status
  }

  function reset() {
    currentRoomId.value = null
    players.value = {}
    gameStatus.value = 'waiting'
  }

  return {
    currentRoomId,
    players,
    gameStatus,
    setRoom,
    updatePlayers,
    setGameStatus,
    reset
  }
})

