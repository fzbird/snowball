#!/bin/bash
# 后端启动脚本 (Linux/Mac/Windows Git Bash)
# 使用方法: chmod +x start_backend.sh && ./start_backend.sh

echo "========================================"
echo "   Snowball Game - 后端启动脚本"
echo "========================================"
echo ""

# 检测虚拟环境激活脚本路径（支持 Windows 和 Linux/Mac）
VENV_ACTIVATE=""
if [ -f ".venv/Scripts/activate" ]; then
    # Windows 或 Git Bash
    VENV_ACTIVATE=".venv/Scripts/activate"
elif [ -f ".venv/bin/activate" ]; then
    # Linux/Mac
    VENV_ACTIVATE=".venv/bin/activate"
else
    echo "[错误] 虚拟环境不存在！"
    echo "请先运行以下命令创建虚拟环境："
    echo "  python3 -m venv .venv"
    echo "  或者"
    echo "  python -m venv .venv"
    echo ""
    exit 1
fi

# 激活虚拟环境
echo "[1/3] 激活虚拟环境..."
source "$VENV_ACTIVATE"
if [ $? -ne 0 ]; then
    echo "[错误] 虚拟环境激活失败！"
    exit 1
fi

# 进入后端目录
echo "[2/3] 进入后端目录..."
cd backend || {
    echo "[错误] 无法进入 backend 目录！"
    exit 1
}

# 检查 requirements.txt 是否存在
if [ ! -f "requirements.txt" ]; then
    echo "[警告] requirements.txt 不存在，跳过依赖检查"
else
    echo "[3/3] 检查依赖..."
    echo "提示: 如果缺少依赖，请运行: pip install -r requirements.txt"
fi

echo ""
echo "========================================"
echo "   正在启动后端服务器..."
echo "   端口: 8200"
echo "   地址: http://0.0.0.0:8200"
echo "   API文档: http://localhost:8200/docs"
echo "========================================"
echo ""
echo "按 Ctrl+C 停止服务器"
echo ""

# 启动 uvicorn 服务器
uvicorn app.main:app --reload --port 8200 --host 0.0.0.0

# 如果服务器退出，显示错误信息
if [ $? -ne 0 ]; then
    echo ""
    echo "[错误] 服务器启动失败！"
    echo "请检查："
    echo "  1. 数据库是否已启动"
    echo "  2. .env 配置文件是否正确"
    echo "  3. 端口 8200 是否被占用"
    echo ""
    exit 1
fi

