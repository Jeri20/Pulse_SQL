# Pulse — Digital Entertainment Intelligence

**[View the live dashboard](https://pulsesql-dashboard.vercel.app/)**

**An automated data collection and analytics platform for Gaming, Movies, TV Shows, and Music.**

Pulse is a data-driven analytics engineering project designed to bring fragmented digital entertainment data into one centralized analytical platform.

Rather than relying on manually downloaded datasets, Pulse uses automated Python pipelines to retrieve information from external APIs, process incoming data, maintain historical records in PostgreSQL, and power interactive analytical dashboards.

The focus of the project is building a complete data workflow — from API extraction and database architecture to historical data modelling and visualization.


### Collection schedule

| Data | Runs | Time (IST) | Cron (UTC) |
|---|---|---|---|
| Steam games | Every 30 minutes | All day | `*/30 * * * *` |
| Movies | Daily | 12:00 AM | `30 18 * * *` |
| TV shows | Daily | 12:15 AM | `45 18 * * *` |
| Music | Weekly | Tuesday 12:30 AM | `0 19 * * 1` |

Times are scheduled times; GitHub Actions may start runs late.
Each workflow can also be started manually from the Actions tab.
Workflow files: [.github/workflows](.github/workflows)

### SQL

Schema, data checks and analysis queries are in [sql](sql).

---

## 1. What I Built

Pulse was designed around one central question:

**How can we continuously collect data from different entertainment platforms and turn it into meaningful insights?**

I built an automated data pipeline architecture that connects multiple external data sources to a centralized PostgreSQL database.

The platform currently covers four domains:

| Domain | Data collected |
|---|---|
| Gaming | Steam game rankings and concurrent player counts |
| Movies | Movie information and popularity trends |
| TV Shows | Show information and popularity trends |
| Music | Music catalog and chart information |

The system is designed to collect new data periodically, preserve previous observations, and make historical comparisons possible.

---

## 2. Data Engineering Architecture

The core of Pulse is its automated data collection and storage architecture.

Instead of manually collecting datasets, I developed independent Python pipelines for each entertainment category. Each pipeline communicates with its respective external API, extracts relevant information, processes the responses, and loads structured records into Supabase PostgreSQL.

### How the system works

```text
       EXTERNAL DATA SOURCES
       Steam | TMDB | Music APIs
                 |
                 v
       AUTOMATED PYTHON PIPELINES
                 |
         API Data Extraction
                 |
         Response Processing
                 |
          Data Validation
                 |
                 v
          POSTGRESQL DATABASE
              SUPABASE
                 |
       +---------+----------+
       |         |          |
    Gaming    Movies      TV
       |         |          |
       +---------+----------+
                 |
              Music
                 |
                 v
         HISTORICAL DATASETS
         Timestamped Snapshots
                 |
                 v
        SQL / SUPABASE QUERIES
                 |
                 v
         INTERACTIVE DASHBOARDS
```

### What makes the architecture useful?

The important design decision was to separate data collection from data visualization.

Python handles the extraction and loading process, PostgreSQL manages structured and historical records, and the frontend retrieves the stored data for analysis.

This allows the data collection process to run independently of the dashboard. New observations can be added without manually updating the website or replacing previous records.

---

## 3. Automated Data Collection

I developed separate Python-based ETL pipelines for Gaming, Movies, TV Shows, and Music.

Each pipeline follows an Extract, Transform, Load workflow:

**Extract:** Retrieve data from external APIs using HTTP requests.

**Transform:** Parse JSON responses, extract relevant attributes, and prepare structured records.

**Load:** Insert new records and update existing catalog information in PostgreSQL.

**Historical Tracking:** Store timestamped observations instead of simply overwriting previous values.

### Gaming Pipeline — Steam

The gaming pipeline uses Steam's most-played ranking endpoint to identify popular games and automatically select the Top 50.

For each selected game, it retrieves the Steam App ID, resolves the game name using Steam Store data, and fetches its current concurrent player count through an individual API request.

The collected information is then stored in PostgreSQL.

This eliminates the need to manually maintain a fixed list of games and allows the tracked list to adapt to changing rankings.

### Historical Snapshot Collection

One of the important aspects of Pulse is that it preserves observations over time.

For example:

| Collection time | Game | Current players |
|---|---|---:|
| 10:00 | Counter-Strike 2 | 590,000 |
| 10:30 | Counter-Strike 2 | 605,000 |
| 11:00 | Counter-Strike 2 | 615,000 |

Each observation is stored with its timestamp, making it possible to analyse player growth, declines, and historical patterns.

The same snapshot-based approach is used across the entertainment modules where historical collection is implemented.

---

## 4. Database Architecture and Data Modelling

I designed a PostgreSQL database hosted on Supabase, organized into separate schemas for each entertainment domain.

The database currently contains 10 tables across five schemas.

| Schema | Tables | Purpose |
|---|---|---|
| gaming | games, player_snapshots | Game metadata and player history |
| movies | titles, trend_snapshots | Movie information and historical trends |
| tv | shows, trend_snapshots | TV show information and historical trends |
| music | catalog_items, chart_snapshots | Music catalog and chart history |
| monitoring | etl_runs, raw_api_data | Pipeline execution and raw API records |

### Data Modelling Approach

The database separates relatively stable entity information from frequently changing observations.

For example, a game is stored once in `gaming.games`, while its changing player counts are stored as multiple records in `gaming.player_snapshots`.

This avoids repeatedly duplicating game metadata and creates a structured foundation for time-based analysis.

I also implemented database upsert operations and uniqueness constraints to maintain catalog records and prevent duplicate snapshots for the same collection timestamp.

---

## 5. Automated Workflow and Cloud Integration

To reduce manual execution, Pulse uses GitHub Actions to run Python collectors through scheduled workflows.

The automated process is:

```text
GitHub Actions
      |
      v
Execute Python Collector
      |
      v
Fetch External API Data
      |
      v
Process API Responses
      |
      v
Connect to Supabase
      |
      v
Store New Records
      |
      v
Dashboard Retrieves Updated Data
```

Supabase acts as the centralized cloud database, while GitHub Actions handles scheduled execution.

This separation makes the platform easier to maintain and allows individual collectors to operate independently.

---

## 6. Analytics and Visualization

The collected data is exposed through four dedicated analytical dashboards.

Built using HTML, CSS, JavaScript, and Chart.js, the dashboards convert stored records into visual comparisons and trend views.

| Dashboard | Analytical focus |
|---|---|
| Gaming | Concurrent players, rankings, historical player trends |
| Movies | Popularity rankings and movie trends |
| TV Shows | Popular shows and popularity comparisons |
| Music | Chart positions and music trends |

The frontend retrieves data from Supabase rather than making every dashboard request directly to external APIs.

This keeps the data collection layer independent from the presentation layer and ensures that historical analysis uses stored observations.

---

## 7. Technology Stack

| Component | Technology |
|---|---|
| Data Extraction | Python, Requests |
| Data Processing | Python |
| Database | PostgreSQL |
| Cloud Database | Supabase |
| Database Connectivity | Psycopg |
| Environment Management | python-dotenv |
| Frontend | HTML, CSS, JavaScript |
| Visualization | Chart.js |
| Automation | GitHub Actions |
| Version Control | Git, GitHub |

---

## 8. API Integrations

| Data source | Purpose | Documentation |
|---|---|---|
| Steam Charts API | Most-played game rankings | [Steam Charts Endpoint](https://api.steampowered.com/ISteamChartsService/GetMostPlayedGames/v1/) |
| Steam Player API | Current concurrent players | [Steam Player Endpoint](https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/) |
| Steam Store API | Game metadata | [Steam Store API](https://store.steampowered.com/api/appdetails?appids=730) |
| TMDB | Movie and TV information | [TMDB Documentation](https://developer.themoviedb.org/docs) |
| Music API | Music catalog and chart information | [Spotify API Documentation](https://developer.spotify.com/documentation/web-api) |

---

## 9. Key Engineering Decisions

**Independent data pipelines:** Each entertainment category has its own collector, allowing individual data sources to be maintained without coupling the entire system.

**Historical snapshot modelling:** Changing metrics are stored as timestamped records, preserving previous observations for trend analysis.

**Centralized cloud database:** Supabase PostgreSQL provides a common storage layer for all four domains.

**Automated collection:** Scheduled workflows reduce manual data retrieval and support continuous dataset growth.

**Separation of concerns:** Data extraction, storage, and dashboard visualization are handled as distinct components.

---

## 10. Future Enhancements

Planned improvements include expanding game coverage, developing more advanced SQL analytics, introducing additional historical comparisons, strengthening ETL monitoring, and integrating Power BI for deeper analytical reporting.

---

## 11. Project Links

**GitHub Repository:** https://github.com/Jeri20/Pulse_SQL

**Live Dashboard:** [https://pulsesql-dashboard.vercel.app/]

**Database Platform:** https://supabase.com/

---

### Pulse

*Turning fragmented entertainment data into a continuously growing source of analytical insights.*
