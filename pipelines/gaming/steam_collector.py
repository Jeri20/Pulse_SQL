
import os
import requests
import psycopg

from datetime import datetime, timezone
from dotenv import load_dotenv

load_dotenv()

DB_CONFIG = {
    "host": os.getenv("SUPABASE_HOST"),
    "port": os.getenv("SUPABASE_PORT"),
    "dbname": os.getenv("SUPABASE_DB"),
    "user": os.getenv("SUPABASE_USER"),
    "password": os.getenv("SUPABASE_PASSWORD"),
    "sslmode": "require"
}

STEAM_URL = (
    "https://api.steampowered.com/"
    "ISteamUserStats/GetNumberOfCurrentPlayers/v1/"
)

GAMES = {
    730: ("Counter-Strike 2", "FPS"),
    570: ("Dota 2", "MOBA"),
    578080: ("PUBG", "Battle Royale"),
    1172470: ("Apex Legends", "Battle Royale"),
    252490: ("Rust", "Survival"),
    413150: ("Stardew Valley", "Simulation"),
    440: ("Team Fortress 2", "FPS"),
    230410: ("Warframe", "Action RPG"),
    105600: ("Terraria", "Sandbox"),
    271590: ("Grand Theft Auto V", "Open World"),
    1091500: ("Cyberpunk 2077", "RPG"),
    1245620: ("Elden Ring", "RPG"),
    1086940: ("Baldur's Gate 3", "RPG"),
    359550: ("Rainbow Six Siege", "Tactical FPS"),
    381210: ("Dead by Daylight", "Horror"),
    238960: ("Path of Exile", "ARPG"),
    227300: ("Euro Truck Simulator 2", "Simulation"),
    346110: ("ARK: Survival Evolved", "Survival"),
    275850: ("No Man's Sky", "Exploration"),
    582010: ("Monster Hunter: World", "Action RPG"),
    292030: ("The Witcher 3", "RPG"),
    550: ("Left 4 Dead 2", "Co-op FPS"),
    4000: ("Garry's Mod", "Sandbox"),
    2252570: ("Football Manager 2024", "Sports Simulation"),
    1222670: ("The Sims 4", "Life Simulation"),
    394360: ("Hearts of Iron IV", "Strategy")
}


def fetch_player_count(app_id):
    response = requests.get(
        STEAM_URL,
        params={"appid": app_id},
        timeout=20
    )
    response.raise_for_status()

    data = response.json()
    return data["response"]["player_count"]


def save_snapshot(conn, app_id, name, category, count, timestamp):
    with conn.cursor() as cur:

        cur.execute("""
            INSERT INTO gaming.games (
                app_id, game_name, category
            )
            VALUES (%s, %s, %s)
            ON CONFLICT (app_id)
            DO UPDATE SET
                game_name = EXCLUDED.game_name,
                category = EXCLUDED.category,
                updated_at = NOW();
        """, (app_id, name, category))

        cur.execute("""
            INSERT INTO gaming.player_snapshots (
                app_id, player_count, observed_at,
                source, collection_status
            )
            VALUES (%s, %s, %s, 'Steam', 'success')
            ON CONFLICT (app_id, observed_at)
            DO NOTHING;
        """, (app_id, count, timestamp))


def main():
    timestamp = datetime.now(timezone.utc)

    successful = 0
    failed = 0

    print("\n===== PULSE GAMING COLLECTOR =====")

    try:
        with psycopg.connect(**DB_CONFIG) as conn:

            print("Connected to Supabase!\n")

            for app_id, (name, category) in GAMES.items():

                try:
                    count = fetch_player_count(app_id)

                    save_snapshot(
                        conn,
                        app_id,
                        name,
                        category,
                        count,
                        timestamp
                    )

                    successful += 1
                    print(f"[SUCCESS] {name}: {count:,} players")

                except (
                    requests.exceptions.RequestException,
                    KeyError,
                    ValueError
                ) as error:

                    failed += 1
                    print(f"[FAILED] {name}: {error}")

        print("\n===== COLLECTION COMPLETE =====")
        print("Total games:", len(GAMES))
        print("Successful:", successful)
        print("Failed:", failed)

    except Exception as error:
        print("\nPipeline error:", error)


if __name__ == "__main__":
    main()
