
import os
import requests
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("TMDB_BEARER_TOKEN")

url = "https://api.themoviedb.org/3/trending/movie/day"

headers = {
    "Authorization": f"Bearer {TOKEN}",
    "accept": "application/json"
}

try:
    response = requests.get(url, headers=headers, timeout=20)
    response.raise_for_status()

    data = response.json()

    print("Successfully connected to TMDB!")
    print("\nTrending Movies:\n")

    for movie in data["results"][:10]:
        print(movie["title"])

except Exception as error:
    print("TMDB connection failed:", error)
