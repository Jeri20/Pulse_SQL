-- Latest player count for each game, highest first
SELECT game_name, player_count, observed_at
FROM (
    SELECT DISTINCT ON (p.app_id) g.game_name, p.player_count, p.observed_at
    FROM gaming.player_snapshots p
    JOIN gaming.games g ON g.app_id = p.app_id
    ORDER BY p.app_id, p.observed_at DESC
) latest
ORDER BY player_count DESC;
