// ============================================
// PULSE - GAMING INTELLIGENCE
// Supabase + Steam
// ============================================

const pulseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

const REFRESH_INTERVAL = 60000;

let gamesData = [];
let snapshotsData = [];
let charts = {};


// ============================================
// HELPERS
// ============================================

function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-US");
}

function formatDate(value) {
    if (!value) return "Not available";

    return new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function getGameImage(appId) {
    return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`;
}

function showError(message) {
    const element = document.getElementById("gaming-error");

    if (element) {
        element.hidden = false;
        element.textContent = message;
    }
}

function clearError() {
    const element = document.getElementById("gaming-error");

    if (element) {
        element.hidden = true;
        element.textContent = "";
    }
}


// ============================================
// CHART CREATION
// ============================================

function createChart(canvasId, config) {

    const canvas = document.getElementById(canvasId);

    if (!canvas) {
        console.error(`Canvas not found: ${canvasId}`);
        return;
    }

    if (charts[canvasId]) {
        charts[canvasId].destroy();
    }

    charts[canvasId] = new Chart(canvas, config);
}


// ============================================
// FETCH DATA FROM SUPABASE
// ============================================

async function fetchGamingData() {

    const [gamesResponse, snapshotsResponse] = await Promise.all([

        pulseClient
            .schema("gaming")
            .from("games")
            .select("app_id, game_name"),

        pulseClient
            .schema("gaming")
            .from("player_snapshots")
            .select("app_id, player_count, observed_at")
            .order("observed_at", { ascending: true })

    ]);

    if (gamesResponse.error) {
        throw gamesResponse.error;
    }

    if (snapshotsResponse.error) {
        throw snapshotsResponse.error;
    }

    gamesData = gamesResponse.data || [];
    snapshotsData = snapshotsResponse.data || [];

    console.log("Games loaded:", gamesData.length);
    console.log("Snapshots loaded:", snapshotsData.length);

    if (!gamesData.length || !snapshotsData.length) {
        throw new Error("No gaming data found in Supabase.");
    }

    renderGamingDashboard();
}


// ============================================
// GET LATEST SNAPSHOT FOR EACH GAME
// ============================================

function getLatestGames() {

    const gameNames = new Map(
        gamesData.map(game => [
            String(game.app_id),
            game.game_name
        ])
    );

    const latestGames = new Map();

    // Data is ordered oldest to newest.
    // The latest snapshot replaces the earlier one.
    snapshotsData.forEach(snapshot => {

        const id = String(snapshot.app_id);

        latestGames.set(id, {
            app_id: snapshot.app_id,
            game_name: gameNames.get(id) || `Game ${id}`,
            player_count: Number(snapshot.player_count) || 0,
            observed_at: snapshot.observed_at
        });

    });

    return Array.from(latestGames.values())
        .sort((a, b) => b.player_count - a.player_count);
}


// ============================================
// MAIN DASHBOARD RENDER
// ============================================

function renderGamingDashboard() {

    const latestGames = getLatestGames();

    if (!latestGames.length) {
        throw new Error("No latest game snapshots available.");
    }

    renderKPIs(latestGames);
    renderFeaturedGame(latestGames);
    renderTopGallery(latestGames);
    renderPlayerTrend(latestGames);
    renderAnalysisCharts(latestGames);
    renderGamesTable(latestGames);

    const latestTimestamp = snapshotsData
        .map(item => new Date(item.observed_at).getTime())
        .filter(Number.isFinite)
        .reduce((latest, value) => Math.max(latest, value), 0);

    const updatedElement = document.getElementById("last-updated");

    if (updatedElement && latestTimestamp) {
        updatedElement.textContent =
            `LAST DATA UPDATE: ${formatDate(latestTimestamp)}`;
    }
}


// ============================================
// KPI CARDS
// ============================================

function renderKPIs(latestGames) {

    const totalPlayers = latestGames.reduce(
        (sum, game) => sum + game.player_count,
        0
    );

    const leader = latestGames[0];

    document.getElementById("total-games").textContent =
        formatNumber(gamesData.length);

    document.getElementById("total-players").textContent =
        formatNumber(totalPlayers);

    document.getElementById("top-game").textContent =
        leader.game_name;

    document.getElementById("top-game-players").textContent =
        `${formatNumber(leader.player_count)} current players`;

    document.getElementById("total-snapshots").textContent =
        formatNumber(snapshotsData.length);
}


// ============================================
// FEATURED GAME
// ============================================

function renderFeaturedGame(latestGames) {

    const game = latestGames[0];

    const image = document.getElementById("featured-image");

    if (image) {
        image.style.display = "block";
        image.src = getGameImage(game.app_id);
        image.alt = `${game.game_name} artwork`;

        image.onerror = function () {
            this.style.display = "none";
        };
    }

    document.getElementById("featured-title").textContent =
        game.game_name;

    document.getElementById("featured-subtitle").textContent =
        "The game with the highest current player count among tracked titles.";

    document.getElementById("featured-metric").textContent =
        formatNumber(game.player_count);

    document.getElementById("featured-date").textContent =
        `Latest observation: ${formatDate(game.observed_at)}`;

    document.getElementById("featured-kicker").textContent =
        "#1 MOST PLAYED";
}


// ============================================
// TOP 5 GAME ARTWORK
// ============================================

function renderTopGallery(latestGames) {

    const gallery = document.getElementById("top-gallery");

    if (!gallery) return;

    gallery.innerHTML = "";

    latestGames.slice(0, 5).forEach((game, index) => {

        const card = document.createElement("article");
        card.className = "game-gallery-card";

        const image = document.createElement("img");

        image.src = getGameImage(game.app_id);
        image.alt = `${game.game_name} artwork`;
        image.loading = "lazy";

        image.onerror = function () {
            this.style.display = "none";
        };

        const info = document.createElement("div");
        info.className = "game-gallery-info";

        const rank = document.createElement("span");
        rank.className = "game-gallery-rank";
        rank.textContent = `#${index + 1}`;

        const name = document.createElement("h3");
        name.textContent = game.game_name;

        const players = document.createElement("p");
        players.textContent = `${formatNumber(game.player_count)} players`;

        info.append(rank, name, players);
        card.append(image, info);
        gallery.appendChild(card);

    });
}


// ============================================
// PLAYER ACTIVITY OVER TIME
// ============================================

function renderPlayerTrend(latestGames) {

    const topFive = latestGames.slice(0, 5);

    const topFiveIds = topFive.map(game => String(game.app_id));

    const colors = [
        "#2947d8",
        "#ef75a6",
        "#e8b92e",
        "#54a76c",
        "#9465c9"
    ];

    const allDates = [
        ...new Set(snapshotsData.map(item => item.observed_at))
    ].sort((a, b) => new Date(a) - new Date(b));

    const datasets = topFive.map((game, index) => {

        const history = snapshotsData
            .filter(item => String(item.app_id) === String(game.app_id));

        const lookup = new Map(
            history.map(item => [
                item.observed_at,
                Number(item.player_count)
            ])
        );

        return {
            label: game.game_name,

            data: allDates.map(date =>
                lookup.has(date) ? lookup.get(date) : null
            ),

            borderColor: colors[index],
            backgroundColor: colors[index],
            borderWidth: 3,
            tension: 0.3,
            pointRadius: 3,
            spanGaps: false
        };

    });

    createChart("playerTrendChart", {

        type: "line",

        data: {
            labels: allDates.map(date =>
                new Date(date).toLocaleString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit"
                })
            ),

            datasets
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                mode: "index",
                intersect: false
            },

            plugins: {
                legend: {
                    position: "bottom"
                }
            },

            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: value => formatNumber(value)
                    }
                }
            }
        }

    });
}


// ============================================
// ALL SIX ANALYSIS CHARTS
// ============================================

function renderAnalysisCharts(latestGames) {

    renderPlayerDistribution(latestGames);
    renderPopularityBands(latestGames);
    renderPlayerShare(latestGames);
    renderPlayerChanges(latestGames);
    renderCurrentVsPeak(latestGames);
    renderTop10Games(latestGames);

}


// ============================================
// CHART 1: PLAYER DISTRIBUTION
// ============================================

function renderPlayerDistribution(latestGames) {

    const topFive = latestGames.slice(0, 5);

    const otherPlayers = latestGames
        .slice(5)
        .reduce((sum, game) => sum + game.player_count, 0);

    const labels = topFive.map(game => game.game_name);
    const values = topFive.map(game => game.player_count);

    labels.push("Other games");
    values.push(otherPlayers);

    createChart("analysis-one", {

        type: "doughnut",

        data: {
            labels,

            datasets: [{
                data: values,

                backgroundColor: [
                    "#2947d8",
                    "#ef75a6",
                    "#f3cc4e",
                    "#65b87b",
                    "#9871d1",
                    "#d6d6d6"
                ],

                borderColor: "#ffffff",
                borderWidth: 3
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }

    });
}


// ============================================
// CHART 2: POPULARITY BANDS
// ============================================

function renderPopularityBands(latestGames) {

    const bands = [
        { label: "500K+", min: 500000, max: Infinity },
        { label: "100K–500K", min: 100000, max: 500000 },
        { label: "50K–100K", min: 50000, max: 100000 },
        { label: "10K–50K", min: 10000, max: 50000 },
        { label: "Below 10K", min: 0, max: 10000 }
    ];

    const counts = bands.map(band =>
        latestGames.filter(game =>
            game.player_count >= band.min &&
            game.player_count < band.max
        ).length
    );

    createChart("analysis-two", {

        type: "bar",

        data: {
            labels: bands.map(band => band.label),

            datasets: [{
                label: "Number of games",
                data: counts,

                backgroundColor: "#2947d8",
                borderColor: "#17131f",
                borderWidth: 2,
                borderRadius: 5
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: false
                }
            },

            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }

    });
}


// ============================================
// CHART 3: TOP GAME PLAYER SHARE
// ============================================

function renderPlayerShare(latestGames) {

    const topTen = latestGames.slice(0, 10);

    createChart("analysis-three", {

        type: "pie",

        data: {
            labels: topTen.map(game => game.game_name),

            datasets: [{
                data: topTen.map(game => game.player_count),

                backgroundColor: [
                    "#2947d8",
                    "#ef75a6",
                    "#f3cc4e",
                    "#65b87b",
                    "#9871d1",
                    "#ff9b61",
                    "#69c4ce",
                    "#c58bb8",
                    "#a9b5c9",
                    "#b5d99c"
                ],

                borderColor: "#ffffff",
                borderWidth: 2
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }

    });
}


// ============================================
// CHART 4: PLAYER CHANGES
// ============================================

function getPlayerChanges(latestGames) {

    return latestGames.map(game => {

        const history = snapshotsData
            .filter(item =>
                String(item.app_id) === String(game.app_id)
            )
            .sort((a, b) =>
                new Date(a.observed_at) - new Date(b.observed_at)
            );

        const firstCount = history.length
            ? Number(history[0].player_count)
            : 0;

        return {
            name: game.game_name,
            change: game.player_count - firstCount
        };

    });
}

function renderPlayerChanges(latestGames) {

    const changes = getPlayerChanges(latestGames)
        .sort((a, b) => b.change - a.change)
        .slice(0, 10);

    createChart("analysis-four", {

        type: "bar",

        data: {
            labels: changes.map(game => game.name),

            datasets: [{
                label: "Change since first snapshot",

                data: changes.map(game => game.change),

                backgroundColor: changes.map(game =>
                    game.change >= 0 ? "#65b87b" : "#ef75a6"
                ),

                borderColor: "#17131f",
                borderWidth: 2,
                borderRadius: 5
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
                    ticks: {
                        callback: value => formatNumber(value)
                    }
                },

                y: {
                    grid: {
                        display: false
                    }
                }
            }
        }

    });
}


// ============================================
// CHART 5: CURRENT VS HIGHEST OBSERVED
// ============================================

function renderCurrentVsPeak(latestGames) {

    const points = latestGames.map(game => {

        const history = snapshotsData.filter(item =>
            String(item.app_id) === String(game.app_id)
        );

        const peak = Math.max(
            ...history.map(item => Number(item.player_count) || 0),
            game.player_count
        );

        return {
            x: peak,
            y: game.player_count,
            label: game.game_name
        };

    });

    createChart("analysis-five", {

        type: "scatter",

        data: {
            datasets: [{
                label: "Games",
                data: points,

                backgroundColor: "#2947d8",
                borderColor: "#17131f",
                borderWidth: 1,
                pointRadius: 6
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                tooltip: {
                    callbacks: {
                        label: context => {
                            const point = context.raw;

                            return `${point.label}: Current ${formatNumber(point.y)}, highest observed ${formatNumber(point.x)}`;
                        }
                    }
                },

                legend: {
                    display: false
                }
            },

            scales: {
                x: {
                    title: {
                        display: true,
                        text: "Highest observed players"
                    },
                    beginAtZero: true
                },

                y: {
                    title: {
                        display: true,
                        text: "Current players"
                    },
                    beginAtZero: true
                }
            }
        }

    });
}


// ============================================
// CHART 6: TOP 10 GAMES BY CURRENT PLAYERS
// ============================================

function renderTop10Games(latestGames) {

    const topTen = latestGames.slice(0, 10);

    console.log("Top 10 chart data:", topTen);

    createChart("analysis-six", {

        type: "bar",

        data: {
            labels: topTen.map(game => game.game_name),

            datasets: [{
                label: "Current players",

                data: topTen.map(game => game.player_count),

                backgroundColor: [
                    "#2947d8",
                    "#4965e5",
                    "#7187ed",
                    "#91a2f3",
                    "#aebbf7",
                    "#c2ccfa",
                    "#d0d8fc",
                    "#dce2fd",
                    "#e5eaff",
                    "#edf0ff"
                ],

                borderColor: "#17131f",
                borderWidth: 2,
                borderRadius: 5,
                barThickness: 17
            }]
        },

        options: {
            indexAxis: "y",
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    callbacks: {
                        label: context =>
                            `${formatNumber(context.parsed.x)} current players`
                    }
                }
            },

            scales: {
                x: {
                    beginAtZero: true,

                    ticks: {
                        callback: value => formatNumber(value)
                    }
                },

                y: {
                    grid: {
                        display: false
                    }
                }
            }
        }

    });

}


// ============================================
// FULL GAME TABLE
// ============================================

function renderGamesTable(latestGames) {

    const table = document.getElementById("games-table");

    if (!table) return;

    table.innerHTML = "";

    latestGames.forEach((game, index) => {

        const row = document.createElement("tr");

        const rankCell = document.createElement("td");
        rankCell.textContent = `#${index + 1}`;

        const nameCell = document.createElement("td");
        nameCell.textContent = game.game_name;

        const playersCell = document.createElement("td");
        playersCell.textContent = formatNumber(game.player_count);

        row.append(rankCell, nameCell, playersCell);
        table.appendChild(row);

    });

    const count = document.getElementById("game-count");

    if (count) {
        count.textContent = `${latestGames.length} games tracked`;
    }

}


// ============================================
// SEARCH
// ============================================

document.getElementById("game-search")
    ?.addEventListener("input", function () {

        const search = this.value.toLowerCase();

        document.querySelectorAll("#games-table tr")
            .forEach(row => {

                const gameName =
                    row.children[1]?.textContent.toLowerCase() || "";

                row.style.display = gameName.includes(search)
                    ? ""
                    : "none";

            });

    });


// ============================================
// REFRESH DASHBOARD
// ============================================

async function refreshGamingDashboard() {

    try {

        clearError();

        if (!window.Chart) {
            throw new Error("Chart.js did not load. Check your internet connection.");
        }

        await fetchGamingData();

    } catch (error) {

        console.error("Gaming dashboard error:", error);

        showError(
            `Could not load gaming dashboard: ${error.message || "Unknown error"}`
        );

    }

}


// ============================================
// INITIAL LOAD + AUTOMATIC REFRESH
// ============================================

refreshGamingDashboard();

setInterval(refreshGamingDashboard, REFRESH_INTERVAL);