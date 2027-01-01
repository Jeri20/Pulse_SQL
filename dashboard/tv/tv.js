/* =========================================
   PULSE TV ANALYTICS
   Source: TMDB
   Database: Supabase
========================================= */

const tvClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let tvItems = [];
let tvSnapshots = [];
let tvCharts = {};
let tvLoading = false;

const TV_YELLOW = "#d7a900";
const TV_INK = "#17131f";

const TV_PALETTE = [
    "#f2c94c",
    "#f28db2",
    "#7bb6ec",
    "#7fc78b",
    "#9b8bd4",
    "#f29b58",
    "#5fc6bd",
    "#d7a900"
];

const $ = id => document.getElementById(id);

const number = value =>
    Number(value || 0).toLocaleString("en-IN");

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

function showError(error) {
    console.error("Pulse TV dashboard:", error);

    const box = $("tv-error");

    if (box) {
        box.hidden = false;
        box.textContent =
            "Unable to load TV data: " +
            (error.message || error);
    }
}

/* =========================================
   CHART CREATION
========================================= */

function drawChart(id, type, labels, datasets, extraOptions = {}) {

    const canvas = $(id);

    if (!canvas) return;

    if (tvCharts[id]) {
        tvCharts[id].destroy();
    }

    const circular =
        type === "doughnut" ||
        type === "pie";

    tvCharts[id] = new Chart(canvas, {

        type,

        data: {
            labels,

            datasets: datasets.map((dataset, index) => ({

                backgroundColor: circular
                    ? TV_PALETTE
                    : dataset.backgroundColor || TV_YELLOW,

                borderColor:
                    dataset.borderColor || TV_YELLOW,

                borderWidth:
                    dataset.borderWidth ?? 1,

                borderRadius:
                    type === "bar" ? 6 : 0,

                tension: 0.3,

                ...dataset

            }))
        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            plugins: {

                legend: {
                    display: circular || datasets.length > 1,
                    position: "bottom"
                },

                tooltip: {
                    enabled: true
                }

            },

            scales: circular ? {} : {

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

            ...extraOptions

        }

    });

}

/* =========================================
   FEATURED SHOW
========================================= */

function updateFeatured(show, latestDate) {

    if (!show) {

        $("featured-title").textContent =
            "No current leader";

        $("featured-subtitle").textContent =
            "Waiting for the next trend collection.";

        $("featured-metric").textContent = "—";
        $("featured-date").textContent = "—";

        $("featured-image").removeAttribute("src");

        return;
    }

    $("featured-title").textContent =
        show.name || "Unknown show";

    $("featured-subtitle").textContent =
        show.overview ||
        "Currently appearing among the tracked television titles.";

    $("featured-kicker").textContent =
        "CURRENT TREND LEADER";

    $("featured-metric").textContent =
        show.trend_rank
            ? "TMDB TREND RANK #" + show.trend_rank
            : "TMDB POPULARITY SCORE " +
              Number(show.popularity || 0).toFixed(1);

    $("featured-date").textContent =
        latestDate ? formatDate(latestDate) : "—";

    $("featured-updated").textContent =
        "LATEST AVAILABLE TMDB DATA";

    const img = $("featured-image");

    img.alt = show.name + " poster";

    img.onerror = () => {
        img.onerror = null;
        img.removeAttribute("src");
        img.alt = "Show artwork unavailable";
    };

    if (show.poster_path) {

        img.src =
            "https://image.tmdb.org/t/p/w500" +
            show.poster_path;

    } else {

        img.removeAttribute("src");

    }

}

/* =========================================
   TOP FIVE GALLERY
========================================= */

function renderGallery(items) {

    const gallery = $("top-gallery");

    gallery.innerHTML = "";

    items.slice(0, 5).forEach((show, index) => {

        const card = document.createElement("article");

        card.className = "top-gallery-card";

        const img = document.createElement("img");

        img.loading = "lazy";

        img.alt = show.name + " poster";

        if (show.poster_path) {

            img.src =
                "https://image.tmdb.org/t/p/w342" +
                show.poster_path;

        }

        img.onerror = () => {
            img.style.visibility = "hidden";
        };

        const rank = document.createElement("span");

        rank.className = "gallery-rank";
        rank.textContent = "#" + (index + 1);

        const title = document.createElement("h3");

        title.textContent = show.name;

        const meta = document.createElement("p");

        meta.textContent = show.trend_rank
            ? "Trend rank #" + show.trend_rank
            : "Popularity " +
              Number(show.popularity || 0).toFixed(1);

        card.append(img, rank, title, meta);

        gallery.appendChild(card);

    });

    if (!items.length) {

        gallery.textContent =
            "No trending shows available yet.";

    }

}

/* =========================================
   GENRE ANALYSIS
========================================= */

function getGenreNames(genres) {

    if (!Array.isArray(genres)) return [];

    return genres
        .map(genre => {

            if (typeof genre === "string") {
                return genre;
            }

            return genre?.name;

        })
        .filter(Boolean);

}

/* =========================================
   DEEP ANALYSIS CHARTS
========================================= */

function renderAnalytics(items, snapshots) {

    /* 1. GENRE MIX */

    const genreCounts = {};

    items.forEach(show => {

        getGenreNames(show.genres).forEach(genre => {

            genreCounts[genre] =
                (genreCounts[genre] || 0) + 1;

        });

    });

    const genres = Object.entries(genreCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 9);

    drawChart(
        "analysis-one",
        "doughnut",
        genres.map(x => x[0]),
        [{
            label: "Shows",
            data: genres.map(x => x[1])
        }]
    );


    /* 2. RATING DISTRIBUTION */

    const ratingBuckets = [0, 0, 0, 0, 0];

    items.forEach(show => {

        const rating = Number(show.vote_average || 0);

        if (rating > 0) {

            const bucket = Math.min(
                4,
                Math.floor(rating / 2)
            );

            ratingBuckets[bucket]++;

        }

    });

    drawChart(
        "analysis-two",
        "bar",
        ["0–2", "2–4", "4–6", "6–8", "8–10"],
        [{
            label: "Number of shows",
            data: ratingBuckets
        }]
    );


    /* 3. POPULARITY VS RATING */

    const scatter = items
        .filter(show =>
            Number(show.popularity) > 0 &&
            Number(show.vote_average) > 0
        )
        .map(show => ({

            x: Number(show.popularity),

            y: Number(show.vote_average),

            label: show.name

        }));

    drawChart(
        "analysis-three",
        "scatter",
        [],
        [{
            label: "TV shows",
            data: scatter,
            backgroundColor: TV_YELLOW,
            pointRadius: 6
        }],
        {

            plugins: {

                tooltip: {

                    callbacks: {

                        label: context => {

                            const point = context.raw;

                            return [
                                point.label,
                                "Popularity score: " +
                                    point.x.toFixed(1),
                                "Rating: " +
                                    point.y.toFixed(1) +
                                    "/10"
                            ];

                        }

                    }

                }

            },

            scales: {

                x: {

                    title: {
                        display: true,
                        text: "TMDB popularity score"
                    },

                    beginAtZero: true

                },

                y: {

                    title: {
                        display: true,
                        text: "TMDB rating"
                    },

                    min: 0,
                    max: 10

                }

            }

        }
    );


    /* 4. RELEASE YEAR */

    const yearCounts = {};

    items.forEach(show => {

        if (!show.first_air_date) return;

        const year = show.first_air_date.slice(0, 4);

        yearCounts[year] =
            (yearCounts[year] || 0) + 1;

    });

    const years = Object.entries(yearCounts)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-15);

    drawChart(
        "analysis-four",
        "bar",
        years.map(x => x[0]),
        [{
            label: "Shows first aired",
            data: years.map(x => x[1])
        }]
    );


    /* 5. AUDIENCE VOTES */

    const topVotes = [...items]
        .sort((a, b) =>
            Number(b.vote_count || 0) -
            Number(a.vote_count || 0)
        )
        .slice(0, 10)
        .reverse();

    drawChart(
        "analysis-five",
        "bar",
        topVotes.map(x => x.name),
        [{
            label: "TMDB vote count",
            data: topVotes.map(x =>
                Number(x.vote_count || 0)
            )
        }],
        {
            indexAxis: "y"
        }
    );


    /* 6. DAILY VS WEEKLY SNAPSHOT HISTORY */

    const dates = [
        ...new Set(
            snapshots.map(x => x.snapshot_date)
        )
    ].sort();

    const dailyCounts = dates.map(date =>
        snapshots.filter(x =>
            x.snapshot_date === date &&
            x.time_window === "day"
        ).length
    );

    const weeklyCounts = dates.map(date =>
        snapshots.filter(x =>
            x.snapshot_date === date &&
            x.time_window === "week"
        ).length
    );

    drawChart(
        "analysis-six",
        "bar",
        dates.map(formatDate),
        [
            {
                label: "Daily snapshots",
                data: dailyCounts,
                backgroundColor: TV_YELLOW
            },
            {
                label: "Weekly snapshots",
                data: weeklyCounts,
                backgroundColor: "#7bb6ec"
            }
        ]
    );

}

/* =========================================
   HISTORICAL TREND CHART
========================================= */

function renderHistoryChart(latest, snapshots) {

    const daily = snapshots.filter(
        snapshot => snapshot.time_window === "day"
    );

    const dates = [
        ...new Set(
            daily.map(x => x.snapshot_date)
        )
    ].sort();

    const topShows = latest.slice(0, 5);

    const datasets = topShows.map(show => ({

        label: show.name,

        data: dates.map(date => {

            const record = daily.find(snapshot =>
                String(snapshot.tmdb_id) ===
                    String(show.tmdb_id) &&
                snapshot.snapshot_date === date
            );

            return record
                ? Number(record.trend_rank)
                : null;

        }),

        spanGaps: true

    }));

    drawChart(
        "tv-history-chart",
        "line",
        dates.map(formatDate),
        datasets,
        {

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
    );

}

/* =========================================
   RANKING CHART
========================================= */

function renderRankingChart(items) {

    const top = items.slice(0, 10).reverse();

    drawChart(
        "tv-ranking-chart",
        "bar",
        top.map(show => show.name),
        [{
            label: "TMDB popularity score",
            data: top.map(show =>
                Number(show.popularity || 0)
            )
        }],
        {
            indexAxis: "y"
        }
    );

}

/* =========================================
   TABLE
========================================= */

function renderTable(items) {

    const table = $("tv-table");

    table.innerHTML = "";

    $("tv-count").textContent =
        items.length + " shows";

    if (!items.length) {

        table.innerHTML =
            '<tr><td colspan="4">No records found.</td></tr>';

        return;

    }

    items.forEach(show => {

        const row = document.createElement("tr");

        const values = [

            show.trend_rank ?? "—",

            show.name,

            Number(show.popularity || 0).toFixed(1),

            Number(show.vote_average || 0).toFixed(1)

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

    const search = $("tv-search");

    search.addEventListener("input", () => {

        const query = search.value
            .trim()
            .toLowerCase();

        const filtered = tvItems.filter(show => {

            const name = (show.name || "").toLowerCase();

            const genres = getGenreNames(show.genres)
                .join(" ")
                .toLowerCase();

            return (
                name.includes(query) ||
                genres.includes(query)
            );

        });

        renderTable(filtered);

    });

}

/* =========================================
   LOAD DASHBOARD
========================================= */

async function loadDashboard() {

    if (tvLoading) return;

    tvLoading = true;

    try {

        const [showsResult, snapshotsResult] =
            await Promise.all([

                tvClient
                    .schema("tv")
                    .from("shows")
                    .select("*"),

                tvClient
                    .schema("tv")
                    .from("trend_snapshots")
                    .select("*")
                    .order("snapshot_date", {
                        ascending: true
                    })
                    .range(0, 4999)

            ]);

        if (showsResult.error) {
            throw showsResult.error;
        }

        if (snapshotsResult.error) {
            throw snapshotsResult.error;
        }

        const shows = showsResult.data || [];

        const snapshots = snapshotsResult.data || [];

        tvSnapshots = snapshots;

        /* GET THE LATEST DAILY SNAPSHOT DATE */

        const dailySnapshots = snapshots.filter(
            x => x.time_window === "day"
        );

        const latestDate = dailySnapshots.reduce(
            (latest, snapshot) => {

                if (
                    !latest ||
                    snapshot.snapshot_date > latest
                ) {
                    return snapshot.snapshot_date;
                }

                return latest;

            },
            null
        );

        /* GET THE LATEST TREND RANKINGS */

        const latestSnapshots = dailySnapshots
            .filter(x => x.snapshot_date === latestDate)
            .sort((a, b) =>
                Number(a.trend_rank) -
                Number(b.trend_rank)
            );

        const latestMap = new Map(
            latestSnapshots.map(snapshot => [
                String(snapshot.tmdb_id),
                snapshot
            ])
        );

        /* MERGE SHOWS AND TREND DATA */

        const items = shows.map(show => {

            const snapshot = latestMap.get(
                String(show.tmdb_id)
            );

            return {

                ...show,

                trend_rank:
                    snapshot?.trend_rank ?? null,

                trend_popularity:
                    snapshot?.popularity ??
                    show.popularity

            };

        });

        /* SORT BY TREND RANK */

        items.sort((a, b) => {

            if (
                a.trend_rank !== null &&
                b.trend_rank !== null
            ) {
                return a.trend_rank - b.trend_rank;
            }

            if (a.trend_rank !== null) return -1;

            if (b.trend_rank !== null) return 1;

            return Number(b.popularity || 0) -
                   Number(a.popularity || 0);

        });

        tvItems = items;

        /* =================================
           KPI CARDS
        ================================= */

        const averagePopularity = items.length
            ? items.reduce(
                (sum, show) =>
                    sum + Number(show.popularity || 0),
                0
            ) / items.length
            : 0;

        const leader = items.find(
            show => show.trend_rank !== null
        ) || items[0];

        $("total-shows").textContent =
            number(items.length);

        $("trending-shows").textContent =
            number(latestSnapshots.length);

        $("average-popularity").textContent =
            averagePopularity.toFixed(1);

        $("top-show").textContent =
            leader?.name || "—";

        $("top-show-rank").textContent =
            leader?.trend_rank
                ? "Trend rank #" + leader.trend_rank
                : "Current popularity leader";

        $("last-updated").textContent =
            latestDate
                ? "Latest collection: " + formatDate(latestDate)
                : "No trend data";


        /* =================================
           FEATURED SHOW
        ================================= */

        updateFeatured(leader, latestDate);


        /* =================================
           TOP FIVE
        ================================= */

        renderGallery(
            items.filter(show => show.poster_path)
        );


        /* =================================
           MAIN CHARTS
        ================================= */

        renderRankingChart(items);

        renderHistoryChart(
            latestSnapshots.map(snapshot =>
                items.find(show =>
                    String(show.tmdb_id) ===
                    String(snapshot.tmdb_id)
                )
            ).filter(Boolean),
            snapshots
        );


        /* =================================
           DEEP ANALYSIS
        ================================= */

        renderAnalytics(items, snapshots);


        /* =================================
           DATA TABLE
        ================================= */

        renderTable(items);


        /* HIDE OLD ERROR */

        $("tv-error").hidden = true;

    } catch (error) {

        showError(error);

    } finally {

        tvLoading = false;

    }

}

/* =========================================
   START
========================================= */

setupSearch();

loadDashboard();

/* Refresh displayed data periodically.
   New historical data still depends on the collector schedule. */

setInterval(loadDashboard, 60000);