import { useAuthStore } from '@/stores/authStore'
import { useGameStore } from '@/stores/gameStore'

export class GameManager {
  private ws: WebSocket | null = null
  private roomId: number
  private authStore = useAuthStore()
  private gameStore = useGameStore()

  constructor(roomId: number) {
    this.roomId = roomId
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      const token = this.authStore.token
      if (!token) {
        reject(new Error('No token'))
        return
      }

      // 使用相对路径，通过 Vite proxy 转发
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      const wsUrl = `${protocol}//${window.location.host}/ws/game/${this.roomId}?token=${token}`
      this.ws = new WebSocket(wsUrl)

      this.ws.onopen = () => {
        resolve()
      }

      this.ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        reject(error)
      }

      this.ws.onmessage = (event) => {
        const message = JSON.parse(event.data)
        this.handleMessage(message)
      }

      this.ws.onclose = () => {
        // WebSocket disconnected
      }
    })
  }

  private handleMessage(message: any) {
    if (message.type === 'room_state') {
      this.gameStore.updatePlayers(message.players)
    }
    
    if (window.gameScene) {
      window.gameScene.handleGameMessage(message)
    }
  }

  sendMove(x: number, y: number) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'move',
        x,
        y
      }))
    }
  }

  sendThrowSnowball(targetX: number, targetY: number) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'throw_snowball',
        target_x: targetX,
        target_y: targetY
      }))
    }
  }

  sendHit(targetPlayerId: string, hitDistance: number, hitPosition: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'hit',
        target_player_id: targetPlayerId,
        hit_distance: hitDistance,
        hit_position: hitPosition
      }))
    }
  }

  sendUpdateStats(hp: number, stamina: number) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'update_stats',
        hp,
        stamina
      }))
    }
  }
  
  sendChatMessage(message: string) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'chat',
        message: message
      }))
    }
  }
  
  sendRespawn() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'respawn'
      }))
    }
  }

  sendLeaveRoom() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({
        type: 'leave_room'
      }))
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }
}

declare global {
  interface Window {
    gameScene?: any
  }
}

