from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import auth, users, rooms, leaderboard, social, admin, maps, game_config
from app.websocket import game_server

app = FastAPI(title="Snowball Game API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3200"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(users.router, prefix="/api/users", tags=["users"])
app.include_router(rooms.router, prefix="/api/rooms", tags=["rooms"])
app.include_router(leaderboard.router, prefix="/api/leaderboard", tags=["leaderboard"])
app.include_router(social.router, prefix="/api", tags=["social"])
app.include_router(admin.router, prefix="/api/admin", tags=["admin"])
app.include_router(maps.router, prefix="/api/maps", tags=["maps"])
app.include_router(game_config.router)

from fastapi import WebSocket

@app.websocket("/ws/game/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: int):
    await game_server.game_websocket(websocket, room_id)


@app.get("/")
async def root():
    return {"message": "Snowball Game API"}


@app.get("/health")
async def health():
    return {"status": "healthy"}

