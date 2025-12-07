"""重启后端服务器的辅助脚本"""
import subprocess
import sys
import time
import os

def restart_server():
    print("正在重启后端服务器...")
    
    # 查找并终止现有进程
    try:
        if sys.platform == "win32":
            subprocess.run(["taskkill", "/F", "/IM", "python.exe", "/FI", "WINDOWTITLE eq uvicorn*"], 
                         capture_output=True)
        else:
            subprocess.run(["pkill", "-f", "uvicorn app.main:app"], capture_output=True)
    except:
        pass
    
    time.sleep(2)
    
    # 启动新服务器
    os.chdir("backend")
    if sys.platform == "win32":
        subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--reload", "--port", "8200"],
                        creationflags=subprocess.CREATE_NEW_CONSOLE)
    else:
        subprocess.Popen([sys.executable, "-m", "uvicorn", "app.main:app", "--reload", "--port", "8200"])
    
    print("服务器已重启，等待5秒...")
    time.sleep(5)
    print("请手动检查服务器是否正常运行：")
    print("  curl http://localhost:8200/health")

if __name__ == "__main__":
    restart_server()


