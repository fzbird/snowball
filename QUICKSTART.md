# 快速启动指南

## 前置要求

- Python 3.9+
- Node.js 16+
- PostgreSQL 12+

## 后端设置

1. 进入backend目录：
```bash
cd backend
```

2. 创建虚拟环境（Windows）：
```bash
python -m venv .venv
.venv\Scripts\activate
```

3. 安装依赖：
```bash
pip install -r requirements.txt
```

4. 创建.env文件（复制.env.example并修改）：
```bash
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/snowball
SECRET_KEY=your-secret-key-change-in-production
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=30
```

5. 创建数据库：
```sql
CREATE DATABASE snowball;
```

6. 运行数据库迁移：
```bash
alembic upgrade head
```

7. 启动后端服务器：
```bash
uvicorn app.main:app --reload --port 8200 --host 0.0.0.0
```

## 前端设置

1. 进入frontend目录：
```bash
cd frontend
```

2. 安装依赖：
```bash
npm install
```

3. 启动开发服务器：
```bash
npm run dev
```

## 访问应用

- 前端：http://localhost:3200
- 后端API：http://localhost:8200
- API文档：http://localhost:8200/docs

## 测试账号

注册新账号或使用以下测试账号（需要先创建）：
- 用户名：admin
- 密码：admin123

## 游戏操作

1. 注册/登录账号
2. 在游戏大厅创建或加入房间
3. 进入游戏后：
   - WASD/方向键：移动
   - 鼠标点击：投掷雪球
   - 触屏：移动和投掷

## 常见问题

### 数据库连接失败
- 检查PostgreSQL是否运行
- 确认.env中的DATABASE_URL正确
- 确认数据库已创建

### WebSocket连接失败
- 确认后端服务器正在运行
- 检查防火墙设置
- 确认端口8200未被占用

### 前端编译错误
- 删除node_modules和package-lock.json
- 重新运行npm install

