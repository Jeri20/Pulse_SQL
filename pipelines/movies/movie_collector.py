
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
# 2. FETCH MOVIES FROM TMDB
# ==================================================

def fetch_movies(endpoint, pages=1):

    all_movies = []

    for page in range(1, pages + 1):

        response = requests.get(
            f"{BASE_URL}/{endpoint}",
            headers=HEADERS,
            params={"page": page},
            timeout=30
        )

        response.raise_for_status()

        data = response.json()

        all_movies.extend(data.get("results", []))

    return all_movies


def fetch_movie_details(tmdb_id):

    response = requests.get(
        f"{BASE_URL}/movie/{tmdb_id}",
        headers=HEADERS,
        timeout=30
    )

    response.raise_for_status()

    return response.json()


# ==================================================
# 3. SAVE MOVIE DETAILS
# ==================================================

def save_movie(conn, movie):

    with conn.cursor() as cur:

        cur.execute("""
            INSERT INTO movies.titles (
                tmdb_id,
                title,
                original_title,
                overview,
                tagline,
                release_date,
                runtime,
                original_language,
                production_countries,
                genres,
                budget,
                revenue,
                popularity,
                vote_average,
                vote_count,
                poster_path,
                backdrop_path,
                status
            )
            VALUES (
                %s, %s, %s, %s, %s, %s, %s, %s, %s,
                %s, %s, %s, %s, %s, %s, %s, %s, %s
            )
            ON CONFLICT (tmdb_id)
            DO UPDATE SET
                title = EXCLUDED.title,
                original_title = EXCLUDED.original_title,
                overview = EXCLUDED.overview,
                tagline = EXCLUDED.tagline,
                release_date = EXCLUDED.release_date,
                runtime = EXCLUDED.runtime,
                original_language = EXCLUDED.original_language,
                production_countries = EXCLUDED.production_countries,
                genres = EXCLUDED.genres,
                budget = EXCLUDED.budget,
                revenue = EXCLUDED.revenue,
                popularity = EXCLUDED.popularity,
                vote_average = EXCLUDED.vote_average,
                vote_count = EXCLUDED.vote_count,
                poster_path = EXCLUDED.poster_path,
                backdrop_path = EXCLUDED.backdrop_path,
                status = EXCLUDED.status,
                updated_at = NOW();
        """, (
            movie["id"],
            movie.get("title"),
            movie.get("original_title"),
            movie.get("overview"),
            movie.get("tagline"),
            movie.get("release_date") or None,
            movie.get("runtime"),
            movie.get("original_language"),
            Jsonb(movie["production_countries"])
                if movie.get("production_countries") is not None else None,
            Jsonb(movie["genres"])
                if movie.get("genres") is not None else None,
            movie.get("budget"),
            movie.get("revenue"),
            movie.get("popularity"),
            movie.get("vote_average"),
            movie.get("vote_count"),
            movie.get("poster_path"),
            movie.get("backdrop_path"),
            movie.get("status")
        ))


# ==================================================
# 4. SAVE TREND SNAPSHOTS
# ==================================================

def save_snapshot(conn, movie, rank, time_window, snapshot_date):

    with conn.cursor() as cur:

        cur.execute("""
            INSERT INTO movies.trend_snapshots (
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
            movie["id"],
            snapshot_date,
            time_window,
            rank,
            movie.get("popularity"),
            movie.get("vote_average"),
            movie.get("vote_count")
        ))


# ==================================================
# 5. MAIN PIPELINE
# ==================================================

def main():

    if not TMDB_TOKEN:
        raise ValueError(
            "TMDB_BEARER_TOKEN is missing from .env"
        )

    snapshot_date = datetime.now(timezone.utc).date()

    print("\n========== PULSE MOVIES COLLECTOR ==========\n")

    # Fetch daily trends
    daily_trending = fetch_movies(
        "trending/movie/day",
        pages=PAGES_TO_FETCH
    )

    # Fetch weekly trends
    weekly_trending = fetch_movies(
        "trending/movie/week",
        pages=PAGES_TO_FETCH
    )

    # Fetch popular movies
    popular_movies = fetch_movies(
        "movie/popular",
        pages=PAGES_TO_FETCH
    )

    print("Daily trending:", len(daily_trending))
    print("Weekly trending:", len(weekly_trending))
    print("Popular movies:", len(popular_movies))

    # Combine lists and remove duplicate movie IDs
    all_movies = {}

    for movie in (
        daily_trending +
        weekly_trending +
        popular_movies
    ):
        all_movies[movie["id"]] = movie

    print("Unique movies to process:", len(all_movies))

    successful = 0
    failed = 0

    saved_ids = set()

    try:

        with psycopg.connect(**DB_CONFIG) as conn:

            print("\nConnected to Supabase!\n")

            # Fetch full details and save movie catalogue
            for tmdb_id in all_movies:

                try:

                    details = fetch_movie_details(tmdb_id)

                    save_movie(conn, details)

                    saved_ids.add(tmdb_id)
                    successful += 1

                    print(
                        f"[SAVED] {details.get('title')}"
                    )

                except requests.exceptions.RequestException as error:

                    failed += 1

                    print(
                        f"[FAILED] TMDB ID {tmdb_id}: {error}"
                    )

            # Save daily trending snapshots
            for rank, movie in enumerate(
                daily_trending,
                start=1
            ):

                if movie["id"] not in saved_ids:
                    continue

                save_snapshot(
                    conn,
                    movie,
                    rank,
                    "day",
                    snapshot_date
                )

            # Save weekly trending snapshots
            for rank, movie in enumerate(
                weekly_trending,
                start=1
            ):

                if movie["id"] not in saved_ids:
                    continue

                save_snapshot(
                    conn,
                    movie,
                    rank,
                    "week",
                    snapshot_date
                )

        print("\n========== COLLECTION COMPLETE ==========")
        print("Unique movies:", len(all_movies))
        print("Successfully saved:", successful)
        print("Failed metadata requests:", failed)
        print("Daily snapshots:", sum(
            1 for m in daily_trending if m["id"] in saved_ids
        ))
        print("Weekly snapshots:", sum(
            1 for m in weekly_trending if m["id"] in saved_ids
        ))
        print("Snapshot date:", snapshot_date)

    except Exception as error:

        print("\nPipeline error:", error)


if __name__ == "__main__":
    main()
