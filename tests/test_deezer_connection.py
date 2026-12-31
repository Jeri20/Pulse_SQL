import requests

BASE_URL = "https://api.deezer.com"

ENDPOINTS = {
    "Tracks": "/chart/0/tracks",
    "Artists": "/chart/0/artists",
    "Albums": "/chart/0/albums"
}

print("\n===== PULSE MUSIC API TEST =====")

for category, endpoint in ENDPOINTS.items():

    try:
        response = requests.get(
            BASE_URL + endpoint,
            params={"limit": 5},
            timeout=20
        )

        response.raise_for_status()
        result = response.json()

        items = result.get("data", [])

        print(f"\n[SUCCESS] {category}")
        print("Records fetched:", len(items))

        if items:
            print("First record:", items[0])

    except Exception as error:
        print(f"\n[FAILED] {category}: {error}")

print("\n===== TEST COMPLETE =====")