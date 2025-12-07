import Phaser from 'phaser'

/**
 * 碰撞检测辅助类
 * 支持圆形、矩形和图片障碍物的碰撞检测
 */
export class CollisionHelper {
  /**
   * 检查圆形与障碍物的碰撞
   */
  static checkCircleObstacleCollision(
    circleX: number,
    circleY: number,
    circleRadius: number,
    obstacle: any
  ): boolean {
    const shape = obstacle.getData('shape') || 'circle'
    
    if (shape === 'circle') {
      const radius = obstacle.getData('radius') || 40
      const distance = Phaser.Math.Distance.Between(circleX, circleY, obstacle.x, obstacle.y)
      // 使用 <= 确保边界情况也被检测
      return distance <= circleRadius + radius
    } 
    else if (shape === 'rectangle') {
      const width = obstacle.getData('width') || 80
      const height = obstacle.getData('height') || 80
      const left = obstacle.x - width / 2
      const right = obstacle.x + width / 2
      const top = obstacle.y - height / 2
      const bottom = obstacle.y + height / 2
      
      // 计算矩形到圆心的最近点
      const closestX = Phaser.Math.Clamp(circleX, left, right)
      const closestY = Phaser.Math.Clamp(circleY, top, bottom)
      const distance = Phaser.Math.Distance.Between(circleX, circleY, closestX, closestY)
      // 使用 <= 确保边界情况也被检测
      return distance <= circleRadius
    }
    else if (shape === 'image') {
      // 图片障碍物：使用边界框或像素检测
      return this.checkCircleImageCollision(circleX, circleY, circleRadius, obstacle)
    }
    
    return false
  }
  
  /**
   * 检查线段是否与障碍物碰撞（用于射线检测）
   */
  static checkLineObstacleCollision(
    x1: number, y1: number,
    x2: number, y2: number,
    radius: number,
    obstacle: any,
    steps: number = 4
  ): { hit: boolean; hitX: number; hitY: number } {
    const dx = x2 - x1
    const dy = y2 - y1
    
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const checkX = x1 + dx * t
      const checkY = y1 + dy * t
      
      if (this.checkCircleObstacleCollision(checkX, checkY, radius, obstacle)) {
        return { hit: true, hitX: checkX, hitY: checkY }
      }
    }
    
    return { hit: false, hitX: x2, hitY: y2 }
  }
  
  /**
   * 检查圆形与图片障碍物的碰撞
   */
  private static checkCircleImageCollision(
    circleX: number,
    circleY: number,
    circleRadius: number,
    obstacle: any
  ): boolean {
    // 获取图片的显示尺寸和碰撞区域
    const width = obstacle.getData('collisionWidth') || obstacle.width || 80
    const height = obstacle.getData('collisionHeight') || obstacle.height || 80
    const usePixelCollision = obstacle.getData('usePixelCollision') || false
    
    // 首先进行边界框检测（快速检测）
    const left = obstacle.x - width / 2
    const right = obstacle.x + width / 2
    const top = obstacle.y - height / 2
    const bottom = obstacle.y + height / 2
    
    // 检查圆形是否与边界框相交
    const closestX = Phaser.Math.Clamp(circleX, left, right)
    const closestY = Phaser.Math.Clamp(circleY, top, bottom)
    const distance = Phaser.Math.Distance.Between(circleX, circleY, closestX, closestY)
    
    if (distance >= circleRadius) {
      return false // 边界框不相交，肯定不碰撞
    }
    
    // 如果启用像素级检测，进行精确检测
    if (usePixelCollision && obstacle.texture) {
      return this.checkPixelCollision(circleX, circleY, circleRadius, obstacle)
    }
    
    // 否则使用边界框检测
    return true
  }
  
  /**
   * 像素级碰撞检测（精确但性能较低）
   */
  private static checkPixelCollision(
    circleX: number,
    circleY: number,
    circleRadius: number,
    obstacle: any
  ): boolean {
    try {
      const texture = obstacle.texture
      if (!texture || !texture.source) return true // 如果无法检测，返回碰撞（安全）
      
      const source = texture.source[0]
      if (!source || !source.image) return true
      
      // 计算相对于障碍物的坐标
      const width = obstacle.getData('collisionWidth') || obstacle.width || 80
      const height = obstacle.getData('collisionHeight') || obstacle.height || 80
      const left = obstacle.x - width / 2
      const top = obstacle.y - height / 2
      
      const localX = circleX - left
      const localY = circleY - top
      
      // 检查圆形范围内的像素
      const samples = 8 // 采样点数
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI * 2 / samples) {
        const checkX = localX + Math.cos(angle) * circleRadius
        const checkY = localY + Math.sin(angle) * circleRadius
        
        if (checkX >= 0 && checkX < width && checkY >= 0 && checkY < height) {
          // 将坐标映射到纹理坐标
          const texX = Math.floor((checkX / width) * source.width)
          const texY = Math.floor((checkY / height) * source.height)
          
          // 创建临时canvas检查像素
          const canvas = document.createElement('canvas')
          canvas.width = source.width
          canvas.height = source.height
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(source.image, 0, 0)
            const imageData = ctx.getImageData(texX, texY, 1, 1)
            const alpha = imageData.data[3]
            
            // 如果像素不透明，说明碰撞
            if (alpha > 0) {
              return true
            }
          }
        }
      }
      
      return false
    } catch (error) {
      console.warn('Pixel collision detection failed, using bounding box:', error)
      return true // 出错时使用边界框检测
    }
  }
}



