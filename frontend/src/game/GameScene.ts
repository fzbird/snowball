import Phaser from 'phaser'
import { Player } from './Player'
import { Snowball } from './Snowball'
import { GameManager } from './GameManager'
import { useAuthStore } from '@/stores/authStore'
import { CollisionHelper } from './CollisionHelper'
import { useGameStore } from '@/stores/gameStore'
import { getGameConfig, GameConfig } from '@/api/gameConfig'

const DEFAULT_SCENE = 'snow'
const SCENE_THEMES: Record<string, { background: number; accent: number; decoration: number; particleDensity: number }> = {
  grassland: {
    background: 0xaed581,
    accent: 0x66bb6a,
    decoration: 0x8bc34a,
    particleDensity: 0.00004
  },
  desert: {
    background: 0xe3c79a,
    accent: 0xd17a22,
    decoration: 0xc97c5d,
    particleDensity: 0.00003
  },
  snow: {
    background: 0xe0f4ff,
    accent: 0xb3d4f5,
    decoration: 0xffffff,
    particleDensity: 0.000025
  },
  city: {
    background: 0x95a5a6,
    accent: 0x546e7a,
    decoration: 0x2c3e50,
    particleDensity: 0.000035
  }
}

export class GameScene extends Phaser.Scene {
  private gameManager!: GameManager
  private players: Map<string, Player> = new Map()
  private snowballs!: Phaser.GameObjects.Group
  private obstacles!: Phaser.GameObjects.Group
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private wasdKeys!: any
  private myPlayerId!: string
  private myPlayer!: Player | null
  private authStore: any
  private gameConfig!: GameConfig
  private mapWidth = 2000
  private mapHeight = 1200
  private roomInfo!: Phaser.GameObjects.Container
  private roomNameText!: Phaser.GameObjects.Text
  private playersListText!: Phaser.GameObjects.Text
  private playersListContainer!: Phaser.GameObjects.Container
  private leaderboardContainer!: Phaser.GameObjects.Container
  private exitButton!: Phaser.GameObjects.Container
  private miniMap!: Phaser.GameObjects.Container
  private chatContainer!: Phaser.GameObjects.Container
  private chatMessagesContainer!: Phaser.GameObjects.Container
  private chatInput!: Phaser.GameObjects.DOMElement
  private chatMessages: Array<{nickname: string, message: string, time: number}> = []
  private chatScrollY: number = 0
  private chatMaxScroll: number = 0
  private chatScrollBar!: Phaser.GameObjects.Graphics
  private chatMaskGraphics!: Phaser.GameObjects.Graphics
  private roomInfoCollapsed: boolean = false
  private chatCollapsed: boolean = false
  private miniMapCollapsed: boolean = false
  private leaderboardVisible: boolean = true
  private roomData: any = null
  private sceneType: string = DEFAULT_SCENE
  private mapBackground?: Phaser.GameObjects.Graphics
  private sceneDecorLayer?: Phaser.GameObjects.Container
  private stamina = 100
  private maxStamina = 100
  private staminaRegenRate = 10
  private throwCooldown = 0
  private throwCooldownTime = 300
  private snowballStaminaCost = 20
  private roomId!: number
  private lastMoveTime = 0
  private baseSpeed = 200
  private savedState: any = null
  private saveStateDebounceTimer: number | null = null

  constructor() {
    super({ key: 'GameScene' })
    window.gameScene = this
  }

  init(data: { roomId: number }) {
    this.roomId = data.roomId
    this.gameManager = new GameManager(data.roomId)
    this.authStore = useAuthStore()
    this.myPlayerId = `${data.roomId}_${this.authStore.user?.id}`
    
    // 加载游戏配置
    this.gameConfig = getGameConfig()
    this.applyGameConfig()
    
    // 加载保存的状态
    this.savedState = this.loadGameState()
  }
  
  private applyGameConfig() {
    // 应用游戏配置
    this.mapWidth = this.gameConfig.mapWidth
    this.mapHeight = this.gameConfig.mapHeight
    this.stamina = this.gameConfig.initialStamina
    this.maxStamina = this.gameConfig.maxStamina
    this.staminaRegenRate = this.gameConfig.staminaRegenRate
    this.throwCooldownTime = this.gameConfig.snowballCooldown
    this.snowballStaminaCost = this.gameConfig.snowballStaminaCost
    this.baseSpeed = this.gameConfig.baseSpeed
  }

  async create() {
    this.applySceneTheme(this.sceneType)
    
    // 创建障碍物组（必须在创建障碍物之前）
    this.obstacles = this.add.group()
    
    // 创建雪球组
    this.snowballs = this.add.group()
    
    // 添加默认障碍物（没有地图配置时显示）
    this.createObstacles()
    
    // 添加边界
    this.createBoundaries()

    // 设置相机
    this.cameras.main.setBounds(0, 0, this.mapWidth, this.mapHeight)
    this.cameras.main.setZoom(1)
    
    // 恢复相机位置
    if (this.savedState?.camera) {
      this.cameras.main.setScroll(this.savedState.camera.x, this.savedState.camera.y)
    }

    // 创建输入控制
    this.cursors = this.input.keyboard!.createCursorKeys()
    this.wasdKeys = this.input.keyboard!.addKeys('W,S,A,D')

    // 连接WebSocket（带状态恢复）
    this.connectWithStateRestore()

    // 鼠标点击投掷雪球
    // 使用 input.topOnly = true 确保只有最顶层的交互对象接收事件
    this.input.topOnly = true
    
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, gameObjects: Phaser.GameObjects.GameObject[]) => {
      // 如果点击到了任何交互对象（UI元素），不投掷雪球
      if (gameObjects && gameObjects.length > 0) {
        return // 点击在交互对象上，不投掷雪球
      }
      
      // 额外检查是否点击在UI区域（备用检测）
      const screenX = pointer.x
      const screenY = pointer.y
      if (this.isClickOnUI(screenX, screenY)) {
        return // 点击在UI上，不投掷雪球
      }
      
      this.throwSnowball(pointer.worldX, pointer.worldY)
    })

    // 触屏支持
    this.input.addPointer(2)
    
    // 创建UI层
    this.createUI()
    
    // 恢复聊天消息
    if (this.savedState?.chatMessages && this.savedState.chatMessages.length > 0) {
      this.chatMessages = this.savedState.chatMessages
      this.time.delayedCall(200, () => {
        this.updateChatDisplay()
      })
    }
    
    // 监听窗口大小变化
    this.scale.on('resize', this.handleResize, this)
    
    // 监听页面刷新/关闭事件
    window.addEventListener('beforeunload', this.handleBeforeUnload.bind(this))
    
    // 定期保存状态（每3秒）
    this.time.addEvent({
      delay: 3000,
      callback: () => this.saveGameState(),
      loop: true
    })
    
    // 加载房间信息
    this.loadRoomInfo()
  }
  
  private async connectWithStateRestore() {
    try {
      await this.gameManager.connect()
      
      // 连接成功后，恢复玩家状态
      if (this.savedState?.myPlayer) {
        const { stamina, x, y } = this.savedState.myPlayer
        // 只发送stamina，hp由服务器管理
        this.gameManager.sendUpdateStats(0, stamina || 100)
        
        // 等待玩家创建后立即恢复位置
        // 使用更短的延迟，并多次尝试确保位置恢复
        const restorePosition = () => {
          if (x && y && this.myPlayer) {
            // 立即更新本地位置
            this.myPlayer.updatePosition(x, y, true)
            // 发送位置到服务器
            this.gameManager.sendMove(x, y)
            // 再次发送确保同步（处理网络延迟）
            this.time.delayedCall(200, () => {
              if (this.myPlayer) {
                this.gameManager.sendMove(x, y)
              }
            })
            return true
          }
          return false
        }
        
        // 立即尝试一次
        if (!restorePosition()) {
          // 如果玩家还没创建，延迟再试
          this.time.delayedCall(100, () => {
            if (!restorePosition()) {
              this.time.delayedCall(200, restorePosition)
            }
          })
        }
      } else {
        // 只发送stamina，hp由服务器管理
        this.gameManager.sendUpdateStats(0, 100)
      }
    } catch (error) {
      console.error('Failed to connect:', error)
      setTimeout(() => {
        alert('连接失败，请重试')
        window.dispatchEvent(new CustomEvent('game-connection-failed'))
      }, 100)
    }
  }
  
  private handleResize(gameSize: Phaser.Structs.Size) {
    const width = gameSize.width
    const height = gameSize.height
    const margin = 10
    const panelWidth = 180
    const mapSize = 180
    const chatWidth = 320
    const chatHeight = 180
    
    // 更新排行榜位置和按钮（右上角）
    if (this.leaderboardContainer) {
      const toggleBtn = this.leaderboardContainer.getData('toggleBtn') as Phaser.GameObjects.Rectangle
      const toggleText = this.leaderboardContainer.getData('toggleText') as Phaser.GameObjects.Text
      
      if (!this.leaderboardVisible) {
        this.leaderboardContainer.setPosition(width - 40, margin)
        if (toggleBtn) toggleBtn.setPosition(width - 40, margin)
        if (toggleText) toggleText.setPosition(width - 25, margin + 10)
      } else {
        this.leaderboardContainer.setPosition(width - panelWidth - margin, margin)
        if (toggleBtn) toggleBtn.setPosition(width - margin - 28, margin + 4)
        if (toggleText) toggleText.setPosition(width - margin - 16, margin + 14)
      }
    }
    
    // 更新小地图位置和按钮（右下角）
    if (this.miniMap) {
      const toggleBtn = this.miniMap.getData('toggleBtn') as Phaser.GameObjects.Rectangle
      const toggleText = this.miniMap.getData('toggleText') as Phaser.GameObjects.Text
      
      if (this.miniMapCollapsed) {
        this.miniMap.setPosition(width - 34, height - 30)
        if (toggleBtn) toggleBtn.setPosition(width - 40, height - 30)
        if (toggleText) toggleText.setPosition(width - 25, height - 20)
      } else {
        this.miniMap.setPosition(width - mapSize - margin, height - mapSize - margin)
        if (toggleBtn) toggleBtn.setPosition(width - margin - 22, height - mapSize - margin + 4)
        if (toggleText) toggleText.setPosition(width - margin - 13, height - mapSize - margin + 12)
      }
    }
    
    // 更新聊天窗口位置和按钮（左下角）
    if (this.chatContainer) {
      const toggleBtn = this.chatContainer.getData('toggleBtn') as Phaser.GameObjects.Rectangle
      const toggleText = this.chatContainer.getData('toggleText') as Phaser.GameObjects.Text
      
      if (this.chatCollapsed) {
        this.chatContainer.setPosition(margin, height - 30)
        if (toggleBtn) toggleBtn.setPosition(margin, height - 30)
        if (toggleText) toggleText.setPosition(margin + 12, height - 20)
      } else {
        this.chatContainer.setPosition(margin, height - chatHeight - margin)
        if (toggleBtn) toggleBtn.setPosition(margin + chatWidth - 22, height - chatHeight - margin + 4)
        if (toggleText) toggleText.setPosition(margin + chatWidth - 13, height - chatHeight - margin + 12)
        // 更新mask位置
        this.updateChatMaskPosition()
      }
    }
    
    // 更新房间信息面板按钮位置（左上角）
    if (this.roomInfo) {
      const toggleBtn = this.roomInfo.getData('toggleBtn') as Phaser.GameObjects.Rectangle
      const toggleText = this.roomInfo.getData('toggleText') as Phaser.GameObjects.Text
      const roomPanelWidth = this.roomInfo.getData('panelWidth') as number || 180
      
      if (this.roomInfoCollapsed) {
        if (toggleBtn) toggleBtn.setPosition(margin, margin)
        if (toggleText) toggleText.setPosition(margin + 12, margin + 10)
      } else {
        if (toggleBtn) toggleBtn.setPosition(margin + roomPanelWidth - 22, margin + 5)
        if (toggleText) toggleText.setPosition(margin + roomPanelWidth - 13, margin + 13)
      }
    }
  }
  
  private updateChatMaskPosition() {
    // 重新创建mask以适应新位置
    if (this.chatMessagesContainer && this.chatMaskGraphics) {
      const chatHeight = 180
      const chatWidth = 320
      const messagesAreaHeight = chatHeight - 60
      const chatContainerX = 10
      const chatContainerY = this.cameras.main.height - chatHeight - 10
      
      this.chatMaskGraphics.clear()
      this.chatMaskGraphics.fillStyle(0xffffff)
      this.chatMaskGraphics.fillRect(chatContainerX + 5, chatContainerY + 25, chatWidth - 10, messagesAreaHeight)
    }
  }
  
  private createObstacles() {
    // 创建一些雪堆作为障碍物（默认地图）
    // 如果房间有地图配置，这些会被地图配置中的障碍物替换
    const obstacles = [
      { x: 200, y: 200, size: 40 },
      { x: 400, y: 300, size: 35 },
      { x: 800, y: 400, size: 45 },
      { x: 1200, y: 500, size: 40 },
      { x: 600, y: 700, size: 50 },
      { x: 1000, y: 300, size: 35 },
      { x: 1400, y: 800, size: 40 }
    ]
    
    const fillColor = this.getThemeAccent()
    const strokeColor = this.getStrokeColor(fillColor)
    obstacles.forEach(obs => {
      const obstacle = this.add.circle(obs.x, obs.y, obs.size, fillColor, 0.85)
      obstacle.setStrokeStyle(2, strokeColor, 0.7)
      obstacle.setData('type', 'obstacle')
      obstacle.setData('radius', obs.size)
      obstacle.setData('shape', 'circle')
      // 添加物理体用于碰撞检测
      this.physics.add.existing(obstacle, true)
      this.obstacles.add(obstacle)
    })
  }
  
  private applySceneTheme(sceneType?: string) {
    if (sceneType) {
      this.sceneType = sceneType.toLowerCase()
    }
    if (!SCENE_THEMES[this.sceneType]) {
      this.sceneType = DEFAULT_SCENE
    }
    const theme = this.getCurrentTheme()
    
    if (!this.mapBackground) {
      this.mapBackground = this.add.graphics()
      this.mapBackground.setDepth(-20)
    }
    this.mapBackground.clear()
    this.mapBackground.fillStyle(theme.background, 1)
    this.mapBackground.fillRect(0, 0, this.mapWidth, this.mapHeight)
    
    if (!this.sceneDecorLayer) {
      this.sceneDecorLayer = this.add.container(0, 0)
      this.sceneDecorLayer.setDepth(-19)
    } else {
      this.sceneDecorLayer.removeAll(true)
    }
    
    const decorationCount = Math.min(
      160,
      Math.max(20, Math.floor(this.mapWidth * this.mapHeight * theme.particleDensity))
    )
    for (let i = 0; i < decorationCount; i++) {
      const size = Phaser.Math.Between(2, 8)
      const x = Phaser.Math.Between(0, this.mapWidth)
      const y = Phaser.Math.Between(0, this.mapHeight)
      const decoration = this.add.circle(x, y, size, theme.decoration, 0.2 + Math.random() * 0.2)
      decoration.setDepth(-19)
      this.sceneDecorLayer.add(decoration)
    }
  }
  
  private getCurrentTheme() {
    return SCENE_THEMES[this.sceneType] || SCENE_THEMES[DEFAULT_SCENE]
  }
  
  private getThemeAccent() {
    return this.getCurrentTheme().accent
  }
  
  private parseColor(value: string | number | undefined, fallback: number) {
    if (typeof value === 'number') {
      return value
    }
    if (typeof value === 'string' && value.length > 0) {
      const normalized = value.startsWith('#') ? value : `#${value}`
      const color = Phaser.Display.Color.HexStringToColor(normalized)
      if (color) {
        return color.color
      }
    }
    return fallback
  }
  
  private getStrokeColor(color: number) {
    const colorObj = Phaser.Display.Color.IntegerToColor(color)
    colorObj.darken(15)
    return colorObj.color
  }
  
  private createBoundaries() {
    // 创建地图边界（视觉边界）
    const borderWidth = 5
    // 上边界
    this.add.rectangle(this.mapWidth / 2, 0, this.mapWidth, borderWidth, 0x333333)
    // 下边界
    this.add.rectangle(this.mapWidth / 2, this.mapHeight, this.mapWidth, borderWidth, 0x333333)
    // 左边界
    this.add.rectangle(0, this.mapHeight / 2, borderWidth, this.mapHeight, 0x333333)
    // 右边界
    this.add.rectangle(this.mapWidth, this.mapHeight / 2, borderWidth, this.mapHeight, 0x333333)
  }
  
  private createUI() {
    this.createRoomInfoPanel()
    this.createMiniMap()
    this.createChatWindow()
  }
  
  private createRoomInfoPanel() {
    // 左上角房间信息面板（房间信息和玩家列表）
    this.roomInfo = this.add.container(10, 10)
    this.roomInfo.setScrollFactor(0)
    this.roomInfo.setDepth(1000) // 提高深度确保在最顶层
    
    const panelWidth = 180
    
    // 背景（高度会动态调整）
    const bg = this.add.rectangle(0, 0, panelWidth, 150, 0x000000, 0.75)
    bg.setOrigin(0, 0)
    bg.setStrokeStyle(1, 0xFFFFFF, 0.5)
    bg.setInteractive({ useHandCursor: false }) // 使背景可交互，阻止点击穿透
    this.roomInfo.add(bg)
    this.roomInfo.setData('bg', bg)
    this.roomInfo.setData('panelWidth', panelWidth)
    
    // 折叠/展开按钮（在面板内右上角）- 不添加到容器，直接添加到场景
    const toggleBtn = this.add.rectangle(10 + panelWidth - 22, 10 + 5, 18, 16, 0x666666, 0.8)
    toggleBtn.setOrigin(0, 0)
    toggleBtn.setScrollFactor(0)
    toggleBtn.setDepth(1001) // 比容器更高
    toggleBtn.setInteractive({ useHandCursor: true })
    toggleBtn.on('pointerdown', () => this.toggleRoomInfo())
    const toggleText = this.add.text(10 + panelWidth - 13, 10 + 13, '−', {
      fontSize: '14px',
      color: '#FFFFFF',
      fontFamily: 'Arial'
    })
    toggleText.setOrigin(0.5, 0.5)
    toggleText.setScrollFactor(0)
    toggleText.setDepth(1002)
    toggleText.setInteractive({ useHandCursor: true })
    toggleText.on('pointerdown', () => this.toggleRoomInfo())
    this.roomInfo.setData('toggleBtn', toggleBtn)
    this.roomInfo.setData('toggleText', toggleText)
    
    // 房间名称
    this.roomNameText = this.add.text(8, 8, '房间加载中...', {
      fontSize: '14px',
      color: '#FFFFFF',
      fontFamily: 'Arial',
      fontWeight: 'bold',
      wordWrap: { width: panelWidth - 40 }
    })
    this.roomNameText.setOrigin(0, 0)
    this.roomInfo.add(this.roomNameText)
    
    // 对战模式
    const modeText = this.add.text(8, 28, '模式: 加载中...', {
      fontSize: '11px',
      color: '#AAAAAA',
      fontFamily: 'Arial'
    })
    modeText.setOrigin(0, 0)
    this.roomInfo.add(modeText)
    this.roomInfo.setData('modeText', modeText)
    
    // 玩家数量
    this.playersListText = this.add.text(8, 44, '玩家: 0/10', {
      fontSize: '11px',
      color: '#AAAAAA',
      fontFamily: 'Arial'
    })
    this.playersListText.setOrigin(0, 0)
    this.roomInfo.add(this.playersListText)
    
    // 分隔线
    const divider = this.add.graphics()
    divider.lineStyle(1, 0xFFFFFF, 0.3)
    divider.lineBetween(8, 62, panelWidth - 8, 62)
    this.roomInfo.add(divider)
    
    // 玩家列表标题
    const playersTitle = this.add.text(8, 68, '在线玩家:', {
      fontSize: '11px',
      color: '#CCCCCC',
      fontFamily: 'Arial'
    })
    playersTitle.setOrigin(0, 0)
    this.roomInfo.add(playersTitle)
    
    // 玩家列表容器
    this.playersListContainer = this.add.container(8, 85)
    this.roomInfo.add(this.playersListContainer)
    
    // 退出按钮 - 直接添加到场景而不是容器，确保可点击
    const margin = 10
    const exitBtnX = margin + 8
    const exitBtnY = margin + 120
    
    const exitBg = this.add.rectangle(exitBtnX, exitBtnY, panelWidth - 16, 26, 0xE74C3C, 0.3)
    exitBg.setOrigin(0, 0)
    exitBg.setScrollFactor(0)
    exitBg.setDepth(1001)
    exitBg.setStrokeStyle(1, 0xFFFFFF, 0.5)
    exitBg.setInteractive({ useHandCursor: true })
    exitBg.on('pointerdown', () => this.handleExitRoom())
    exitBg.on('pointerover', () => exitBg.setAlpha(0.5))
    exitBg.on('pointerout', () => exitBg.setAlpha(0.3))
    
    const exitText = this.add.text(exitBtnX + (panelWidth - 16) / 2, exitBtnY + 13, '返回大厅', {
      fontSize: '12px',
      color: '#FFFFFF',
      fontFamily: 'Arial'
    })
    exitText.setOrigin(0.5, 0.5)
    exitText.setScrollFactor(0)
    exitText.setDepth(1002)
    exitText.setInteractive({ useHandCursor: true })
    exitText.on('pointerdown', () => this.handleExitRoom())
    
    // 创建一个虚拟容器来存储退出按钮的引用，用于位置更新
    this.exitButton = this.add.container(0, 0)
    this.exitButton.setData('exitBg', exitBg)
    this.exitButton.setData('exitText', exitText)
    
    // 存储需要隐藏的元素（包括背景）
    // 注意：exitBg和exitText是独立的场景元素，需要单独处理
    this.roomInfo.setData('collapsibleElements', [
      bg,
      this.roomNameText,
      modeText,
      this.playersListText,
      divider,
      playersTitle,
      this.playersListContainer
    ])
    this.roomInfo.setData('exitBg', exitBg)
    this.roomInfo.setData('exitText', exitText)
    
    // 创建右上角排行榜面板
    this.createLeaderboardPanel()
  }
  
  private createLeaderboardPanel() {
    // 右上角排行榜面板
    const screenWidth = this.cameras.main.width
    const panelWidth = 180
    const panelHeight = 200
    const margin = 10
    
    this.leaderboardContainer = this.add.container(screenWidth - panelWidth - margin, margin)
    this.leaderboardContainer.setScrollFactor(0)
    this.leaderboardContainer.setDepth(1000) // 提高深度
    
    // 背景
    const bg = this.add.rectangle(0, 0, panelWidth, panelHeight, 0x000000, 0.75)
    bg.setOrigin(0, 0)
    bg.setStrokeStyle(2, 0xFFFFFF, 0.5)
    bg.setInteractive({ useHandCursor: false }) // 使背景可交互，阻止点击穿透
    this.leaderboardContainer.add(bg)
    this.leaderboardContainer.setData('bg', bg)
    
    // 标题栏
    const titleBg = this.add.rectangle(0, 0, panelWidth, 28, 0x333333, 0.8)
    titleBg.setOrigin(0, 0)
    titleBg.setInteractive({ useHandCursor: false }) // 使标题栏可交互
    this.leaderboardContainer.add(titleBg)
    
    const title = this.add.text(10, 14, '🏆 房间排行', {
      fontSize: '13px',
      color: '#FFD700',
      fontFamily: 'Arial'
    })
    title.setOrigin(0, 0.5)
    this.leaderboardContainer.add(title)
    
    // 折叠/展开按钮 - 添加到场景而不是容器
    const btnX = screenWidth - margin - 28
    const btnY = margin + 4
    const toggleBtn = this.add.rectangle(btnX, btnY, 24, 20, 0x666666, 0.8)
    toggleBtn.setOrigin(0, 0)
    toggleBtn.setScrollFactor(0)
    toggleBtn.setDepth(1001)
    toggleBtn.setInteractive({ useHandCursor: true })
    toggleBtn.on('pointerdown', () => this.toggleLeaderboard())
    const toggleText = this.add.text(btnX + 12, btnY + 10, '−', {
      fontSize: '14px',
      color: '#FFFFFF',
      fontFamily: 'Arial'
    })
    toggleText.setOrigin(0.5, 0.5)
    toggleText.setScrollFactor(0)
    toggleText.setDepth(1002)
    toggleText.setInteractive({ useHandCursor: true })
    toggleText.on('pointerdown', () => this.toggleLeaderboard())
    this.leaderboardContainer.setData('toggleBtn', toggleBtn)
    this.leaderboardContainer.setData('toggleText', toggleText)
    
    // 排行榜内容容器
    const contentContainer = this.add.container(10, 35)
    this.leaderboardContainer.add(contentContainer)
    this.leaderboardContainer.setData('contentContainer', contentContainer)
    
    // 存储需要隐藏的元素
    this.leaderboardContainer.setData('collapsibleElements', [
      bg,
      titleBg,
      title,
      contentContainer
    ])
    
    // 默认隐藏排行榜内容
    this.leaderboardVisible = false
    this.toggleLeaderboard()
  }
  
  private toggleRoomInfo() {
    this.roomInfoCollapsed = !this.roomInfoCollapsed
    const toggleText = this.roomInfo.getData('toggleText') as Phaser.GameObjects.Text
    const toggleBtn = this.roomInfo.getData('toggleBtn') as Phaser.GameObjects.Rectangle
    const collapsibleElements = this.roomInfo.getData('collapsibleElements') as Phaser.GameObjects.GameObject[]
    const bg = this.roomInfo.getData('bg') as Phaser.GameObjects.Rectangle
    const panelWidth = this.roomInfo.getData('panelWidth') as number || 180
    const margin = 10
    
    // 获取退出按钮元素
    const exitBg = this.roomInfo.getData('exitBg') as Phaser.GameObjects.Rectangle
    const exitText = this.roomInfo.getData('exitText') as Phaser.GameObjects.Text
    
    if (toggleText) {
      toggleText.setText(this.roomInfoCollapsed ? '+' : '−')
    }
    
    if (this.roomInfoCollapsed) {
      // 折叠：隐藏所有内容，只显示按钮
      if (bg) {
        bg.setVisible(false)
      }
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(false)
          }
        })
      }
      // 隐藏退出按钮
      if (exitBg) exitBg.setVisible(false)
      if (exitText) exitText.setVisible(false)
      
      // 调整按钮位置（绝对坐标）
      if (toggleBtn) {
        toggleBtn.setPosition(margin, margin)
        toggleBtn.setSize(24, 20)
      }
      if (toggleText) {
        toggleText.setPosition(margin + 12, margin + 10)
      }
    } else {
      // 展开：显示所有内容
      if (bg) {
        bg.setVisible(true)
      }
      // 恢复按钮位置（绝对坐标）
      if (toggleBtn) {
        toggleBtn.setPosition(margin + panelWidth - 22, margin + 5)
        toggleBtn.setSize(18, 16)
      }
      if (toggleText) {
        toggleText.setPosition(margin + panelWidth - 13, margin + 13)
      }
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(true)
          }
        })
      }
      // 显示退出按钮
      if (exitBg) exitBg.setVisible(true)
      if (exitText) exitText.setVisible(true)
    }
  }
  
  private toggleLeaderboard() {
    this.leaderboardVisible = !this.leaderboardVisible
    const toggleText = this.leaderboardContainer.getData('toggleText') as Phaser.GameObjects.Text
    const toggleBtn = this.leaderboardContainer.getData('toggleBtn') as Phaser.GameObjects.Rectangle
    const collapsibleElements = this.leaderboardContainer.getData('collapsibleElements') as Phaser.GameObjects.GameObject[]
    const bg = this.leaderboardContainer.getData('bg') as Phaser.GameObjects.Rectangle
    const screenWidth = this.cameras.main.width
    const panelWidth = 180
    const margin = 10
    
    if (toggleText) {
      toggleText.setText(this.leaderboardVisible ? '−' : '+')
    }
    
    if (this.leaderboardVisible) {
      // 展开：显示所有内容
      this.leaderboardContainer.setPosition(screenWidth - panelWidth - margin, margin)
      if (bg) {
        bg.setVisible(true)
      }
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(true)
          }
        })
      }
      // 恢复按钮位置（绝对坐标）
      if (toggleBtn) {
        toggleBtn.setPosition(screenWidth - margin - 28, margin + 4)
        toggleBtn.setSize(24, 20)
      }
      if (toggleText) {
        toggleText.setPosition(screenWidth - margin - 16, margin + 14)
      }
    } else {
      // 折叠：隐藏所有内容，只显示按钮
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(false)
          }
        })
      }
      // 移动到右上角边缘
      this.leaderboardContainer.setPosition(screenWidth - 40, margin)
      if (toggleBtn) {
        toggleBtn.setPosition(screenWidth - 40, margin)
        toggleBtn.setSize(30, 20)
      }
      if (toggleText) {
        toggleText.setPosition(screenWidth - 25, margin + 10)
      }
      // 隐藏背景
      if (bg) {
        bg.setVisible(false)
      }
    }
  }
  
  private createMiniMap() {
    // 右下角小地图
    const mapSize = 180
    const margin = 10
    const screenWidth = this.cameras.main.width
    const screenHeight = this.cameras.main.height
    
    this.miniMap = this.add.container(0, 0)
    this.miniMap.setScrollFactor(0)
    this.miniMap.setDepth(1000) // 提高深度
    this.miniMap.setPosition(screenWidth - mapSize - margin, screenHeight - mapSize - margin)
    
    // 背景
    const bg = this.add.rectangle(0, 0, mapSize, mapSize, 0x000000, 0.75)
    bg.setOrigin(0, 0)
    bg.setStrokeStyle(1, 0xFFFFFF, 0.5)
    bg.setInteractive({ useHandCursor: false }) // 使背景可交互，阻止点击穿透
    this.miniMap.add(bg)
    this.miniMap.setData('bg', bg)
    this.miniMap.setData('mapSize', mapSize)
    
    // 折叠/展开按钮 - 添加到场景而不是容器
    const btnX = screenWidth - margin - 22
    const btnY = screenHeight - mapSize - margin + 4
    const toggleBtn = this.add.rectangle(btnX, btnY, 18, 16, 0x666666, 0.8)
    toggleBtn.setOrigin(0, 0)
    toggleBtn.setScrollFactor(0)
    toggleBtn.setDepth(1001)
    toggleBtn.setInteractive({ useHandCursor: true })
    toggleBtn.on('pointerdown', () => this.toggleMiniMap())
    const toggleText = this.add.text(btnX + 9, btnY + 8, '−', {
      fontSize: '14px',
      color: '#FFFFFF',
      fontFamily: 'Arial'
    })
    toggleText.setOrigin(0.5, 0.5)
    toggleText.setScrollFactor(0)
    toggleText.setDepth(1002)
    toggleText.setInteractive({ useHandCursor: true })
    toggleText.on('pointerdown', () => this.toggleMiniMap())
    this.miniMap.setData('toggleBtn', toggleBtn)
    this.miniMap.setData('toggleText', toggleText)
    
    // 地图区域（缩小的地图）
    const mapArea = this.add.rectangle(mapSize / 2, mapSize / 2, mapSize - 16, mapSize - 16, 0xE0F6FF, 0.3)
    mapArea.setOrigin(0.5, 0.5)
    this.miniMap.add(mapArea)
    
    // 视口指示器（当前窗口显示区域）
    const viewportIndicator = this.add.rectangle(0, 0, 0, 0, 0xFFFF00, 0.3)
    viewportIndicator.setStrokeStyle(1, 0xFFFF00, 0.8)
    viewportIndicator.setOrigin(0, 0)
    this.miniMap.add(viewportIndicator)
    this.miniMap.setData('viewportIndicator', viewportIndicator)
    
    // 玩家位置标记容器
    const playersMarkerContainer = this.add.container(0, 0)
    this.miniMap.add(playersMarkerContainer)
    this.miniMap.setData('playersMarkers', playersMarkerContainer)
    
    // 存储需要隐藏的元素（包括背景）
    this.miniMap.setData('collapsibleElements', [
      bg,
      mapArea,
      viewportIndicator,
      playersMarkerContainer
    ])
  }
  
  private toggleMiniMap() {
    this.miniMapCollapsed = !this.miniMapCollapsed
    const toggleText = this.miniMap.getData('toggleText') as Phaser.GameObjects.Text
    const toggleBtn = this.miniMap.getData('toggleBtn') as Phaser.GameObjects.Rectangle
    const collapsibleElements = this.miniMap.getData('collapsibleElements') as Phaser.GameObjects.GameObject[]
    const bg = this.miniMap.getData('bg') as Phaser.GameObjects.Rectangle
    const mapSize = this.miniMap.getData('mapSize') as number || 180
    const margin = 10
    const screenWidth = this.cameras.main.width
    const screenHeight = this.cameras.main.height
    
    if (toggleText) {
      toggleText.setText(this.miniMapCollapsed ? '+' : '−')
    }
    
    if (this.miniMapCollapsed) {
      // 折叠：隐藏所有内容，只显示按钮
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(false)
          }
        })
      }
      // 移动按钮到右下角边缘（绝对坐标）
      this.miniMap.setPosition(screenWidth - 34, screenHeight - 30)
      if (toggleBtn) {
        toggleBtn.setPosition(screenWidth - 40, screenHeight - 30)
        toggleBtn.setSize(30, 20)
      }
      if (toggleText) {
        toggleText.setPosition(screenWidth - 25, screenHeight - 20)
      }
      // 隐藏背景
      if (bg) {
        bg.setVisible(false)
      }
    } else {
      // 展开：显示所有内容
      this.miniMap.setPosition(screenWidth - mapSize - margin, screenHeight - mapSize - margin)
      if (bg) {
        bg.setVisible(true)
      }
      // 恢复按钮位置（绝对坐标）
      if (toggleBtn) {
        toggleBtn.setPosition(screenWidth - margin - 22, screenHeight - mapSize - margin + 4)
        toggleBtn.setSize(18, 16)
      }
      if (toggleText) {
        toggleText.setPosition(screenWidth - margin - 13, screenHeight - mapSize - margin + 12)
      }
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(true)
          }
        })
      }
    }
  }
  
  private createChatWindow() {
    // 左下角聊天窗口
    const chatWidth = 320
    const chatHeight = 180
    const margin = 10
    
    this.chatContainer = this.add.container(0, 0)
    this.chatContainer.setScrollFactor(0)
    this.chatContainer.setDepth(1000) // 提高深度
    this.chatContainer.setPosition(margin, this.cameras.main.height - chatHeight - margin)
    
    // 背景
    const bg = this.add.rectangle(0, 0, chatWidth, chatHeight, 0x000000, 0.75)
    bg.setOrigin(0, 0)
    bg.setStrokeStyle(2, 0xFFFFFF, 0.5)
    bg.setInteractive({ useHandCursor: false }) // 使背景可交互，阻止点击穿透
    this.chatContainer.add(bg)
    this.chatContainer.setData('bg', bg)
    
    // 折叠/展开按钮 - 添加到场景而不是容器
    const screenHeight = this.cameras.main.height
    const btnX = margin + chatWidth - 22
    const btnY = screenHeight - chatHeight - margin + 4
    const toggleBtn = this.add.rectangle(btnX, btnY, 18, 16, 0x666666, 0.8)
    toggleBtn.setOrigin(0, 0)
    toggleBtn.setScrollFactor(0)
    toggleBtn.setDepth(1001)
    toggleBtn.setInteractive({ useHandCursor: true })
    toggleBtn.on('pointerdown', () => this.toggleChat())
    const toggleText = this.add.text(btnX + 9, btnY + 8, '−', {
      fontSize: '14px',
      color: '#FFFFFF',
      fontFamily: 'Arial'
    })
    toggleText.setOrigin(0.5, 0.5)
    toggleText.setScrollFactor(0)
    toggleText.setDepth(1002)
    toggleText.setInteractive({ useHandCursor: true })
    toggleText.on('pointerdown', () => this.toggleChat())
    this.chatContainer.setData('toggleBtn', toggleBtn)
    this.chatContainer.setData('toggleText', toggleText)
    this.chatContainer.setData('chatWidth', chatWidth)
    this.chatContainer.setData('chatHeight', chatHeight)
    
    // 消息显示区域（带滚动支持）
    const messagesAreaHeight = chatHeight - 60  // 减去顶部按钮和底部输入框的高度
    
    // chatContainer的位置是(margin, screenHeight - chatHeight - margin)
    // 即(10, 屏幕高度 - 210)
    const chatContainerX = margin
    const chatContainerY = this.cameras.main.height - chatHeight - margin
    
    // 创建mask，坐标需要是场景的绝对坐标
    // mask区域：从chatContainer的(5, 25)开始，即场景坐标(chatContainerX + 5, chatContainerY + 25)
    const maskShape = this.add.graphics()
    maskShape.fillStyle(0xffffff)
    maskShape.fillRect(chatContainerX + 5, chatContainerY + 25, chatWidth - 10, messagesAreaHeight)
    maskShape.setVisible(false)
    maskShape.setScrollFactor(0)  // 固定在屏幕上
    
    const mask = maskShape.createGeometryMask()
    this.chatMaskGraphics = maskShape
    
    // 创建消息容器，位置相对于chatContainer
    this.chatMessagesContainer = this.add.container(5, 25)
    this.chatMessagesContainer.setScrollFactor(0)  // 确保不随相机移动
    this.chatMessagesContainer.setDepth(1000)  // 确保在背景之上
    this.chatMessagesContainer.setMask(mask)
    
    // 创建滚动条
    this.chatScrollBar = this.add.graphics()
    this.chatScrollBar.setScrollFactor(0)
    this.chatScrollBar.setDepth(1001)
    this.chatContainer.add(this.chatScrollBar)
    
    // 将消息容器添加到chatContainer（位置已在创建时设置为(5, 25)）
    this.chatContainer.add(this.chatMessagesContainer)
    
    
    // 初始化滚动变量
    this.chatScrollY = 0
    this.chatMaxScroll = 0
    
    // 添加鼠标滚轮事件监听
    this.input.on('wheel', (pointer: Phaser.Input.Pointer, gameObjects: Phaser.GameObjects.GameObject[], deltaX: number, deltaY: number, deltaZ: number) => {
      // 检查鼠标是否在聊天窗口内
      const chatX = this.chatContainer.x
      const chatY = this.chatContainer.y
      if (pointer.x >= chatX && pointer.x <= chatX + chatWidth && 
          pointer.y >= chatY && pointer.y <= chatY + chatHeight) {
        this.scrollChatMessages(deltaY > 0 ? 20 : -20)
      }
    })
    
    // 输入框背景
    const inputBg = this.add.rectangle(5, chatHeight - 35, chatWidth - 10, 30, 0x333333, 0.8)
    inputBg.setOrigin(0, 0)
    this.chatContainer.add(inputBg)
    
    // 创建DOM输入框
    const inputElement = document.createElement('input')
    inputElement.type = 'text'
    inputElement.placeholder = '输入消息...'
    inputElement.style.width = (chatWidth - 20) + 'px'
    inputElement.style.height = '25px'
    inputElement.style.padding = '2px 5px'
    inputElement.style.backgroundColor = 'rgba(255, 255, 255, 0.9)'
    inputElement.style.border = '1px solid #ccc'
    inputElement.style.borderRadius = '3px'
    inputElement.style.fontSize = '14px'
    
    inputElement.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' && inputElement.value.trim()) {
        this.sendChatMessage(inputElement.value.trim())
        inputElement.value = ''
      }
    })
    
    // 使用HTML输入框（需要确保Phaser配置了DOM支持）
    try {
      this.chatInput = this.add.dom(10, chatHeight - 32, inputElement)
      this.chatInput.setOrigin(0, 0)
      this.chatContainer.add(this.chatInput)
    } catch (error) {
      // 如果DOM不可用，使用文本输入
      const inputText = this.add.text(10, chatHeight - 30, '输入消息...', {
        fontSize: '14px',
        color: '#FFFFFF',
        fontFamily: 'Arial',
        backgroundColor: '#333333',
        padding: { x: 5, y: 2 }
      })
      inputText.setOrigin(0, 0)
      inputText.setInteractive({ useHandCursor: true })
      inputText.setAlpha(0.9)
      this.chatContainer.add(inputText)
      
      // 监听键盘输入
      let currentInput = ''
      this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
        if (event.key === 'Enter' && currentInput.trim()) {
          this.sendChatMessage(currentInput.trim())
          currentInput = ''
          inputText.setText('输入消息...')
        } else if (event.key === 'Backspace') {
          currentInput = currentInput.slice(0, -1)
          inputText.setText(currentInput || '输入消息...')
        } else if (event.key.length === 1) {
          currentInput += event.key
          inputText.setText(currentInput)
        }
      })
    }
    
    // 存储需要隐藏的元素（包括背景）
    this.chatContainer.setData('collapsibleElements', [
      bg,
      this.chatMessagesContainer,
      inputBg,
      this.chatInput
    ])
  }
  
  private toggleChat() {
    this.chatCollapsed = !this.chatCollapsed
    const toggleText = this.chatContainer.getData('toggleText') as Phaser.GameObjects.Text
    const toggleBtn = this.chatContainer.getData('toggleBtn') as Phaser.GameObjects.Rectangle
    const collapsibleElements = this.chatContainer.getData('collapsibleElements') as Phaser.GameObjects.GameObject[]
    const bg = this.chatContainer.getData('bg') as Phaser.GameObjects.Rectangle
    const chatWidth = this.chatContainer.getData('chatWidth') as number || 320
    const chatHeight = this.chatContainer.getData('chatHeight') as number || 180
    const margin = 10
    const screenHeight = this.cameras.main.height
    
    if (toggleText) {
      toggleText.setText(this.chatCollapsed ? '+' : '−')
    }
    
    if (this.chatCollapsed) {
      // 折叠：隐藏所有内容，只显示按钮
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(false)
          }
        })
      }
      // 移动按钮到左下角边缘（绝对坐标）
      this.chatContainer.setPosition(margin, screenHeight - 30)
      if (toggleBtn) {
        toggleBtn.setPosition(margin, screenHeight - 30)
        toggleBtn.setSize(24, 20)
      }
      if (toggleText) {
        toggleText.setPosition(margin + 12, screenHeight - 20)
      }
      // 隐藏背景
      if (bg) {
        bg.setVisible(false)
      }
    } else {
      // 展开：显示所有内容
      this.chatContainer.setPosition(margin, screenHeight - chatHeight - margin)
      if (bg) {
        bg.setVisible(true)
      }
      // 恢复按钮位置（绝对坐标）
      if (toggleBtn) {
        toggleBtn.setPosition(margin + chatWidth - 22, screenHeight - chatHeight - margin + 4)
        toggleBtn.setSize(18, 16)
      }
      if (toggleText) {
        toggleText.setPosition(margin + chatWidth - 13, screenHeight - chatHeight - margin + 12)
      }
      if (collapsibleElements) {
        collapsibleElements.forEach(element => {
          if (element && (element as any).setVisible) {
            (element as any).setVisible(true)
          }
        })
      }
      // 更新mask位置
      this.updateChatMaskPosition()
    }
  }
  
  private sendChatMessage(message: string) {
    if (this.gameManager && message.trim()) {
      const trimmedMessage = message.trim()
      
      // 立即显示自己发送的消息（乐观更新）
      if (this.authStore && this.authStore.user) {
        const currentUser = this.authStore.user
        const nickname = currentUser.nickname || currentUser.username || '我'
        this.addChatMessage(nickname, trimmedMessage, false)  // 不启用去重，因为这是新消息
      } else if (this.myPlayer) {
        // 如果无法从authStore获取，尝试从myPlayer获取
        this.addChatMessage(this.myPlayer.nickname || '我', trimmedMessage, false)
      } else {
        // 最后的备选方案
        this.addChatMessage('我', trimmedMessage, false)
      }
      
      // 发送到服务器
      this.gameManager.sendChatMessage(trimmedMessage)
    } else {
    }
  }
  
  private formatChatTime(timestamp: number): string {
    const now = Date.now()
    const diff = now - timestamp
    
    // 如果是刚刚发送的（5秒内），显示"刚刚"
    if (diff < 5000) {
      return '刚刚'
    }
    
    // 如果是1分钟内，显示秒数
    if (diff < 60000) {
      return `${Math.floor(diff / 1000)}秒前`
    }
    
    // 如果是1小时内，显示分钟数
    if (diff < 3600000) {
      return `${Math.floor(diff / 60000)}分钟前`
    }
    
    // 如果是今天，显示时间 HH:MM
    const msgDate = new Date(timestamp)
    const today = new Date()
    if (msgDate.getDate() === today.getDate() && 
        msgDate.getMonth() === today.getMonth() && 
        msgDate.getFullYear() === today.getFullYear()) {
      const hours = msgDate.getHours().toString().padStart(2, '0')
      const minutes = msgDate.getMinutes().toString().padStart(2, '0')
      return `${hours}:${minutes}`
    }
    
    // 如果是昨天，显示"昨天 HH:MM"
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    if (msgDate.getDate() === yesterday.getDate() && 
        msgDate.getMonth() === yesterday.getMonth() && 
        msgDate.getFullYear() === yesterday.getFullYear()) {
      const hours = msgDate.getHours().toString().padStart(2, '0')
      const minutes = msgDate.getMinutes().toString().padStart(2, '0')
      return `昨天 ${hours}:${minutes}`
    }
    
    // 其他情况显示完整日期时间 MM-DD HH:MM
    const month = (msgDate.getMonth() + 1).toString().padStart(2, '0')
    const day = msgDate.getDate().toString().padStart(2, '0')
    const hours = msgDate.getHours().toString().padStart(2, '0')
    const minutes = msgDate.getMinutes().toString().padStart(2, '0')
    return `${month}-${day} ${hours}:${minutes}`
  }

  private addChatMessage(nickname: string, message: string, skipDuplicate: boolean = false) {
    // 如果启用去重，检查是否已有相同的消息（避免重复显示）
    if (skipDuplicate && this.chatMessages.length > 0) {
      const lastMsg = this.chatMessages[this.chatMessages.length - 1]
      if (lastMsg.nickname === nickname && lastMsg.message === message) {
        // 如果最后一条消息相同，可能是重复的，跳过
        const timeDiff = Date.now() - lastMsg.time
        if (timeDiff < 1000) {  // 1秒内的相同消息视为重复
          return
        }
      }
    }
    
    const now = Date.now()
    this.chatMessages.push({ nickname, message, time: now })
    
    // 限制消息数量
    if (this.chatMessages.length > 50) {
      this.chatMessages.shift()
    }
    
    this.updateChatDisplay()
  }
  
  private updateChatDisplay() {
    if (!this.chatMessagesContainer) {
      return
    }
    
    
    // 清除旧消息
    this.chatMessagesContainer.removeAll(true)
    
    if (this.chatMessages.length === 0) {
      // 如果没有消息，显示提示
      const emptyText = this.add.text(0, 0, '暂无消息', {
        fontSize: '12px',
        color: '#888888',
        fontFamily: 'Arial'
      })
      emptyText.setOrigin(0, 0)
      emptyText.setAlpha(0.7)
      this.chatMessagesContainer.add(emptyText)
      return
    }
    
    // 从chatContainer获取实际尺寸
    const chatWidth = this.chatContainer.getData('chatWidth') as number || 320
    const chatHeight = this.chatContainer.getData('chatHeight') as number || 180
    const messagesAreaHeight = chatHeight - 60  // 可见区域高度（减去顶部按钮和底部输入框）
    const baseLineHeight = 18  // 基础行高（单行消息）
    const lineSpacing = 4  // 消息之间的间距
    const scrollBarWidth = 5
    const scrollBarMargin = 5
    const wordWrapWidth = chatWidth - 10 - scrollBarWidth - scrollBarMargin  // 文本换行宽度（留出滚动条空间）
    
    // 显示所有消息，支持滚动
    // 创建所有消息文本，计算每行的实际高度
    let currentY = 0
    const messageHeights: number[] = []
    
    this.chatMessages.forEach((msg, index) => {
      // 格式化时间
      const timeStr = this.formatChatTime(msg.time)
      
      // 创建消息容器
      const messageContainer = this.add.container(0, currentY)
      
      // 第一行：昵称和时间
      const nameTimeText = this.add.text(0, 0, `${msg.nickname}`, {
        fontSize: '12px',
        color: '#FFFFFF',
        fontFamily: 'Arial',
        fontWeight: 'bold'
      })
      nameTimeText.setOrigin(0, 0)
      messageContainer.add(nameTimeText)
      
      // 时间文本（灰色，小字，在昵称后面）
      const timeText = this.add.text(nameTimeText.width + 3, 1, `[${timeStr}]`, {
        fontSize: '10px',
        color: '#AAAAAA',
        fontFamily: 'Arial'
      })
      timeText.setOrigin(0, 0)
      messageContainer.add(timeText)
      
      // 第二行：消息内容（缩进，从昵称位置开始）
      const contentText = this.add.text(0, 15, msg.message, {
        fontSize: '12px',
        color: '#FFFFFF',
        fontFamily: 'Arial',
        wordWrap: { width: wordWrapWidth, useAdvancedWrap: true }
      })
      contentText.setOrigin(0, 0)
      messageContainer.add(contentText)
      
      // 计算消息的实际高度
      const firstLineHeight = 15
      const contentHeight = contentText.height || baseLineHeight
      const messageHeight = firstLineHeight + contentHeight + lineSpacing
      
      this.chatMessagesContainer.add(messageContainer)
      messageHeights.push(messageHeight)
      currentY += messageHeight
      
    })
    
    // 计算总高度和最大滚动距离
    const totalHeight = currentY
    this.chatMaxScroll = Math.max(0, totalHeight - messagesAreaHeight)
    
    // 如果有新消息，自动滚动到底部（最新消息）
    if (this.chatMessages.length > 0) {
      this.chatScrollY = this.chatMaxScroll
    }
    
    // 应用滚动位置
    this.applyChatScroll()
    
    // 更新滚动条
    this.updateChatScrollBar()
    
    
    // 确保容器可见
    this.chatMessagesContainer.setVisible(true)
    this.chatMessagesContainer.setActive(true)
  }
  
  private scrollChatMessages(delta: number) {
    this.chatScrollY = Math.max(0, Math.min(this.chatMaxScroll, this.chatScrollY + delta))
    this.applyChatScroll()
    this.updateChatScrollBar()
  }
  
  private applyChatScroll() {
    // 通过调整容器的y位置来实现滚动
    // 滚动时，容器向上移动（y减小），显示下方的消息
    // 容器初始位置是(5, 25)，滚动时y减小
    const newY = 25 - this.chatScrollY
    this.chatMessagesContainer.setY(newY)
  }
  
  private updateChatScrollBar() {
    if (!this.chatScrollBar || !this.chatContainer) return
    
    // 从chatContainer获取实际尺寸
    const chatWidth = this.chatContainer.getData('chatWidth') as number || 320
    const chatHeight = this.chatContainer.getData('chatHeight') as number || 180
    const messagesAreaHeight = chatHeight - 60  // 减去顶部按钮和底部输入框的高度
    const scrollBarWidth = 5
    const scrollBarX = chatWidth - scrollBarWidth - 5  // 距离右边缘5px，确保在窗口内
    
    this.chatScrollBar.clear()
    
    // 如果不需要滚动，不显示滚动条
    if (this.chatMaxScroll <= 0) {
      return
    }
    
    // 计算滚动条高度和位置
    const totalContentHeight = this.chatMaxScroll + messagesAreaHeight
    const scrollBarHeight = Math.max(15, (messagesAreaHeight / totalContentHeight) * messagesAreaHeight)
    
    // 确保滚动条Y位置在有效范围内
    const maxScrollBarY = 25 + messagesAreaHeight - scrollBarHeight
    const scrollBarY = Math.max(25, Math.min(maxScrollBarY, 25 + (this.chatScrollY / this.chatMaxScroll) * (messagesAreaHeight - scrollBarHeight)))
    
    // 绘制滚动条背景轨道（确保在窗口内）
    this.chatScrollBar.fillStyle(0x333333, 0.3)
    this.chatScrollBar.fillRoundedRect(scrollBarX, 25, scrollBarWidth, messagesAreaHeight, 2)
    
    // 绘制滚动条滑块（确保在窗口内）
    this.chatScrollBar.fillStyle(0xFFFFFF, 0.6)
    this.chatScrollBar.fillRoundedRect(scrollBarX, scrollBarY, scrollBarWidth, scrollBarHeight, 2)
    
  }
  
  private async loadRoomInfo() {
    try {
      const { getRoom } = await import('@/api/rooms')
      this.roomData = await getRoom(this.roomId)
      this.updateRoomInfo()
      
      // 如果房间有地图ID，加载地图配置
      if (this.roomData?.map_id) {
        await this.loadMapConfig(this.roomData.map_id)
      }
    } catch (error) {
      console.error('Failed to load room info:', error)
      // 即使加载失败也显示基本信息
      this.roomNameText.setText(`房间 #${this.roomId}`)
    }
  }
  
  private async loadMapConfig(mapId: number) {
    try {
      const { getMap } = await import('@/api/maps')
      const mapConfig = await getMap(mapId)
      
      // 更新地图尺寸与场景
      this.mapWidth = mapConfig.width
      this.mapHeight = mapConfig.height
      this.sceneType = (mapConfig.scene_type || this.sceneType || DEFAULT_SCENE).toLowerCase()
      
      // 重新设置相机边界和场景
      this.cameras.main.setBounds(0, 0, this.mapWidth, this.mapHeight)
      this.applySceneTheme(this.sceneType)
      
      // 如果有障碍物配置，重新创建障碍物
      if (mapConfig.obstacles && mapConfig.obstacles.length > 0) {
        // 清除现有障碍物
        this.obstacles.clear(true, true)
        
        // 创建新障碍物
        for (const obs of mapConfig.obstacles) {
          await this.spawnObstacleFromConfig(obs)
        }
      }
    } catch (error) {
      console.error('Failed to load map config:', error)
    }
  }

  private async spawnObstacleFromConfig(obs: any) {
    if (!this.obstacles) {
      return
    }
    if (obs.type === 'image') {
      await this.createImageObstacle(obs)
      return
    }
    
    const alpha = obs.alpha !== undefined ? obs.alpha : 0.9
    const baseColor = this.parseColor(obs.color, this.getThemeAccent())
    const strokeColor = this.getStrokeColor(baseColor)
    
    if (obs.type === 'rectangle') {
      const width = obs.width || obs.size || 80
      const height = obs.height || obs.size || width
      const obstacle = this.add.rectangle(obs.x, obs.y, width, height, baseColor, alpha)
      obstacle.setStrokeStyle(2, strokeColor, alpha * 0.8)
      obstacle.setData('type', 'obstacle')
      obstacle.setData('width', width)
      obstacle.setData('height', height)
      obstacle.setData('shape', 'rectangle')
      this.physics.add.existing(obstacle, true)
      this.obstacles.add(obstacle)
      return
    }
    
    const size = obs.size || obs.width || 40
    const obstacle = this.add.circle(obs.x, obs.y, size, baseColor, alpha)
    obstacle.setStrokeStyle(2, strokeColor, alpha * 0.8)
    obstacle.setData('type', 'obstacle')
    obstacle.setData('radius', size)
    obstacle.setData('shape', 'circle')
    this.physics.add.existing(obstacle, true)
    this.obstacles.add(obstacle)
  }
  
  /**
   * 创建图片障碍物
   */
  private async createImageObstacle(obs: any) {
    try {
      const imageUrl = obs.image_url || obs.imageUrl || obs.url
      if (!imageUrl) {
        return
      }
      
      // 加载图片
      const key = `obstacle_${obs.x}_${obs.y}_${Date.now()}`
      this.load.image(key, imageUrl)
      
      await new Promise<void>((resolve, reject) => {
        this.load.once('filecomplete-image-' + key, () => {
          resolve()
        })
        this.load.once('loaderror', () => {
          reject(new Error(`Failed to load image: ${imageUrl}`))
        })
        this.load.start()
      })
      
      const width = obs.width || obs.collision_width || 80
      const height = obs.height || obs.collision_height || 80
      const scaleX = obs.scale_x || (width / 100) // 假设原始图片约100px
      const scaleY = obs.scale_y || (height / 100)
      
      const obstacle = this.add.image(obs.x, obs.y, key)
      obstacle.setScale(scaleX, scaleY)
      obstacle.setOrigin(0.5, 0.5)
      obstacle.setAlpha(obs.alpha ?? 1)
      if (obs.color) {
        obstacle.setTint(this.parseColor(obs.color, 0xffffff))
      }
      
      // 设置碰撞数据
      obstacle.setData('type', 'obstacle')
      obstacle.setData('shape', 'image')
      obstacle.setData('width', width)
      obstacle.setData('height', height)
      obstacle.setData('collisionWidth', obs.collision_width || width)
      obstacle.setData('collisionHeight', obs.collision_height || height)
      obstacle.setData('usePixelCollision', obs.use_pixel_collision || false)
      
      this.physics.add.existing(obstacle, true)
      this.obstacles.add(obstacle)
    } catch (error) {
      console.error('Failed to create image obstacle:', error)
      // 如果图片加载失败，创建一个占位矩形
      const width = obs.width || obs.collision_width || 80
      const height = obs.height || obs.collision_height || 80
      const obstacle = this.add.rectangle(obs.x, obs.y, width, height, 0x888888, 0.9)
      obstacle.setStrokeStyle(3, 0xCCCCCC)
      obstacle.setData('type', 'obstacle')
      obstacle.setData('width', width)
      obstacle.setData('height', height)
      obstacle.setData('shape', 'rectangle')
      this.physics.add.existing(obstacle, true)
      this.obstacles.add(obstacle)
    }
  }
  
  private updateRoomInfo() {
    if (this.roomData) {
      this.roomNameText.setText(this.roomData.name)
      
      // 更新模式文本
      const modeTextObj = this.roomInfo.getData('modeText') as Phaser.GameObjects.Text
      if (modeTextObj) {
        const modeStr = this.roomData.mode === 'free_for_all' ? '混战模式' : '编队对战'
        modeTextObj.setText(`模式: ${modeStr}`)
      }
    } else {
      this.roomNameText.setText(`房间 #${this.roomId}`)
    }
    
    const playerCount = this.players.size
    const maxPlayers = this.roomData?.max_players || 10
    this.playersListText.setText(`玩家: ${playerCount}/${maxPlayers}`)
    
    // 更新玩家列表
    this.updatePlayersList()
    
    // 更新排行榜
    this.updateLeaderboard()
  }
  
  private updatePlayersList() {
    if (!this.playersListContainer) return
    
    this.playersListContainer.removeAll(true)
    
    let y = 0
    this.players.forEach((player, playerId) => {
      const isMe = playerId === this.myPlayerId
      const name = isMe ? `${player.nickname} (我)` : player.nickname
      const color = isMe ? '#FFFF00' : '#CCCCCC'
      
      const playerText = this.add.text(0, y, `${name} (Lv.${player.level})`, {
        fontSize: '11px',
        color: color,
        fontFamily: 'Arial'
      })
      playerText.setOrigin(0, 0)
      this.playersListContainer.add(playerText)
      y += 16
    })
    
    // 动态调整面板高度
    this.adjustRoomInfoPanelHeight()
  }
  
  private adjustRoomInfoPanelHeight() {
    if (!this.roomInfo) return
    
    const bg = this.roomInfo.getData('bg') as Phaser.GameObjects.Rectangle
    const panelWidth = this.roomInfo.getData('panelWidth') as number || 180
    
    // 计算玩家列表高度
    const playerCount = this.players.size
    const playersListHeight = Math.max(playerCount * 16, 16) // 至少显示一行
    
    // 计算总高度：标题区(85) + 玩家列表 + 退出按钮区(35) + 边距(10)
    const totalHeight = 85 + playersListHeight + 35 + 10
    
    // 更新背景高度
    if (bg) {
      bg.setSize(panelWidth, totalHeight)
    }
    
    // 更新退出按钮位置（绝对坐标）
    const margin = 10
    const exitBg = this.roomInfo.getData('exitBg') as Phaser.GameObjects.Rectangle
    const exitText = this.roomInfo.getData('exitText') as Phaser.GameObjects.Text
    const exitBtnY = margin + 85 + playersListHeight + 5
    
    if (exitBg) {
      exitBg.setPosition(margin + 8, exitBtnY)
    }
    if (exitText) {
      exitText.setPosition(margin + 8 + (panelWidth - 16) / 2, exitBtnY + 13)
    }
  }
  
  private updateLeaderboard() {
    if (!this.leaderboardContainer) return
    
    // 获取内容容器
    const contentContainer = this.leaderboardContainer.getData('contentContainer') as Phaser.GameObjects.Container
    if (!contentContainer) return
    
    contentContainer.removeAll(true)
    
    if (this.players.size === 0) return
    
    const playersData: Array<{
      nickname: string
      kills: number
      deaths: number
      level: number
      teamColor: string
    }> = []
    
    this.players.forEach(player => {
      const data = (player as any).playerData || {}
      playersData.push({
        nickname: player.nickname,
        kills: data.kills || 0,
        deaths: data.deaths || 0,
        level: player.level || 1,
        teamColor: player.teamColor || '#FFFFFF'
      })
    })
    
    if (playersData.length === 0) {
      return
    }
    
    const isTeamMode = this.roomData?.mode === 'team_battle'
    const teamStats = new Map<string, { label: string, color: string, kills: number, deaths: number }>()
    
    playersData.forEach(player => {
      const key = (player.teamColor || '#FFFFFF').toLowerCase()
      if (!teamStats.has(key)) {
        teamStats.set(key, {
          label: this.getTeamLabel(player.teamColor, isTeamMode),
          color: player.teamColor || '#FFFFFF',
          kills: 0,
          deaths: 0
        })
      }
      const bucket = teamStats.get(key)!
      bucket.kills += player.kills
      bucket.deaths += player.deaths
    })
    
    let currentY = 0
    
    if (teamStats.size > 0) {
      currentY = this.renderLeaderboardSectionTitle(contentContainer, '队伍击杀对比', currentY)
      const sortedTeams = Array.from(teamStats.values()).sort((a, b) => b.kills - a.kills)
      sortedTeams.forEach(bucket => {
        const text = this.add.text(0, currentY, `${bucket.label}: ${bucket.kills}K / ${bucket.deaths}D`, {
          fontSize: '11px',
          color: bucket.color || '#FFFFFF',
          fontFamily: 'Arial'
        })
        text.setOrigin(0, 0)
        contentContainer.add(text)
        currentY += 16
      })
      currentY += 8
    }
    
    currentY = this.renderLeaderboardSectionTitle(contentContainer, '最高击杀 TOP5', currentY)
    currentY = this.renderLeaderboardList(contentContainer, playersData, currentY, 'kills')
    
    currentY = this.renderLeaderboardSectionTitle(contentContainer, '最高死亡 TOP5', currentY)
    this.renderLeaderboardList(contentContainer, playersData, currentY, 'deaths')
  }

  private renderLeaderboardSectionTitle(
    container: Phaser.GameObjects.Container,
    title: string,
    startY: number
  ): number {
    const text = this.add.text(0, startY, title, {
      fontSize: '12px',
      color: '#FFD700',
      fontFamily: 'Arial',
      fontStyle: 'bold'
    })
    text.setOrigin(0, 0)
    container.add(text)
    return startY + 18
  }

  private renderLeaderboardList(
    container: Phaser.GameObjects.Container,
    stats: Array<{nickname: string, kills: number, deaths: number, level: number}>,
    startY: number,
    type: 'kills' | 'deaths'
  ): number {
    const sorted = [...stats].sort((a, b) => {
      if (type === 'kills') {
        if (b.kills !== a.kills) return b.kills - a.kills
        return a.deaths - b.deaths
      }
      if (b.deaths !== a.deaths) return b.deaths - a.deaths
      return b.kills - a.kills
    }).slice(0, 5)
    
    let currentY = startY
    if (sorted.length === 0) {
      const text = this.add.text(0, currentY, '暂无数据', {
        fontSize: '11px',
        color: '#CCCCCC',
        fontFamily: 'Arial'
      })
      text.setOrigin(0, 0)
      container.add(text)
      return currentY + 16
    }
    
    sorted.forEach((data, index) => {
      const rankText = `${index + 1}. ${data.nickname} (Lv.${data.level}) ${data.kills}K/${data.deaths}D`
      const text = this.add.text(0, currentY, rankText, {
        fontSize: '11px',
        color: '#CCCCCC',
        fontFamily: 'Arial'
      })
      text.setOrigin(0, 0)
      container.add(text)
      currentY += 16
    })
    
    return currentY + 4
  }

  private getTeamLabel(teamColor: string | undefined, isTeamMode: boolean): string {
    const normalized = (teamColor || '').toLowerCase()
    if (normalized.includes('ff0000')) {
      return isTeamMode ? '红队' : '红帽'
    }
    if (normalized.includes('0000ff')) {
      return isTeamMode ? '蓝队' : '蓝帽'
    }
    if (normalized.includes('00ff00')) {
      return '绿帽'
    }
    if (normalized.includes('ffff00')) {
      return '黄帽'
    }
    if (normalized.includes('ff00ff')) {
      return '紫帽'
    }
    if (normalized.includes('00ffff')) {
      return '青帽'
    }
    return isTeamMode ? '未知队伍' : '彩帽'
  }
  
  private updateMiniMap() {
    if (!this.miniMap || !this.myPlayer) return
    
    const mapSize = this.miniMap.getData('mapSize') as number || 180
    const scaleX = (mapSize - 16) / this.mapWidth
    const scaleY = (mapSize - 16) / this.mapHeight
    
    // 更新视口指示器
    const viewportIndicator = this.miniMap.getData('viewportIndicator') as Phaser.GameObjects.Rectangle
    if (viewportIndicator) {
      const camera = this.cameras.main
      const viewportX = (camera.scrollX * scaleX) + 8
      const viewportY = (camera.scrollY * scaleY) + 8
      const viewportWidth = (camera.width * scaleX)
      const viewportHeight = (camera.height * scaleY)
      
      viewportIndicator.setPosition(viewportX, viewportY)
      viewportIndicator.setSize(viewportWidth, viewportHeight)
    }
    
    // 更新玩家位置标记
    const playersMarkers = this.miniMap.getData('playersMarkers') as Phaser.GameObjects.Container
    if (playersMarkers) {
      playersMarkers.removeAll(true)
      
      this.players.forEach((player, playerId) => {
        const isMe = playerId === this.myPlayerId
        const x = (player.x * scaleX) + 8
        const y = (player.y * scaleY) + 8
        const color = isMe ? 0xFFFF00 : 0x00FF00
        const size = isMe ? 4 : 3
        
        const marker = this.add.circle(x, y, size, color, 0.9)
        marker.setStrokeStyle(1, color, 1)
        playersMarkers.add(marker)
      })
    }
  }
  
  private async handleExitRoom() {
    if (confirm('确定要退出房间吗？')) {
      try {
        const { leaveRoom } = await import('@/api/rooms')
        await leaveRoom(this.roomId)
        
        if (this.gameManager) {
          this.gameManager.sendLeaveRoom()
        }
        
        // 退出房间时清除保存的状态
        this.clearSavedState()
        
        this.gameManager.disconnect()
        window.dispatchEvent(new CustomEvent('game-exit-room'))
      } catch (error) {
        console.error('Failed to leave room:', error)
        alert('退出房间失败，请重试')
      }
    }
  }

  update() {
    if (!this.game || !this.game.loop) {
      return
    }
    const delta = this.game.loop.delta

    // 更新投掷冷却
    if (this.throwCooldown > 0) {
      this.throwCooldown -= delta
    }

    // 本地计算精力恢复（预测），服务器通过 state_sync 校正
    // 这样确保流畅的用户体验，同时服务器仍然是权威来源
    if (this.myPlayer && !this.myPlayer.isDead) {
      // 精力恢复
      if (this.stamina < this.maxStamina) {
        const staminaRegen = this.staminaRegenRate * delta / 1000
        this.stamina = Math.min(this.maxStamina, this.stamina + staminaRegen)
        this.myPlayer.stamina = this.stamina
        this.myPlayer.updateStamina(this.stamina)
      }
      
      // 血量恢复（如果配置了回血）
      if (this.gameConfig.hpRegenRate > 0 && this.myPlayer.hp < this.myPlayer.maxHp) {
        const hpRegen = this.gameConfig.hpRegenRate * delta / 1000
        const newHp = Math.min(this.myPlayer.maxHp, this.myPlayer.hp + hpRegen)
        this.myPlayer.hp = newHp
        this.myPlayer.updateHp(newHp)
      }
    }

    // 处理玩家移动
    if (this.myPlayer) {
      this.handleMovement(delta)
    }

    // 更新雪球动画（碰撞检测完全由服务器处理）
    this.snowballs.children.entries.forEach((snowball: any) => {
      if (snowball.update) {
        snowball.update()
        // 碰撞检测由服务器处理，客户端只负责显示动画
      }
    })

    // 更新所有远程玩家的平滑移动
    this.players.forEach((player, playerId) => {
      if (playerId !== this.myPlayerId) {
        player.updateSmoothMovement()
      }
    })
    
    // 更新相机跟随
    if (this.myPlayer) {
      this.cameras.main.startFollow(this.myPlayer, true, 0.1, 0.1)
    }
    
    // 更新小地图
    this.updateMiniMap()
  }

  private handleMovement(delta: number) {
    if (!this.myPlayer) return

    const speed = 200
    let dx = 0
    let dy = 0

    // 键盘控制
    if (this.cursors.left.isDown || this.wasdKeys.A.isDown) {
      dx -= speed
    }
    if (this.cursors.right.isDown || this.wasdKeys.D.isDown) {
      dx += speed
    }
    if (this.cursors.up.isDown || this.wasdKeys.W.isDown) {
      dy -= speed
    }
    if (this.cursors.down.isDown || this.wasdKeys.S.isDown) {
      dy += speed
    }

    // 触屏控制
    const pointers = this.input.activePointer
    if (pointers.isDown) {
      const worldX = this.cameras.main.getWorldPoint(pointers.x, pointers.y).x
      const worldY = this.cameras.main.getWorldPoint(pointers.x, pointers.y).y
      const angle = Phaser.Math.Angle.Between(
        this.myPlayer.x,
        this.myPlayer.y,
        worldX,
        worldY
      )
      dx += Math.cos(angle) * speed
      dy += Math.sin(angle) * speed
    }

    // 如果玩家死亡，不能移动
    if (this.myPlayer.isDead) {
      return
    }
    
    if (dx !== 0 || dy !== 0) {
      let newX = Phaser.Math.Clamp(
        this.myPlayer.x + dx * (delta / 1000),
        20,
        this.mapWidth - 20
      )
      let newY = Phaser.Math.Clamp(
        this.myPlayer.y + dy * (delta / 1000),
        20,
        this.mapHeight - 20
      )

      // 检查与障碍物的碰撞
      const collisionResult = this.checkObstacleCollision(this.myPlayer.x, this.myPlayer.y, newX, newY, 18)
      if (collisionResult.collided) {
        // 如果碰撞，尝试只移动X或Y方向
        let testX = this.myPlayer.x
        let testY = this.myPlayer.y
        let canMove = false
        
        // 尝试只移动X方向
        if (!collisionResult.blockX && dx !== 0) {
          testX = this.myPlayer.x + dx * (delta / 1000)
          testX = Phaser.Math.Clamp(testX, 20, this.mapWidth - 20)
          const xCheck = this.checkObstacleCollision(this.myPlayer.x, this.myPlayer.y, testX, this.myPlayer.y, 18)
          if (!xCheck.collided) {
            newX = testX
            newY = this.myPlayer.y
            canMove = true
          }
        }
        
        // 如果X方向不行，尝试Y方向
        if (!canMove && !collisionResult.blockY && dy !== 0) {
          testY = this.myPlayer.y + dy * (delta / 1000)
          testY = Phaser.Math.Clamp(testY, 20, this.mapHeight - 20)
          const yCheck = this.checkObstacleCollision(this.myPlayer.x, this.myPlayer.y, this.myPlayer.x, testY, 18)
          if (!yCheck.collided) {
            newX = this.myPlayer.x
            newY = testY
            canMove = true
          }
        }
        
        // 如果两个方向都不能移动，不移动
        if (!canMove) {
          return
        }
      }

      this.myPlayer.updatePosition(newX, newY, true)  // 标记为本地玩家
      // 提高发送频率，每30ms发送一次，减少延迟，提高同步性
      if (!this.lastMoveTime || Date.now() - this.lastMoveTime > 30) {
        this.gameManager.sendMove(newX, newY)
        this.lastMoveTime = Date.now()
      }
    }
  }
  
  private checkObstacleCollision(
    oldX: number,
    oldY: number,
    newX: number,
    newY: number,
    playerRadius: number
  ): { collided: boolean; blockX: boolean; blockY: boolean; safeX: number; safeY: number } {
    const result = { collided: false, blockX: false, blockY: false, safeX: newX, safeY: newY }
    
    if (!this.obstacles || !this.obstacles.children) {
      return result
    }
    
    // 使用getChildren()获取障碍物列表
    const obstacles = this.obstacles.getChildren()
    
    for (let i = 0; i < obstacles.length; i++) {
      const obstacle = obstacles[i] as any
      if (!obstacle || !obstacle.active) continue
      
      // 使用统一的碰撞检测方法
      const collided = CollisionHelper.checkCircleObstacleCollision(
        newX,
        newY,
        playerRadius,
        obstacle
      )
      
      if (collided) {
        result.collided = true
        
        // 获取障碍物属性
        const shape = obstacle.getData('shape') || 'circle'
        
        if (shape === 'circle') {
          const obsRadius = obstacle.getData('radius') || 40
          // 计算从障碍物中心到玩家的方向
          const dx = newX - obstacle.x
          const dy = newY - obstacle.y
          const dist = Math.sqrt(dx * dx + dy * dy)
          
          if (dist > 0) {
            // 计算安全位置（刚好在碰撞边界外）
            const safeDist = obsRadius + playerRadius + 1
            result.safeX = obstacle.x + (dx / dist) * safeDist
            result.safeY = obstacle.y + (dy / dist) * safeDist
          }
        } else {
          // 矩形障碍物
          const obsWidth = obstacle.getData('width') || 80
          const obsHeight = obstacle.getData('height') || 80
          const left = obstacle.x - obsWidth / 2
          const right = obstacle.x + obsWidth / 2
          const top = obstacle.y - obsHeight / 2
          const bottom = obstacle.y + obsHeight / 2
          
          // 找到最近的边并推出
          const distLeft = Math.abs(newX - left)
          const distRight = Math.abs(newX - right)
          const distTop = Math.abs(newY - top)
          const distBottom = Math.abs(newY - bottom)
          
          const minDistX = Math.min(distLeft, distRight)
          const minDistY = Math.min(distTop, distBottom)
          
          if (minDistX < minDistY) {
            // 从X方向推出
            if (distLeft < distRight) {
              result.safeX = left - playerRadius - 1
            } else {
              result.safeX = right + playerRadius + 1
            }
            result.safeY = newY
            result.blockX = true
          } else {
            // 从Y方向推出
            if (distTop < distBottom) {
              result.safeY = top - playerRadius - 1
            } else {
              result.safeY = bottom + playerRadius + 1
            }
            result.safeX = newX
            result.blockY = true
          }
        }
        
        // 判断主要被阻挡的方向
        const moveDx = Math.abs(newX - oldX)
        const moveDy = Math.abs(newY - oldY)
        if (moveDx > moveDy) {
          result.blockX = true
        } else if (moveDy > moveDx) {
          result.blockY = true
        } else {
          result.blockX = true
          result.blockY = true
        }
        
        // 找到第一个碰撞就返回
        break
      }
    }
    
    return result
  }

  private throwSnowball(targetX: number, targetY: number) {
    if (!this.myPlayer || this.myPlayer.isDead || this.throwCooldown > 0) {
      return
    }
    
    // 始终以 GameScene 维护的 stamina 为准（该值会被服务器同步校正）
    const currentStamina = this.stamina
    if (currentStamina < this.snowballStaminaCost) {
      return
    }

    // 更新stamina（同时更新本地和玩家对象）
    const newStamina = currentStamina - this.snowballStaminaCost
    this.stamina = newStamina
    this.myPlayer.stamina = newStamina
    this.myPlayer.updateStamina(newStamina)
    this.throwCooldown = this.throwCooldownTime

    const snowball = new Snowball(
      this,
      this.myPlayer.x,
      this.myPlayer.y,
      targetX,
      targetY,
      this.gameConfig.snowballSpeed,
      true,
      this.gameConfig.snowballLifespan
    )

    this.snowballs.add(snowball)
    this.gameManager.sendThrowSnowball(targetX, targetY)
    // 只发送stamina更新，不发送hp（避免发送错误的hp值导致死亡）
    // hp只在被击中时由服务器更新
    
    // 碰撞检测在update()中每帧进行，不需要延迟检查
  }

  // 碰撞检测已移至服务器端处理，客户端不再进行碰撞检测
  // 服务器会追踪每个雪球的位置并检测碰撞，然后广播 player_hit 事件

  handleGameMessage(message: any) {
    switch (message.type) {
      case 'room_state':
        this.updatePlayers(message.players)
        break
      case 'player_joined':
        this.addPlayer(message.player_id, message.player_data)
        break
      case 'player_left':
        this.removePlayer(message.player_id)
        break
      case 'player_disconnected':
        // 玩家暂时断开连接（可能是刷新页面），不移除玩家
        // 只是标记为断开状态，等待重连或真正离开
        this.handlePlayerDisconnected(message.player_id)
        break
      case 'player_eliminated':
        this.handlePlayerEliminated(message)
        break
      case 'player_respawned':
        this.handlePlayerRespawned(message)
        break
      case 'player_move':
        this.updatePlayerPosition(message.player_id, message.x, message.y)
        break
      case 'snowball_thrown':
        this.addRemoteSnowball(message)
        break
      case 'player_hit':
        this.handlePlayerHit(message)
        break
      case 'chat_message':
        // 接收服务器广播的消息，启用去重避免重复显示
        this.addChatMessage(message.nickname || '未知', message.message || '', true)
        break
      case 'hp_regeneration':
      case 'hp_sync':
        // 兼容旧消息类型
        this.handleStateSync(message)
        break
      case 'state_sync':
        // 处理完整状态同步
        this.handleStateSync(message)
        break
    }
  }
  
  private handleStateSync(message: any) {
    const players = message.players || []
    
    for (const playerUpdate of players) {
      const playerId = playerUpdate.player_id
      const player = this.players.get(playerId)
      const isLocal = playerId === this.myPlayerId
      
      if (player && !player.isDead) {
        // 服务器同步血量（服务器是权威的，会校正客户端预测值）
        if (playerUpdate.hp !== undefined) {
          player.updateHp(playerUpdate.hp)
        }
        
        // 服务器同步精力（服务器是权威的，会校正客户端预测值）
        if (playerUpdate.stamina !== undefined) {
          player.updateStamina(playerUpdate.stamina)
          // 如果是本地玩家，同步本地精力值
          if (isLocal) {
            this.stamina = playerUpdate.stamina
          }
        }
        
        // 同步远程玩家位置（本地玩家位置由本地控制）
        if (!isLocal && playerUpdate.x !== undefined && playerUpdate.y !== undefined) {
          player.updatePosition(playerUpdate.x, playerUpdate.y, false)
        }
      }
    }
  }

  private updatePlayers(playersData: Record<string, any>) {
    Object.keys(playersData).forEach(playerId => {
      if (!this.players.has(playerId)) {
        this.addPlayer(playerId, playersData[playerId])
      } else {
        const player = this.players.get(playerId)!
        const data = playersData[playerId]
        const isLocal = playerId === this.myPlayerId
        
        // 玩家在 room_state 中出现，说明已连接，恢复透明度
        if (!isLocal && player.alpha < 1 && !player.isDead) {
          player.setAlpha(1)
        }
        
        // 处理死亡状态同步
        const serverIsDead = data.is_dead === true
        if (serverIsDead && !player.isDead) {
          // 服务器标记为死亡，本地触发死亡
          player.isDead = true
          player.hp = 0
          player.handleDeath()
          if (data.respawn_time) {
            player.startRespawnCountdown(data.respawn_time, isLocal)
            if (isLocal) {
              const currentTimeSec = Date.now() / 1000
              const waitTimeMs = Math.max(0, (data.respawn_time - currentTimeSec) * 1000)
              const myId = playerId
              // 服务器会主动复活，客户端作为备用
              setTimeout(() => {
                const currentPlayer = this.players.get(myId)
                if (this.gameManager && currentPlayer && currentPlayer.isDead) {
                  this.gameManager.sendRespawn()
                }
              }, waitTimeMs + 2000)
            }
          }
        } else if (!serverIsDead && player.isDead) {
          // 服务器标记为存活，本地触发复活
          player.handleRespawn(data.x, data.y)
          player.angle = 0
          player.rotation = 0
          player.hp = data.hp || this.gameConfig.initialHp
          player.stamina = data.stamina || this.gameConfig.initialStamina
          player.isDead = false
          player.updateHp(player.hp)
          player.updateStamina(player.stamina)
          // 更新房间信息和排行榜
          this.updateRoomInfo()
          this.updateLeaderboard()
        }
        
        // 如果玩家已死亡，跳过位置和状态更新
        if (player.isDead) {
          player.playerData = data
          return
        }
        
        // 获取服务器的hp值（服务器是权威的）
        let serverHp = data.hp
        // 只有当服务器没有提供hp值时，才使用默认值
        if (serverHp === undefined || serverHp === null) {
          serverHp = player.hp > 0 ? player.hp : 100
        }
        // 如果服务器hp为0但is_dead不为true，可能是数据延迟，保持使用服务器值
        
        let serverStamina = data.stamina
        if (serverStamina === undefined || serverStamina === null) {
          serverStamina = player.stamina > 0 ? player.stamina : 100
        }
        
        if (isLocal) {
          // 本地玩家：如果有保存的位置，优先使用保存的位置
          if (this.savedState?.myPlayer) {
            const savedX = this.savedState.myPlayer.x
            const savedY = this.savedState.myPlayer.y
            if (savedX && savedY) {
              // 使用保存的位置，并发送到服务器
              player.updatePosition(savedX, savedY, true)
              this.gameManager.sendMove(savedX, savedY)
            }
          }
        } else {
          // 远程玩家：始终使用服务器位置，确保同步
          player.updatePosition(data.x, data.y, false)
        }
        
        // 所有玩家都从服务器同步血量和精力
        player.updateHp(serverHp)
        player.updateStamina(serverStamina)
        
        // 更新玩家数据（包括kills和deaths）
        player.playerData = data
      }
    })
  }

  private addPlayer(playerId: string, data: any) {
    if (this.players.has(playerId)) return

    const isLocal = playerId === this.myPlayerId
    
    // 计算出生位置
    let spawnX = data.x
    let spawnY = data.y
    const hasServerPosition = this.isValidCoordinate(spawnX) && this.isValidCoordinate(spawnY)
    
    if (isLocal) {
      // 本地玩家：如果有保存的状态，优先使用保存的位置
      if (this.savedState?.myPlayer) {
        const savedX = this.savedState.myPlayer.x
        const savedY = this.savedState.myPlayer.y
        // 验证保存的位置是否有效（在地图范围内）
        if (this.isValidCoordinate(savedX) && this.isValidCoordinate(savedY) &&
            savedX < this.mapWidth && savedY < this.mapHeight) {
          spawnX = savedX
          spawnY = savedY
        }
      }
      
      if (!hasServerPosition && (!this.isValidCoordinate(spawnX) || !this.isValidCoordinate(spawnY))) {
        const spawnPosition = this.getTeamSpawnPosition(data.team_color)
        spawnX = spawnPosition.x
        spawnY = spawnPosition.y
      } else if (hasServerPosition) {
        spawnX = data.x
        spawnY = data.y
      }
    } else {
      if (!hasServerPosition) {
        const fallback = this.getTeamSpawnPosition(data.team_color)
        spawnX = fallback.x
        spawnY = fallback.y
      } else {
        spawnX = data.x
        spawnY = data.y
      }
    }

    const player = new Player(this, spawnX, spawnY, playerId, data)
    this.players.set(playerId, player)

    // 所有玩家都使用服务器传来的血量和精力（服务器是权威的）
    const serverHp = data.hp !== undefined ? data.hp : 100
    const serverStamina = data.stamina !== undefined ? data.stamina : 100
    player.updateHp(serverHp)
    player.updateStamina(serverStamina)
    
    if (isLocal) {
      this.myPlayer = player
      // 标记为本地玩家
      player.updatePosition(spawnX, spawnY, true)
      // 同步本地精力值
      this.stamina = serverStamina
    } else {
      // 远程玩家：使用服务器位置
      player.updatePosition(spawnX, spawnY, false)
    }
    
    // 检查玩家是否已死亡（从服务器数据）
    if (data.is_dead === true) {
      player.isDead = true
      player.hp = 0
      player.handleDeath()
      if (data.respawn_time) {
        const isLocal = playerId === this.myPlayerId
        player.startRespawnCountdown(data.respawn_time, isLocal)
        if (isLocal) {
          const currentTimeSec = Date.now() / 1000
          const waitTimeMs = Math.max(0, (data.respawn_time - currentTimeSec) * 1000)
          if (waitTimeMs > 0) {
            const myId = playerId
            // 服务器会主动复活，客户端作为备用
            setTimeout(() => {
              const currentPlayer = this.players.get(myId)
              if (this.gameManager && currentPlayer && currentPlayer.isDead) {
                this.gameManager.sendRespawn()
              }
            }, waitTimeMs + 2000)
          }
        }
      }
    }
    
    // 更新房间信息
    this.updateRoomInfo()
  }
  
  private getTeamSpawnPosition(teamColor: string): { x: number, y: number } {
    // 根据队伍颜色确定出生区域，确保不与障碍物重叠
    const margin = 150  // 距离边缘的距离
    const spawnAreaSize = 200  // 出生区域大小
    const PLAYER_RADIUS = 18  // 玩家碰撞半径
    const maxAttempts = 100  // 最大尝试次数
    
    // 找到同队玩家的位置，计算聚集区中心
    const teammates: { x: number, y: number }[] = []
    this.players.forEach((player) => {
      if (player.teamColor === teamColor) {
        teammates.push({ x: player.x, y: player.y })
      }
    })
    
    // 如果没有队友，根据颜色选择出生区域
    const colorLower = (teamColor || '').toLowerCase()
    let baseX: number, baseY: number
    
    if (teammates.length > 0) {
      // 如果有队友，在队友附近随机出生
      const avgX = teammates.reduce((sum, p) => sum + p.x, 0) / teammates.length
      const avgY = teammates.reduce((sum, p) => sum + p.y, 0) / teammates.length
      baseX = avgX
      baseY = avgY
    } else {
      // 根据颜色选择出生区域
      if (colorLower.includes('ff0000') || colorLower.includes('red')) {
        // 红队：左上角
        baseX = margin + spawnAreaSize / 2
        baseY = margin + spawnAreaSize / 2
      } else if (colorLower.includes('0000ff') || colorLower.includes('blue')) {
        // 蓝队：右下角
        baseX = this.mapWidth - margin - spawnAreaSize / 2
        baseY = this.mapHeight - margin - spawnAreaSize / 2
      } else if (colorLower.includes('00ff00') || colorLower.includes('green')) {
        // 绿队：右上角
        baseX = this.mapWidth - margin - spawnAreaSize / 2
        baseY = margin + spawnAreaSize / 2
      } else if (colorLower.includes('ffff00') || colorLower.includes('yellow')) {
        // 黄队：左下角
        baseX = margin + spawnAreaSize / 2
        baseY = this.mapHeight - margin - spawnAreaSize / 2
      } else {
        // 其他：地图中心随机
        baseX = this.mapWidth / 2
        baseY = this.mapHeight / 2
      }
    }
    
    // 尝试生成不与障碍物重叠的位置
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      // 在基础位置附近随机偏移
      const offsetX = Phaser.Math.Between(-spawnAreaSize / 2, spawnAreaSize / 2)
      const offsetY = Phaser.Math.Between(-spawnAreaSize / 2, spawnAreaSize / 2)
      
      const x = Phaser.Math.Clamp(baseX + offsetX, margin, this.mapWidth - margin)
      const y = Phaser.Math.Clamp(baseY + offsetY, margin, this.mapHeight - margin)
      
      // 检查是否与障碍物碰撞
      if (this.obstacles && this.obstacles.children) {
        const obstacles = this.obstacles.getChildren()
        let collided = false
        
        for (let i = 0; i < obstacles.length; i++) {
          const obstacle = obstacles[i] as any
          if (!obstacle || !obstacle.active) continue
          
          if (CollisionHelper.checkCircleObstacleCollision(x, y, PLAYER_RADIUS, obstacle)) {
            collided = true
            break
          }
        }
        
        if (!collided) {
          return { x, y }
        }
      } else {
        // 如果没有障碍物，直接返回
        return { x, y }
      }
    }
    
    // 如果所有尝试都失败，返回地图中心（作为最后的安全位置）
    console.warn('Failed to find obstacle-free spawn position after', maxAttempts, 'attempts')
    return {
      x: this.mapWidth / 2,
      y: this.mapHeight / 2
    }
  }

  private isValidCoordinate(value: any): boolean {
    return typeof value === 'number' && !Number.isNaN(value) && value > 0
  }

  private removePlayer(playerId: string) {
    const player = this.players.get(playerId)
    if (player) {
      player.destroy()
      this.players.delete(playerId)
    }
    
    // 更新房间信息
    this.updateRoomInfo()
  }
  
  private handlePlayerDisconnected(playerId: string) {
    // 玩家暂时断开连接，可能是刷新页面
    // 不移除玩家，只是让玩家变得半透明
    const player = this.players.get(playerId)
    if (player && playerId !== this.myPlayerId) {
      player.setAlpha(0.5)
    }
  }

  private updatePlayerPosition(playerId: string, x: number, y: number) {
    const player = this.players.get(playerId)
    if (player && playerId !== this.myPlayerId) {
      // 远程玩家使用平滑插值移动
      player.updatePosition(x, y, false)
    }
  }

  private addRemoteSnowball(message: any) {
    // 如果是自己投掷的雪球，不重复创建（已经在throwSnowball中创建了）
    if (message.player_id === this.myPlayerId) {
      return
    }
    
    // 远程雪球标记为非本地，不进行碰撞检测（由服务器处理）
    const snowball = new Snowball(
      this,
      message.start_x,
      message.start_y,
      message.target_x,
      message.target_y,
      this.gameConfig.snowballSpeed,
      false, // isLocal = false
      this.gameConfig.snowballLifespan
    )
    this.snowballs.add(snowball)
  }

  private handlePlayerHit(message: any) {
    const targetId = message.target_id
    const targetHp = message.target_hp
    const player = this.players.get(targetId)
    
    if (!player) return
    
    // 只有未死亡的玩家才处理伤害（服务器端的伤害是权威的）
    if (!player.isDead) {
      player.updateHp(targetHp)
      
      // 如果是自己被击中，保存状态
      if (targetId === this.myPlayerId) {
        this.saveGameStateDebounced()
      }
    }
    
    // 销毁附近的雪球（视觉效果）
    // 找到攻击者发射的、距离目标最近的雪球并销毁
    if (player) {
      let closestSnowball: Snowball | null = null
      let closestDistance = Infinity
      
      this.snowballs.children.entries.forEach((snowball: any) => {
        if (!snowball.active) return
        
        const dist = Phaser.Math.Distance.Between(
          snowball.x, snowball.y,
          player.x, player.y
        )
        
        if (dist < closestDistance && dist < 100) {
          closestDistance = dist
          closestSnowball = snowball
        }
      })
      
      if (closestSnowball) {
        (closestSnowball as Snowball).destroy()
      }
    }
  }
  
  private handlePlayerEliminated(message: any) {
    const eliminatedId = message.eliminated_id
    const killerId = message.killer_id
    const eliminatedNickname = message.eliminated_nickname || '未知'
    const respawnTime = message.respawn_time
    
    const player = this.players.get(eliminatedId)
    if (player) {
      // 设置死亡状态并触发死亡动画
      player.isDead = true
      player.hp = 0
      player.handleDeath()
      
      // 开始复活倒计时
      if (respawnTime) {
        const isLocal = eliminatedId === this.myPlayerId
        player.startRespawnCountdown(respawnTime, isLocal)
        
        if (isLocal) {
          // 计算等待时间
          const currentTimeSec = Date.now() / 1000
          const waitTimeMs = Math.max(0, (respawnTime - currentTimeSec) * 1000)
          const waitTimeSec = Math.ceil(waitTimeMs / 1000)
          
          this.addSystemMessage(`你已倒地，${waitTimeSec}秒后将在随机位置复活`)
          
          // 服务器会主动复活玩家，客户端发送请求作为备用
          // 延迟2秒后发送，给服务器主动复活的机会
          const myId = eliminatedId
          setTimeout(() => {
            const currentPlayer = this.players.get(myId)
            if (this.gameManager && currentPlayer && currentPlayer.isDead) {
              // 如果服务器还没复活，客户端发送请求
              this.gameManager.sendRespawn()
            }
          }, waitTimeMs + 2000) // 额外等待2秒
        }
      }
    }
    
    // 如果是自己击杀了别人，显示击杀提示
    if (killerId === this.myPlayerId) {
      this.addSystemMessage(`成功击败 ${eliminatedNickname}！`)
    }
    
    // 更新房间信息和排行榜
    this.updateRoomInfo()
    this.updateLeaderboard()
  }
  
  private handlePlayerRespawned(message: any) {
    const playerId = message.player_id
    const x = message.x
    const y = message.y
    const hp = message.hp || this.gameConfig.initialHp
    const stamina = message.stamina || this.gameConfig.initialStamina
    
    const player = this.players.get(playerId)
    if (player) {
      // 调用复活方法（会恢复站立状态、清除计时器等）
      player.handleRespawn(x, y)
      
      // 确保角度归零（双重保障）
      player.angle = 0
      player.rotation = 0
      
      if (playerId === this.myPlayerId) {
        // 本地玩家复活
        this.myPlayer = player
        player.isLocalPlayer = true
        this.throwCooldown = 0
        this.lastMoveTime = 0
        
        // 设置状态
        player.maxHp = this.gameConfig.maxHp
        player.maxStamina = this.gameConfig.maxStamina
        player.hp = this.gameConfig.initialHp
        player.stamina = this.gameConfig.initialStamina
        player.isDead = false
        player.justRespawned = true
        
        // 2秒后清除刚复活标记
        setTimeout(() => {
          if (player) player.justRespawned = false
        }, 2000)
        
        // 同步本地状态
        this.stamina = this.gameConfig.initialStamina
        this.maxStamina = this.gameConfig.maxStamina
        
        // 更新UI和位置
        player.updateHp(this.gameConfig.initialHp)
        player.updateStamina(this.gameConfig.initialStamina)
        player.updatePosition(x, y, true)
        
        // 通知服务器
        this.gameManager.sendMove(x, y)
        this.gameManager.sendUpdateStats(0, this.gameConfig.initialStamina)
        
        this.addSystemMessage('已复活！')
      } else {
        // 远程玩家复活
        player.isLocalPlayer = false
        player.isDead = false
        player.angle = 0
        player.rotation = 0
        player.hp = hp
        player.stamina = stamina
        player.updateHp(hp)
        player.updateStamina(stamina)
        player.updatePosition(x, y, false)
      }
    }
    
    // 更新房间信息和排行榜
    this.updateRoomInfo()
    this.updateLeaderboard()
  }
  
  private addSystemMessage(message: string) {
    // 添加系统消息到聊天窗口
    this.addChatMessage('系统', message, false)
  }
  
  /**
   * 检查点击是否在UI元素上
   * @param screenX 屏幕X坐标
   * @param screenY 屏幕Y坐标
   * @returns 是否点击在UI上
   */
  private isClickOnUI(screenX: number, screenY: number): boolean {
    const screenWidth = this.cameras.main.width
    const screenHeight = this.cameras.main.height
    
    // 检查左上角房间信息面板
    if (this.roomInfo && this.roomInfo.visible) {
      const bg = this.roomInfo.getData('bg') as Phaser.GameObjects.Rectangle
      if (bg && bg.visible) {
        const bounds = new Phaser.Geom.Rectangle(
          this.roomInfo.x,
          this.roomInfo.y,
          bg.width,
          bg.height
        )
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      } else if (this.roomInfoCollapsed) {
        // 折叠状态下，检查按钮区域
        const bounds = new Phaser.Geom.Rectangle(10, 10, 30, 25)
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      }
    }
    
    // 检查右上角排行榜面板
    if (this.leaderboardContainer && this.leaderboardContainer.visible) {
      const bg = this.leaderboardContainer.getData('bg') as Phaser.GameObjects.Rectangle
      if (bg && bg.visible) {
        const bounds = new Phaser.Geom.Rectangle(
          this.leaderboardContainer.x,
          this.leaderboardContainer.y,
          bg.width,
          bg.height
        )
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      } else if (!this.leaderboardVisible) {
        // 折叠状态下，检查按钮区域（右上角）
        const bounds = new Phaser.Geom.Rectangle(screenWidth - 40, 10, 30, 25)
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      }
    }
    
    // 检查右下角小地图面板
    if (this.miniMap && this.miniMap.visible) {
      const bg = this.miniMap.getData('bg') as Phaser.GameObjects.Rectangle
      if (bg && bg.visible) {
        const bounds = new Phaser.Geom.Rectangle(
          this.miniMap.x,
          this.miniMap.y,
          bg.width,
          bg.height
        )
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      } else if (this.miniMapCollapsed) {
        // 折叠状态下，检查按钮区域（右下角）
        const bounds = new Phaser.Geom.Rectangle(screenWidth - 40, screenHeight - 35, 30, 25)
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      }
    }
    
    // 检查左下角聊天窗口面板
    if (this.chatContainer && this.chatContainer.visible) {
      const bg = this.chatContainer.getData('bg') as Phaser.GameObjects.Rectangle
      if (bg && bg.visible) {
        const bounds = new Phaser.Geom.Rectangle(
          this.chatContainer.x,
          this.chatContainer.y,
          bg.width,
          bg.height
        )
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      } else if (this.chatCollapsed) {
        // 折叠状态下，检查按钮区域（左下角）
        const bounds = new Phaser.Geom.Rectangle(10, screenHeight - 35, 30, 25)
        if (Phaser.Geom.Rectangle.Contains(bounds, screenX, screenY)) {
          return true
        }
      }
    }
    
    return false
  }
  
  // 防抖保存状态（避免频繁保存）
  private saveGameStateDebounced() {
    if (this.saveStateDebounceTimer) {
      clearTimeout(this.saveStateDebounceTimer)
    }
    this.saveStateDebounceTimer = window.setTimeout(() => {
      this.saveGameState()
      this.saveStateDebounceTimer = null
    }, 500)
  }

  shutdown() {
    // 保存状态
    this.saveGameState()
    
    // 移除事件监听
    window.removeEventListener('beforeunload', this.handleBeforeUnload.bind(this))
    
    if (this.gameManager) {
      this.gameManager.disconnect()
    }
    window.gameScene = undefined
  }
  
  private handleBeforeUnload(_event: BeforeUnloadEvent) {
    // 页面刷新/关闭前保存状态
    this.saveGameState()
  }
  
  private getStorageKey(): string {
    return `snowball_game_state_${this.roomId}_${this.authStore?.user?.id || 'guest'}`
  }
  
  private saveGameState() {
    try {
      const state = {
        timestamp: Date.now(),
        roomId: this.roomId,
        myPlayerId: this.myPlayerId,
        // 保存聊天消息（最近50条）
        chatMessages: this.chatMessages.slice(-50).map(msg => ({
          nickname: msg.nickname,
          message: msg.message,
          time: msg.time
        })),
        // 保存我的玩家状态
        myPlayer: this.myPlayer ? {
          x: this.myPlayer.x,
          y: this.myPlayer.y,
          hp: this.myPlayer.hp,
          maxHp: this.myPlayer.maxHp,
          stamina: this.myPlayer.stamina,
          maxStamina: this.myPlayer.maxStamina,
          level: this.myPlayer.level,
          teamColor: this.myPlayer.teamColor
        } : null,
        // 保存相机位置
        camera: {
          x: this.cameras.main.scrollX,
          y: this.cameras.main.scrollY
        },
        // 保存精力值
        stamina: this.stamina,
        maxStamina: this.maxStamina
      }
      
      localStorage.setItem(this.getStorageKey(), JSON.stringify(state))
    } catch (error) {
      console.error('Failed to save game state:', error)
    }
  }
  
  private loadGameState(): any {
    try {
      const key = this.getStorageKey()
      const saved = localStorage.getItem(key)
      
      if (!saved) {
        return null
      }
      
      const state = JSON.parse(saved)
      
      // 检查状态是否过期（超过30分钟）
      const now = Date.now()
      const stateAge = now - (state.timestamp || 0)
      if (stateAge > 30 * 60 * 1000) {
        localStorage.removeItem(key)
        return null
      }
      
      // 检查房间ID是否匹配
      if (state.roomId !== this.roomId) {
        localStorage.removeItem(key)
        return null
      }
      
      
      return state
    } catch (error) {
      console.error('Failed to load game state:', error)
      return null
    }
  }
  
  // 清除保存的状态（退出房间时调用）
  public clearSavedState() {
    try {
      localStorage.removeItem(this.getStorageKey())
    } catch (error) {
      console.error('Failed to clear game state:', error)
    }
  }
}

