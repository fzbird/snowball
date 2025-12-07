import Phaser from 'phaser'

export class Player extends Phaser.GameObjects.Container {
  public playerId: string
  public nickname: string
  public hp: number
  public maxHp: number
  public stamina: number
  public maxStamina: number
  public teamColor: string
  public level: number
  public playerData: any = {}  // 保存完整的玩家数据，用于排行榜等
  
  // 用于平滑移动插值
  private targetX: number = 0
  private targetY: number = 0
  public isLocalPlayer: boolean = false  // 改为public，允许GameScene设置
  
  private bodyBottom: Phaser.GameObjects.Arc
  private bodyTop: Phaser.GameObjects.Arc
  private hat: Phaser.GameObjects.Container
  private scarf: Phaser.GameObjects.Container
  private leftEye: Phaser.GameObjects.Arc
  private rightEye: Phaser.GameObjects.Arc
  private nose: Phaser.GameObjects.Graphics
  private mouth: Phaser.GameObjects.Graphics
  private blushLeft: Phaser.GameObjects.Arc
  private blushRight: Phaser.GameObjects.Arc
  private leftArm: Phaser.GameObjects.Container
  private rightArm: Phaser.GameObjects.Container
  private leftSnowball: Phaser.GameObjects.Arc | null = null
  private rightSnowball: Phaser.GameObjects.Arc | null = null
  private heartButtons: Phaser.GameObjects.Graphics[]
  private hpBar: Phaser.GameObjects.Graphics
  private staminaBar: Phaser.GameObjects.Graphics
  private nameText: Phaser.GameObjects.Text
  public isDead: boolean = false
  public justRespawned: boolean = false  // 刚复活标记，防止被旧数据覆盖
  private respawnTimer: Phaser.Time.TimerEvent | null = null
  private respawnText: Phaser.GameObjects.Text | null = null
  private deathOverlay: Phaser.GameObjects.Graphics | null = null
  private deathFadeTimer: Phaser.Time.TimerEvent | null = null  // 死亡消失延迟计时器

  private readonly SNOWBALL_STAMINA_COST = 20

  constructor(scene: Phaser.Scene, x: number, y: number, playerId: string, data: any) {
    super(scene, x, y)
    
    this.playerId = playerId
    this.nickname = data.nickname || 'Player'
    // maxHp和maxStamina固定为100，不随当前值变化
    this.maxHp = 100
    this.maxStamina = 100
    this.hp = data.hp || 100
    this.stamina = data.stamina || 100
    this.teamColor = data.team_color || '#00AAFF'
    this.level = data.level || 1
    this.playerData = data  // 保存完整数据
    
    // 初始化目标位置
    this.targetX = x
    this.targetY = y
    this.isLocalPlayer = false  // 默认是远程玩家，在addPlayer时会设置

    const teamColorNum = Phaser.Display.Color.HexStringToColor(this.teamColor || '#00AAFF').color

    // 创建雪人下半身（大圆，略带蓝色调）
    this.bodyBottom = scene.add.circle(0, 14, 22, 0xF0F8FF)
    this.bodyBottom.setStrokeStyle(2, 0xDDEEFF)
    this.add(this.bodyBottom)

    // 创建雪人上半身（小圆，位置上移增加脖子长度）
    this.bodyTop = scene.add.circle(0, -14, 16, 0xF0F8FF)
    this.bodyTop.setStrokeStyle(2, 0xDDEEFF)
    this.add(this.bodyTop)

    // 创建围巾（位置调整到两个身体之间）
    this.scarf = this.createScarf(scene, teamColorNum)
    this.add(this.scarf)

    // 创建毛线帽（更大更圆，位置向上）
    this.hat = this.createWoolHat(scene, teamColorNum)
    this.add(this.hat)

    // 创建眼睛（黑色圆点）- 位置上移
    this.leftEye = scene.add.circle(-5, -18, 2.5, 0x000000)
    this.add(this.leftEye)
    this.rightEye = scene.add.circle(5, -18, 2.5, 0x000000)
    this.add(this.rightEye)

    // 眼睛高光
    const leftEyeHighlight = scene.add.circle(-4, -19, 1, 0xFFFFFF)
    this.add(leftEyeHighlight)
    const rightEyeHighlight = scene.add.circle(6, -19, 1, 0xFFFFFF)
    this.add(rightEyeHighlight)

    // 创建胡萝卜鼻子 - 位置上移
    this.nose = scene.add.graphics()
    this.nose.fillStyle(0xFF6600, 1)
    this.nose.beginPath()
    this.nose.moveTo(10, -14)     // 鼻子尖
    this.nose.lineTo(0, -12)      // 上角
    this.nose.lineTo(0, -10)      // 下角
    this.nose.closePath()
    this.nose.fillPath()
    // 鼻子高光
    this.nose.fillStyle(0xFF9933, 1)
    this.nose.fillTriangle(8, -13, 2, -11.5, 2, -11)
    this.add(this.nose)

    // 创建微笑嘴巴 - 位置上移
    this.mouth = scene.add.graphics()
    this.mouth.lineStyle(2, 0x333333)
    this.mouth.beginPath()
    this.mouth.arc(0, -8, 5, 0.3, Math.PI - 0.3, false)
    this.mouth.strokePath()
    this.add(this.mouth)

    // 创建腮红 - 位置上移
    this.blushLeft = scene.add.circle(-10, -12, 4, 0xFFAAAA, 0.5)
    this.add(this.blushLeft)
    this.blushRight = scene.add.circle(10, -12, 4, 0xFFAAAA, 0.5)
    this.add(this.blushRight)

    // 创建手臂（简单的树枝样式，可以托雪球）
    this.leftArm = this.createArm(scene, true)
    this.add(this.leftArm)
    this.rightArm = this.createArm(scene, false)
    this.add(this.rightArm)

    // 创建手上的雪球
    this.updateHandSnowballs()

    // 创建红心扣子
    this.heartButtons = []
    this.createHeartButtons(scene)

    // 创建血量条
    this.hpBar = scene.add.graphics()
    this.updateHpBar()
    this.add(this.hpBar)

    // 创建精力条
    this.staminaBar = scene.add.graphics()
    this.updateStaminaBar()
    this.add(this.staminaBar)

    // 创建昵称文本
    const displayName = `${this.nickname} (Lv.${this.level})`
    this.nameText = scene.add.text(0, -58, displayName, {
      fontSize: '12px',
      fontFamily: 'Arial',
      color: '#FFFFFF',
      stroke: '#000000',
      strokeThickness: 3,
      fontWeight: 'bold'
    })
    this.nameText.setOrigin(0.5)
    this.add(this.nameText)

    scene.add.existing(this)
  }

  private createWoolHat(scene: Phaser.Scene, color: number): Phaser.GameObjects.Container {
    const hat = scene.add.container(0, -32)  // 位置向上移
    
    // 帽子主体（更矮的毛线帽）
    const hatBody = scene.add.graphics()
    
    // 帽子底部白色毛边
    hatBody.fillStyle(0xFFFFFF, 1)
    hatBody.fillRoundedRect(-18, 6, 36, 6, 3)
    hatBody.lineStyle(1, 0xEEEEEE, 0.5)
    hatBody.strokeRoundedRect(-18, 6, 36, 6, 3)
    
    // 帽子主体（圆顶，条纹效果）- 进一步降低高度
    // 只保留2条条纹，高度更小
    const stripeHeight = 3
    for (let i = 0; i < 2; i++) {
      const stripeColor = i % 2 === 0 ? color : 0xFFFFFF
      const yPos = 4 - i * stripeHeight
      const width = 32 - i * 2
      hatBody.fillStyle(stripeColor, 1)
      hatBody.fillRoundedRect(-width / 2, yPos, width, stripeHeight + 1, 2)
    }
    
    // 帽子顶部圆顶（更小）
    hatBody.fillStyle(color, 1)
    hatBody.fillCircle(0, -2, 10)
    
    // 帽子顶部白色条纹
    hatBody.fillStyle(0xFFFFFF, 1)
    hatBody.fillRoundedRect(-7, -3, 14, 2, 1)
    
    hat.add(hatBody)
    
    // 帽子顶部毛球（更小）
    const pomPom = scene.add.circle(0, -8, 5, color)
    pomPom.setStrokeStyle(1, 0xFFFFFF, 0.6)
    hat.add(pomPom)
    
    // 毛球上的小点（毛绒效果）
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2
      const px = Math.cos(angle) * 2.5
      const py = -8 + Math.sin(angle) * 2.5
      const dot = scene.add.circle(px, py, 1, 0xFFFFFF, 0.7)
      hat.add(dot)
    }
    // 中心点
    const centerDot = scene.add.circle(0, -8, 1, 0xFFFFFF, 0.8)
    hat.add(centerDot)
    
    return hat
  }

  private createScarf(scene: Phaser.Scene, color: number): Phaser.GameObjects.Container {
    const scarf = scene.add.container(0, -2)  // 位置上移到脖子处
    
    // 围巾主体（环绕脖子，更宽）
    const scarfBody = scene.add.graphics()
    scarfBody.fillStyle(color, 1)
    // 围巾环绕部分
    scarfBody.fillRoundedRect(-18, -2, 36, 12, 4)
    scarf.add(scarfBody)
    
    // 围巾条纹
    const stripeGraphics = scene.add.graphics()
    stripeGraphics.fillStyle(0xFFFFFF, 0.3)
    stripeGraphics.fillRect(-16, 0, 32, 2)
    stripeGraphics.fillRect(-16, 5, 32, 2)
    scarf.add(stripeGraphics)
    
    // 围巾垂下的部分（左侧）
    const scarfTail = scene.add.graphics()
    scarfTail.fillStyle(color, 1)
    scarfTail.fillRoundedRect(-20, 8, 10, 20, 3)
    // 围巾末端流苏
    for (let i = 0; i < 4; i++) {
      scarfTail.fillRect(-19 + i * 3, 28, 2, 6)
    }
    scarf.add(scarfTail)
    
    // 围巾垂下部分的条纹
    const tailStripe = scene.add.graphics()
    tailStripe.fillStyle(0xFFFFFF, 0.3)
    tailStripe.fillRect(-18, 12, 8, 2)
    tailStripe.fillRect(-18, 18, 8, 2)
    tailStripe.fillRect(-18, 24, 8, 2)
    scarf.add(tailStripe)
    
    return scarf
  }

  private createArm(scene: Phaser.Scene, isLeft: boolean): Phaser.GameObjects.Container {
    const arm = scene.add.container(isLeft ? -22 : 22, 10)
    const direction = isLeft ? -1 : 1
    
    // 手臂（树枝样式，更短）
    const armGraphics = scene.add.graphics()
    armGraphics.lineStyle(3, 0x8B4513, 1)
    armGraphics.beginPath()
    armGraphics.moveTo(0, 0)
    armGraphics.lineTo(direction * 8, -4)  // 缩短手臂长度
    armGraphics.strokePath()
    
    // 手指分叉（更短）
    armGraphics.lineStyle(2, 0x8B4513, 1)
    armGraphics.beginPath()
    armGraphics.moveTo(direction * 7, -3)
    armGraphics.lineTo(direction * 10, -7)  // 缩短手指长度
    armGraphics.strokePath()
    
    armGraphics.beginPath()
    armGraphics.moveTo(direction * 8, -4)
    armGraphics.lineTo(direction * 11, -3)  // 缩短手指长度
    armGraphics.strokePath()
    
    arm.add(armGraphics)
    
    return arm
  }

  private createHeartButtons(scene: Phaser.Scene) {
    // 创建两个红心扣子 - 位置调整到下半身
    const positions = [{ x: 0, y: 10 }, { x: 0, y: 22 }]
    
    positions.forEach(pos => {
      const heart = scene.add.graphics()
      heart.fillStyle(0xFF4444, 1)
      
      // 绘制心形
      const size = 4
      const hx = pos.x
      const hy = pos.y
      
      // 心形由两个圆和一个三角形组成
      heart.fillCircle(hx - size/2, hy - size/3, size/2)
      heart.fillCircle(hx + size/2, hy - size/3, size/2)
      heart.fillTriangle(
        hx - size, hy - size/3,
        hx + size, hy - size/3,
        hx, hy + size
      )
      
      this.heartButtons.push(heart)
      this.add(heart)
    })
  }

  private updateHandSnowballs() {
    const scene = this.scene
    const snowballCount = Math.floor(this.stamina / this.SNOWBALL_STAMINA_COST)
    
    // 左手雪球（位置调整，因为手臂变短了）
    if (snowballCount >= 1) {
      if (!this.leftSnowball) {
        this.leftSnowball = scene.add.circle(-32, 2, 5, 0xFFFFFF)
        this.leftSnowball.setStrokeStyle(1, 0xDDDDDD)
        this.add(this.leftSnowball)
      }
      this.leftSnowball.setVisible(true)
    } else {
      if (this.leftSnowball) {
        this.leftSnowball.setVisible(false)
      }
    }
    
    // 右手雪球（位置调整，因为手臂变短了）
    if (snowballCount >= 2) {
      if (!this.rightSnowball) {
        this.rightSnowball = scene.add.circle(32, 2, 5, 0xFFFFFF)
        this.rightSnowball.setStrokeStyle(1, 0xDDDDDD)
        this.add(this.rightSnowball)
      }
      this.rightSnowball.setVisible(true)
    } else {
      if (this.rightSnowball) {
        this.rightSnowball.setVisible(false)
      }
    }
  }

  updatePosition(x: number, y: number, isLocal: boolean = false) {
    this.isLocalPlayer = isLocal
    if (isLocal) {
      // 本地玩家直接设置位置，不需要插值
      this.setPosition(x, y)
      this.targetX = x
      this.targetY = y
    } else {
      // 远程玩家使用目标位置进行平滑插值
      // 如果距离很远，直接设置位置（可能是复活或传送）
      const dx = x - this.x
      const dy = y - this.y
      const distance = Math.sqrt(dx * dx + dy * dy)
      if (distance > 100) {
        // 距离太远，直接设置位置（避免平滑移动造成延迟）
        this.setPosition(x, y)
      }
      this.targetX = x
      this.targetY = y
    }
  }
  
  // 平滑移动到目标位置（每帧调用）
  updateSmoothMovement() {
    if (this.isLocalPlayer || this.isDead) {
      return
    }
    
    const currentX = this.x
    const currentY = this.y
    const dx = this.targetX - currentX
    const dy = this.targetY - currentY
    const distance = Math.sqrt(dx * dx + dy * dy)
    
    // 如果距离很小，直接设置位置
    if (distance < 1) {
      this.setPosition(this.targetX, this.targetY)
      return
    }
    
    // 使用插值平滑移动（每帧移动剩余距离的30%）
    const lerpFactor = 0.3
    const newX = currentX + dx * lerpFactor
    const newY = currentY + dy * lerpFactor
    
    this.setPosition(newX, newY)
  }

  updateHp(newHp: number) {
    // 如果玩家已死亡，不处理hp更新（除非是复活）
    if (this.isDead && newHp <= 0) {
      return
    }
    
    // 确保maxHp至少为100
    if (this.maxHp <= 0) {
      this.maxHp = 100
    }
    
    const oldHp = this.hp
    const clampedHp = Math.max(0, Math.min(newHp, this.maxHp))
    
    // 只在值实际变化时才更新（性能优化）
    if (Math.abs(clampedHp - oldHp) < 0.01) {
      return
    }
    
    this.hp = clampedHp
    this.updateHpBar()
    
    // 如果血量从大于0变为0，触发死亡
    if (oldHp > 0 && this.hp <= 0 && !this.isDead) {
      this.handleDeath()
    }
  }
  
  updateStamina(newStamina: number) {
    // 确保maxStamina至少为100
    if (this.maxStamina <= 0) {
      this.maxStamina = 100
    }
    
    const clampedStamina = Math.max(0, Math.min(newStamina, this.maxStamina))
    
    // 只在值实际变化时才更新（性能优化）
    if (Math.abs(clampedStamina - this.stamina) < 0.01) {
      return
    }
    
    this.stamina = clampedStamina
    this.updateStaminaBar()
    this.updateHandSnowballs()
  }
  
  handleDeath() {
    // 标记为死亡状态
    this.isDead = true
    
    // 清除之前的计时器（如果有）
    if (this.deathFadeTimer) {
      this.deathFadeTimer.remove()
      this.deathFadeTimer = null
    }
    
    // 停止所有正在进行的动画
    this.scene.tweens.killTweensOf(this)
    
    // 确保可见（死亡后保持可见，不再隐藏）
    this.setVisible(true)
    this.setAlpha(1)
    
    // 倒地动画：旋转90度
    this.scene.tweens.add({
      targets: this,
      angle: 90,
      duration: 300,
      ease: 'Power2'
    })
    
    // 不再设置隐藏计时器，玩家保持倒地状态直到复活
  }
  
  startRespawnCountdown(respawnTimestamp: number, isMyPlayer: boolean = false) {
    if (this.respawnTimer) {
      this.respawnTimer.remove()
    }
    
    // respawnTimestamp是秒级时间戳，计算剩余时间（秒）
    const currentTime = Date.now() / 1000  // 当前时间（秒）
    const remainingSeconds = Math.max(0, Math.ceil(respawnTimestamp - currentTime))
    
    // 创建复活倒计时文本
    if (!this.respawnText) {
      this.respawnText = this.scene.add.text(0, 0, '', {
        fontSize: '14px',
        color: '#FFD700',
        fontFamily: 'Arial',
        stroke: '#000000',
        strokeThickness: 3
      })
      this.respawnText.setOrigin(0.5, 0.5)
      // 不使用 setScrollFactor(0)，让文本跟随相机
      this.scene.add.existing(this.respawnText)
    }
    
    // 更新倒计时
    const updateCountdown = () => {
      if (!this.respawnText) return
      
      // 重新计算剩余时间
      const currentTime = Date.now() / 1000
      const remaining = Math.max(0, Math.ceil(respawnTimestamp - currentTime))
      
      if (remaining > 0) {
        this.respawnText.setText(`${remaining}秒后复活`)
        this.respawnText.setVisible(true)
        
        // 获取玩家在世界坐标中的位置
        const worldX = this.x
        const worldY = this.y
        // 设置文本位置（在玩家下方）
        this.respawnText.setPosition(worldX, worldY + 50)
        this.respawnText.setDepth(1000) // 确保在最上层
      } else {
        this.respawnText.setVisible(false)
        if (this.respawnTimer) {
          this.respawnTimer.remove()
          this.respawnTimer = null
        }
      }
    }
    
    this.respawnTimer = this.scene.time.addEvent({
      delay: 100,
      callback: updateCountdown,
      loop: true,
      callbackScope: this
    })
    
    updateCountdown()
  }
  
  handleRespawn(x: number, y: number) {
    // 清除所有计时器
    if (this.deathFadeTimer) {
      this.deathFadeTimer.remove()
      this.deathFadeTimer = null
    }
    if (this.respawnTimer) {
      this.respawnTimer.remove()
      this.respawnTimer = null
    }
    
    // 停止所有动画（包括倒地动画）
    this.scene.tweens.killTweensOf(this)
    
    // 恢复状态
    this.isDead = false
    this.justRespawned = true
    
    // 恢复满血满精力
    this.maxHp = 100
    this.maxStamina = 100
    this.hp = 100
    this.stamina = 100
    
    // 恢复站立状态（角度归零）- 直接设置属性确保生效
    this.angle = 0
    this.rotation = 0
    this.setAngle(0)
    this.setVisible(true)
    this.setAlpha(1)
    
    // 设置新位置
    this.setPosition(x, y)
    this.targetX = x
    this.targetY = y
    
    // 清除复活倒计时文本
    if (this.respawnText) {
      this.respawnText.destroy()
      this.respawnText = null
    }
    
    // 更新UI
    this.updateHpBar()
    this.updateStaminaBar()
    this.updateHandSnowballs()
    
    // 恢复所有子元素的角度（直接设置属性）
    this.list.forEach((child: any) => {
      if (child) {
        if ('angle' in child) child.angle = 0
        if ('rotation' in child) child.rotation = 0
      }
    })
    
    this.isLocalPlayer = false
  }

  private updateHpBar() {
    this.hpBar.clear()
    const barWidth = 50
    const barHeight = 5
    const hpPercent = this.hp / this.maxHp

    // 背景
    this.hpBar.fillStyle(0x000000, 0.6)
    this.hpBar.fillRoundedRect(-barWidth / 2 - 1, 38, barWidth + 2, barHeight + 2, 2)

    // 血量
    const color = hpPercent > 0.6 ? 0x00FF00 : hpPercent > 0.3 ? 0xFFFF00 : 0xFF0000
    this.hpBar.fillStyle(color, 1)
    this.hpBar.fillRoundedRect(-barWidth / 2, 39, barWidth * hpPercent, barHeight, 2)
  }

  private updateStaminaBar() {
    this.staminaBar.clear()
    const barWidth = 50
    const barHeight = 5
    const staminaPercent = this.stamina / this.maxStamina

    // 背景
    this.staminaBar.fillStyle(0x000000, 0.6)
    this.staminaBar.fillRoundedRect(-barWidth / 2 - 1, 45, barWidth + 2, barHeight + 2, 2)

    // 精力
    this.staminaBar.fillStyle(0x00AAFF, 1)
    this.staminaBar.fillRoundedRect(-barWidth / 2, 46, barWidth * staminaPercent, barHeight, 2)
  }

  destroy() {
    this.bodyBottom?.destroy()
    this.bodyTop?.destroy()
    this.hat?.destroy()
    this.scarf?.destroy()
    this.leftEye?.destroy()
    this.rightEye?.destroy()
    this.nose?.destroy()
    this.mouth?.destroy()
    this.blushLeft?.destroy()
    this.blushRight?.destroy()
    this.leftArm?.destroy()
    this.rightArm?.destroy()
    this.leftSnowball?.destroy()
    this.rightSnowball?.destroy()
    this.heartButtons?.forEach(btn => btn.destroy())
    this.hpBar?.destroy()
    this.staminaBar?.destroy()
    this.nameText?.destroy()
    super.destroy()
  }
}
