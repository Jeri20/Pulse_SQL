CREATE OR REPLACE VIEW public.pulse_overview AS
SELECT
    (SELECT COUNT(*) FROM gaming.games)
        AS games_tracked,

    (SELECT COUNT(*) FROM movies.titles)
        AS movies_tracked,

    (SELECT COUNT(*) FROM tv.shows)
        AS shows_tracked,

    (
        SELECT COUNT(*)
        FROM music.catalog_items
        WHERE source = 'Spotify'
          AND item_type = 'track'
    ) AS music_tracked;


GRANT SELECT ON public.pulse_overview TO anon;