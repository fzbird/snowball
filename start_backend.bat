@echo off
REM 后端启动脚本 (Windows)
REM 使用方法: 双击运行或在命令行执行 start_backend.bat

echo ========================================
echo    Snowball Game - 后端启动脚本
echo ========================================
echo.

REM 检查虚拟环境是否存在
if not exist ".venv\Scripts\activate.bat" (
    echo [错误] 虚拟环境不存在！
    echo 请先运行以下命令创建虚拟环境：
    echo   cd backend
    echo   python -m venv ..\venv
    echo   或者
    echo   python -m venv .venv
    echo.
    pause
    exit /b 1
)

REM 激活虚拟环境
echo [1/3] 激活虚拟环境...
call .venv\Scripts\activate.bat
if errorlevel 1 (
    echo [错误] 虚拟环境激活失败！
    pause
    exit /b 1
)

REM 进入后端目录
echo [2/3] 进入后端目录...
cd backend
if errorlevel 1 (
    echo [错误] 无法进入 backend 目录！
    pause
    exit /b 1
)

REM 检查 requirements.txt 是否存在
if not exist "requirements.txt" (
    echo [警告] requirements.txt 不存在，跳过依赖检查
) else (
    echo [3/3] 检查依赖...
    echo 提示: 如果缺少依赖，请运行: pip install -r requirements.txt
)

echo.
echo ========================================
echo    正在启动后端服务器...
echo    端口: 8200
echo    地址: http://0.0.0.0:8200
echo    API文档: http://localhost:8200/docs
echo ========================================
echo.
echo 按 Ctrl+C 停止服务器
echo.

REM 启动 uvicorn 服务器
uvicorn app.main:app --reload --port 8200 --host 0.0.0.0

REM 如果服务器退出，暂停以查看错误信息
if errorlevel 1 (
    echo.
    echo [错误] 服务器启动失败！
    echo 请检查：
    echo   1. 数据库是否已启动
    echo   2. .env 配置文件是否正确
    echo   3. 端口 8200 是否被占用
    echo.
    pause
)

