
-- ============================================================
-- PULSE
-- Digital Entertainment Intelligence
-- Database: pulse_db
-- PostgreSQL
-- ============================================================


-- ============================================================
-- 0. CREATE SCHEMAS
-- ============================================================

CREATE SCHEMA IF NOT EXISTS gaming;
CREATE SCHEMA IF NOT EXISTS movies;
CREATE SCHEMA IF NOT EXISTS tv;
CREATE SCHEMA IF NOT EXISTS music;
CREATE SCHEMA IF NOT EXISTS monitoring;


-- ============================================================
-- 1. GAMING MODULE
-- ============================================================

-- Master game information

CREATE TABLE IF NOT EXISTS gaming.games (
    app_id INTEGER PRIMARY KEY,

    game_name VARCHAR(300) NOT NULL,
    developer TEXT,
    publisher TEXT,

    release_date DATE,

    genre JSONB,
    category VARCHAR(150),

    platforms JSONB,
    operating_systems JSONB,

    price NUMERIC(12,2),
    is_free BOOLEAN,

    metacritic_score INTEGER,

    is_active BOOLEAN DEFAULT TRUE,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (price IS NULL OR price >= 0),
    CHECK (
        metacritic_score IS NULL
        OR metacritic_score BETWEEN 0 AND 100
    )
);


-- Historical concurrent player information

CREATE TABLE IF NOT EXISTS gaming.player_snapshots (
    snapshot_id BIGSERIAL PRIMARY KEY,

    app_id INTEGER NOT NULL
        REFERENCES gaming.games(app_id),

    player_count INTEGER,

    observed_at TIMESTAMPTZ NOT NULL,

    source VARCHAR(100) DEFAULT 'Steam',

    collection_status VARCHAR(30) DEFAULT 'success',

    CHECK (player_count IS NULL OR player_count >= 0),

    CHECK (
        collection_status IN ('success', 'failed')
    ),

    CHECK (
        collection_status <> 'success'
        OR player_count IS NOT NULL
    ),

    UNIQUE (app_id, observed_at)
);


-- ============================================================
-- 2. MOVIES MODULE
-- ============================================================

-- Master movie information

CREATE TABLE IF NOT EXISTS movies.titles (
    tmdb_id INTEGER PRIMARY KEY,

    title VARCHAR(300) NOT NULL,
    original_title VARCHAR(300),

    overview TEXT,
    tagline TEXT,

    release_date DATE,

    runtime INTEGER,

    original_language VARCHAR(10),

    production_countries JSONB,
    genres JSONB,

    budget BIGINT,
    revenue BIGINT,

    popularity NUMERIC(14,4),

    vote_average NUMERIC(5,2),
    vote_count INTEGER,

    poster_path TEXT,
    backdrop_path TEXT,

    status VARCHAR(100),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (runtime IS NULL OR runtime >= 0),
    CHECK (budget IS NULL OR budget >= 0),
    CHECK (revenue IS NULL OR revenue >= 0),
    CHECK (vote_count IS NULL OR vote_count >= 0),
    CHECK (
        vote_average IS NULL
        OR vote_average BETWEEN 0 AND 10
    )
);


-- Historical movie trending information

CREATE TABLE IF NOT EXISTS movies.trend_snapshots (
    snapshot_id BIGSERIAL PRIMARY KEY,

    tmdb_id INTEGER NOT NULL
        REFERENCES movies.titles(tmdb_id),

    snapshot_date DATE NOT NULL,

    time_window VARCHAR(10) NOT NULL,

    trend_rank INTEGER,

    popularity NUMERIC(14,4),

    vote_average NUMERIC(5,2),
    vote_count INTEGER,

    source VARCHAR(100) DEFAULT 'TMDB',

    collected_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (time_window IN ('day', 'week')),
    CHECK (trend_rank IS NULL OR trend_rank > 0),
    CHECK (vote_count IS NULL OR vote_count >= 0),

    UNIQUE (tmdb_id, snapshot_date, time_window)
);


-- ============================================================
-- 3. TV SHOWS MODULE
-- ============================================================

-- Master TV show information

CREATE TABLE IF NOT EXISTS tv.shows (
    tmdb_id INTEGER PRIMARY KEY,

    name VARCHAR(300) NOT NULL,
    original_name VARCHAR(300),

    overview TEXT,

    first_air_date DATE,
    last_air_date DATE,

    number_of_seasons INTEGER,
    number_of_episodes INTEGER,

    original_language VARCHAR(10),

    production_countries JSONB,
    genres JSONB,

    popularity NUMERIC(14,4),

    vote_average NUMERIC(5,2),
    vote_count INTEGER,

    poster_path TEXT,
    backdrop_path TEXT,

    status VARCHAR(100),

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (
        number_of_seasons IS NULL
        OR number_of_seasons >= 0
    ),

    CHECK (
        number_of_episodes IS NULL
        OR number_of_episodes >= 0
    ),

    CHECK (vote_count IS NULL OR vote_count >= 0),

    CHECK (
        vote_average IS NULL
        OR vote_average BETWEEN 0 AND 10
    )
);


-- Historical TV show trending information

CREATE TABLE IF NOT EXISTS tv.trend_snapshots (
    snapshot_id BIGSERIAL PRIMARY KEY,

    tmdb_id INTEGER NOT NULL
        REFERENCES tv.shows(tmdb_id),

    snapshot_date DATE NOT NULL,

    time_window VARCHAR(10) NOT NULL,

    trend_rank INTEGER,

    popularity NUMERIC(14,4),

    vote_average NUMERIC(5,2),
    vote_count INTEGER,

    source VARCHAR(100) DEFAULT 'TMDB',

    collected_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (time_window IN ('day', 'week')),
    CHECK (trend_rank IS NULL OR trend_rank > 0),
    CHECK (vote_count IS NULL OR vote_count >= 0),

    UNIQUE (tmdb_id, snapshot_date, time_window)
);


-- ============================================================
-- 4. MUSIC MODULE
-- ============================================================

-- Master music catalog
-- Supports tracks, artists and albums

CREATE TABLE IF NOT EXISTS music.catalog_items (
    item_id BIGSERIAL PRIMARY KEY,

    source VARCHAR(100) NOT NULL,

    external_id VARCHAR(200) NOT NULL,

    item_type VARCHAR(20) NOT NULL,

    name VARCHAR(300) NOT NULL,

    artist_name VARCHAR(300),
    album_name VARCHAR(300),

    genre JSONB,

    release_date DATE,

    duration_ms INTEGER,

    artwork_url TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (
        item_type IN ('track', 'artist', 'album')
    ),

    CHECK (
        duration_ms IS NULL
        OR duration_ms >= 0
    ),

    UNIQUE (source, external_id, item_type)
);


-- Historical music chart information

CREATE TABLE IF NOT EXISTS music.chart_snapshots (
    snapshot_id BIGSERIAL PRIMARY KEY,

    item_id BIGINT NOT NULL
        REFERENCES music.catalog_items(item_id),

    chart_name VARCHAR(200) NOT NULL,

    country_code VARCHAR(10) DEFAULT 'GLOBAL',

    chart_date DATE NOT NULL,

    chart_rank INTEGER,

    previous_rank INTEGER,

    rank_change INTEGER,

    metric_name VARCHAR(100),

    metric_value NUMERIC(20,4),

    collected_at TIMESTAMPTZ DEFAULT NOW(),

    CHECK (chart_rank IS NULL OR chart_rank > 0),

    CHECK (
        previous_rank IS NULL
        OR previous_rank > 0
    ),

    UNIQUE (
        item_id,
        chart_name,
        country_code,
        chart_date
    )
);


-- ============================================================
-- 5. MONITORING MODULE
-- ============================================================

-- Tracks every ETL pipeline execution

CREATE TABLE IF NOT EXISTS monitoring.etl_runs (
    run_id BIGSERIAL PRIMARY KEY,

    project_name VARCHAR(100),

    source_name VARCHAR(100) NOT NULL,

    started_at TIMESTAMPTZ DEFAULT NOW(),

    completed_at TIMESTAMPTZ,

    records_processed INTEGER DEFAULT 0,

    records_inserted INTEGER DEFAULT 0,

    records_updated INTEGER DEFAULT 0,

    execution_duration_seconds NUMERIC(12,2),

    status VARCHAR(30),

    error_message TEXT,

    CHECK (
        status IS NULL
        OR status IN ('running', 'success', 'failed')
    ),

    CHECK (records_processed >= 0),
    CHECK (records_inserted >= 0),
    CHECK (records_updated >= 0)
);


-- Stores original API responses for traceability
-- Useful for debugging and future data extraction

CREATE TABLE IF NOT EXISTS monitoring.raw_api_data (
    raw_id BIGSERIAL PRIMARY KEY,

    source_name VARCHAR(100) NOT NULL,

    endpoint TEXT,

    external_id VARCHAR(200),

    response_data JSONB NOT NULL,

    http_status INTEGER,

    fetched_at TIMESTAMPTZ DEFAULT NOW(),

    processing_status VARCHAR(30) DEFAULT 'pending',

    CHECK (
        processing_status IN (
            'pending',
            'processed',
            'failed'
        )
    )
);


-- ============================================================
-- 6. INDEXES
-- ============================================================

-- Gaming indexes

CREATE INDEX IF NOT EXISTS idx_games_name
ON gaming.games(game_name);

CREATE INDEX IF NOT EXISTS idx_games_active
ON gaming.games(is_active);

CREATE INDEX IF NOT EXISTS idx_player_snapshots_time
ON gaming.player_snapshots(observed_at);

CREATE INDEX IF NOT EXISTS idx_player_snapshots_game_time
ON gaming.player_snapshots(app_id, observed_at);


-- Movies indexes

CREATE INDEX IF NOT EXISTS idx_movies_release_date
ON movies.titles(release_date);

CREATE INDEX IF NOT EXISTS idx_movies_popularity
ON movies.titles(popularity DESC);

CREATE INDEX IF NOT EXISTS idx_movie_snapshots_date
ON movies.trend_snapshots(snapshot_date);

CREATE INDEX IF NOT EXISTS idx_movie_snapshots_rank
ON movies.trend_snapshots(snapshot_date, trend_rank);


-- TV indexes

CREATE INDEX IF NOT EXISTS idx_tv_first_air_date
ON tv.shows(first_air_date);

CREATE INDEX IF NOT EXISTS idx_tv_popularity
ON tv.shows(popularity DESC);

CREATE INDEX IF NOT EXISTS idx_tv_snapshots_date
ON tv.trend_snapshots(snapshot_date);

CREATE INDEX IF NOT EXISTS idx_tv_snapshots_rank
ON tv.trend_snapshots(snapshot_date, trend_rank);


-- Music indexes

CREATE INDEX IF NOT EXISTS idx_music_item_name
ON music.catalog_items(name);

CREATE INDEX IF NOT EXISTS idx_music_item_type
ON music.catalog_items(item_type);

CREATE INDEX IF NOT EXISTS idx_music_chart_date
ON music.chart_snapshots(chart_date);

CREATE INDEX IF NOT EXISTS idx_music_chart_rank
ON music.chart_snapshots(chart_date, chart_rank);

CREATE INDEX IF NOT EXISTS idx_music_item_chart
ON music.chart_snapshots(item_id, chart_date);


-- Monitoring indexes

CREATE INDEX IF NOT EXISTS idx_etl_runs_started
ON monitoring.etl_runs(started_at);

CREATE INDEX IF NOT EXISTS idx_etl_runs_status
ON monitoring.etl_runs(status);

CREATE INDEX IF NOT EXISTS idx_raw_api_fetched
ON monitoring.raw_api_data(fetched_at);


-- ============================================================
-- 7. DATABASE SETUP COMPLETE
-- ============================================================

