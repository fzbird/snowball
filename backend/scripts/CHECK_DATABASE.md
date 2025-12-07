# 数据库连接检查指南

## 问题诊断

如果遇到 "ConnectionRefusedError" 错误，请检查以下内容：

### 1. 确认PostgreSQL服务正在运行

**Windows:**
```bash
# 检查PostgreSQL服务状态
sc query postgresql-x64-XX  # XX是版本号

# 或者通过服务管理器
services.msc
# 查找PostgreSQL服务，确认状态为"正在运行"
```

**Linux/Mac:**
```bash
sudo systemctl status postgresql
# 或
pg_isready
```

### 2. 确认PostgreSQL监听端口

```bash
# Windows
netstat -an | findstr 5432

# Linux/Mac
netstat -an | grep 5432
# 或
ss -tlnp | grep 5432
```

应该看到类似：`0.0.0.0:5432` 或 `127.0.0.1:5432`

### 3. 测试数据库连接

使用psql命令行工具测试：
```bash
psql -h localhost -p 5432 -U snowball_user -d snowball
```

如果连接成功，会提示输入密码：`snowball2025`

### 4. 检查数据库和用户是否存在

```sql
-- 连接到PostgreSQL（使用postgres超级用户）
psql -U postgres

-- 检查数据库是否存在
\l

-- 检查用户是否存在
\du

-- 如果不存在，创建数据库和用户
CREATE DATABASE snowball;
CREATE USER snowball_user WITH PASSWORD 'snowball2025';
GRANT ALL PRIVILEGES ON DATABASE snowball TO snowball_user;
```

### 5. 检查pg_hba.conf配置

PostgreSQL的认证配置文件可能阻止了连接。检查 `pg_hba.conf`：

**Windows位置：**
```
C:\Program Files\PostgreSQL\XX\data\pg_hba.conf
```

**Linux位置：**
```
/etc/postgresql/XX/main/pg_hba.conf
```

确保有以下行（允许本地连接）：
```
host    all             all             127.0.0.1/32            md5
host    all             all             ::1/128                 md5
```

修改后需要重启PostgreSQL服务。

### 6. 检查防火墙

确保Windows防火墙或安全软件没有阻止5432端口。

## 快速修复步骤

1. **重启PostgreSQL服务**
2. **确认数据库和用户已创建**
3. **测试psql连接**
4. **重新运行迁移：**
   ```bash
   cd backend
   python -m alembic upgrade head
   ```

