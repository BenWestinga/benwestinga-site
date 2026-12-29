// Opens a game on top of the page, so the same click can also ask for fullscreen.
// Without this script the link simply opens the game's own page.
(() => {
    let player = null;

    async function fullscreen() {
        try {
            await player.requestFullscreen({ navigationUI: "hide" });
            // Escape then belongs to the game. Holding it still leaves fullscreen.
            await navigator.keyboard?.lock?.(["Escape"]);
        } catch {
            // Not allowed or not supported: the game fills the window instead.
        }
        player?.querySelector("iframe").focus();
    }

    function close() {
        if (!player) return;
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        player.remove();
        player = null;
        document.body.classList.remove("playing");
        document.querySelector("a.game")?.focus();
    }

    function button(text, run) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = text;
        b.addEventListener("click", run);
        return b;
    }

    function open(link) {
        player = document.createElement("div");
        player.id = "player";
        const bar = document.createElement("div");
        bar.className = "bar";
        bar.append(button("← Terug", () => history.back()), button("Volledig scherm", fullscreen));
        const frame = document.createElement("iframe");
        frame.src = link.href;
        frame.title = link.querySelector("strong").textContent;
        frame.allow = "fullscreen; autoplay; keyboard-lock";
        frame.addEventListener("load", () => frame.focus());
        player.append(bar, frame);
        document.body.append(player);
        document.body.classList.add("playing");
        history.pushState({ game: true }, "");
        fullscreen();
    }

    document.addEventListener("click", (event) => {
        const link = event.target.closest("a.game");
        if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (!player) open(link);
    });
    addEventListener("popstate", close);
})();
