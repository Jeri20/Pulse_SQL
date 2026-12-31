// Connect to Supabase
const pulseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// Highlight the navigation item for the section on screen
const links = document.querySelectorAll(".nav-link");

const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        links.forEach(link =>
            link.classList.toggle(
                "active",
                link.hash === "#" + entry.target.id
            )
        );
    });
}, { rootMargin: "-40% 0px -55% 0px" });

document.querySelectorAll("#overview, .thing").forEach(section => {
    observer.observe(section);
});


// Load category counts from Supabase
async function loadPulseCounts() {
    try {
        const { data, error } = await pulseClient
            .from("pulse_overview")
            .select("*")
            .single();

        if (error) {
            throw error;
        }

        document.querySelector("#gaming .count b").textContent =
            data.games_tracked;

        document.querySelector("#movies .count b").textContent =
            data.movies_tracked;

        document.querySelector("#tv .count b").textContent =
            data.shows_tracked;

        document.querySelector("#music .count b").textContent =
            data.music_tracked;

        console.log("Pulse counts loaded:", data);

    } catch (error) {
        console.error("Could not load Pulse counts:", error);
    }
}

loadPulseCounts();