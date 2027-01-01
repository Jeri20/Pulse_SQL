-- Most recent data per domain: an old date suggests a collector has stopped
SELECT 'gaming' AS domain, MAX(observed_at)::date AS latest FROM gaming.player_snapshots
UNION ALL SELECT 'movies', MAX(snapshot_date) FROM movies.trend_snapshots
UNION ALL SELECT 'tv', MAX(snapshot_date) FROM tv.trend_snapshots
UNION ALL SELECT 'music', MAX(chart_date) FROM music.chart_snapshots;
