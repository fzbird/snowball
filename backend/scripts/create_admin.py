"""
创建管理员账户脚本
使用方法: python create_admin.py
"""
import asyncio
import sys
import os

# 设置UTF-8编码
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

# 添加项目根目录到路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database import AsyncSessionLocal
from app.models.user import User
from app.utils.auth import get_password_hash


async def create_admin_user(reset_password: bool = False):
    """创建管理员账户"""
    async with AsyncSessionLocal() as db:
        try:
            # 检查admin用户是否已存在
            result = await db.execute(select(User).where(User.username == "admin"))
            existing_admin = result.scalar_one_or_none()
            
            if existing_admin:
                if reset_password:
                    # 重置密码
                    admin_password = "admin123"
                    hashed_password = get_password_hash(admin_password)
                    existing_admin.password_hash = hashed_password
                    await db.commit()
                    print("=" * 50)
                    print("[SUCCESS] 管理员密码已重置！")
                    print("=" * 50)
                    print(f"用户名: {existing_admin.username}")
                    print(f"新密码: {admin_password}")
                    print("=" * 50)
                    print("[WARNING] 请首次登录后立即修改密码！")
                    print("=" * 50)
                else:
                    print("[INFO] 管理员账户已存在！")
                    print(f"   用户名: {existing_admin.username}")
                    print(f"   邮箱: {existing_admin.email}")
                    print(f"   昵称: {existing_admin.nickname}")
                    print(f"   等级: {existing_admin.level}")
                    print("\n如需重置密码，请运行: python create_admin.py --reset")
                return
            
            # 创建admin用户
            admin_password = "admin123"  # 默认密码，建议首次登录后修改
            hashed_password = get_password_hash(admin_password)
            
            admin_user = User(
                username="admin",
                email="admin@snowball.game",
                password_hash=hashed_password,
                nickname="管理员",
                level=100  # 管理员默认高等级
            )
            
            db.add(admin_user)
            await db.commit()
            await db.refresh(admin_user)
            
            print("=" * 50)
            print("[SUCCESS] 管理员账户创建成功！")
            print("=" * 50)
            print(f"用户名: {admin_user.username}")
            print(f"邮箱: {admin_user.email}")
            print(f"昵称: {admin_user.nickname}")
            print(f"等级: {admin_user.level}")
            print(f"默认密码: {admin_password}")
            print("=" * 50)
            print("[WARNING] 请首次登录后立即修改密码！")
            print("=" * 50)
            
        except Exception as e:
            print(f"[ERROR] 创建管理员账户失败: {e}")
            import traceback
            traceback.print_exc()
            await db.rollback()


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description='创建或重置管理员账户')
    parser.add_argument('--reset', action='store_true', help='重置管理员密码')
    args = parser.parse_args()
    
    asyncio.run(create_admin_user(reset_password=args.reset))

