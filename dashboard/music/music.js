
/* =================================
   PULSE MUSIC DASHBOARD
   Source: Spotify Global Top Songs
================================= */

const musicClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let allTracks = [];
let musicSnapshots = [];

let musicRankingChart = null;
let musicHistoryChart = null;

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
    console.error("Music dashboard error:", error);

    const box = document.getElementById("music-error");

    box.hidden = false;
    box.textContent = "Unable to load music data: " + error.message;
}

// ---------------------------------
// FETCH MUSIC DATA
// ---------------------------------

async function loadMusic() {

    try {

        const [catalogResult, chartResult] = await Promise.all([

            musicClient
                .schema("music")
                .from("catalog_items")
                .select("*")
                .eq("source", "Spotify")
                .eq("item_type", "track"),

            musicClient
                .schema("music")
                .from("chart_snapshots")
                .select("*")
                .eq("chart_name", "Weekly Top Songs Global")
                .eq("country_code", "GLOBAL")
                .order("chart_date", { ascending: true })

        ]);

        if (catalogResult.error) throw catalogResult.error;
        if (chartResult.error) throw chartResult.error;

        allTracks = catalogResult.data || [];
        musicSnapshots = chartResult.data || [];

        updateMusicDashboard();

    } catch (error) {

        displayError(error);

    }
}

// ---------------------------------
// DASHBOARD STATISTICS
// ---------------------------------

function updateMusicDashboard() {

    const latestDate = musicSnapshots.reduce(
        (latest, row) =>
            !latest || row.chart_date > latest
                ? row.chart_date
                : latest,
        null
    );

    const latestChart = musicSnapshots
        .filter(row => row.chart_date === latestDate)
        .sort((a, b) =>
            Number(a.chart_rank) - Number(b.chart_rank)
        );

    const trackMap = new Map(
        allTracks.map(track => [
            String(track.item_id),
            track
        ])
    );

    const rankedTracks = latestChart
        .map(snapshot => ({
            ...snapshot,
            ...trackMap.get(String(snapshot.item_id))
        }))
        .filter(track => track.name);

    allTracks = rankedTracks;

    const uniqueArtists = new Set(
        rankedTracks
            .map(track => track.artist_name)
            .filter(Boolean)
    );

    const leader = rankedTracks[0];

    document.getElementById("total-tracks").textContent =
        numberFormat(
            musicSnapshots.length
                ? new Set(musicSnapshots.map(row => row.item_id)).size
                : allTracks.length
        );

    document.getElementById("chart-entries").textContent =
        numberFormat(rankedTracks.length);

    document.getElementById("chart-artists").textContent =
        numberFormat(uniqueArtists.size);

    document.getElementById("top-track").textContent =
        leader ? leader.name : "—";

    document.getElementById("top-track-artist").textContent =
        leader ? leader.artist_name || "Unknown artist" : "No chart data";

    document.getElementById("last-updated").textContent =
        latestDate ? dateFormat(latestDate) : "No chart data";

    updateMusicRankingChart();
    updateMusicHistoryChart();
    renderMusicTable(rankedTracks);

}

// ---------------------------------
// TOP 10 CHART
// ---------------------------------

function updateMusicRankingChart() {

    const top10 = allTracks.slice(0, 10);

    if (musicRankingChart) {
        musicRankingChart.destroy();
    }

    musicRankingChart = new Chart(
        document.getElementById("music-ranking-chart"),
        {
            type: "bar",

            data: {
                labels: top10.map(track => track.name),

                datasets: [{
                    label: "Global chart position",
                    data: top10.map(track =>
                        Number(track.chart_rank)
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
                        reverse: true,
                        min: 1,
                        max: 10,
                        ticks: {
                            stepSize: 1
                        },
                        title: {
                            display: true,
                            text: "Chart rank (1 = best)"
                        }
                    }
                }
            }
        }
    );
}

// ---------------------------------
// MUSIC HISTORY CHART
// ---------------------------------

function updateMusicHistoryChart() {

    if (musicHistoryChart) {
        musicHistoryChart.destroy();
    }

    const dates = [
        ...new Set(
            musicSnapshots.map(row => row.chart_date)
        )
    ].sort();

    const latestDate = dates[dates.length - 1];

    const latestChart = musicSnapshots.filter(
        row => row.chart_date === latestDate
    );

    const topFiveIds = latestChart
        .slice()
        .sort((a, b) => a.chart_rank - b.chart_rank)
        .slice(0, 5)
        .map(row => String(row.item_id));

    const trackMap = new Map(
        allTracks.map(track => [
            String(track.item_id),
            track
        ])
    );

    const datasets = topFiveIds.map(id => {

        const track = trackMap.get(id);

        return {
            label: track?.name || "Track",

            data: dates.map(date => {

                const snapshot = musicSnapshots.find(row =>
                    String(row.item_id) === id &&
                    row.chart_date === date
                );

                return snapshot?.chart_rank ?? null;

            }),

            tension: 0.3,
            spanGaps: true
        };

    });

    musicHistoryChart = new Chart(
        document.getElementById("music-history-chart"),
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
                            text: "Chart position (lower is better)"
                        }
                    }
                }
            }
        }
    );
}

// ---------------------------------
// MUSIC TABLE
// ---------------------------------

function renderMusicTable(tracks) {

    const table = document.getElementById("music-table");

    table.innerHTML = "";

    document.getElementById("music-count").textContent =
        tracks.length + " tracks";

    if (!tracks.length) {
        table.innerHTML =
            '<tr><td colspan="5">No chart entries found.</td></tr>';
        return;
    }

    tracks.forEach(track => {

        const row = document.createElement("tr");

        const movement = Number(track.rank_change || 0);

        let movementText = "—";

        if (movement > 0) {
            movementText = "▲ " + movement;
        } else if (movement < 0) {
            movementText = "▼ " + Math.abs(movement);
        } else if (track.previous_rank != null) {
            movementText = "No change";
        }

        const values = [
            track.chart_rank ?? "—",
            track.name,
            track.artist_name || "Unknown artist",
            track.previous_rank ?? "New",
            movementText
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

document.getElementById("music-search").addEventListener(
    "input",
    event => {

        const query = event.target.value.toLowerCase();

        const filtered = allTracks.filter(track =>

            (track.name || "").toLowerCase().includes(query) ||

            (track.artist_name || "").toLowerCase().includes(query)

        );

        renderMusicTable(filtered);

    }
);

// ---------------------------------
// INITIAL LOAD + AUTO REFRESH
// ---------------------------------

loadMusic();

setInterval(loadMusic, 300000);
