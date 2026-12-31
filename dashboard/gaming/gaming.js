
const pulseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

let allGames = [];
let topGamesChart = null;
let playerTrendChart = null;

// Format numbers with commas
function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-IN");
}

// Format timestamps in Indian time
function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short"
    });
}

// Load gaming data
async function loadGamingDashboard() {
    try {
        const [latestResult, historyResult] = await Promise.all([
            pulseClient
                .from("pulse_gaming_latest")
                .select("*")
                .order("player_count", { ascending: false }),

            pulseClient
                .from("pulse_gaming_history")
                .select("*")
                .order("observed_at", { ascending: true })
        ]);

        if (latestResult.error) throw latestResult.error;
        if (historyResult.error) throw historyResult.error;

        allGames = latestResult.data || [];

        const history = historyResult.data || [];

        updateStatistics(allGames, history);
        updateTopGamesChart(allGames);
        updatePlayerTrendChart(allGames, history);
        renderGamesTable(allGames);

    } catch (error) {
        console.error("Gaming dashboard error:", error);

        document.getElementById("games-table").innerHTML = `
            <tr>
                <td colspan="4">
                    Unable to load gaming data: ${escapeHTML(error.message)}
                </td>
            </tr>
        `;
    }
}

// Update the statistic cards
function updateStatistics(games, history) {
    const totalPlayers = games.reduce(
        (sum, game) => sum + Number(game.player_count || 0),
        0
    );

    const topGame = games[0];

    document.getElementById("total-games").textContent =
        formatNumber(games.length);

    document.getElementById("total-players").textContent =
        formatNumber(totalPlayers);

    document.getElementById("top-game").textContent =
        topGame ? topGame.game_name : "—";

    document.getElementById("top-game-players").textContent =
        topGame ? `${formatNumber(topGame.player_count)} players` : "—";

    document.getElementById("total-snapshots").textContent =
        formatNumber(history.length);

    const latestTimestamp = games
        .map(game => game.observed_at)
        .filter(Boolean)
        .sort()
        .at(-1);

    document.getElementById("last-updated").textContent =
        latestTimestamp ? formatDate(latestTimestamp) : "No data";
}

// Top 10 games chart
function updateTopGamesChart(games) {
    const top10 = games.slice(0, 10);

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
                data: top10.map(game => Number(game.player_count || 0)),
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

// Player trend chart
function updatePlayerTrendChart(games, history) {
    const ctx = document.getElementById("playerTrendChart");

    if (playerTrendChart) {
        playerTrendChart.destroy();
    }

    // Select the five most popular games
    const topFive = games.slice(0, 5);

    const timestamps = [
        ...new Set(history.map(row => row.observed_at))
    ].sort();

    const datasets = topFive.map(game => ({
        label: game.game_name,

        data: timestamps.map(timestamp => {
            const snapshot = history.find(row =>
                row.app_id === game.app_id &&
                row.observed_at === timestamp
            );

            return snapshot ? Number(snapshot.player_count) : null;
        }),

        tension: 0.3
    }));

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

// Display games in the table
function renderGamesTable(games) {
    const table = document.getElementById("games-table");

    document.getElementById("game-count").textContent =
        `${games.length} games`;

    if (!games.length) {
        table.innerHTML = `
            <tr>
                <td colspan="4">No gaming data available.</td>
            </tr>
        `;
        return;
    }

    table.innerHTML = "";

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

// Prevent HTML injection in error messages
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// Search games by name
document.getElementById("game-search").addEventListener("input", event => {
    const searchText = event.target.value.toLowerCase();

    const filteredGames = allGames.filter(game =>
        game.game_name.toLowerCase().includes(searchText)
    );

    renderGamesTable(filteredGames);
});

// Start dashboard
loadGamingDashboard();
