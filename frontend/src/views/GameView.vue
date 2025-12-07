<template>
  <div id="game-container"></div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Phaser from 'phaser'
import { GameScene } from '@/game/GameScene'
import { fetchGameConfig } from '@/api/gameConfig'

let game: Phaser.Game | null = null
const route = useRoute()
const router = useRouter()

function handleConnectionFailed() {
  router.push('/lobby')
}

function handleExitRoom() {
  router.push('/lobby')
}

onMounted(async () => {
  const roomId = parseInt(route.params.roomId as string)
  
  // 预加载游戏配置
  await fetchGameConfig()
  
  // 监听连接失败事件
  window.addEventListener('game-connection-failed', handleConnectionFailed)
  // 监听退出房间事件
  window.addEventListener('game-exit-room', handleExitRoom)
  
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    width: window.innerWidth,
    height: window.innerHeight,
    parent: 'game-container',
    backgroundColor: '#87CEEB',
    scene: [GameScene],
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { y: 0 },
        debug: false
      }
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH
    },
    dom: {
      createContainer: true
    },
    // 禁用音频系统以避免 AudioContext 警告
    audio: {
      noAudio: true
    }
  }

  game = new Phaser.Game(config)
  
  // 传递房间ID到场景
  game.scene.start('GameScene', { roomId })
})

onUnmounted(() => {
  window.removeEventListener('game-connection-failed', handleConnectionFailed)
  window.removeEventListener('game-exit-room', handleExitRoom)
  if (game) {
    game.destroy(true)
    game = null
  }
})
</script>

<style scoped>
#game-container {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}
</style>

