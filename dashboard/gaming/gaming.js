
// ==========================================
// PULSE - GAMING DASHBOARD
// Data source: Supabase PostgreSQL
// ==========================================

const pulseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let allGames = [];
let allSnapshots = [];

let topGamesChart = null;
let playerTrendChart = null;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short"
    });
}

function showError(message) {
    const table = document.getElementById("games-table");

    table.innerHTML = "";

    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 4;
    cell.textContent = message;

    row.appendChild(cell);
    table.appendChild(row);
}

// ==========================================
// FETCH DATA FROM SUPABASE
// ==========================================

async function loadGamingDashboard() {
    try {
        const [gamesResult, snapshotsResult] = await Promise.all([

            pulseClient
                .schema("gaming")
                .from("games")
                .select("app_id, game_name")
                .order("game_name"),

            pulseClient
                .schema("gaming")
                .from("player_snapshots")
                .select("app_id, player_count, observed_at")
                .order("observed_at", { ascending: true })

        ]);

        if (gamesResult.error) {
            throw new Error("Games: " + gamesResult.error.message);
        }

        if (snapshotsResult.error) {
            throw new Error("Snapshots: " + snapshotsResult.error.message);
        }

        const games = gamesResult.data || [];
        const snapshots = snapshotsResult.data || [];

        allSnapshots = snapshots;

        // Find the latest snapshot for each game
        const latestByGame = new Map();

        snapshots.forEach(snapshot => {
            const id = String(snapshot.app_id);

            const existing = latestByGame.get(id);

            if (
                !existing ||
                new Date(snapshot.observed_at) >
                new Date(existing.observed_at)
            ) {
                latestByGame.set(id, snapshot);
            }
        });

        // Combine game information with latest player counts
        allGames = games.map(game => {
            const latest = latestByGame.get(String(game.app_id));

            return {
                ...game,
                player_count: latest ? latest.player_count : 0,
                observed_at: latest ? latest.observed_at : null
            };
        });

        // Sort by current players
        allGames.sort(
            (a, b) => Number(b.player_count) - Number(a.player_count)
        );

        updateStatistics();
        updateTopGamesChart();
        updatePlayerTrendChart();
        renderGamesTable(allGames);

    } catch (error) {
        console.error("Gaming dashboard error:", error);

        showError(
            "Unable to load gaming data: " + error.message
        );
    }
}

// ==========================================
// STATISTICS
// ==========================================

function updateStatistics() {

    const totalPlayers = allGames.reduce(
        (sum, game) => sum + Number(game.player_count || 0),
        0
    );

    const topGame = allGames[0];

    document.getElementById("total-games").textContent =
        formatNumber(allGames.length);

    document.getElementById("total-players").textContent =
        formatNumber(totalPlayers);

    document.getElementById("top-game").textContent =
        topGame ? topGame.game_name : "—";

    document.getElementById("top-game-players").textContent =
        topGame
            ? formatNumber(topGame.player_count) + " players"
            : "—";

    document.getElementById("total-snapshots").textContent =
        formatNumber(allSnapshots.length);

    const latestTimestamp = allSnapshots.length
        ? allSnapshots.reduce((latest, snapshot) =>
            new Date(snapshot.observed_at) > new Date(latest)
                ? snapshot.observed_at
                : latest,
            allSnapshots[0].observed_at
        )
        : null;

    document.getElementById("last-updated").textContent =
        latestTimestamp ? formatDate(latestTimestamp) : "No data";
}

// ==========================================
// TOP 10 GAMES CHART
// ==========================================

function updateTopGamesChart() {

    const top10 = allGames.slice(0, 10);

    const ctx = document.getElementById("topGamesChart");

    if (topGamesChart) {
        topGamesChart.destroy();
    }

    topGamesChart = new Chart(ctx, {
        type: "bar",

        data: {
            labels: top10.map(game => game.game_name),

            datasets: [{
                label: "Current Players",
                data: top10.map(game => Number(game.player_count)),
                borderRadius: 6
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
    });
}

// ==========================================
// PLAYER ACTIVITY HISTORY CHART
// ==========================================

function updatePlayerTrendChart() {

    const ctx = document.getElementById("playerTrendChart");

    if (playerTrendChart) {
        playerTrendChart.destroy();
    }

    // Select five most popular games
    const topFive = allGames.slice(0, 5);

    // Get unique snapshot timestamps
    const timestamps = [
        ...new Set(
            allSnapshots.map(snapshot => snapshot.observed_at)
        )
    ].sort(
        (a, b) => new Date(a) - new Date(b)
    );

    const datasets = topFive.map(game => {

        const gameSnapshots = allSnapshots.filter(
            snapshot => String(snapshot.app_id) === String(game.app_id)
        );

        return {
            label: game.game_name,

            data: timestamps.map(timestamp => {
                const snapshot = gameSnapshots.find(
                    item => item.observed_at === timestamp
                );

                return snapshot
                    ? Number(snapshot.player_count)
                    : null;
            }),

            tension: 0.3,
            spanGaps: false
        };
    });

    playerTrendChart = new Chart(ctx, {
        type: "line",

        data: {
            labels: timestamps.map(timestamp =>
                new Date(timestamp).toLocaleTimeString("en-IN", {
                    timeZone: "Asia/Kolkata",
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
                intersect: false,
                mode: "index"
            },

            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

// ==========================================
// GAMES TABLE
// ==========================================

function renderGamesTable(games) {

    const table = document.getElementById("games-table");

    document.getElementById("game-count").textContent =
        games.length + " games";

    table.innerHTML = "";

    if (!games.length) {
        showError("No gaming records found.");
        return;
    }

    games.forEach((game, index) => {

        const row = document.createElement("tr");

        const values = [
            index + 1,
            game.game_name,
            formatNumber(game.player_count),
            formatDate(game.observed_at)
        ];

        values.forEach(value => {

            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);
        });

        table.appendChild(row);
    });
}

// ==========================================
// GAME SEARCH
// ==========================================

document.getElementById("game-search").addEventListener(
    "input",
    event => {

        const searchText = event.target.value.toLowerCase();

        const filteredGames = allGames.filter(game =>
            game.game_name.toLowerCase().includes(searchText)
        );

        renderGamesTable(filteredGames);
    }
);

// ==========================================
// INITIAL LOAD
// ==========================================

loadGamingDashboard();

// Refresh data every 60 seconds
setInterval(loadGamingDashboard, 60000);
