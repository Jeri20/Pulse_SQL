
/* ==========================================
   PULSE MOVIES DASHBOARD
   Source: TMDB
   Supabase: movies.titles
             movies.trend_snapshots
========================================== */

const moviesClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let allMovies = [];
let movieSnapshots = [];
let moviesCharts = {};
let moviesLoading = false;

const ACCENT = "#ff5da2";

const CHART_COLORS = [
    "#ff5da2",
    "#b9d9ff",
    "#ffe59b",
    "#c8edbd",
    "#bba7ee",
    "#ffad82",
    "#8bd5d0",
    "#f3a6c7"
];

const byId = id => document.getElementById(id);

function numberFormat(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

function dateFormat(value) {
    if (!value) return "—";

    const date = new Date(value + "T00:00:00");

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function safeNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
}

function showError(error) {
    console.error("Movies dashboard error:", error);

    const box = byId("movie-error");

    if (box) {
        box.hidden = false;
        box.textContent =
            "Unable to load movie data: " +
            (error.message || error);
    }
}

function setText(id, value) {
    const element = byId(id);

    if (element) {
        element.textContent = value ?? "—";
    }
}

function posterURL(path, size = "w500") {
    if (!path) return "";

    if (path.startsWith("http")) {
        return path;
    }

    return `https://image.tmdb.org/t/p/${size}${path}`;
}

// ==========================================
// CHART CONTAINER SUPPORT
// ==========================================

function findCanvas(ids) {
    for (const id of ids) {
        const canvas = byId(id);

        if (canvas) return canvas;
    }

    return null;
}

function makeChart(ids, type, labels, datasets, extraOptions = {}) {

    const canvas = findCanvas(
        Array.isArray(ids) ? ids : [ids]
    );

    if (!canvas) {
        console.warn("Chart canvas not found:", ids);
        return;
    }

    const id = canvas.id;

    if (moviesCharts[id]) {
        moviesCharts[id].destroy();
    }

    // Give the canvas a visible chart area.
    const wrapper = canvas.parentElement;

    if (wrapper) {
        wrapper.style.position = "relative";
        wrapper.style.height = "300px";
        wrapper.style.minHeight = "260px";
        wrapper.style.width = "100%";
    }

    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";

    const isCircular =
        type === "doughnut" ||
        type === "pie";

    const preparedDatasets = datasets.map((dataset, index) => {

        const color =
            CHART_COLORS[index % CHART_COLORS.length];

        return {
            backgroundColor: isCircular
                ? CHART_COLORS
                : color,

            borderColor: color,
            borderWidth: type === "line" ? 3 : 1,
            borderRadius: type === "bar" ? 6 : 0,

            tension: 0.35,
            pointRadius: type === "line" ? 4 : 3,
            pointHoverRadius: 7,

            ...dataset
        };
    });

    const defaultOptions = {
        responsive: true,
        maintainAspectRatio: false,

        animation: {
            duration: 700
        },

        plugins: {
            legend: {
                display: isCircular || preparedDatasets.length > 1,
                position: "bottom"
            },

            tooltip: {
                enabled: true
            }
        },

        scales: isCircular ? {} : {
            x: {
                ticks: {
                    maxRotation: 35,
                    minRotation: 0
                }
            },

            y: {
                beginAtZero: true
            }
        }
    };

    moviesCharts[id] = new Chart(canvas, {
        type,

        data: {
            labels,
            datasets: preparedDatasets
        },

        options: {
            ...defaultOptions,
            ...extraOptions,

            plugins: {
                ...defaultOptions.plugins,
                ...(extraOptions.plugins || {})
            },

            scales: {
                ...defaultOptions.scales,
                ...(extraOptions.scales || {})
            }
        }
    });
}

// ==========================================
// FEATURED MOVIE
// ==========================================

function updateFeaturedMovie(movie, latestDate) {

    if (!movie) {
        setText("featured-title", "No current leader");
        setText("featured-subtitle", "Waiting for trend data.");
        setText("featured-metric", "—");
        setText("featured-date", "—");

        const image = byId("featured-image");

        if (image) image.removeAttribute("src");

        return;
    }

    const title = movie.title || "Unknown movie";

    const rank = movie.trend_rank != null
        ? "#" + movie.trend_rank
        : "Not currently ranked";

    const popularity = safeNumber(
        movie.trend_popularity ?? movie.popularity
    ).toFixed(1);

    const rating = safeNumber(movie.vote_average).toFixed(1);

    const release = dateFormat(movie.release_date);

    const imageURL = posterURL(movie.poster_path);

    setText("featured-title", title);

    setText(
        "featured-subtitle",
        movie.overview || movie.tagline || "A movie currently tracked by TMDB."
    );

    setText(
        "featured-metric",
        "TMDB TREND RANK " + rank
    );

    setText(
        "featured-date",
        "Updated " + dateFormat(latestDate)
    );

    setText("featured-rank", rank);
    setText("featured-popularity", popularity);
    setText("featured-rating", rating);
    setText("featured-release-date", release);

    setText("featured-updated", "LIVE FROM PULSE DATA");

    const image = byId("featured-image");

    if (image) {
        image.alt = title + " poster";

        if (imageURL) {
            image.src = imageURL;
            image.onerror = () => {
                image.onerror = null;

                const fallback = posterURL(
                    movie.backdrop_path,
                    "w780"
                );

                if (fallback) {
                    image.src = fallback;
                } else {
                    image.style.visibility = "hidden";
                }
            };
        } else {
            image.removeAttribute("src");
        }
    }

    // If the HTML does not already contain four fact fields,
    // create a small facts row inside the featured card.
    const existingFacts = [
        "featured-rank",
        "featured-popularity",
        "featured-rating",
        "featured-release-date"
    ];

    const hasAllFacts = existingFacts.every(id => byId(id));

    if (!hasAllFacts) {
        const copy = document.querySelector(".featured-copy");

        if (copy) {
            let facts = byId("featured-facts");

            if (!facts) {
                facts = document.createElement("div");
                facts.id = "featured-facts";
                facts.className = "featured-meta";

                copy.appendChild(facts);
            }

            facts.innerHTML = "";

            const values = [
                ["TMDB TREND RANK", rank],
                ["POPULARITY", popularity],
                ["RATING", rating + " / 10"],
                ["RELEASE DATE", release]
            ];

            values.forEach(([label, value]) => {
                const item = document.createElement("span");
                const heading = document.createElement("small");
                const strong = document.createElement("strong");

                heading.textContent = label;
                strong.textContent = value;

                item.append(heading, strong);
                facts.appendChild(item);
            });
        }
    }
}

// ==========================================
// TOP FIVE MOVIES
// ==========================================

function renderTopFive(movies) {

    const gallery = byId("top-gallery");

    if (!gallery) return;

    gallery.innerHTML = "";

    movies.slice(0, 5).forEach((movie, index) => {

        const card = document.createElement("article");
        card.className = "top-gallery-card";

        const image = document.createElement("img");
        image.className = "top-gallery-poster";
        image.loading = "lazy";
        image.alt = movie.title + " poster";

        const poster = posterURL(movie.poster_path, "w342");

        if (poster) {
            image.src = poster;
        } else {
            image.style.display = "none";
        }

        const rank = document.createElement("span");
        rank.className = "gallery-rank";
        rank.textContent = "#" + (index + 1);

        const title = document.createElement("h3");
        title.textContent = movie.title;

        const info = document.createElement("p");

        info.textContent = movie.trend_rank != null
            ? "Trend rank #" + movie.trend_rank
            : "Popularity " + safeNumber(movie.popularity).toFixed(1);

        card.append(image, rank, title, info);

        gallery.appendChild(card);
    });

    if (!movies.length) {
        gallery.textContent = "No trending movies available.";
    }
}

// ==========================================
// CHART 1 — TOP 10 MOVIES
// ==========================================

function updateRankingChart() {

    const top = allMovies.slice(0, 10);

    makeChart(
        "movies-ranking-chart",
        "bar",
        top.map(movie => movie.title),

        [{
            label: "TMDB Popularity",

            data: top.map(movie =>
                safeNumber(movie.popularity)
            ),

            backgroundColor: ACCENT
        }],

        {
            indexAxis: "y",

            plugins: {
                legend: {
                    display: false
                }
            }
        }
    );
}

// ==========================================
// CHART 2 — HISTORICAL TREND RANK
// ==========================================

function updateHistoryChart() {

    const daily = movieSnapshots.filter(
        row => row.time_window === "day"
    );

    const dates = [
        ...new Set(daily.map(row => row.snapshot_date))
    ].sort();

    // Count how many daily records exist for each movie.
    const historyCounts = new Map();

    daily.forEach(row => {
        const id = String(row.tmdb_id);

        historyCounts.set(
            id,
            (historyCounts.get(id) || 0) + 1
        );
    });

    // Prefer movies with multiple historical records.
    const candidates = [...historyCounts.entries()]
        .filter(([, count]) => count >= 2)
        .sort((a, b) => b[1] - a[1]);

    let selectedIds = candidates
        .slice(0, 5)
        .map(([id]) => id);

    // If historical data is still limited, use current leaders.
    if (selectedIds.length < 5) {
        const latestLeaders = allMovies
            .filter(movie => movie.trend_rank != null)
            .slice(0, 5)
            .map(movie => String(movie.tmdb_id));

        selectedIds = [
            ...new Set([...selectedIds, ...latestLeaders])
        ].slice(0, 5);
    }

    const datasets = selectedIds.map((id, index) => {

        const movie = allMovies.find(
            item => String(item.tmdb_id) === id
        );

        const values = dates.map(date => {

            const snapshot = daily.find(row =>
                String(row.tmdb_id) === id &&
                row.snapshot_date === date
            );

            return snapshot
                ? safeNumber(snapshot.trend_rank)
                : null;
        });

        return {
            label: movie?.title || "Movie",

            data: values,

            borderColor: CHART_COLORS[
                index % CHART_COLORS.length
            ],

            backgroundColor: "transparent",

            borderWidth: 3,
            tension: 0.35,

            pointRadius: 4,
            pointHoverRadius: 7,

            // Connect available historical points.
            spanGaps: true,
            showLine: true,
            fill: false
        };
    });

    makeChart(
        "movies-history-chart",
        "line",
        dates.map(dateFormat),
        datasets,

        {
            interaction: {
                intersect: false,
                mode: "index"
            },

            scales: {
                y: {
                    reverse: true,
                    beginAtZero: false,

                    title: {
                        display: true,
                        text: "Trend rank (lower is better)"
                    }
                }
            }
        }
    );
}

// ==========================================
// CHART 3 — GENRE MIX
// ==========================================

function updateGenreChart() {

    const counts = {};

    allMovies.forEach(movie => {

        let genres = movie.genres || [];

        if (typeof genres === "string") {
            try {
                genres = JSON.parse(genres);
            } catch {
                genres = [];
            }
        }

        if (!Array.isArray(genres)) return;

        genres.forEach(genre => {

            const name = typeof genre === "string"
                ? genre
                : genre.name;

            if (name) {
                counts[name] = (counts[name] || 0) + 1;
            }
        });
    });

    const sorted = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);

    makeChart(
        ["analysis-one", "movies-genre-chart"],
        "doughnut",
        sorted.map(item => item[0]),

        [{
            label: "Movies",
            data: sorted.map(item => item[1])
        }]
    );
}

// ==========================================
// CHART 4 — RATING DISTRIBUTION
// ==========================================

function updateRatingChart() {

    const labels = [
        "0–2",
        "2–4",
        "4–6",
        "6–8",
        "8–10"
    ];

    const buckets = [0, 0, 0, 0, 0];

    allMovies.forEach(movie => {

        const rating = safeNumber(movie.vote_average);

        if (rating <= 0) return;

        const bucket = Math.min(
            4,
            Math.floor(rating / 2)
        );

        buckets[bucket]++;
    });

    makeChart(
        ["analysis-two", "movies-rating-chart"],
        "bar",
        labels,

        [{
            label: "Movies",
            data: buckets,
            backgroundColor: ACCENT
        }]
    );
}

// ==========================================
// CHART 5 — POPULARITY VS RATINGS
// ==========================================

function updateScatterChart() {

    const points = allMovies
        .filter(movie =>
            safeNumber(movie.popularity) > 0 &&
            safeNumber(movie.vote_average) > 0
        )
        .map(movie => ({
            x: safeNumber(movie.popularity),
            y: safeNumber(movie.vote_average),
            movieTitle: movie.title
        }));

    makeChart(
        ["analysis-three", "movies-rating-scatter"],
        "scatter",
        [],
        [{
            label: "Movies",
            data: points,
            backgroundColor: ACCENT,
            pointRadius: 6
        }],

        {
            plugins: {
                tooltip: {
                    callbacks: {
                        label: context => {
                            const point = context.raw;

                            return [
                                point.movieTitle,
                                "Popularity: " + point.x.toFixed(1),
                                "Rating: " + point.y.toFixed(1)
                            ];
                        }
                    }
                }
            },

            scales: {
                x: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "TMDB Popularity"
                    }
                },

                y: {
                    min: 0,
                    max: 10,

                    title: {
                        display: true,
                        text: "Audience rating"
                    }
                }
            }
        }
    );
}

// ==========================================
// CHART 6 — RELEASE TIMELINE
// ==========================================

function updateReleaseChart() {

    const years = {};

    allMovies.forEach(movie => {

        if (!movie.release_date) return;

        const year = String(movie.release_date).slice(0, 4);

        if (!/^\d{4}$/.test(year)) return;

        years[year] = (years[year] || 0) + 1;
    });

    const sorted = Object.entries(years)
        .sort((a, b) => Number(a[0]) - Number(b[0]));

    makeChart(
        ["analysis-four", "movies-year-chart"],
        "bar",
        sorted.map(item => item[0]),

        [{
            label: "Movies released",
            data: sorted.map(item => item[1]),
            backgroundColor: "#b9d9ff"
        }]
    );
}

// ==========================================
// CHART 7 — AUDIENCE VOTES
// ==========================================

function updateVotesChart() {

    const top = allMovies
        .slice()
        .sort((a, b) =>
            safeNumber(b.vote_count) -
            safeNumber(a.vote_count)
        )
        .slice(0, 10);

    makeChart(
        ["analysis-five", "movies-votes-chart"],
        "bar",
        top.map(movie => movie.title),

        [{
            label: "TMDB vote count",
            data: top.map(movie =>
                safeNumber(movie.vote_count)
            ),
            backgroundColor: "#c8edbd"
        }],

        {
            indexAxis: "y"
        }
    );
}

// ==========================================
// CHART 8 — DAILY TREND ACTIVITY
// ==========================================

function updateActivityChart() {

    const daily = movieSnapshots.filter(
        row => row.time_window === "day"
    );

    const activityRows = daily.length
        ? daily
        : movieSnapshots;

    const grouped = {};

    activityRows.forEach(row => {

        const date = row.snapshot_date;

        if (!date) return;

        if (!grouped[date]) {
            grouped[date] = 0;
        }

        grouped[date]++;
    });

    const dates = Object.keys(grouped).sort();

    makeChart(
        ["analysis-six", "movies-activity-chart"],
        "bar",
        dates.map(dateFormat),

        [{
            label: "Daily trend records",
            data: dates.map(date => grouped[date]),
            backgroundColor: "#ffe59b"
        }]
    );
}

// ==========================================
// ADD ACTIVITY CHART IF HTML DOES NOT HAVE IT
// ==========================================

function ensureActivityChart() {

    const existing = findCanvas([
        "analysis-six",
        "movies-activity-chart"
    ]);

    if (existing) return;

    const grid = document.querySelector(
        ".analytics-grid, .movie-analysis-grid"
    );

    if (!grid) return;

    const card = document.createElement("article");
    card.className = "analysis-card movie-chart-card";

    const heading = document.createElement("div");
    heading.className = "analysis-title";

    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "TREND ACTIVITY";

    const title = document.createElement("h3");
    title.textContent = "How active are the charts?";

    const wrapper = document.createElement("div");
    wrapper.className = "analysis-canvas movie-chart-container";

    const canvas = document.createElement("canvas");
    canvas.id = "analysis-six";

    heading.append(eyebrow, title);
    wrapper.appendChild(canvas);
    card.append(heading, wrapper);

    grid.appendChild(card);
}

// ==========================================
// ALL ANALYTICS
// ==========================================

function updateAllAnalytics() {

    ensureActivityChart();

    updateGenreChart();
    updateRatingChart();
    updateScatterChart();
    updateReleaseChart();
    updateVotesChart();
    updateActivityChart();
}

// ==========================================
// MOVIE TABLE
// ==========================================

function ensureReleaseDateColumn() {

    const header = document.querySelector(
        ".movie-table-card thead tr"
    );

    if (!header) return;

    const hasReleaseDate = [...header.children].some(
        cell => cell.textContent.trim().toLowerCase() === "release date"
    );

    if (!hasReleaseDate) {
        const th = document.createElement("th");
        th.textContent = "Release date";
        header.appendChild(th);
    }
}

function renderMoviesTable(movies) {

    const table = byId("movies-table");

    if (!table) return;

    ensureReleaseDateColumn();

    table.innerHTML = "";

    setText("movie-count", movies.length + " movies");

    if (!movies.length) {
        table.innerHTML =
            '<tr><td colspan="5">No movies found.</td></tr>';

        return;
    }

    movies.forEach(movie => {

        const row = document.createElement("tr");

        const values = [
            movie.trend_rank ?? "—",
            movie.title || "Unknown",
            safeNumber(movie.popularity).toFixed(1),
            safeNumber(movie.vote_average).toFixed(1),
            dateFormat(movie.release_date)
        ];

        values.forEach((value, index) => {

            const cell = document.createElement("td");

            cell.textContent = value;

            if (index === 1) {
                cell.className = "movie-title-cell";
            }

            row.appendChild(cell);
        });

        table.appendChild(row);
    });
}

// ==========================================
// SEARCH
// ==========================================

function setupSearch() {

    const input = byId("movie-search");

    if (!input) return;

    input.addEventListener("input", () => {

        const query = input.value.toLowerCase().trim();

        const filtered = allMovies.filter(movie => {

            const title = (movie.title || "").toLowerCase();
            const original = (movie.original_title || "").toLowerCase();

            return title.includes(query) ||
                original.includes(query);
        });

        renderMoviesTable(filtered);
    });
}

// ==========================================
// FETCH DATA
// ==========================================

async function loadMovies() {

    if (moviesLoading) return;

    moviesLoading = true;

    try {

        const [titlesResult, snapshotsResult] = await Promise.all([

            moviesClient
                .schema("movies")
                .from("titles")
                .select("*"),

            moviesClient
                .schema("movies")
                .from("trend_snapshots")
                .select("*")
                .order("snapshot_date", {
                    ascending: true
                })

        ]);

        if (titlesResult.error) {
            throw titlesResult.error;
        }

        if (snapshotsResult.error) {
            throw snapshotsResult.error;
        }

        const titles = titlesResult.data || [];

        movieSnapshots = snapshotsResult.data || [];

        // ==================================
        // LATEST DAILY TREND SNAPSHOT
        // ==================================

        const daily = movieSnapshots.filter(
            row => row.time_window === "day"
        );

        const latestDate = daily.reduce(
            (latest, row) =>
                !latest || row.snapshot_date > latest
                    ? row.snapshot_date
                    : latest,
            null
        );

        const latestTrends = daily
            .filter(row => row.snapshot_date === latestDate)
            .sort((a, b) =>
                safeNumber(a.trend_rank) -
                safeNumber(b.trend_rank)
            );

        const trendMap = new Map();

        latestTrends.forEach(row => {
            trendMap.set(String(row.tmdb_id), row);
        });

        // ==================================
        // MERGE TITLES + CURRENT RANKINGS
        // ==================================

        allMovies = titles.map(movie => {

            const trend = trendMap.get(
                String(movie.tmdb_id)
            );

            return {
                ...movie,

                trend_rank: trend?.trend_rank ?? null,

                trend_popularity:
                    trend?.popularity ?? movie.popularity,

                trend_vote_average:
                    trend?.vote_average ?? movie.vote_average,

                trend_vote_count:
                    trend?.vote_count ?? movie.vote_count
            };
        });

        allMovies.sort((a, b) => {

            if (a.trend_rank != null && b.trend_rank != null) {
                return a.trend_rank - b.trend_rank;
            }

            if (a.trend_rank != null) return -1;
            if (b.trend_rank != null) return 1;

            return safeNumber(b.popularity) -
                safeNumber(a.popularity);
        });

        // ==================================
        // DASHBOARD STATISTICS
        // ==================================

        const averagePopularity = allMovies.length
            ? allMovies.reduce(
                (sum, movie) =>
                    sum + safeNumber(movie.popularity),
                0
            ) / allMovies.length
            : 0;

        const leader = allMovies.find(
            movie => movie.trend_rank != null
        ) || allMovies[0];

        setText("total-movies", numberFormat(allMovies.length));

        setText(
            "trending-movies",
            numberFormat(latestTrends.length)
        );

        setText(
            "average-popularity",
            averagePopularity.toFixed(1)
        );

        setText(
            "top-movie",
            leader?.title || "—"
        );

        setText(
            "top-movie-rank",
            leader?.trend_rank != null
                ? "Trend rank #" + leader.trend_rank
                : "No trend data"
        );

        setText(
            "last-updated",
            latestDate
                ? dateFormat(latestDate)
                : "No trend data"
        );

        // ==================================
        // FEATURED MOVIE + GALLERY
        // ==================================

        updateFeaturedMovie(leader, latestDate);

        renderTopFive(
            allMovies.filter(movie => movie.trend_rank != null)
                .slice(0, 5)
        );

        // ==================================
        // CHARTS
        // ==================================

        updateRankingChart();
        updateHistoryChart();
        updateAllAnalytics();

        // ==================================
        // TABLE
        // ==================================

        renderMoviesTable(allMovies);

        const errorBox = byId("movie-error");

        if (errorBox) {
            errorBox.hidden = true;
        }

    } catch (error) {

        showError(error);

    } finally {

        moviesLoading = false;
    }
}

// ==========================================
// START DASHBOARD
// ==========================================

setupSearch();

loadMovies();

// Refresh displayed data every minute.
setInterval(loadMovies, 60000);
