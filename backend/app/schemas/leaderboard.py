from pydantic import BaseModel


class LeaderboardResponse(BaseModel):
    user_id: int
    username: str
    nickname: str
    level: int
    total_wins: int
    total_kills: int
    total_deaths: int
    win_rate: float
    score: float

