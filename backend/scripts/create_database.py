import asyncio
import asyncpg
from app.config import settings
import re

async def create_database():
    try:
        # 解析连接字符串
        db_url = settings.database_url
        pattern = r'postgresql\+asyncpg://([^:]+):([^@]+)@([^:]+):(\d+)/(.+)'
        match = re.match(pattern, db_url)
        
        if not match:
            print("无法解析数据库URL格式")
            return False
        
        user, password, host, port, database = match.groups()
        
        # 连接到postgres数据库（默认数据库）
        print(f"连接到PostgreSQL服务器 (host={host}, port={port})...")
        conn = await asyncpg.connect(
            host=host,
            port=int(port),
            user=user,
            password=password,
            database='postgres'  # 连接到默认数据库
        )
        
        # 检查数据库是否存在
        db_exists = await conn.fetchval(
            "SELECT 1 FROM pg_database WHERE datname = $1", database
        )
        
        if db_exists:
            print(f"数据库 '{database}' 已存在")
        else:
            # 创建数据库
            print(f"创建数据库 '{database}'...")
            await conn.execute(f'CREATE DATABASE "{database}"')
            print(f"数据库 '{database}' 创建成功！")
        
        await conn.close()
        return True
        
    except asyncpg.exceptions.InsufficientPrivilegeError:
        print("错误: 当前用户没有创建数据库的权限")
        print("请使用PostgreSQL超级用户执行以下SQL:")
        print(f"  CREATE DATABASE {database};")
        print(f"  GRANT ALL PRIVILEGES ON DATABASE {database} TO {user};")
        return False
    except Exception as e:
        print(f"创建数据库失败: {e}")
        print("\n请手动执行以下SQL命令创建数据库:")
        print(f"  CREATE DATABASE {database};")
        return False

if __name__ == "__main__":
    asyncio.run(create_database())

