<template>
  <div class="leaderboard-container">
    <header class="leaderboard-header">
      <h1>排行榜</h1>
      <div class="header-actions">
        <router-link v-if="authStore.user?.username === 'admin'" to="/admin" class="admin-btn">后台管理</router-link>
        <router-link to="/lobby">返回大厅</router-link>
      </div>
    </header>
    
    <div class="leaderboard-tabs">
      <button 
        v-for="tab in tabs" 
        :key="tab.key"
        @click="currentTab = tab.key"
        :class="{ active: currentTab === tab.key }"
      >
        {{ tab.label }}
      </button>
    </div>
    
    <div class="leaderboard-content">
      <div v-if="loading" class="loading">加载中...</div>
      <div v-if="error" class="error">{{ error }}</div>
      <table v-if="!loading && !error" class="leaderboard-table">
        <thead>
          <tr>
            <th>排名</th>
            <th>昵称</th>
            <th>等级</th>
            <th>胜场</th>
            <th>击杀</th>
            <th>死亡</th>
            <th>胜率</th>
            <th>分数</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="leaderboard.length === 0">
            <td colspan="8" style="text-align: center; padding: 2rem;">
              暂无排行榜数据
            </td>
          </tr>
          <tr v-for="(entry, index) in leaderboard" :key="entry.user_id">
            <td>
              <span class="rank-badge" :class="getRankClass(index + 1)">
                {{ index + 1 }}
              </span>
            </td>
            <td class="nickname-cell">{{ entry.nickname }}</td>
            <td>Lv.{{ entry.level }}</td>
            <td>{{ entry.total_wins }}</td>
            <td>{{ entry.total_kills }}</td>
            <td>{{ entry.total_deaths }}</td>
            <td>{{ entry.win_rate.toFixed(2) }}%</td>
            <td class="score-cell">{{ entry.score.toFixed(0) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useAuthStore } from '@/stores/authStore'
import {
  getOverallLeaderboard,
  getKillsLeaderboard,
  getWinsLeaderboard,
  getLevelLeaderboard
} from '@/api/leaderboard'
import type { LeaderboardEntry } from '@/api/leaderboard'

const authStore = useAuthStore()

const currentTab = ref('overall')
const leaderboard = ref<LeaderboardEntry[]>([])

const tabs = [
  { key: 'overall', label: '综合' },
  { key: 'kills', label: '击杀' },
  { key: 'wins', label: '胜场' },
  { key: 'level', label: '等级' }
]

const loading = ref(false)
const error = ref<string | null>(null)

async function loadLeaderboard() {
  loading.value = true
  error.value = null
  try {
    switch (currentTab.value) {
      case 'overall':
        leaderboard.value = await getOverallLeaderboard()
        break
      case 'kills':
        leaderboard.value = await getKillsLeaderboard()
        break
      case 'wins':
        leaderboard.value = await getWinsLeaderboard()
        break
      case 'level':
        leaderboard.value = await getLevelLeaderboard()
        break
    }
  } catch (err) {
    console.error('Failed to load leaderboard:', err)
    error.value = '加载排行榜失败，请稍后重试'
    leaderboard.value = []
  } finally {
    loading.value = false
  }
}

function getRankClass(rank: number): string {
  if (rank === 1) return 'rank-gold'
  if (rank === 2) return 'rank-silver'
  if (rank === 3) return 'rank-bronze'
  return ''
}

watch(currentTab, loadLeaderboard)
onMounted(loadLeaderboard)
</script>

<style scoped>
.leaderboard-container {
  min-height: 100vh;
  background: #1a1a2e;
  color: #fff;
  padding: 2rem;
}

.leaderboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.leaderboard-header {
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

.leaderboard-header a {
  color: #fff;
  text-decoration: none;
  padding: 0.5rem 1rem;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 5px;
  transition: background 0.2s;
}

.leaderboard-header a:hover {
  background: rgba(255, 255, 255, 0.2);
}

.leaderboard-header .admin-btn {
  background: #f39c12;
  font-weight: 600;
}

.leaderboard-header .admin-btn:hover {
  background: #e67e22;
}

.leaderboard-tabs {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
}

.leaderboard-tabs button {
  padding: 0.75rem 1.5rem;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  transition: background 0.2s;
}

.leaderboard-tabs button.active {
  background: #3498db;
}

.leaderboard-content {
  max-width: 1200px;
  margin: 0 auto;
}

.leaderboard-table {
  width: 100%;
  border-collapse: collapse;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  overflow: hidden;
}

.leaderboard-table thead {
  background: rgba(255, 255, 255, 0.2);
}

.leaderboard-table th {
  padding: 1rem;
  text-align: left;
  font-weight: 600;
}

.leaderboard-table td {
  padding: 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.leaderboard-table tbody tr:hover {
  background: rgba(255, 255, 255, 0.1);
}

.rank-badge {
  display: inline-block;
  width: 2rem;
  height: 2rem;
  line-height: 2rem;
  text-align: center;
  border-radius: 50%;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.1);
}

.rank-badge.rank-gold {
  background: linear-gradient(135deg, #f6d365 0%, #fda085 100%);
  color: #000;
}

.rank-badge.rank-silver {
  background: linear-gradient(135deg, #c0c0c0 0%, #808080 100%);
  color: #000;
}

.rank-badge.rank-bronze {
  background: linear-gradient(135deg, #cd7f32 0%, #8b4513 100%);
  color: #fff;
}

.nickname-cell {
  font-weight: 500;
  color: #3498db;
}

.score-cell {
  font-weight: 600;
  color: #f39c12;
}

.loading, .error {
  text-align: center;
  padding: 3rem;
  font-size: 1.2rem;
}

.error {
  color: #e74c3c;
}
</style>

