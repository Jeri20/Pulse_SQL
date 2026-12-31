
import os
import psycopg
from dotenv import load_dotenv

# Load credentials from .env
load_dotenv()

DB_CONFIG = {
    "host": os.getenv("SUPABASE_HOST"),
    "port": os.getenv("SUPABASE_PORT"),
    "dbname": os.getenv("SUPABASE_DB"),
    "user": os.getenv("SUPABASE_USER"),
    "password": os.getenv("SUPABASE_PASSWORD"),
    "sslmode": "require"
}

# Check that credentials exist
missing = [key for key, value in DB_CONFIG.items() if not value]

if missing:
    raise ValueError(f"Missing environment variables: {missing}")

try:
    with psycopg.connect(**DB_CONFIG) as conn:
        with conn.cursor() as cur:
            cur.execute("""
                SELECT current_database(), current_user;
            """)
            database, user = cur.fetchone()

            print("Successfully connected to Supabase!")
            print("Database:", database)
            print("User:", user)

except Exception as error:
    print("Connection failed:", error)
