
import requests
import psycopg
import os

from dotenv import load_dotenv
from datetime import datetime, timezone
from psycopg.types.json import Jsonb

load_dotenv()

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

SPOTIFY_CHART_URL = (
    "https://charts-spotify-com-service.spotify.com/public/v0/charts"
)

CHART_NAME = "Weekly Top Songs Global"
COUNTRY_CODE = "GLOBAL"
SOURCE = "Spotify"

# --------------------------------------------------
# DATABASE CONNECTION
# --------------------------------------------------

def get_connection():
    return psycopg.connect(
        host=os.getenv("SUPABASE_HOST"),
        port=os.getenv("SUPABASE_PORT"),
        dbname=os.getenv("SUPABASE_DB"),
        user=os.getenv("SUPABASE_USER"),
        password=os.getenv("SUPABASE_PASSWORD"),
        sslmode="require"
    )


# --------------------------------------------------
# FETCH SPOTIFY CHART
# --------------------------------------------------

def fetch_chart():

    print("\nFetching Spotify Global Weekly Chart...")

    response = requests.get(
        SPOTIFY_CHART_URL,
        headers={"User-Agent": "Mozilla/5.0"},
        timeout=30
    )

    response.raise_for_status()

    data = response.json()

    charts = data.get("chartEntryViewResponses", [])

    if not charts:
        raise ValueError("No Spotify chart data returned.")

    chart = charts[0]

    entries = chart.get("entries", [])

    chart_date = chart["displayChart"]["date"]

    if not entries:
        raise ValueError("Spotify chart contains no entries.")

    print("Chart date:", chart_date)
    print("Songs fetched:", len(entries))

    return entries, chart_date


# --------------------------------------------------
# COLLECT AND STORE MUSIC DATA
# --------------------------------------------------

def collect_music():

    entries, chart_date = fetch_chart()

    chart_date = datetime.strptime(
        chart_date, "%Y-%m-%d"
    ).date()

    conn = get_connection()

    songs_saved = 0
    artists_saved = 0
    snapshots_saved = 0

    try:

        with conn.cursor() as cur:

            for entry in entries:

                metadata = entry["trackMetadata"]
                chart_data = entry["chartEntryData"]

                song_name = metadata.get("trackName")

                track_uri = metadata.get("trackUri")

                external_id = (
                    track_uri.split(":")[-1]
                    if track_uri else song_name
                )

                artists = metadata.get("artists", [])

                artist_names = [
                    artist.get("name", "")
                    for artist in artists
                    if artist.get("name")
                ]

                artist_data = [
                    {
                        "name": artist.get("name"),
                        "spotify_uri": artist.get("spotifyUri"),
                    }
                    for artist in artists
                ]

                current_rank = chart_data.get("currentRank")
                previous_rank = chart_data.get("previousRank")
                peak_rank = chart_data.get("peakRank")
                appearances = chart_data.get(
                    "appearancesOnChart"
                )
                consecutive = chart_data.get(
                    "consecutiveAppearancesOnChart"
                )

                # ----------------------------------
                # SAVE SONG
                # ----------------------------------

                cur.execute(
                    """
                    INSERT INTO music.catalog_items (
                        source,
                        external_id,
                        item_type,
                        name,
                        artist_name,
                        artwork_url,
                        genre
                    )
                    VALUES (%s, %s, 'track', %s, %s, %s, %s)
                    ON CONFLICT (
                        source, external_id, item_type
                    )
                    DO UPDATE SET
                        name = EXCLUDED.name,
                        artist_name = EXCLUDED.artist_name,
                        artwork_url = EXCLUDED.artwork_url,
                        genre = EXCLUDED.genre,
                        updated_at = NOW()
                    RETURNING item_id;
                    """,
                    (
                        SOURCE,
                        external_id,
                        song_name,
                        ", ".join(artist_names),
                        metadata.get("displayImageUri"),
                        Jsonb(artist_data)
                    )
                )

                item_id = cur.fetchone()[0]

                songs_saved += 1

                # ----------------------------------
                # SAVE ARTISTS
                # ----------------------------------

                for artist in artists:

                    artist_name = artist.get("name")

                    artist_uri = artist.get("spotifyUri")

                    if not artist_name:
                        continue

                    artist_id = (
                        artist_uri.split(":")[-1]
                        if artist_uri
                        else artist_name.lower().replace(" ", "_")
                    )

                    cur.execute(
                        """
                        INSERT INTO music.catalog_items (
                            source,
                            external_id,
                            item_type,
                            name
                        )
                        VALUES (%s, %s, 'artist', %s)
                        ON CONFLICT (
                            source, external_id, item_type
                        )
                        DO UPDATE SET
                            name = EXCLUDED.name,
                            updated_at = NOW()
                        RETURNING item_id;
                        """,
                        (
                            SOURCE,
                            artist_id,
                            artist_name
                        )
                    )

                    artists_saved += 1

                # ----------------------------------
                # SAVE CHART SNAPSHOT
                # ----------------------------------

                cur.execute(
                    """
                    INSERT INTO music.chart_snapshots (
                        item_id,
                        chart_name,
                        country_code,
                        chart_date,
                        chart_rank,
                        previous_rank,
                        rank_change,
                        metric_name,
                        metric_value
                    )
                    VALUES (
                        %s, %s, %s, %s, %s, %s, %s,
                        %s, %s
                    )
                    ON CONFLICT (
                        item_id,
                        chart_name,
                        country_code,
                        chart_date
                    )
                    DO UPDATE SET
                        chart_rank = EXCLUDED.chart_rank,
                        previous_rank = EXCLUDED.previous_rank,
                        rank_change = EXCLUDED.rank_change,
                        metric_name = EXCLUDED.metric_name,
                        metric_value = EXCLUDED.metric_value;
                    """,
                    (
                        item_id,
                        CHART_NAME,
                        COUNTRY_CODE,
                        chart_date,
                        current_rank,
                        previous_rank,
                        (
                            previous_rank - current_rank
                            if previous_rank and current_rank
                            else None
                        ),
                        "consecutive_chart_appearances",
                        consecutive
                    )
                )

                snapshots_saved += 1

        conn.commit()

        print("\n===== MUSIC COLLECTION SUMMARY =====")
        print("Songs saved:", songs_saved)
        print("Artist records processed:", artists_saved)
        print("Chart snapshots saved:", snapshots_saved)
        print("Chart date:", chart_date)
        print("Source:", SOURCE)
        print("====================================")

    except Exception:
        conn.rollback()
        raise

    finally:
        conn.close()


# --------------------------------------------------
# MAIN
# --------------------------------------------------

if __name__ == "__main__":

    collect_music()
