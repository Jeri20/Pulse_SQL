
/* =================================
   PULSE MOVIES DASHBOARD
   Source: TMDB
================================= */

const moviesClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let allMovies = [];
let movieSnapshots = [];

let moviesRankingChart = null;
let moviesHistoryChart = null;

// ---------------------------------
// HELPERS
// ---------------------------------

function numberFormat(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

function dateFormat(value) {
    if (!value) return "—";

    return new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function displayError(error) {
    console.error("Movies dashboard error:", error);

    const box = document.getElementById("movie-error");

    box.hidden = false;
    box.textContent = "Unable to load movie data: " + error.message;
}

// ---------------------------------
// FETCH DATA
// ---------------------------------

async function loadMovies() {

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
                .order("snapshot_date", { ascending: true })

        ]);

        if (titlesResult.error) throw titlesResult.error;
        if (snapshotsResult.error) throw snapshotsResult.error;

        allMovies = titlesResult.data || [];
        movieSnapshots = snapshotsResult.data || [];

        updateMovieDashboard();

    } catch (error) {

        displayError(error);

    }
}

// ---------------------------------
// DASHBOARD STATISTICS
// ---------------------------------

function updateMovieDashboard() {

    const dailySnapshots = movieSnapshots.filter(
        row => row.time_window === "day"
    );

    const latestDate = dailySnapshots.reduce(
        (latest, row) =>
            !latest || row.snapshot_date > latest
                ? row.snapshot_date
                : latest,
        null
    );

    const latestTrends = dailySnapshots.filter(
        row => row.snapshot_date === latestDate
    );

    const trendMap = new Map();

    latestTrends.forEach(row => {
        trendMap.set(String(row.tmdb_id), row);
    });

    const rankedMovies = allMovies.map(movie => {

        const trend = trendMap.get(String(movie.tmdb_id));

        return {
            ...movie,
            trend_rank: trend?.trend_rank ?? null,
            trend_popularity: trend?.popularity ?? movie.popularity
        };

    });

    rankedMovies.sort((a, b) => {

        if (a.trend_rank != null && b.trend_rank != null) {
            return a.trend_rank - b.trend_rank;
        }

        if (a.trend_rank != null) return -1;
        if (b.trend_rank != null) return 1;

        return Number(b.popularity || 0) -
            Number(a.popularity || 0);

    });

    allMovies = rankedMovies;

    const averagePopularity = allMovies.length
        ? allMovies.reduce(
            (sum, movie) => sum + Number(movie.popularity || 0),
            0
        ) / allMovies.length
        : 0;

    const leader = allMovies.find(
        movie => movie.trend_rank != null
    );

    document.getElementById("total-movies").textContent =
        numberFormat(allMovies.length);

    document.getElementById("trending-movies").textContent =
        numberFormat(latestTrends.length);

    document.getElementById("average-popularity").textContent =
        averagePopularity.toFixed(1);

    document.getElementById("top-movie").textContent =
        leader ? leader.title : "—";

    document.getElementById("top-movie-rank").textContent =
        leader ? "Trend rank #" + leader.trend_rank : "No trend data";

    document.getElementById("last-updated").textContent =
        latestDate ? dateFormat(latestDate) : "No trend data";

    updateMoviesRankingChart();
    updateMoviesHistoryChart();
    renderMoviesTable(allMovies);

}

// ---------------------------------
// TOP 10 CHART
// ---------------------------------

function updateMoviesRankingChart() {

    const topMovies = allMovies.slice(0, 10);

    if (moviesRankingChart) {
        moviesRankingChart.destroy();
    }

    moviesRankingChart = new Chart(
        document.getElementById("movies-ranking-chart"),
        {
            type: "bar",

            data: {
                labels: topMovies.map(movie => movie.title),

                datasets: [{
                    label: "TMDB Popularity",
                    data: topMovies.map(movie =>
                        Number(movie.popularity || 0)
                    ),
                    borderRadius: 7
                }]
            },

            options: {
                indexAxis: "y",
                responsive: true,
                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        display: false
                    }
                },

                scales: {
                    x: {
                        beginAtZero: true
                    }
                }
            }
        }
    );
}

// ---------------------------------
// HISTORY CHART
// ---------------------------------

function updateMoviesHistoryChart() {

    if (moviesHistoryChart) {
        moviesHistoryChart.destroy();
    }

    const dailySnapshots = movieSnapshots.filter(
        row => row.time_window === "day"
    );

    const latestDate = dailySnapshots.reduce(
        (latest, row) =>
            !latest || row.snapshot_date > latest
                ? row.snapshot_date
                : latest,
        null
    );

    const currentTrends = dailySnapshots.filter(
        row => row.snapshot_date === latestDate
    );

    const topFiveIds = currentTrends
        .slice()
        .sort((a, b) => a.trend_rank - b.trend_rank)
        .slice(0, 5)
        .map(row => String(row.tmdb_id));

    const dates = [
        ...new Set(dailySnapshots.map(row => row.snapshot_date))
    ].sort();

    const datasets = topFiveIds.map(id => {

        const movie = allMovies.find(
            item => String(item.tmdb_id) === id
        );

        return {
            label: movie?.title || "Movie",

            data: dates.map(date => {

                const snapshot = dailySnapshots.find(row =>
                    String(row.tmdb_id) === id &&
                    row.snapshot_date === date
                );

                return snapshot?.trend_rank ?? null;

            }),

            tension: 0.3,
            spanGaps: true
        };

    });

    moviesHistoryChart = new Chart(
        document.getElementById("movies-history-chart"),
        {
            type: "line",

            data: {
                labels: dates.map(dateFormat),
                datasets
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                interaction: {
                    intersect: false,
                    mode: "index"
                },

                scales: {
                    y: {
                        reverse: true,
                        title: {
                            display: true,
                            text: "Trend rank (lower is better)"
                        }
                    }
                }
            }
        }
    );
}

// ---------------------------------
// MOVIE TABLE
// ---------------------------------

function renderMoviesTable(movies) {

    const table = document.getElementById("movies-table");

    table.innerHTML = "";

    document.getElementById("movie-count").textContent =
        movies.length + " movies";

    if (!movies.length) {
        table.innerHTML =
            '<tr><td colspan="4">No movies found.</td></tr>';
        return;
    }

    movies.forEach((movie, index) => {

        const row = document.createElement("tr");

        const values = [
            movie.trend_rank ?? "—",
            movie.title,
            Number(movie.popularity || 0).toFixed(1),
            Number(movie.vote_average || 0).toFixed(1)
        ];

        values.forEach(value => {

            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);

        });

        table.appendChild(row);

    });
}

// ---------------------------------
// SEARCH
// ---------------------------------

document.getElementById("movie-search").addEventListener(
    "input",
    event => {

        const query = event.target.value.toLowerCase();

        const filtered = allMovies.filter(movie =>
            movie.title.toLowerCase().includes(query) ||
            (movie.original_title || "").toLowerCase().includes(query)
        );

        renderMoviesTable(filtered);

    }
);

// ---------------------------------
// INITIAL LOAD + AUTO REFRESH
// ---------------------------------

loadMovies();

setInterval(loadMovies, 300000);
