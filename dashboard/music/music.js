/* =========================================
   PULSE MUSIC ANALYTICS
   Source: Spotify Global Top Songs
   Database: Supabase
========================================= */

const musicClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let musicItems = [];
let musicSnapshots = [];
let musicCharts = {};
let musicLoading = false;

const MUSIC_GREEN = "#3f9c62";
const MUSIC_INK = "#17131f";

const MUSIC_PALETTE = [
    "#3f9c62",
    "#f2c94c",
    "#f28db2",
    "#7bb6ec",
    "#7fc78b",
    "#9b8bd4",
    "#f29b58",
    "#5fc6bd"
];

const $ = id => document.getElementById(id);

function fmt(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

function formatDate(value) {

    if (!value) return "—";

    return new Date(value + "T00:00:00").toLocaleDateString(
        "en-IN",
        {
            day: "numeric",
            month: "short",
            year: "numeric"
        }
    );

}

function showDashboardError(error) {

    console.error("Pulse Music dashboard:", error);

    const box = $("music-error");

    if (box) {

        box.hidden = false;

        box.textContent =
            "Unable to load music data: " +
            (error.message || error);

    }

}

/* =========================================
   CHART CREATION
========================================= */

function makeChart(id, type, labels, datasets, extra = {}) {

    const canvas = $(id);

    if (!canvas) return;

    if (musicCharts[id]) {
        musicCharts[id].destroy();
    }

    const isPie =
        type === "doughnut" ||
        type === "pie";

    musicCharts[id] = new Chart(canvas, {

        type,

        data: {

            labels,

            datasets: datasets.map(dataset => ({

                backgroundColor: isPie
                    ? MUSIC_PALETTE
                    : dataset.backgroundColor || MUSIC_GREEN,

                borderColor:
                    dataset.borderColor || MUSIC_GREEN,

                borderWidth:
                    dataset.borderWidth ?? 1,

                borderRadius:
                    type === "bar" ? 6 : 0,

                tension: .32,

                ...dataset

            }))

        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            plugins: {

                legend: {
                    display: isPie || datasets.length > 1,
                    position: "bottom"
                },

                tooltip: {
                    enabled: true
                }

            },

            scales: isPie ? {} : {

                x: {
                    ticks: {
                        maxRotation: 35,
                        minRotation: 0
                    }
                },

                y: {
                    beginAtZero: true
                }

            },

            ...extra

        }

    });

}

/* =========================================
   FEATURED TRACK
========================================= */

function updateFeatured(track, latestDate) {

    const image = $("featured-image");

    if (!track) {

        $("featured-title").textContent =
            "No chart leader available";

        $("featured-subtitle").textContent =
            "Waiting for the next Spotify chart collection.";

        $("featured-metric").textContent = "—";
        $("featured-date").textContent = "—";

        image.removeAttribute("src");

        return;

    }

    $("featured-title").textContent =
        track.name || "Unknown track";

    $("featured-subtitle").textContent =
        track.artist_name || "Unknown artist";

    $("featured-kicker").textContent =
        "CURRENT GLOBAL CHART LEADER";

    $("featured-metric").textContent =
        "GLOBAL CHART RANK #" + track.chart_rank;

    $("featured-date").textContent =
        latestDate ? formatDate(latestDate) : "—";

    $("featured-updated").textContent =
        "LATEST AVAILABLE WEEKLY CHART";

    image.alt =
        track.name + " album artwork";

    image.onerror = () => {

        image.onerror = null;

        image.removeAttribute("src");

        image.alt = "Artwork unavailable";

    };

    if (track.artwork_url) {

        image.src = track.artwork_url;

    } else {

        image.removeAttribute("src");

    }

}

/* =========================================
   TOP FIVE GALLERY
========================================= */

function renderGallery(items) {

    const gallery = $("top-gallery");

    gallery.innerHTML = "";

    items.slice(0, 5).forEach((track, index) => {

        const card = document.createElement("article");

        card.className = "top-gallery-card";

        const image = document.createElement("img");

        image.loading = "lazy";

        image.alt = track.name + " artwork";

        if (track.artwork_url) {
            image.src = track.artwork_url;
        }

        image.onerror = () => {
            image.style.visibility = "hidden";
        };

        const rank = document.createElement("span");

        rank.className = "gallery-rank";

        rank.textContent = "#" + (index + 1);

        const title = document.createElement("h3");

        title.textContent = track.name;

        const artist = document.createElement("p");

        artist.textContent =
            track.artist_name || "Unknown artist";

        card.append(image, rank, title, artist);

        gallery.appendChild(card);

    });

    if (!items.length) {

        gallery.textContent =
            "No ranked tracks available yet.";

    }

}

/* =========================================
   ARTIST HELPERS
========================================= */

function getArtists(track) {

    return (track.artist_name || "Unknown artist")
        .split(",")
        .map(name => name.trim())
        .filter(Boolean);

}

/* =========================================
   SNAPSHOT HELPERS
========================================= */

function getChartDates(snapshots) {

    return [
        ...new Set(
            snapshots.map(snapshot => snapshot.chart_date)
        )
    ].sort();

}

function getChartForDate(snapshots, date) {

    return snapshots
        .filter(snapshot => snapshot.chart_date === date)
        .sort((a, b) =>
            Number(a.chart_rank) - Number(b.chart_rank)
        );

}

function getMovement(currentRank, previousRank) {

    if (
        currentRank == null ||
        previousRank == null
    ) {
        return null;
    }

    return Number(previousRank) - Number(currentRank);

}

/* =========================================
   WEEKLY RANK MOVEMENT
========================================= */

function attachMovement(current, previousChart) {

    const previousMap = new Map(
        previousChart.map(track => [
            String(track.item_id),
            Number(track.chart_rank)
        ])
    );

    return current.map(track => {

        const previousRank =
            previousMap.get(String(track.item_id)) ?? null;

        const movement = getMovement(
            Number(track.chart_rank),
            previousRank
        );

        return {

            ...track,

            previous_rank: previousRank,

            rank_change: movement

        };

    });

}

/* =========================================
   TOP 10 RANKING CHART
========================================= */

function renderRankingChart(items) {

    const top = items.slice(0, 10).reverse();

    makeChart(

        "music-ranking-chart",

        "bar",

        top.map(track => track.name),

        [{

            label: "Global chart position",

            data: top.map(track =>
                Number(track.chart_rank)
            )

        }],

        {

            indexAxis: "y",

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
                        text: "Chart position (1 = highest)"
                    }

                },

                y: {

                    beginAtZero: true

                }

            }

        }

    );

}

/* =========================================
   WEEKLY CHART HISTORY
========================================= */

function renderHistoryChart(items, snapshots, dates) {

    const topTracks = items.slice(0, 5);

    const datasets = topTracks.map(track => ({

        label: track.name,

        data: dates.map(date => {

            const record = snapshots.find(snapshot =>

                String(snapshot.item_id) ===
                    String(track.item_id) &&

                snapshot.chart_date === date

            );

            return record
                ? Number(record.chart_rank)
                : null;

        }),

        spanGaps: true

    }));

    makeChart(

        "music-history-chart",

        "line",

        dates.map(formatDate),

        datasets,

        {

            scales: {

                y: {

                    reverse: true,

                    min: 1,

                    title: {

                        display: true,

                        text: "Chart position (lower is better)"

                    }

                }

            }

        }

    );

}

/* =========================================
   ANALYSIS 1 — ARTIST PRESENCE
========================================= */

function renderArtistChart(items) {

    const artistCounts = {};

    items.forEach(track => {

        getArtists(track).forEach(artist => {

            artistCounts[artist] =
                (artistCounts[artist] || 0) + 1;

        });

    });

    const topArtists = Object.entries(artistCounts)

        .sort((a, b) => b[1] - a[1])

        .slice(0, 10)

        .reverse();

    makeChart(

        "analysis-one",

        "bar",

        topArtists.map(x => x[0]),

        [{

            label: "Chart appearances",

            data: topArtists.map(x => x[1])

        }],

        {
            indexAxis: "y"
        }

    );

}

/* =========================================
   ANALYSIS 2 — BIGGEST MOVERS
========================================= */

function renderMovementChart(items) {

    const movers = items

        .filter(track => track.rank_change !== null)

        .map(track => ({

            name: track.name,

            change: Number(track.rank_change)

        }))

        .sort((a, b) =>
            Math.abs(b.change) - Math.abs(a.change)
        )

        .slice(0, 10)

        .reverse();

    makeChart(

        "analysis-two",

        "bar",

        movers.map(track => track.name),

        [{

            label: "Places moved",

            data: movers.map(track => track.change),

            backgroundColor: movers.map(track =>

                track.change > 0
                    ? "#3f9c62"
                    : track.change < 0
                        ? "#e77b8e"
                        : "#bdbdbd"

            )

        }],

        {

            indexAxis: "y",

            plugins: {

                tooltip: {

                    callbacks: {

                        label: context => {

                            const value = context.raw;

                            if (value > 0) {
                                return "Climbed " + value + " places";
                            }

                            if (value < 0) {
                                return "Fell " + Math.abs(value) + " places";
                            }

                            return "No rank change";

                        }

                    }

                }

            }

        }

    );

}

/* =========================================
   ANALYSIS 3 — CHART LONGEVITY
========================================= */

function renderLongevityChart(items, snapshots) {

    const appearances = {};

    snapshots.forEach(snapshot => {

        const id = String(snapshot.item_id);

        appearances[id] =
            (appearances[id] || 0) + 1;

    });

    const longest = items

        .map(track => ({

            name: track.name,

            appearances:
                appearances[String(track.item_id)] || 0

        }))

        .sort((a, b) =>
            b.appearances - a.appearances
        )

        .slice(0, 10)

        .reverse();

    makeChart(

        "analysis-three",

        "bar",

        longest.map(track => track.name),

        [{

            label: "Weekly chart appearances",

            data: longest.map(track => track.appearances)

        }],

        {
            indexAxis: "y"
        }

    );

}

/* =========================================
   ANALYSIS 4 — NEW VS RETURNING
========================================= */

function renderTurnoverChart(snapshots, dates) {

    const newTracks = [];

    const returningTracks = [];

    dates.forEach((date, index) => {

        const current = new Set(

            getChartForDate(snapshots, date)

                .map(track => String(track.item_id))

        );

        const previous = index > 0

            ? new Set(

                getChartForDate(
                    snapshots,
                    dates[index - 1]
                ).map(track => String(track.item_id))

            )

            : new Set();

        let newCount = 0;

        let returningCount = 0;

        current.forEach(id => {

            if (previous.has(id)) {

                returningCount++;

            } else {

                newCount++;

            }

        });

        newTracks.push(newCount);

        returningTracks.push(returningCount);

    });

    makeChart(

        "analysis-four",

        "bar",

        dates.map(formatDate),

        [

            {

                label: "New entries",

                data: newTracks,

                backgroundColor: "#f28db2"

            },

            {

                label: "Returning tracks",

                data: returningTracks,

                backgroundColor: MUSIC_GREEN

            }

        ]

    );

}

/* =========================================
   ANALYSIS 5 — RANK DISTRIBUTION
========================================= */

function renderRankDistribution(items) {

    const bins = [0, 0, 0, 0, 0];

    items.forEach(track => {

        const rank = Number(track.chart_rank);

        if (rank < 1) return;

        const bucket = Math.min(
            4,
            Math.floor((rank - 1) / 10)
        );

        bins[bucket]++;

    });

    makeChart(

        "analysis-five",

        "bar",

        ["1–10", "11–20", "21–30", "31–40", "41–50"],

        [{

            label: "Number of tracks",

            data: bins

        }]

    );

}

/* =========================================
   ANALYSIS 6 — AVERAGE CHART POSITION
========================================= */

function renderAverageRankChart(snapshots, dates) {

    const averages = dates.map(date => {

        const chart = getChartForDate(
            snapshots,
            date
        );

        if (!chart.length) return null;

        const total = chart.reduce(
            (sum, track) =>
                sum + Number(track.chart_rank || 0),
            0
        );

        return Number(
            (total / chart.length).toFixed(2)
        );

    });

    makeChart(

        "analysis-six",

        "line",

        dates.map(formatDate),

        [{

            label: "Average chart position",

            data: averages,

            borderColor: MUSIC_GREEN,

            backgroundColor: "rgba(63,156,98,.15)",

            fill: true,

            pointRadius: 5

        }],

        {

            scales: {

                y: {

                    reverse: true,

                    title: {

                        display: true,

                        text: "Average rank (lower is better)"

                    }

                }

            }

        }

    );

}

/* =========================================
   RENDER ALL ANALYTICS
========================================= */

function renderAnalytics(items, snapshots, dates) {

    renderArtistChart(items);

    renderMovementChart(items);

    renderLongevityChart(items, snapshots);

    renderTurnoverChart(snapshots, dates);

    renderRankDistribution(items);

    renderAverageRankChart(snapshots, dates);

}

/* =========================================
   FULL CHART TABLE
========================================= */

function renderTable(items) {

    const table = $("music-table");

    table.innerHTML = "";

    $("music-count").textContent =
        items.length + " tracks";

    if (!items.length) {

        table.innerHTML =
            '<tr><td colspan="5">No records found.</td></tr>';

        return;

    }

    items.forEach(track => {

        const row = document.createElement("tr");

        let movement = "—";

        if (track.rank_change !== null) {

            if (track.rank_change > 0) {

                movement =
                    "▲ " + track.rank_change;

            } else if (track.rank_change < 0) {

                movement =
                    "▼ " + Math.abs(track.rank_change);

            } else {

                movement = "—";

            }

        }

        const values = [

            track.chart_rank ?? "—",

            track.name || "Unknown track",

            track.artist_name || "Unknown artist",

            track.previous_rank ?? "New",

            movement

        ];

        values.forEach(value => {

            const cell = document.createElement("td");

            cell.textContent = value ?? "—";

            row.appendChild(cell);

        });

        table.appendChild(row);

    });

}

/* =========================================
   SEARCH
========================================= */

function setupSearch() {

    const search = $("music-search");

    search.addEventListener("input", () => {

        const query = search.value
            .trim()
            .toLowerCase();

        const filtered = musicItems.filter(track => {

            const name = (track.name || "")
                .toLowerCase();

            const artist = (track.artist_name || "")
                .toLowerCase();

            return (
                name.includes(query) ||
                artist.includes(query)
            );

        });

        renderTable(filtered);

    });

}

/* =========================================
   LOAD DASHBOARD
========================================= */

async function loadDashboard() {

    if (musicLoading) return;

    musicLoading = true;

    try {

        const [catalogResult, snapshotResult] =
            await Promise.all([

                musicClient
                    .schema("music")
                    .from("catalog_items")
                    .select("*")
                    .range(0, 4999),

                musicClient
                    .schema("music")
                    .from("chart_snapshots")
                    .select("*")
                    .order("chart_date", {
                        ascending: true
                    })
                    .range(0, 4999)

            ]);

        if (catalogResult.error) {
            throw catalogResult.error;
        }

        if (snapshotResult.error) {
            throw snapshotResult.error;
        }

        const catalog = catalogResult.data || [];

        const snapshots = snapshotResult.data || [];

        musicSnapshots = snapshots;

        /* ---------------------------------
           GET TRACKS FROM CATALOG
        --------------------------------- */

        const tracks = catalog.filter(item =>

            item.source === "Spotify" &&
            item.item_type === "track"

        );

        const catalogMap = new Map(

            tracks.map(track => [

                String(track.item_id),

                track

            ])

        );

        /* ---------------------------------
           GET AVAILABLE CHART DATES
        --------------------------------- */

        const dates = getChartDates(snapshots);

        const latestDate = dates.length
            ? dates[dates.length - 1]
            : null;

        const previousDate = dates.length > 1
            ? dates[dates.length - 2]
            : null;

        const latestSnapshot = latestDate
            ? getChartForDate(snapshots, latestDate)
            : [];

        const previousSnapshot = previousDate
            ? getChartForDate(snapshots, previousDate)
            : [];

        /* ---------------------------------
           MERGE CHART AND CATALOG DATA
        --------------------------------- */

        let latest = latestSnapshot

            .map(snapshot => ({

                ...snapshot,

                ...(catalogMap.get(
                    String(snapshot.item_id)
                ) || {})

            }))

            .filter(track => track.name)

            .sort((a, b) =>
                Number(a.chart_rank) -
                Number(b.chart_rank)
            );

        latest = attachMovement(
            latest,
            previousSnapshot
        );

        musicItems = latest;

        /* ---------------------------------
           KPI CARDS
        --------------------------------- */

        const uniqueTracks = new Set(
            snapshots.map(snapshot =>
                String(snapshot.item_id)
            )
        );

        const artists = new Set(

            latest.flatMap(track => getArtists(track))

        );

        const leader = latest[0];

        $("total-tracks").textContent =
            fmt(uniqueTracks.size);

        $("chart-entries").textContent =
            fmt(latest.length);

        $("chart-artists").textContent =
            fmt(artists.size);

        $("top-track").textContent =
            leader?.name || "—";

        $("top-track-artist").textContent =
            leader?.artist_name || "Unknown artist";

        $("last-updated").textContent =
            latestDate
                ? "Chart date: " + formatDate(latestDate)
                : "No chart data";

        /* ---------------------------------
           FEATURED TRACK
        --------------------------------- */

        updateFeatured(leader, latestDate);

        /* ---------------------------------
           TOP FIVE
        --------------------------------- */

        renderGallery(latest);

        /* ---------------------------------
           TOP TEN
        --------------------------------- */

        renderRankingChart(latest);

        /* ---------------------------------
           WEEKLY HISTORY
        --------------------------------- */

        renderHistoryChart(
            latest,
            snapshots,
            dates
        );

        /* ---------------------------------
           SIX ANALYSIS CHARTS
        --------------------------------- */

        renderAnalytics(
            latest,
            snapshots,
            dates
        );

        /* ---------------------------------
           TABLE
        --------------------------------- */

        renderTable(latest);

        $("music-error").hidden = true;

    } catch (error) {

        showDashboardError(error);

    } finally {

        musicLoading = false;

    }

}

/* =========================================
   START
========================================= */

setupSearch();

loadDashboard();

/* Refresh the displayed data every minute.
   New weekly records still depend on the collector schedule. */

setInterval(loadDashboard, 60000);