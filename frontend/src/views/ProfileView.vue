<template>
  <div class="profile-container">
    <header class="profile-header">
      <h1>个人信息</h1>
      <div class="header-actions">
        <router-link v-if="authStore.user?.username === 'admin'" to="/admin" class="admin-btn">后台管理</router-link>
        <router-link to="/lobby">返回大厅</router-link>
      </div>
    </header>
    
    <div v-if="user" class="profile-content">
      <div class="profile-card">
        <h2>基本信息</h2>
        <div class="info-item">
          <label>用户名:</label>
          <span>{{ user.username }}</span>
        </div>
        <div class="info-item">
          <label>昵称:</label>
          <span>{{ user.nickname }}</span>
        </div>
        <div class="info-item">
          <label>等级:</label>
          <span>{{ user.level }}</span>
        </div>
        <div class="info-item">
          <label>经验值:</label>
          <span>{{ user.exp }}</span>
        </div>
      </div>
      
      <div class="profile-card">
        <h2>属性</h2>
        <div class="info-item">
          <label>基础血量:</label>
          <span>{{ user.hp_base }}</span>
        </div>
        <div class="info-item">
          <label>基础精力:</label>
          <span>{{ user.stamina_base }}</span>
        </div>
        <div class="info-item">
          <label>基础防御:</label>
          <span>{{ user.defense_base }}</span>
        </div>
        <div class="info-item">
          <label>基础速度:</label>
          <span>{{ user.speed_base }}</span>
        </div>
      </div>
      
      <div v-if="stats" class="profile-card">
        <h2>游戏统计</h2>
        <div class="info-item">
          <label>总胜场:</label>
          <span>{{ stats.total_wins }}</span>
        </div>
        <div class="info-item">
          <label>总击杀:</label>
          <span>{{ stats.total_kills }}</span>
        </div>
        <div class="info-item">
          <label>总死亡:</label>
          <span>{{ stats.total_deaths }}</span>
        </div>
        <div class="info-item">
          <label>胜率:</label>
          <span>{{ stats.win_rate.toFixed(2) }}%</span>
        </div>
        <div class="info-item">
          <label>总游戏数:</label>
          <span>{{ stats.total_games }}</span>
        </div>
        <div class="info-item">
          <label>最高等级:</label>
          <span>{{ stats.highest_level_reached }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import { getUserStats } from '@/api/users'
import type { UserStats } from '@/types/user'

const authStore = useAuthStore()
const user = authStore.user
const stats = ref<UserStats | null>(null)

onMounted(async () => {
  if (user) {
    try {
      stats.value = await getUserStats(user.id)
    } catch (error) {
      console.error('Failed to load stats:', error)
    }
  }
})
</script>

<style scoped>
.profile-container {
  min-height: 100vh;
  background: #1a1a2e;
  color: #fff;
  padding: 2rem;
}

.profile-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.profile-header {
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

.profile-header a {
  color: #fff;
  text-decoration: none;
  padding: 0.5rem 1rem;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 5px;
  transition: background 0.2s;
}

.profile-header a:hover {
  background: rgba(255, 255, 255, 0.2);
}

.profile-header .admin-btn {
  background: #f39c12;
  font-weight: 600;
}

.profile-header .admin-btn:hover {
  background: #e67e22;
}

.profile-content {
  max-width: 1200px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 2rem;
}

.profile-card {
  background: rgba(255, 255, 255, 0.1);
  padding: 2rem;
  border-radius: 10px;
}

.profile-card h2 {
  margin-bottom: 1.5rem;
  color: #3498db;
}

.info-item {
  display: flex;
  justify-content: space-between;
  padding: 0.75rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.info-item label {
  font-weight: 500;
  color: rgba(255, 255, 255, 0.7);
}

.info-item span {
  font-weight: 600;
}
</style>

