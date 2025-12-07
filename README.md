# 在线打雪仗游戏

一个基于Vue3 + FastAPI + PostgreSQL的在线多人打雪仗游戏。

## 功能特性

- 混战模式（自由战）和编队对战模式
- 人物/队伍以帽子颜色区分
- 显示人物昵称、血量条、精力条
- 快速注册登录
- 战场选择
- 排行榜系统
- 个人信息页面
- 后台管理功能
- 人物等级系统（等级影响血量、精力、防御、速度）
- 忽略等级模式
- 社交功能（好友、战队、聊天）

## 技术栈

### 后端
- FastAPI
- PostgreSQL
- SQLAlchemy 2.0
- WebSocket
- JWT认证

### 前端
- Vue 3
- TypeScript
- Phaser.js
- Pinia
- Vue Router
- Vite

## 项目结构

```
snowball/
├── backend/          # FastAPI后端
├── frontend/         # Vue3前端
└── README.md
```

## 安装和运行

### 后端

1. 进入backend目录
2. 创建虚拟环境并激活
3. 安装依赖：
```bash
pip install -r requirements.txt
```

4. 配置环境变量（创建.env文件）：
```
DATABASE_URL=postgresql+asyncpg://snowball_user:snowball2025@localhost:5432/snowball
SECRET_KEY=your-secret-key-here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

5. 运行数据库迁移：
```bash
alembic upgrade head
```

6. 启动服务器：
```bash
uvicorn app.main:app --reload --port 8200
```

### 前端

1. 进入frontend目录
2. 安装依赖：
```bash
npm install
```

3. 启动开发服务器：
```bash
npm run dev
```

前端将在 http://localhost:3200 运行
后端将在 http://localhost:8200 运行

## 游戏操作

- WASD/方向键：移动
- 鼠标点击/触屏：投掷雪球
- 精力值用于投掷雪球，会自动恢复

## 开发说明

- 后端使用FastAPI异步框架
- 前端使用Vue3 Composition API
- 游戏使用Phaser.js 2D游戏引擎
- 实时通信使用WebSocket
- 数据库使用PostgreSQL

## 许可证

MIT

