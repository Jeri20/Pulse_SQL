
/* =================================
   PULSE TV DASHBOARD
   Source: TMDB
================================= */

const tvClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let allShows = [];
let tvSnapshots = [];

let tvRankingChart = null;
let tvHistoryChart = null;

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
    console.error("TV dashboard error:", error);

    const box = document.getElementById("tv-error");

    box.hidden = false;
    box.textContent = "Unable to load TV data: " + error.message;
}

// ---------------------------------
// FETCH DATA
// ---------------------------------

async function loadTV() {

    try {

        const [showsResult, snapshotsResult] = await Promise.all([

            tvClient
                .schema("tv")
                .from("shows")
                .select("*"),

            tvClient
                .schema("tv")
                .from("trend_snapshots")
                .select("*")
                .order("snapshot_date", { ascending: true })

        ]);

        if (showsResult.error) throw showsResult.error;
        if (snapshotsResult.error) throw snapshotsResult.error;

        allShows = showsResult.data || [];
        tvSnapshots = snapshotsResult.data || [];

        updateTVDashboard();

    } catch (error) {

        displayError(error);

    }
}

// ---------------------------------
// DASHBOARD STATISTICS
// ---------------------------------

function updateTVDashboard() {

    const dailySnapshots = tvSnapshots.filter(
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

    const rankedShows = allShows.map(show => {

        const trend = trendMap.get(String(show.tmdb_id));

        return {
            ...show,
            trend_rank: trend?.trend_rank ?? null,
            trend_popularity: trend?.popularity ?? show.popularity
        };

    });

    rankedShows.sort((a, b) => {

        if (a.trend_rank != null && b.trend_rank != null) {
            return a.trend_rank - b.trend_rank;
        }

        if (a.trend_rank != null) return -1;
        if (b.trend_rank != null) return 1;

        return Number(b.popularity || 0) -
            Number(a.popularity || 0);

    });

    allShows = rankedShows;

    const averagePopularity = allShows.length
        ? allShows.reduce(
            (sum, show) => sum + Number(show.popularity || 0),
            0
        ) / allShows.length
        : 0;

    const leader = allShows.find(
        show => show.trend_rank != null
    );

    document.getElementById("total-shows").textContent =
        numberFormat(allShows.length);

    document.getElementById("trending-shows").textContent =
        numberFormat(latestTrends.length);

    document.getElementById("average-popularity").textContent =
        averagePopularity.toFixed(1);

    document.getElementById("top-show").textContent =
        leader ? leader.name : "—";

    document.getElementById("top-show-rank").textContent =
        leader ? "Trend rank #" + leader.trend_rank : "No trend data";

    document.getElementById("last-updated").textContent =
        latestDate ? dateFormat(latestDate) : "No trend data";

    updateTVRankingChart();
    updateTVHistoryChart();
    renderTVTable(allShows);

}

// ---------------------------------
// TOP 10 CHART
// ---------------------------------

function updateTVRankingChart() {

    const topShows = allShows.slice(0, 10);

    if (tvRankingChart) {
        tvRankingChart.destroy();
    }

    tvRankingChart = new Chart(
        document.getElementById("tv-ranking-chart"),
        {
            type: "bar",

            data: {
                labels: topShows.map(show => show.name),

                datasets: [{
                    label: "TMDB Popularity",
                    data: topShows.map(show =>
                        Number(show.popularity || 0)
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

function updateTVHistoryChart() {

    if (tvHistoryChart) {
        tvHistoryChart.destroy();
    }

    const dailySnapshots = tvSnapshots.filter(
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

        const show = allShows.find(
            item => String(item.tmdb_id) === id
        );

        return {
            label: show?.name || "Show",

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

    tvHistoryChart = new Chart(
        document.getElementById("tv-history-chart"),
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
// TV TABLE
// ---------------------------------

function renderTVTable(shows) {

    const table = document.getElementById("tv-table");

    table.innerHTML = "";

    document.getElementById("tv-count").textContent =
        shows.length + " shows";

    if (!shows.length) {
        table.innerHTML =
            '<tr><td colspan="4">No shows found.</td></tr>';
        return;
    }

    shows.forEach(show => {

        const row = document.createElement("tr");

        const values = [
            show.trend_rank ?? "—",
            show.name,
            Number(show.popularity || 0).toFixed(1),
            Number(show.vote_average || 0).toFixed(1)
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

document.getElementById("tv-search").addEventListener(
    "input",
    event => {

        const query = event.target.value.toLowerCase();

        const filtered = allShows.filter(show =>
            show.name.toLowerCase().includes(query) ||
            (show.original_name || "").toLowerCase().includes(query)
        );

        renderTVTable(filtered);

    }
);

// ---------------------------------
// INITIAL LOAD + AUTO REFRESH
// ---------------------------------

loadTV();

setInterval(loadTV, 300000);
