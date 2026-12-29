// The homepage: games, signing in, your profile, your account and the owner's page.
// Without a server for accounts (now on benwestinga.com) only the games are shown, and those work.
import { createSession } from "/games/shared/site/session.js";

const session = createSession(), $ = (id) => document.getElementById(id), nav = $("nav"), page = $("page"), games = $("games");
const AVATARS = { raft: ["🛟", "Reddingsboei"], crab: ["🦀", "Krab"], duck: ["🦆", "Eend"], anchor: ["⚓", "Anker"], parrot: ["🦜", "Papegaai"], octopus: ["🐙", "Octopus"], coconut: ["🥥", "Kokosnoot"], star: ["⭐", "Ster"] };
const TEXT = {
    invalid_username: "Gebruik 3 tot 24 letters, cijfers of _ voor je gebruikersnaam. Spaties kunnen niet.", reserved_username: "Deze gebruikersnaam kan niet. Kies een andere.", invalid_email: "Dit is geen goed e-mailadres.",
    password_short: "Gebruik minstens 15 tekens. Een paar woorden achter elkaar onthoud je makkelijk.", password_long: "Gebruik hoogstens 128 tekens.", password_common: "Dit wachtwoord is te makkelijk te raden. Kies een ander.", invalid_password: "Dit wachtwoord kan niet.",
    identifier_unavailable: "Deze gebruikersnaam of dit e-mailadres is niet beschikbaar.", wrong_login: "De naam of het wachtwoord klopt niet.", wrong_password: "Je huidige wachtwoord klopt niet.", wrong_confirmation: "Typ je gebruikersnaam precies zoals die er staat.",
    registration_closed: "Je kunt nu geen nieuw account maken.", too_many: "Te veel pogingen. Wacht even en probeer het dan opnieuw.", session_changed: "Er is nu een ander account ingelogd. Kijk even en probeer het opnieuw.", signed_out: "Je bent niet meer ingelogd.",
    offline: "De website is niet te bereiken.", unavailable: "Dat lukt nu even niet. Probeer het zo opnieuw.", busy: "Het is erg druk. Probeer het zo opnieuw.", owner_stays: "Het account van de eigenaar kan niet weg.", forbidden: "Deze pagina is alleen voor de eigenaar.",
};
const say = (e) => TEXT[e.code] || "Er ging iets mis. Probeer het opnieuw.";
const day = (at) => new Date(at).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" }), moment = (at) => new Date(at).toLocaleString("nl-NL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
function el(tag, props = {}, ...inside) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k in e && k !== "list") e[k] = v; else e.setAttribute(k, v); e.append(...inside.filter((x) => x !== null && x !== undefined && x !== false)); return e; }
const button = (text, run, className = "") => el("button", { type: "button", textContent: text, className, onclick: run });

/* ---------- A game on top of the page, so the same click can also ask for fullscreen ---------- */
let player = null, closing = false;
async function fullscreen() {
    try {
        await player.requestFullscreen({ navigationUI: "hide" });
        await navigator.keyboard?.lock?.(["Escape"]); // Escape then belongs to the game. Holding it still leaves fullscreen.
    } catch { /* Not allowed or not supported: the game fills the window instead. */ }
    player?.querySelector("iframe").focus();
}
const saved = async () => { try { return await player?.querySelector("iframe").contentWindow.leaveGame?.() !== false; } catch { return true; } }; // the game gets a moment to save
async function back() { if (await saved() || confirm("Je laatste stukje is nog niet opgeslagen. Toch stoppen?")) history.back(); }
async function close() {
    if (!player || closing) return;
    closing = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    await saved(); player.remove(); player = null; closing = false; document.body.classList.remove("playing"); show();
}
function open(route, title) {
    if (player) return;
    const frame = el("iframe", { src: route, title, allow: "fullscreen; autoplay; keyboard-lock" }); frame.addEventListener("load", () => frame.focus());
    player = el("div", { id: "player" }, el("div", { className: "bar" }, button("← Terug", back), button("Volledig scherm", fullscreen)), frame);
    document.body.append(player); document.body.classList.add("playing"); history.pushState({ game: true }, ""); fullscreen();
}
document.addEventListener("click", (event) => {
    const link = event.target.closest("a.game, a.resume"); if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); open(link.getAttribute("href"), link.dataset.title || link.querySelector("strong")?.textContent || "");
});

/* ---------- Forms ---------- */
const field = (label, name, props = {}, hint = "") => {
    const input = el("input", { name, id: `f-${name}`, required: true, autocapitalize: "none", spellcheck: false, ...props }), error = el("small", { className: "error", id: `e-${name}` }), help = hint && el("small", { id: `h-${name}`, textContent: hint });
    input.setAttribute("aria-describedby", [hint && help.id, error.id].filter(Boolean).join(" ")); const box = el("div", { className: "field" }, el("label", { htmlFor: input.id, textContent: label }), input);
    if (props.type === "password") { const eye = button("Toon", () => { const on = input.type === "password"; input.type = on ? "text" : "password"; eye.textContent = on ? "Verberg" : "Toon"; eye.setAttribute("aria-pressed", on); }, "eye"); eye.setAttribute("aria-label", `${label} tonen`); eye.setAttribute("aria-pressed", "false"); const row = el("div", { className: "secret" }); input.replaceWith(row); row.append(input, eye); }
    box.append(...(hint ? [help] : []), error); return box;
};
function form(fields, submit, run) { // run gets the values and may throw a problem of the server
    const note = el("p", { className: "error", role: "alert" }), go = el("button", { type: "submit", textContent: submit, className: "main" }), f = el("form", { noValidate: true }, ...fields, note, go);
    f.addEventListener("submit", async (event) => {
        event.preventDefault(); if (go.disabled) return; for (const e of f.querySelectorAll(".field .error")) e.textContent = ""; for (const i of f.querySelectorAll("input")) i.removeAttribute("aria-invalid"); note.textContent = "";
        const wrong = (name, text) => { const i = f.elements[name]; if (!i) { note.textContent = text; return; } $(`e-${name}`).textContent = text; i.setAttribute("aria-invalid", "true"); i.focus(); };
        const empty = [...f.querySelectorAll("input")].find((i) => i.required && !i.value); if (empty) return wrong(empty.name, "Vul dit in.");
        const values = Object.fromEntries(new FormData(f)); go.disabled = true; go.textContent = "Even wachten…";
        try { await run(values, wrong); } catch (e) { for (const i of f.querySelectorAll(".secret input")) i.value = ""; if (!f.isConnected) return; const name = e.field === "password" && f.elements.newPassword ? "newPassword" : e.field; if (name) wrong(name, say(e)); else { note.textContent = say(e); f.querySelector(".secret input")?.focus(); } } finally { go.disabled = false; go.textContent = submit; }
    });
    return f;
}

/* ---------- Pages ---------- */
const title = (text) => el("h1", { textContent: text, tabIndex: -1 }), p = (text, className = "") => el("p", { textContent: text, className });
async function after(target) { // back to the game you came from; only a game that the server knows
    if (target === "terug") return fill("inloggen/terug", title("Je bent ingelogd"), p("Ga terug naar het tabblad met je spel. Daar kun je verder. Dit tabblad mag dicht."));
    const list = target ? (await session.api("GET", "games").catch(() => ({ games: [] }))).games : [], game = list.find((g) => g.id === target); history.replaceState(null, "", game ? "#games" : "#profiel"); show(); if (game) open(`/games/${game.slug}/`, game.title);
}
const PAGES = {
    inloggen(target) {
        const to = target ? `/${target}` : "";
        return [title("Inloggen"), form([field("Gebruikersnaam of e-mailadres", "identifier", { autocomplete: "username" }), field("Wachtwoord", "password", { type: "password", autocomplete: "current-password" })], "Inloggen", async (v) => { await session.login(v.identifier, v.password); await after(target); }),
            session.state.registrationOpen && el("p", {}, "Nog geen account? ", el("a", { href: `#nieuw-account${to}`, textContent: "Maak er een" })), p("Wachtwoord vergeten? Een nieuw wachtwoord per e-mail kan nu nog niet.", "small")];
    },
    "nieuw-account"(target) {
        if (!session.state.registrationOpen) return [title("Nieuw account"), p(TEXT.registration_closed)];
        return [title("Nieuw account"), p("Eén account voor alle games op deze website."), form([field("Gebruikersnaam", "username", { autocomplete: "username", maxLength: 24 }, "3 tot 24 letters, cijfers of _. Gebruik liever niet je hele echte naam."),
            field("E-mailadres (hoeft niet)", "email", { type: "email", autocomplete: "email", required: false }, "Hiermee kun je ook inloggen. We controleren niet of het van jou is en sturen nooit iets."),
            field("Wachtwoord", "password", { type: "password", autocomplete: "new-password" }, "Minstens 15 tekens. Tip: vier of vijf losse woorden achter elkaar. Schrijf het ergens op, want we kunnen het je niet mailen.")], "Account maken", async (v) => { await session.register(v.username, v.email.trim(), v.password); await after(target); }),
        el("p", {}, "Heb je al een account? ", el("a", { href: `#inloggen${target ? `/${target}` : ""}`, textContent: "Log in" }))];
    },
    async profiel() {
        const me = await session.api("GET", "me/profile"), face = el("span", { className: "face", "aria-hidden": "true" }), note = p("", "error"); const paint = (k) => { face.textContent = AVATARS[k]?.[0] || "🙂"; for (const b of row.children) b.setAttribute("aria-pressed", b.value === k); };
        const row = el("div", { className: "avatars", role: "group", "aria-label": "Kies je plaatje" }, ...me.avatars.map((k) => { const b = button(AVATARS[k]?.[0] || "🙂", async () => { try { paint((await session.api("PATCH", "me/profile", { avatarKey: k })).avatarKey); note.textContent = ""; } catch (e) { note.textContent = say(e); } }); b.value = k; b.setAttribute("aria-label", AVATARS[k]?.[1] || k); return b; })); paint(me.avatarKey);
        const line = (g, on) => el("li", { className: "row" }, el("div", {}, el("strong", { textContent: g.title }), ...[on && g.summary.label, g.extra, on && `Bewaard op ${moment(g.updatedAt)}`, !g.available && "Dit spel is er nu niet. Je voortgang blijft bewaard."].filter(Boolean).map((t) => el("small", { textContent: t }))), g.available && el("a", { className: "resume main", href: g.route, "data-title": g.title, textContent: on ? "Verder spelen" : "Spelen" }));
        const busy = me.games.filter((g) => g.updatedAt), rest = me.games.filter((g) => !g.updatedAt);
        return [el("div", { className: "me" }, face, el("div", {}, title(me.username), p("Alleen jij ziet deze pagina.", "small"))), row, note, el("h2", { textContent: "Verder spelen" }), busy.length ? el("ul", {}, ...busy.map((g) => line(g, true))) : p("Nog niets bewaard. Begin een spel, dan staat het hier."), ...(rest.length ? [el("h2", { textContent: "Andere games" }), el("ul", {}, ...rest.map((g) => line(g, false)))] : [])];
    },
    async account() {
        const a = await session.api("GET", "me/account"), note = el("p", { className: "error", role: "alert" }), out = (everywhere) => async () => { try { await session.logout(everywhere); location.hash = "#games"; } catch (e) { note.textContent = `${say(e)} Je bent nog ingelogd.`; } };
        const name = () => el("input", { type: "text", name: "username", value: a.username, autocomplete: "username", hidden: true, readOnly: true }); // so a password manager knows which account this is
        return [title("Account"), el("dl", {}, el("dt", { textContent: "Gebruikersnaam" }), el("dd", { textContent: a.username }), el("dt", { textContent: "E-mailadres" }), el("dd", { textContent: a.email ? `${a.email} (niet gecontroleerd)` : "Geen" }), el("dt", { textContent: "Lid sinds" }), el("dd", { textContent: day(a.createdAt) })),
            el("div", { className: "buttons" }, button("Uitloggen", out(false)), button("Overal uitloggen", out(true))), note,
            el("details", {}, el("summary", { textContent: "Wachtwoord veranderen" }), form([name(), field("Huidig wachtwoord", "currentPassword", { type: "password", autocomplete: "current-password" }), field("Nieuw wachtwoord", "newPassword", { type: "password", autocomplete: "new-password" }, "Minstens 15 tekens. Daarna log je overal opnieuw in.")], "Wachtwoord veranderen", async (v) => { await session.over("auth/password", { currentPassword: v.currentPassword, newPassword: v.newPassword }); location.hash = "#inloggen"; })),
            a.isOwner ? p("Dit is het account van de eigenaar. Dat kan niet verwijderd worden.", "small") : el("details", { className: "danger" }, el("summary", { textContent: "Account verwijderen" }), p("Je account, je Campaign, je prestaties en je plek op de lijsten zijn dan voorgoed weg. Dit kan niet teruggedraaid worden."), form([field(`Typ je gebruikersnaam: ${a.username}`, "confirmUsername", { autocomplete: "off" }), field("Wachtwoord", "currentPassword", { type: "password", autocomplete: "current-password" })], "Voorgoed verwijderen", async (v) => { await session.over("me/delete", { currentPassword: v.currentPassword, confirmUsername: v.confirmUsername }); location.hash = "#games"; }))];
    },
    async beheer() {
        const o = await session.api("GET", "admin/overview"), list = el("tbody"), more = button("Meer laten zien", () => load()), note = p("", "error"); let next = "";
        async function load() { try { const r = await session.api("GET", `admin/players${next && `?cursor=${next}`}`); list.append(...r.players.map((u) => el("tr", {}, el("td", { textContent: u.username }), el("td", { textContent: day(u.joinedAt) })))); next = r.next; more.hidden = !next; } catch (e) { note.textContent = say(e); } } await load();
        return [title("Beheer"), el("div", { className: "numbers" }, el("div", {}, el("strong", { textContent: o.accounts }), "accounts"), ...o.games.map((g) => el("div", {}, el("strong", { textContent: g.saves }), `opgeslagen in ${g.title}`))), el("h2", { textContent: "Spelers" }), el("table", {}, el("thead", {}, el("tr", {}, el("th", { textContent: "Naam" }), el("th", { textContent: "Lid sinds" }))), list), more, note];
    },
};
const PRIVATE = new Set(["profiel", "account", "beheer"]), TITLES = { inloggen: "Inloggen", "nieuw-account": "Nieuw account", profiel: "Profiel", account: "Account", beheer: "Beheer" };
let turn = 0;
function fill(name, ...inside) { turn++; page.replaceChildren(...inside.filter(Boolean)); page.dataset.name = name; games.hidden = true; page.hidden = false; }

function menu() {
    const s = session.state, here = location.hash.slice(1).split("/")[0] || "games", link = (to, text) => { const a = el("a", { href: `#${to}`, textContent: text }); if (to === here) a.setAttribute("aria-current", "page"); return a; };
    nav.replaceChildren(...(s.kind === "none" || s.kind === "loading" ? [] : s.kind === "error" ? [el("span", { textContent: "Account niet bereikbaar" }), button("Opnieuw", () => session.check())] : s.kind === "guest" ? [link("games", "Games"), link("inloggen", "Inloggen"), ...(s.registrationOpen ? [link("nieuw-account", "Nieuw account")] : [])]
        : [link("games", "Games"), link("profiel", s.username), link("account", "Account"), ...(s.canAdmin ? [link("beheer", "Beheer")] : [])]));
}
async function show(focus) {
    if (player) return; const [asked, target] = location.hash.slice(1).split("/"), s = session.state, mine = ++turn; menu();
    let name = Object.hasOwn(PAGES, asked) ? asked : "games"; if (["none", "loading", "error"].includes(s.kind)) name = "games";
    if (PRIVATE.has(name) && s.kind === "guest") name = "inloggen"; if (name === "beheer" && !s.canAdmin) name = "games"; if (["inloggen", "nieuw-account"].includes(name) && s.kind === "member") { if (page.dataset.name === "inloggen/terug" && target === "terug") return; name = "profiel"; }
    document.title = name === "games" ? "Ben Westinga" : `${TITLES[name]} · Ben Westinga`; games.hidden = name !== "games"; page.hidden = name === "games"; page.replaceChildren(); page.dataset.name = name;
    if (name === "games") return progress(mine);
    let inside; page.append(p("Even wachten…")); try { inside = await PAGES[name](target); } catch (e) { inside = [title("Dat lukt nu niet"), p(say(e)), button("Opnieuw proberen", () => show())]; }
    if (mine !== turn) return; page.replaceChildren(...inside.filter(Boolean)); if (focus) (page.querySelector("form:not(details form) input") || page.querySelector("h1"))?.focus({ preventScroll: true });
}
async function progress(mine) { // what you did last, on the card of the game
    for (const line of games.querySelectorAll(".progress")) line.hidden = true; if (session.state.kind !== "member") return;
    const me = await session.api("GET", "me/profile").catch(() => null); if (!me || mine !== turn) return; for (const g of me.games) { const line = games.querySelector(`[data-game="${g.id}"] .progress`), text = [g.summary?.label, g.extra].filter(Boolean).join(" · "); if (line && text) { line.textContent = text; line.hidden = false; } }
}
addEventListener("popstate", () => { if (player) close(); });
addEventListener("hashchange", () => show(true));
session.on((next, old) => { if (!page.contains(document.activeElement) || !page.querySelector("form") || next.accountRef !== old.accountRef) show(); else menu(); });
show(); session.check();
