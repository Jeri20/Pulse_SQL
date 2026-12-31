
import os
import requests
import psycopg

from datetime import datetime, timezone
from dotenv import load_dotenv
from psycopg.types.json import Jsonb


# ==================================================
# 1. CONFIGURATION
# ==================================================

load_dotenv()

DB_CONFIG = {
    "host": os.getenv("SUPABASE_HOST"),
    "port": os.getenv("SUPABASE_PORT"),
    "dbname": os.getenv("SUPABASE_DB"),
    "user": os.getenv("SUPABASE_USER"),
    "password": os.getenv("SUPABASE_PASSWORD"),
    "sslmode": "require"
}

TMDB_TOKEN = os.getenv("TMDB_BEARER_TOKEN")

BASE_URL = "https://api.themoviedb.org/3"

HEADERS = {
    "Authorization": f"Bearer {TMDB_TOKEN}",
    "accept": "application/json"
}

PAGES_TO_FETCH = 2


# ==================================================
# 2. FETCH TV SHOWS FROM TMDB
# ==================================================

def fetch_shows(endpoint, pages=1):

    all_shows = []

    for page in range(1, pages + 1):

        response = requests.get(
            f"{BASE_URL}/{endpoint}",
            headers=HEADERS,
            params={"page": page},
            timeout=30
        )

        response.raise_for_status()

        data = response.json()

        all_shows.extend(data.get("results", []))

    return all_shows


def fetch_show_details(tmdb_id):

    response = requests.get(
        f"{BASE_URL}/tv/{tmdb_id}",
        headers=HEADERS,
        timeout=30
    )

    response.raise_for_status()

    return response.json()


# ==================================================
# 3. SAVE TV SHOW DETAILS
# ==================================================

def save_show(conn, show):

    with conn.cursor() as cur:

        cur.execute("""
            INSERT INTO tv.shows (
                tmdb_id,
                name,
                original_name,
                overview,
                first_air_date,
                last_air_date,
                number_of_seasons,
                number_of_episodes,
                original_language,
                production_countries,
                genres,
                popularity,
                vote_average,
                vote_count,
                poster_path,
                backdrop_path,
                status
            )
            VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s, %s, %s, %s
            )

            ON CONFLICT (tmdb_id)
            DO UPDATE SET
                name = EXCLUDED.name,
                original_name = EXCLUDED.original_name,
                overview = EXCLUDED.overview,
                first_air_date = EXCLUDED.first_air_date,
                last_air_date = EXCLUDED.last_air_date,
                number_of_seasons = EXCLUDED.number_of_seasons,
                number_of_episodes = EXCLUDED.number_of_episodes,
                original_language = EXCLUDED.original_language,
                production_countries = EXCLUDED.production_countries,
                genres = EXCLUDED.genres,
                popularity = EXCLUDED.popularity,
                vote_average = EXCLUDED.vote_average,
                vote_count = EXCLUDED.vote_count,
                poster_path = EXCLUDED.poster_path,
                backdrop_path = EXCLUDED.backdrop_path,
                status = EXCLUDED.status,
                updated_at = NOW();

        """, (
            show["id"],
            show.get("name"),
            show.get("original_name"),
            show.get("overview"),
            show.get("first_air_date") or None,
            show.get("last_air_date") or None,
            show.get("number_of_seasons"),
            show.get("number_of_episodes"),
            show.get("original_language"),
            Jsonb(show["production_countries"])
                if show.get("production_countries") is not None else None,
            Jsonb(show["genres"])
                if show.get("genres") is not None else None,
            show.get("popularity"),
            show.get("vote_average"),
            show.get("vote_count"),
            show.get("poster_path"),
            show.get("backdrop_path"),
            show.get("status")
        ))


# ==================================================
# 4. SAVE HISTORICAL TREND SNAPSHOTS
# ==================================================

def save_snapshot(conn, show, rank, time_window, snapshot_date):

    with conn.cursor() as cur:

        cur.execute("""
            INSERT INTO tv.trend_snapshots (
                tmdb_id,
                snapshot_date,
                time_window,
                trend_rank,
                popularity,
                vote_average,
                vote_count,
                source
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, 'TMDB')

            ON CONFLICT (
                tmdb_id,
                snapshot_date,
                time_window
            )
            DO UPDATE SET
                trend_rank = EXCLUDED.trend_rank,
                popularity = EXCLUDED.popularity,
                vote_average = EXCLUDED.vote_average,
                vote_count = EXCLUDED.vote_count,
                source = EXCLUDED.source,
                collected_at = NOW();

        """, (
            show["id"],
            snapshot_date,
            time_window,
            rank,
            show.get("popularity"),
            show.get("vote_average"),
            show.get("vote_count")
        ))


# ==================================================
# 5. MAIN COLLECTION PIPELINE
# ==================================================

def main():

    if not TMDB_TOKEN:
        raise ValueError(
            "TMDB_BEARER_TOKEN is missing from .env"
        )

    snapshot_date = datetime.now(timezone.utc).date()

    print("\n========== PULSE TV COLLECTOR ==========\n")

    # Fetch daily trending TV shows
    daily_trending = fetch_shows(
        "trending/tv/day",
        pages=PAGES_TO_FETCH
    )

    # Fetch weekly trending TV shows
    weekly_trending = fetch_shows(
        "trending/tv/week",
        pages=PAGES_TO_FETCH
    )

    # Fetch popular TV shows
    popular_shows = fetch_shows(
        "tv/popular",
        pages=PAGES_TO_FETCH
    )

    print("Daily trending:", len(daily_trending))
    print("Weekly trending:", len(weekly_trending))
    print("Popular shows:", len(popular_shows))

    # Combine lists and remove duplicate show IDs
    all_shows = {}

    for show in (
        daily_trending +
        weekly_trending +
        popular_shows
    ):
        all_shows[show["id"]] = show

    print("Unique shows to process:", len(all_shows))

    successful = 0
    failed = 0

    saved_ids = set()

    try:

        with psycopg.connect(**DB_CONFIG) as conn:

            print("\nConnected to Supabase!\n")

            # Fetch full details and save show catalogue
            for tmdb_id in all_shows:

                try:

                    details = fetch_show_details(tmdb_id)

                    save_show(conn, details)

                    saved_ids.add(tmdb_id)
                    successful += 1

                    print(
                        f"[SAVED] {details.get('name')}"
                    )

                except requests.exceptions.RequestException as error:

                    failed += 1

                    print(
                        f"[FAILED] TMDB ID {tmdb_id}: {error}"
                    )

            # Save daily trending snapshots
            for rank, show in enumerate(
                daily_trending,
                start=1
            ):

                if show["id"] not in saved_ids:
                    continue

                save_snapshot(
                    conn,
                    show,
                    rank,
                    "day",
                    snapshot_date
                )

            # Save weekly trending snapshots
            for rank, show in enumerate(
                weekly_trending,
                start=1
            ):

                if show["id"] not in saved_ids:
                    continue

                save_snapshot(
                    conn,
                    show,
                    rank,
                    "week",
                    snapshot_date
                )

        print("\n========== COLLECTION COMPLETE ==========")
        print("Unique shows:", len(all_shows))
        print("Successfully saved:", successful)
        print("Failed metadata requests:", failed)

        print("Daily snapshots:", sum(
            1 for s in daily_trending if s["id"] in saved_ids
        ))

        print("Weekly snapshots:", sum(
            1 for s in weekly_trending if s["id"] in saved_ids
        ))

        print("Snapshot date:", snapshot_date)

    except Exception as error:

        print("\nPipeline error:", error)


if __name__ == "__main__":
    main()
