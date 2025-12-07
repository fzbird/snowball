"""完整API测试脚本"""
import requests
import json

BASE_URL = "http://localhost:8200"

def test_all():
    print("=" * 60)
    print("完整API功能测试")
    print("=" * 60)
    
    # 1. 测试注册
    print("\n[1] 测试用户注册")
    register_data = {
        "username": "fulltest",
        "email": "fulltest@example.com",
        "password": "test123",
        "nickname": "完整测试用户"
    }
    try:
        r = requests.post(f"{BASE_URL}/api/auth/register", json=register_data)
        print(f"  状态码: {r.status_code}")
        if r.status_code == 201:
            user = r.json()
            print(f"  [成功] 用户创建: {user['username']} (ID: {user['id']})")
        else:
            print(f"  响应: {r.text[:100]}")
    except Exception as e:
        print(f"  [错误] {e}")
        return
    
    # 2. 测试登录
    print("\n[2] 测试用户登录")
    login_data = {"username": "fulltest", "password": "test123"}
    token = None
    try:
        r = requests.post(f"{BASE_URL}/api/auth/login", json=login_data)
        print(f"  状态码: {r.status_code}")
        if r.status_code == 200:
            result = r.json()
            token = result.get("access_token")
            print(f"  [成功] 登录成功，获得Token")
        else:
            print(f"  响应: {r.text[:100]}")
    except Exception as e:
        print(f"  [错误] {e}")
        return
    
    if not token:
        print("\n无法继续，登录失败")
        return
    
    headers = {"Authorization": f"Bearer {token}"}
    
    # 3. 测试获取用户信息
    print("\n[3] 测试获取当前用户信息")
    try:
        r = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        print(f"  状态码: {r.status_code}")
        if r.status_code == 200:
            user = r.json()
            print(f"  [成功] 用户: {user['nickname']} (等级: {user['level']})")
    except Exception as e:
        print(f"  [错误] {e}")
    
    # 4. 测试创建房间
    print("\n[4] 测试创建游戏房间")
    room_id = None
    try:
        room_data = {
            "name": "测试房间",
            "mode": "free_for_all",
            "max_players": 10,
            "ignore_level": False
        }
        r = requests.post(f"{BASE_URL}/api/rooms", json=room_data, headers=headers)
        print(f"  状态码: {r.status_code}")
        if r.status_code == 201:
            room = r.json()
            room_id = room.get("id")
            print(f"  [成功] 房间创建: {room['name']} (ID: {room_id})")
        else:
            print(f"  响应: {r.text[:100]}")
    except Exception as e:
        print(f"  [错误] {e}")
    
    # 5. 测试获取房间列表
    print("\n[5] 测试获取房间列表")
    try:
        r = requests.get(f"{BASE_URL}/api/rooms")
        print(f"  状态码: {r.status_code}")
        if r.status_code == 200:
            rooms = r.json()
            print(f"  [成功] 找到 {len(rooms)} 个房间")
    except Exception as e:
        print(f"  [错误] {e}")
    
    # 6. 测试加入房间
    if room_id:
        print(f"\n[6] 测试加入房间 (ID: {room_id})")
        try:
            r = requests.post(
                f"{BASE_URL}/api/rooms/{room_id}/join",
                json={"team_id": None},
                headers=headers
            )
            print(f"  状态码: {r.status_code}")
            if r.status_code == 200:
                result = r.json()
                print(f"  [成功] {result.get('message', '加入成功')}")
        except Exception as e:
            print(f"  [错误] {e}")
    
    # 7. 测试排行榜
    print("\n[7] 测试排行榜")
    try:
        r = requests.get(f"{BASE_URL}/api/leaderboard/overall")
        print(f"  状态码: {r.status_code}")
        if r.status_code == 200:
            lb = r.json()
            print(f"  [成功] 排行榜条目: {len(lb)}")
    except Exception as e:
        print(f"  [错误] {e}")
    
    print("\n" + "=" * 60)
    print("测试完成！")
    print("=" * 60)

if __name__ == "__main__":
    test_all()

