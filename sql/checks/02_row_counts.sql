-- Record count for every table
SELECT 'gaming.games' AS table_name, COUNT(*) AS total_records FROM gaming.games
UNION ALL
SELECT 'gaming.player_snapshots' AS table_name, COUNT(*) AS total_records FROM gaming.player_snapshots
UNION ALL
SELECT 'movies.titles' AS table_name, COUNT(*) AS total_records FROM movies.titles
UNION ALL
SELECT 'movies.trend_snapshots' AS table_name, COUNT(*) AS total_records FROM movies.trend_snapshots
UNION ALL
SELECT 'tv.shows' AS table_name, COUNT(*) AS total_records FROM tv.shows
UNION ALL
SELECT 'tv.trend_snapshots' AS table_name, COUNT(*) AS total_records FROM tv.trend_snapshots
UNION ALL
SELECT 'music.catalog_items' AS table_name, COUNT(*) AS total_records FROM music.catalog_items
UNION ALL
SELECT 'music.chart_snapshots' AS table_name, COUNT(*) AS total_records FROM music.chart_snapshots
UNION ALL
SELECT 'monitoring.etl_runs' AS table_name, COUNT(*) AS total_records FROM monitoring.etl_runs
UNION ALL
SELECT 'monitoring.raw_api_data' AS table_name, COUNT(*) AS total_records FROM monitoring.raw_api_data
;
