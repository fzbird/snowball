<template>
  <div class="lobby-container">
    <header class="lobby-header">
      <h1>游戏大厅</h1>
      <div class="user-info">
        <span>{{ authStore.user?.nickname }}</span>
        <span>等级: {{ authStore.user?.level }}</span>
        <router-link v-if="authStore.user?.username === 'admin'" to="/admin" class="admin-btn">后台管理</router-link>
        <button @click="handleLogout">退出</button>
      </div>
    </header>
    
    <div class="lobby-content">
      <div class="rooms-section">
        <div class="section-header">
          <h2>房间列表</h2>
          <button @click="showCreateModal = true">创建房间</button>
        </div>
        
        <div class="rooms-list">
          <div v-for="room in roomStore.rooms" :key="room.id" class="room-card">
            <div class="room-info">
              <h3>{{ room.name }}</h3>
              <p>模式: {{ room.mode === 'free_for_all' ? '混战' : '编队对战' }}</p>
              <p>玩家: {{ room.current_players }} / {{ room.max_players }}</p>
              <p>状态: {{ room.status === 'waiting' ? '等待中' : room.status === 'playing' ? '游戏中' : '已结束' }}</p>
            </div>
            <button 
              @click="handleJoinRoom(room.id)" 
              :disabled="room.status !== 'waiting' || room.current_players >= room.max_players"
            >
              加入
            </button>
          </div>
        </div>
      </div>
      
      <nav class="lobby-nav">
        <router-link to="/profile">个人信息</router-link>
        <router-link to="/leaderboard">排行榜</router-link>
        <router-link to="/social">社交</router-link>
        <router-link v-if="authStore.user?.username === 'admin'" to="/admin">后台管理</router-link>
      </nav>
    </div>
    
    <div v-if="showCreateModal" class="modal">
      <div class="modal-content">
        <h2>创建房间</h2>
        <form @submit.prevent="handleCreateRoom">
          <div class="form-group">
            <label>房间名称</label>
            <input v-model="newRoom.name" type="text" required />
          </div>
          <div class="form-group">
            <label>游戏模式</label>
            <select v-model="newRoom.mode">
              <option value="free_for_all">混战模式</option>
              <option value="team_battle">编队对战</option>
            </select>
          </div>
          <div class="form-group">
            <label>最大玩家数</label>
            <input v-model.number="newRoom.max_players" type="number" min="2" max="20" required />
          </div>
          <div class="form-group">
            <label>选择地图</label>
            <select v-model="newRoom.map_id">
              <option :value="undefined">默认地图</option>
              <option v-for="map in maps" :key="map.id" :value="map.id">{{ map.name }}</option>
            </select>
          </div>
          <div class="form-group">
            <label>
              <input v-model="newRoom.ignore_level" type="checkbox" />
              忽略等级模式
            </label>
          </div>
          <div class="modal-actions">
            <button type="submit">创建</button>
            <button type="button" @click="showCreateModal = false">取消</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useRoomStore } from '@/stores/roomStore'
import { getMaps } from '@/api/maps'
import type { Map } from '@/api/maps'

const router = useRouter()
const authStore = useAuthStore()
const roomStore = useRoomStore()

const showCreateModal = ref(false)
const maps = ref<Map[]>([])
const newRoom = ref({
  name: '',
  mode: 'free_for_all' as 'free_for_all' | 'team_battle',
  max_players: 10,
  map_id: undefined as number | undefined,
  ignore_level: false
})

onMounted(async () => {
  await roomStore.fetchRooms()
  await loadMaps()
  setInterval(() => {
    roomStore.fetchRooms()
  }, 5000)
})

async function loadMaps() {
  try {
    maps.value = await getMaps()
  } catch (error) {
    console.error('Failed to load maps:', error)
  }
}

async function handleCreateRoom() {
  try {
    const room = await roomStore.createNewRoom(newRoom.value)
    showCreateModal.value = false
    router.push(`/game/${room.id}`)
  } catch (error: any) {
    alert(error.response?.data?.detail || '创建房间失败')
  }
}

async function handleJoinRoom(roomId: number) {
  try {
    await roomStore.joinRoomById(roomId)
    // 无论是否已经在房间中，都跳转到游戏页面
    router.push(`/game/${roomId}`)
  } catch (error: any) {
    const errorMessage = error.response?.data?.detail || '加入房间失败'
    // 如果已经在房间中（后端返回200但可能被前端误判），直接跳转
    if (errorMessage.includes('Already in this room') || error.response?.status === 200) {
      router.push(`/game/${roomId}`)
    } else {
      alert(errorMessage)
    }
  }
}

function handleLogout() {
  authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.lobby-container {
  min-height: 100vh;
  background: #1a1a2e;
  color: #fff;
}

.lobby-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 2rem;
  background: rgba(255, 255, 255, 0.1);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.user-info {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.user-info button {
  padding: 0.5rem 1rem;
  background: #e74c3c;
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}

.user-info .admin-btn {
  padding: 0.5rem 1rem;
  background: #f39c12;
  color: #fff;
  text-decoration: none;
  border-radius: 5px;
  font-weight: 600;
  transition: background 0.2s;
}

.user-info .admin-btn:hover {
  background: #e67e22;
}

.lobby-content {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section-header button {
  padding: 0.5rem 1rem;
  background: #3498db;
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}

.rooms-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.room-card {
  background: rgba(255, 255, 255, 0.1);
  padding: 1.5rem;
  border-radius: 10px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.room-info h3 {
  margin-bottom: 0.5rem;
}

.room-info p {
  margin: 0.25rem 0;
  font-size: 0.9rem;
  color: rgba(255, 255, 255, 0.7);
}

.room-card button {
  padding: 0.5rem 1rem;
  background: #2ecc71;
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}

.room-card button:disabled {
  background: #7f8c8d;
  cursor: not-allowed;
}

.lobby-nav {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 10px;
}

.lobby-nav a {
  color: #fff;
  text-decoration: none;
  padding: 0.5rem 1rem;
  border-radius: 5px;
  transition: background 0.2s;
}

.lobby-nav a:hover {
  background: rgba(255, 255, 255, 0.2);
}

.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background: #2c3e50;
  padding: 2rem;
  border-radius: 10px;
  width: 90%;
  max-width: 500px;
}

.modal-content h2 {
  margin-bottom: 1.5rem;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.modal-actions {
  display: flex;
  gap: 1rem;
  margin-top: 1.5rem;
}

.modal-actions button {
  flex: 1;
  padding: 0.75rem;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  font-weight: 600;
}

.modal-actions button[type="submit"] {
  background: #2ecc71;
  color: #fff;
}

.modal-actions button[type="button"] {
  background: #95a5a6;
  color: #fff;
}
</style>

