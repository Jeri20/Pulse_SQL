
import os
import time
import requests
import psycopg

from datetime import datetime, timezone
from dotenv import load_dotenv

load_dotenv()

# ---------------------------------
# DATABASE CONFIGURATION
# ---------------------------------

DB_CONFIG = {
    "host": os.getenv("SUPABASE_HOST"),
    "port": os.getenv("SUPABASE_PORT"),
    "dbname": os.getenv("SUPABASE_DB"),
    "user": os.getenv("SUPABASE_USER"),
    "password": os.getenv("SUPABASE_PASSWORD"),
    "sslmode": "require"
}

# ---------------------------------
# STEAM API ENDPOINTS
# ---------------------------------

RANKING_URL = (
    "https://api.steampowered.com/"
    "ISteamChartsService/GetMostPlayedGames/v1/"
)

PLAYER_URL = (
    "https://api.steampowered.com/"
    "ISteamUserStats/GetNumberOfCurrentPlayers/v1/"
)

DETAILS_URL = "https://store.steampowered.com/api/appdetails"

TOP_GAMES_LIMIT = 50


# ---------------------------------
# FETCH TOP 50 STEAM GAMES
# ---------------------------------

def fetch_top_games():

    response = requests.get(
        RANKING_URL,
        timeout=30
    )

    response.raise_for_status()

    data = response.json()

    ranks = data["response"]["ranks"]

    return ranks[:TOP_GAMES_LIMIT]


# ---------------------------------
# FETCH GAME DETAILS
# ---------------------------------

def fetch_game_details(app_id):

    response = requests.get(
        DETAILS_URL,
        params={"appids": app_id},
        timeout=20
    )

    response.raise_for_status()

    data = response.json()

    game_data = data.get(str(app_id), {})

    if game_data.get("success"):
        return game_data["data"].get("name", f"App {app_id}")

    return f"App {app_id}"


# ---------------------------------
# FETCH CURRENT PLAYER COUNT
# ---------------------------------

def fetch_player_count(app_id):

    response = requests.get(
        PLAYER_URL,
        params={"appid": app_id},
        timeout=20
    )

    response.raise_for_status()

    data = response.json()

    return data["response"]["player_count"]


# ---------------------------------
# SAVE SNAPSHOT TO SUPABASE
# ---------------------------------

def save_snapshot(
    conn,
    app_id,
    name,
    category,
    count,
    timestamp
):

    with conn.cursor() as cur:

        cur.execute("""
            INSERT INTO gaming.games (
                app_id,
                game_name,
                category
            )
            VALUES (%s, %s, %s)

            ON CONFLICT (app_id)
            DO UPDATE SET
                game_name = EXCLUDED.game_name,
                category = EXCLUDED.category,
                updated_at = NOW();
        """, (
            app_id,
            name,
            category
        ))

        cur.execute("""
            INSERT INTO gaming.player_snapshots (
                app_id,
                player_count,
                observed_at,
                source,
                collection_status
            )
            VALUES (%s, %s, %s, 'Steam', 'success')

            ON CONFLICT (app_id, observed_at)
            DO NOTHING;
        """, (
            app_id,
            count,
            timestamp
        ))


# ---------------------------------
# MAIN COLLECTOR
# ---------------------------------

def main():

    timestamp = datetime.now(timezone.utc)

    successful = 0
    failed = 0

    print("\n===== PULSE TOP 50 GAMING COLLECTOR =====")

    try:

        print("\nFetching Steam Top 50 ranking...")

        top_games = fetch_top_games()

        print("Top 50 ranking retrieved!\n")

        with psycopg.connect(**DB_CONFIG) as conn:

            print("Connected to Supabase!\n")

            for game in top_games:

                app_id = game["appid"]
                rank = game["rank"]

                try:

                    # Get game name
                    name = fetch_game_details(app_id)

                    # Get current players
                    count = fetch_player_count(app_id)

                    # Store game and snapshot
                    save_snapshot(
                        conn,
                        app_id,
                        name,
                        "Steam Top Games",
                        count,
                        timestamp
                    )

                    successful += 1

                    print(
                        f"[SUCCESS] #{rank} {name}: "
                        f"{count:,} current players"
                    )

                    # Small delay between requests
                    time.sleep(0.2)

                except (
                    requests.exceptions.RequestException,
                    KeyError,
                    ValueError
                ) as error:

                    failed += 1

                    print(
                        f"[FAILED] App ID {app_id}: {error}"
                    )

            conn.commit()

        print("\n===== COLLECTION COMPLETE =====")

        print("Games discovered:", len(top_games))
        print("Successful:", successful)
        print("Failed:", failed)

    except Exception as error:

        print("\nPipeline error:", error)


if __name__ == "__main__":
    main()
