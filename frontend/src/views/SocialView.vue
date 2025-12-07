<template>
  <div class="social-container">
    <header class="social-header">
      <h1>社交</h1>
      <div class="header-actions">
        <router-link v-if="authStore.user?.username === 'admin'" to="/admin" class="admin-btn">后台管理</router-link>
        <router-link to="/lobby">返回大厅</router-link>
      </div>
    </header>
    
    <div class="social-content">
      <div class="social-tabs">
        <button 
          @click="activeTab = 'friends'"
          :class="{ active: activeTab === 'friends' }"
        >
          好友
        </button>
        <button 
          @click="activeTab = 'teams'"
          :class="{ active: activeTab === 'teams' }"
        >
          战队
        </button>
      </div>
      
      <div v-if="activeTab === 'friends'" class="friends-section">
        <button @click="showAddFriend = true">添加好友</button>
        <div class="friends-list">
          <div v-for="friend in friends" :key="friend.id" class="friend-item">
            <span>{{ friend.friend_nickname }}</span>
            <span>{{ friend.status === 'accepted' ? '已接受' : '待处理' }}</span>
          </div>
        </div>
      </div>
      
      <div v-if="activeTab === 'teams'" class="teams-section">
        <button @click="showCreateTeam = true">创建战队</button>
        <div class="teams-list">
          <div v-for="team in teams" :key="team.id" class="team-item">
            <h3>{{ team.name }}</h3>
            <p>{{ team.description }}</p>
            <p>成员数: {{ team.member_count }}</p>
          </div>
        </div>
      </div>
    </div>
    
    <div v-if="showAddFriend" class="modal">
      <div class="modal-content">
        <h2>添加好友</h2>
        <input v-model="friendUsername" type="text" placeholder="输入用户名" />
        <div class="modal-actions">
          <button @click="handleAddFriend">添加</button>
          <button @click="showAddFriend = false">取消</button>
        </div>
      </div>
    </div>
    
    <div v-if="showCreateTeam" class="modal">
      <div class="modal-content">
        <h2>创建战队</h2>
        <input v-model="newTeam.name" type="text" placeholder="战队名称" />
        <input v-model="newTeam.description" type="text" placeholder="描述" />
        <input v-model="newTeam.color" type="color" />
        <div class="modal-actions">
          <button @click="handleCreateTeam">创建</button>
          <button @click="showCreateTeam = false">取消</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import api from '@/api/index'

const authStore = useAuthStore()

const activeTab = ref('friends')
const friends = ref<any[]>([])
const teams = ref<any[]>([])
const showAddFriend = ref(false)
const showCreateTeam = ref(false)
const friendUsername = ref('')
const newTeam = ref({
  name: '',
  description: '',
  color: '#FF0000'
})

onMounted(async () => {
  await loadFriends()
  await loadTeams()
})

async function loadFriends() {
  try {
    const response = await api.get('/friends')
    friends.value = response.data
  } catch (error) {
    console.error('Failed to load friends:', error)
  }
}

async function loadTeams() {
  try {
    const response = await api.get('/teams')
    teams.value = response.data
  } catch (error) {
    console.error('Failed to load teams:', error)
  }
}

async function handleAddFriend() {
  // 实现添加好友逻辑
  showAddFriend.value = false
}

async function handleCreateTeam() {
  // 实现创建战队逻辑
  showCreateTeam.value = false
}
</script>

<style scoped>
.social-container {
  min-height: 100vh;
  background: #1a1a2e;
  color: #fff;
  padding: 2rem;
}

.social-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.social-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.header-actions {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.social-header a {
  color: #fff;
  text-decoration: none;
  padding: 0.5rem 1rem;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 5px;
  transition: background 0.2s;
}

.social-header a:hover {
  background: rgba(255, 255, 255, 0.2);
}

.social-header .admin-btn {
  background: #f39c12;
  font-weight: 600;
}

.social-header .admin-btn:hover {
  background: #e67e22;
}

.social-content {
  max-width: 1200px;
  margin: 0 auto;
}

.social-tabs {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
}

.social-tabs button {
  padding: 0.75rem 1.5rem;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}

.social-tabs button.active {
  background: #3498db;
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

.modal-content input {
  width: 100%;
  padding: 0.5rem;
  margin-bottom: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}

.modal-actions {
  display: flex;
  gap: 1rem;
}

.modal-actions button {
  flex: 1;
  padding: 0.75rem;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}
</style>

