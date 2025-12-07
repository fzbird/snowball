#!/bin/bash
# 重启后端服务器的脚本

echo "停止现有服务器..."
pkill -f "uvicorn app.main:app" || echo "没有找到运行中的服务器"

sleep 2

echo "启动服务器..."
cd backend
python -m uvicorn app.main:app --reload --port 8200 &

echo "等待服务器启动..."
sleep 3

echo "检查服务器状态..."
curl http://localhost:8200/health

echo ""
echo "服务器已启动！"


