<template>
  <div class="admin-container">
    <header class="admin-header">
      <h1>后台管理</h1>
      <router-link to="/lobby">返回大厅</router-link>
    </header>
    
    <div class="admin-content">
      <div class="admin-tabs">
        <button @click="activeTab = 'users'" :class="{ active: activeTab === 'users' }">用户管理</button>
        <button @click="activeTab = 'rooms'" :class="{ active: activeTab === 'rooms' }">房间管理</button>
        <button @click="activeTab = 'maps'" :class="{ active: activeTab === 'maps' }">地图管理</button>
        <button @click="activeTab = 'games'" :class="{ active: activeTab === 'games' }">游戏记录</button>
        <button @click="activeTab = 'stats'" :class="{ active: activeTab === 'stats' }">系统统计</button>
      </div>
      
      <div v-if="activeTab === 'users'" class="users-section">
        <table class="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>用户名</th>
              <th>邮箱</th>
              <th>昵称</th>
              <th>等级</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in users" :key="user.id">
              <td>{{ user.id }}</td>
              <td>{{ user.username }}</td>
              <td>{{ user.email }}</td>
              <td>{{ user.nickname }}</td>
              <td>{{ user.level }}</td>
              <td>
                <button @click="editUser(user)">编辑</button>
                <button @click="deleteUser(user.id)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div v-if="activeTab === 'rooms'" class="rooms-section">
        <div class="section-header">
          <h2>房间列表</h2>
          <button @click="showCreateRoomModal = true">创建房间</button>
        </div>
        <table class="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>房间名</th>
              <th>模式</th>
              <th>玩家数</th>
              <th>状态</th>
              <th>地图</th>
              <th>忽略等级</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="room in rooms" :key="room.id">
              <td>{{ room.id }}</td>
              <td>{{ room.name }}</td>
              <td>{{ room.mode === 'free_for_all' ? '混战' : '编队' }}</td>
              <td>{{ room.current_players }} / {{ room.max_players }}</td>
              <td>
                <span :class="['status-badge', room.status]">
                  {{ getStatusLabel(room.status) }}
                </span>
              </td>
              <td>{{ getMapName(room.map_id) }}</td>
              <td>{{ room.ignore_level ? '是' : '否' }}</td>
              <td>{{ new Date(room.created_at).toLocaleString() }}</td>
              <td>
                <button @click="editRoom(room)">编辑</button>
                <button @click="deleteRoom(room.id)" class="danger">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div v-if="activeTab === 'maps'" class="maps-section">
        <div class="section-header">
          <h2>地图列表</h2>
          <button @click="showCreateMapModal = true">创建地图</button>
        </div>
        <table class="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>名称</th>
              <th>描述</th>
              <th>尺寸</th>
              <th>场景</th>
              <th>障碍物</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="map in maps" :key="map.id">
              <td>{{ map.id }}</td>
              <td>{{ map.name }}</td>
              <td>{{ map.description || '-' }}</td>
              <td>{{ map.width }} x {{ map.height }}</td>
              <td>{{ getSceneLabel(map.scene_type) }}</td>
              <td>
                {{ map.obstacle_count }} 个 /
                {{ map.obstacle_min_size }}-{{ map.obstacle_max_size }}px
              </td>
              <td>
                <button @click="editMap(map)">编辑</button>
                <button @click="deleteMap(map.id)" class="danger">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div v-if="activeTab === 'games'" class="games-section">
        <table class="admin-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>房间</th>
              <th>玩家</th>
              <th>击杀</th>
              <th>死亡</th>
              <th>分数</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="game in games" :key="game.id">
              <td>{{ game.id }}</td>
              <td>{{ game.room_name }}</td>
              <td>{{ game.username }}</td>
              <td>{{ game.kills }}</td>
              <td>{{ game.deaths }}</td>
              <td>{{ game.final_score }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div v-if="activeTab === 'stats'" class="stats-section">
        <div class="stat-card">
          <h3>总用户数</h3>
          <p>{{ systemStats.total_users }}</p>
        </div>
        <div class="stat-card">
          <h3>总游戏数</h3>
          <p>{{ systemStats.total_games }}</p>
        </div>
        <div class="stat-card">
          <h3>总房间数</h3>
          <p>{{ systemStats.total_rooms }}</p>
        </div>
        <div class="stat-card">
          <h3>活跃房间</h3>
          <p>{{ systemStats.active_rooms }}</p>
        </div>
      </div>
    </div>
    
    <!-- 编辑用户模态框 -->
    <div v-if="showEditUserModal" class="modal">
      <div class="modal-content">
        <h2>编辑用户</h2>
        <div class="form-group">
          <label>用户名: {{ editingUser?.username }}</label>
        </div>
        <div class="form-group">
          <label>等级</label>
          <input v-model.number="editUserLevel" type="number" min="1" max="100" />
        </div>
        <div class="modal-actions">
          <button @click="saveUserEdit">保存</button>
          <button @click="showEditUserModal = false">取消</button>
        </div>
      </div>
    </div>
    
    <!-- 创建房间模态框 -->
    <div v-if="showCreateRoomModal" class="modal">
      <div class="modal-content">
        <h2>创建房间</h2>
        <div class="form-group">
          <label>房间名称</label>
          <input v-model="newRoom.name" type="text" required placeholder="请输入房间名称" />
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
          <input v-model.number="newRoom.max_players" type="number" min="2" max="20" />
        </div>
        <div class="form-group">
          <label>选择地图</label>
          <select v-model="newRoom.map_id">
            <option :value="undefined">默认地图</option>
            <option v-for="map in maps" :key="map.id" :value="map.id">{{ map.name }}</option>
          </select>
        </div>
        <div class="form-group checkbox-group">
          <label>
            <input type="checkbox" v-model="newRoom.ignore_level" />
            忽略等级模式
          </label>
        </div>
        <div class="modal-actions">
          <button @click="createRoom">创建</button>
          <button @click="showCreateRoomModal = false">取消</button>
        </div>
      </div>
    </div>
    
    <!-- 编辑房间模态框 -->
    <div v-if="showEditRoomModal && editingRoom" class="modal">
      <div class="modal-content">
        <h2>编辑房间</h2>
        <div class="form-group">
          <label>房间名称</label>
          <input v-model="editingRoom.name" type="text" required />
        </div>
        <div class="form-group">
          <label>游戏模式</label>
          <select v-model="editingRoom.mode">
            <option value="free_for_all">混战模式</option>
            <option value="team_battle">编队对战</option>
          </select>
        </div>
        <div class="form-group">
          <label>最大玩家数</label>
          <input v-model.number="editingRoom.max_players" type="number" min="2" max="20" />
        </div>
        <div class="form-group">
          <label>选择地图</label>
          <select v-model="editingRoom.map_id">
            <option :value="undefined">默认地图</option>
            <option v-for="map in maps" :key="map.id" :value="map.id">{{ map.name }}</option>
          </select>
        </div>
        <div class="form-group">
          <label>房间状态</label>
          <select v-model="editingRoom.status">
            <option value="waiting">等待中</option>
            <option value="playing">游戏中</option>
            <option value="ended">已结束</option>
          </select>
        </div>
        <div class="form-group checkbox-group">
          <label>
            <input type="checkbox" v-model="editingRoom.ignore_level" />
            忽略等级模式
          </label>
        </div>
        <div class="modal-actions">
          <button @click="saveRoomEdit">保存</button>
          <button @click="closeEditRoomModal">取消</button>
        </div>
      </div>
    </div>
    
    <!-- 创建地图模态框 -->
    <div v-if="showCreateMapModal" class="modal">
      <div class="modal-content wide">
        <h2>创建地图</h2>
        <div class="form-grid two-col">
          <div class="form-group">
            <label>地图名称</label>
            <input v-model="newMap.name" type="text" required />
          </div>
          <div class="form-group">
            <label>场景类型</label>
            <select v-model="newMap.scene_type">
              <option v-for="scene in sceneOptions" :key="scene.value" :value="scene.value">
                {{ scene.label }}
              </option>
            </select>
          </div>
          <div class="form-group full-width">
            <label>描述</label>
            <textarea v-model="newMap.description" rows="3"></textarea>
          </div>
          <div class="form-group">
            <label>宽度</label>
            <input v-model.number="newMap.width" type="number" min="800" max="3000" />
          </div>
          <div class="form-group">
            <label>高度</label>
            <input v-model.number="newMap.height" type="number" min="600" max="2000" />
          </div>
          <div class="form-group">
            <label>障碍物数量</label>
            <input v-model.number="newMap.obstacle_count" type="number" min="5" max="80" />
          </div>
          <div class="form-group">
            <label>大小因子 {{ newMap.obstacle_size_factor.toFixed(1) }}x</label>
            <input
              v-model.number="newMap.obstacle_size_factor"
              type="range"
              min="0.5"
              max="2"
              step="0.1"
            />
          </div>
          <div class="form-group">
            <label>最小尺寸 (px)</label>
            <input v-model.number="newMap.obstacle_min_size" type="number" min="20" max="200" />
          </div>
          <div class="form-group">
            <label>最大尺寸 (px)</label>
            <input v-model.number="newMap.obstacle_max_size" type="number" min="30" max="320" />
          </div>
          <div class="form-group full-width checkbox-group">
            <label>自动生成障碍物</label>
            <label class="toggle">
              <input type="checkbox" v-model="newMap.auto_generate_obstacles" />
              <span>自动填充地图障碍</span>
            </label>
          </div>
        </div>
        <div class="modal-actions">
          <button @click="createMap">创建</button>
          <button @click="showCreateMapModal = false">取消</button>
        </div>
      </div>
    </div>
    
    <!-- 编辑地图模态框 -->
    <div v-if="showEditMapModal && editingMap" class="modal">
      <div class="modal-content wide">
        <h2>编辑地图</h2>
        <div class="form-grid two-col">
          <div class="form-group">
            <label>地图名称</label>
            <input v-model="editingMap.name" type="text" required />
          </div>
          <div class="form-group">
            <label>场景类型</label>
            <select v-model="editingMap.scene_type">
              <option v-for="scene in sceneOptions" :key="scene.value" :value="scene.value">
                {{ scene.label }}
              </option>
            </select>
          </div>
          <div class="form-group full-width">
            <label>描述</label>
            <textarea v-model="editingMap.description" rows="3"></textarea>
          </div>
          <div class="form-group">
            <label>宽度</label>
            <input v-model.number="editingMap.width" type="number" min="800" max="3000" />
          </div>
          <div class="form-group">
            <label>高度</label>
            <input v-model.number="editingMap.height" type="number" min="600" max="2000" />
          </div>
          <div class="form-group">
            <label>障碍物数量</label>
            <input v-model.number="editingMap.obstacle_count" type="number" min="5" max="80" />
          </div>
          <div class="form-group">
            <label>大小因子 {{ editingMap.obstacle_size_factor.toFixed(1) }}x</label>
            <input
              v-model.number="editingMap.obstacle_size_factor"
              type="range"
              min="0.5"
              max="2"
              step="0.1"
            />
          </div>
          <div class="form-group">
            <label>最小尺寸 (px)</label>
            <input v-model.number="editingMap.obstacle_min_size" type="number" min="20" max="200" />
          </div>
          <div class="form-group">
            <label>最大尺寸 (px)</label>
            <input v-model.number="editingMap.obstacle_max_size" type="number" min="30" max="320" />
          </div>
          <div class="form-group full-width checkbox-group">
            <label>重新生成障碍物</label>
            <label class="toggle">
              <input type="checkbox" v-model="regenerateObstacles" />
              <span>保存时根据配置重建障碍</span>
            </label>
          </div>
        </div>
        <div class="modal-actions">
          <button @click="saveMapEdit">保存</button>
          <button @click="closeEditMapModal">取消</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import {
  getAdminUsers,
  updateAdminUser,
  deleteAdminUser,
  getAdminRooms,
  createAdminRoom,
  updateAdminRoom,
  deleteAdminRoom,
  getAdminMaps,
  createAdminMap,
  updateAdminMap,
  deleteAdminMap,
  getAdminGames,
  getSystemStats
} from '@/api/admin'
import type {
  AdminUser,
  AdminRoom,
  AdminMap,
  AdminGame,
  SystemStats,
  CreateMapPayload,
  UpdateMapPayload,
  CreateRoomPayload,
  UpdateRoomPayload
} from '@/api/admin'
import type { SceneType } from '@/api/maps'

const activeTab = ref('users')
const users = ref<AdminUser[]>([])
const rooms = ref<AdminRoom[]>([])
const maps = ref<AdminMap[]>([])
const games = ref<AdminGame[]>([])
const systemStats = ref<SystemStats>({
  total_users: 0,
  total_games: 0,
  total_rooms: 0,
  active_rooms: 0
})

const showCreateMapModal = ref(false)
const showCreateRoomModal = ref(false)
const showEditUserModal = ref(false)
const showEditMapModal = ref(false)
const showEditRoomModal = ref(false)
const editingUser = ref<AdminUser | null>(null)
const editingMap = ref<AdminMap | null>(null)
const editingRoom = ref<AdminRoom | null>(null)
const regenerateObstacles = ref(false)
const sceneOptions: Array<{ value: SceneType; label: string }> = [
  { value: 'grassland', label: '草地' },
  { value: 'desert', label: '沙地' },
  { value: 'snow', label: '雪地' },
  { value: 'city', label: '城市' }
]
const newMap = ref<CreateMapPayload>({
  name: '',
  description: '',
  width: 2000,
  height: 1200,
  scene_type: 'snow',
  obstacle_count: 18,
  obstacle_size_factor: 1,
  obstacle_min_size: 40,
  obstacle_max_size: 120,
  auto_generate_obstacles: true,
  spawn_points: [],
  obstacles: []
})
function resetNewMap() {
  newMap.value = {
    name: '',
    description: '',
    width: 2000,
    height: 1200,
    scene_type: 'snow',
    obstacle_count: 18,
    obstacle_size_factor: 1,
    obstacle_min_size: 40,
    obstacle_max_size: 120,
    auto_generate_obstacles: true,
    spawn_points: [],
    obstacles: []
  }
}

const newRoom = ref<CreateRoomPayload>({
  name: '',
  mode: 'free_for_all',
  max_players: 10,
  map_id: undefined,
  ignore_level: false
})

function resetNewRoom() {
  newRoom.value = {
    name: '',
    mode: 'free_for_all',
    max_players: 10,
    map_id: undefined,
    ignore_level: false
  }
}

const editUserLevel = ref(1)

onMounted(async () => {
  await loadUsers()
  await loadRooms()
  await loadMaps()
  await loadGames()
  await loadStats()
})

async function loadUsers() {
  try {
    users.value = await getAdminUsers()
  } catch (error) {
    console.error('Failed to load users:', error)
    alert('加载用户列表失败')
  }
}

async function loadRooms() {
  try {
    rooms.value = await getAdminRooms()
  } catch (error) {
    console.error('Failed to load rooms:', error)
    alert('加载房间列表失败')
  }
}

async function loadMaps() {
  try {
    maps.value = await getAdminMaps()
  } catch (error) {
    console.error('Failed to load maps:', error)
    alert('加载地图列表失败')
  }
}

async function loadGames() {
  try {
    games.value = await getAdminGames()
  } catch (error) {
    console.error('Failed to load games:', error)
    alert('加载游戏记录失败')
  }
}

async function loadStats() {
  try {
    systemStats.value = await getSystemStats()
  } catch (error) {
    console.error('Failed to load stats:', error)
    alert('加载系统统计失败')
  }
}

function editUser(user: AdminUser) {
  editingUser.value = user
  editUserLevel.value = user.level
  showEditUserModal.value = true
}

async function saveUserEdit() {
  if (!editingUser.value) return
  try {
    await updateAdminUser(editingUser.value.id, editUserLevel.value)
    showEditUserModal.value = false
    await loadUsers()
  } catch (error: any) {
    alert(error.response?.data?.detail || '更新用户失败')
  }
}

async function deleteUser(userId: number) {
  if (confirm('确定要删除这个用户吗？')) {
    try {
      await deleteAdminUser(userId)
      await loadUsers()
    } catch (error: any) {
      alert(error.response?.data?.detail || '删除用户失败')
    }
  }
}

async function createRoom() {
  if (!newRoom.value.name.trim()) {
    alert('请输入房间名称')
    return
  }
  try {
    await createAdminRoom(newRoom.value)
    showCreateRoomModal.value = false
    resetNewRoom()
    await loadRooms()
  } catch (error: any) {
    alert(error.response?.data?.detail || '创建房间失败')
  }
}

function editRoom(room: AdminRoom) {
  editingRoom.value = { ...room }
  showEditRoomModal.value = true
}

async function saveRoomEdit() {
  if (!editingRoom.value) return
  try {
    const payload: UpdateRoomPayload = {
      name: editingRoom.value.name,
      mode: editingRoom.value.mode,
      max_players: editingRoom.value.max_players,
      map_id: editingRoom.value.map_id,
      status: editingRoom.value.status,
      ignore_level: editingRoom.value.ignore_level
    }
    await updateAdminRoom(editingRoom.value.id, payload)
    closeEditRoomModal()
    await loadRooms()
  } catch (error: any) {
    alert(error.response?.data?.detail || '更新房间失败')
  }
}

function closeEditRoomModal() {
  showEditRoomModal.value = false
  editingRoom.value = null
}

async function deleteRoom(roomId: number) {
  if (confirm('确定要删除这个房间吗？这将删除房间内的所有会话记录。')) {
    try {
      await deleteAdminRoom(roomId)
      await loadRooms()
    } catch (error: any) {
      alert(error.response?.data?.detail || '删除房间失败')
    }
  }
}

function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    waiting: '等待中',
    playing: '游戏中',
    ended: '已结束'
  }
  return labels[status] || status
}

function getMapName(mapId?: number): string {
  if (!mapId) return '默认地图'
  const map = maps.value.find(m => m.id === mapId)
  return map ? map.name : `地图#${mapId}`
}

function editMap(map: AdminMap) {
  editingMap.value = { ...map }
  regenerateObstacles.value = false
  showEditMapModal.value = true
}

function getSceneLabel(scene: SceneType) {
  const option = sceneOptions.find(opt => opt.value === scene)
  return option ? option.label : scene
}

async function createMap() {
  try {
    await createAdminMap(newMap.value)
    showCreateMapModal.value = false
    resetNewMap()
    await loadMaps()
  } catch (error: any) {
    alert(error.response?.data?.detail || '创建地图失败')
  }
}

async function saveMapEdit() {
  if (!editingMap.value) return
  try {
    const payload: UpdateMapPayload = {
      name: editingMap.value.name,
      description: editingMap.value.description,
      width: editingMap.value.width,
      height: editingMap.value.height,
      scene_type: editingMap.value.scene_type,
      obstacle_count: editingMap.value.obstacle_count,
      obstacle_size_factor: editingMap.value.obstacle_size_factor,
      obstacle_min_size: editingMap.value.obstacle_min_size,
      obstacle_max_size: editingMap.value.obstacle_max_size,
      regenerate_obstacles: regenerateObstacles.value
    }
    await updateAdminMap(editingMap.value.id, payload)
    closeEditMapModal()
    await loadMaps()
  } catch (error: any) {
    alert(error.response?.data?.detail || '更新地图失败')
  }
}

function closeEditMapModal() {
  showEditMapModal.value = false
  editingMap.value = null
  regenerateObstacles.value = false
}

async function deleteMap(mapId: number) {
  if (confirm('确定要删除这个地图吗？如果房间正在使用此地图，将无法删除。')) {
    try {
      await deleteAdminMap(mapId)
      await loadMaps()
    } catch (error: any) {
      alert(error.response?.data?.detail || '删除地图失败')
    }
  }
}
</script>

<style scoped>
.admin-container {
  min-height: 100vh;
  background: #1a1a2e;
  color: #fff;
  padding: 2rem;
}

.admin-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
}

.admin-header a {
  color: #fff;
  text-decoration: none;
  padding: 0.5rem 1rem;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 5px;
}

.admin-content {
  max-width: 1200px;
  margin: 0 auto;
}

.admin-tabs {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
}

.admin-tabs button {
  padding: 0.75rem 1.5rem;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}

.admin-tabs button.active {
  background: #3498db;
}

.admin-table {
  width: 100%;
  border-collapse: collapse;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 10px;
  overflow: hidden;
}

.admin-table th,
.admin-table td {
  padding: 1rem;
  text-align: left;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.admin-table th {
  background: rgba(255, 255, 255, 0.2);
}

.admin-table button {
  padding: 0.5rem 1rem;
  margin-right: 0.5rem;
  background: #3498db;
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}

.admin-table button.danger {
  background: #e74c3c;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section-header button {
  padding: 0.5rem 1rem;
  background: #2ecc71;
  color: #fff;
  border: none;
  border-radius: 5px;
  cursor: pointer;
}

.form-group textarea {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
  font-family: inherit;
}

.modal-content.wide {
  max-width: 720px;
}

.form-grid {
  display: grid;
  gap: 1rem;
}

.form-grid.two-col {
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
}

.form-group.full-width {
  grid-column: 1 / -1;
}

.checkbox-group {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  color: #ccc;
}

.modal-content input[type='range'] {
  width: 100%;
}

.stats-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 1rem;
}

.stat-card {
  background: rgba(255, 255, 255, 0.1);
  padding: 2rem;
  border-radius: 10px;
  text-align: center;
}

.stat-card h3 {
  margin-bottom: 1rem;
  color: #3498db;
}

.stat-card p {
  font-size: 2rem;
  font-weight: 600;
}

.status-badge {
  display: inline-block;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  font-size: 0.85rem;
  font-weight: 500;
}

.status-badge.waiting {
  background: #f39c12;
  color: #fff;
}

.status-badge.playing {
  background: #2ecc71;
  color: #fff;
}

.status-badge.ended {
  background: #95a5a6;
  color: #fff;
}

.form-group input[type="checkbox"] {
  width: auto;
  margin-right: 0.5rem;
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

.modal-actions button:first-child {
  background: #2ecc71;
  color: #fff;
}

.modal-actions button:last-child {
  background: #95a5a6;
  color: #fff;
}
</style>


