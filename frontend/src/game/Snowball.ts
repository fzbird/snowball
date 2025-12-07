import Phaser from 'phaser'
import { CollisionHelper } from './CollisionHelper'

export class Snowball extends Phaser.GameObjects.Arc {
  public damage: number
  public isLocal: boolean  // 是否是本地玩家发射的雪球
  private velocity: Phaser.Math.Vector2
  private lifespan: number
  private startTime: number
  private startX: number
  private startY: number
  private traveledDistance: number = 0

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    targetX: number,
    targetY: number,
    speed: number = 300,
    isLocal: boolean = true,  // 默认为本地雪球
    lifespan: number = 1600   // 雪球存活时间
  ) {
    super(scene, x, y, 8, 0, 360, false, 0xFFFFFF)
    
    this.damage = 20
    this.isLocal = isLocal
    this.lifespan = lifespan  // 使用传入的存活时间
    this.startTime = scene.time.now
    this.startX = x
    this.startY = y
    this.traveledDistance = 0

    const dx = targetX - x
    const dy = targetY - y
    const distance = Math.sqrt(dx * dx + dy * dy)
    
    this.velocity = new Phaser.Math.Vector2(
      (dx / distance) * speed,
      (dy / distance) * speed
    )

    scene.add.existing(this)
    scene.physics.add.existing(this)
  }
  
  getTraveledDistance(): number {
    return this.traveledDistance
  }

  update() {
    const elapsed = this.scene.time.now - this.startTime
    
    if (elapsed > this.lifespan) {
      this.destroy()
      return
    }

    const deltaTime = this.scene.game.loop.delta / 1000
    const prevX = this.x
    const prevY = this.y
    const newX = this.x + this.velocity.x * deltaTime
    const newY = this.y + this.velocity.y * deltaTime
    
    // 更新飞行距离
    const dx = newX - prevX
    const dy = newY - prevY
    this.traveledDistance += Math.sqrt(dx * dx + dy * dy)
    
    // 使用射线检测障碍物碰撞（检查移动路径）
    const collisionResult = this.checkLineObstacleCollision(prevX, prevY, newX, newY)
    if (collisionResult.hit) {
      this.destroy()
      return
    }

    this.x = newX
    this.y = newY
  }
  
  private checkLineObstacleCollision(x1: number, y1: number, x2: number, y2: number): { hit: boolean; hitX: number; hitY: number } {
    // 获取场景中的障碍物组
    const scene = this.scene as any
    if (!scene || !scene.obstacles) return { hit: false, hitX: x2, hitY: y2 }
    
    const snowballRadius = 8
    const obstacles = scene.obstacles.getChildren()
    
    if (!obstacles || obstacles.length === 0) return { hit: false, hitX: x2, hitY: y2 }
    
    // 细分检测，确保不会穿过障碍物
    const steps = 4
    const dx = x2 - x1
    const dy = y2 - y1
    
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const checkX = x1 + dx * t
      const checkY = y1 + dy * t
      
      for (let j = 0; j < obstacles.length; j++) {
        const obstacle = obstacles[j] as any
        if (!obstacle || !obstacle.active) continue
        
        const collided = CollisionHelper.checkCircleObstacleCollision(
          checkX,
          checkY,
          snowballRadius,
          obstacle
        )
        
        if (collided) {
          return { hit: true, hitX: checkX, hitY: checkY }
        }
      }
    }
    
    return { hit: false, hitX: x2, hitY: y2 }
  }

  destroy() {
    super.destroy()
  }
}

