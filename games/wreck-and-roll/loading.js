// The screen before a game: what you are going to do, which keys you need, and what is being loaded.
const MODES = {
  campaign: ["Campaign", "ship:mast", "Sail from island to island. Every island is a level: clear it, and the way to the next ones opens.", [
    ["mob:crab:normal", "Clear the island", "Beat everybody who guards it, and look around for things you can use."], ["moonLamp", "Survive the night", "Between some islands lies a dark night. Build before you go."],
    ["furnace", "Find ore", "Melt it in a Furnace with coal. Good metal makes good weapons."], ["ship:motor", "Improve your raft", "Ship parts take you to new seas."],
    ["mob:tideKing:normal", "Beat the big ones", "Every sea has a boss with something you need."], ["thing:chest", "Find secrets", "Some ways only open later, with fire or powder. Come back!"]]],
  endless: ["Endless", "cutlass", "One raft, and every night more monsters. How long can you stay above water?", [
    ["table", "By day", "Make things and build. You can also build at night."], ["mob:crab:normal", "By night", "Monsters come from the water. Pick up what they drop."],
    ["egg", "Level up", "Pick one of three upgrades every time."], ["mob:pirateRaft:normal", "Watch the sea", "Raiders come on boats of their own. Climb on and sink them."], ["grilledFish", "Eat and drink", "Fish and grow food. A Rain Barrel gives water."], ["coin", "The merchant", "Every third morning he sells things you cannot make."]]],
  versus: ["1 against 1", "angryMask", "You both have your own raft, with the same monsters and the same luck. Whoever lasts longest wins.", [
    ["angryMask", "Same luck", "The same things fall from the same monsters."], ["clockPost", "No waiting", "The match goes on when you open the menu."], ["bomb", "No blueprints", "What you unlocked does not count here. Only what you do."]]],
  tournament: ["Tournament", "trophy", "Eight players, eight rafts, everyone against everyone. Whoever is left at the end wins.", [
    ["mob:shark:normal", "Hard nights", "Monsters get stronger much faster than in Endless."], ["mob:crab:golden", "Send trouble", "Beat 5 monsters and one more goes to somebody else. They do the same to you."], ["trophy", "Last one floating", "Sink and you are out. The first one out is last."], ["bomb", "Same start", "Blueprints do not count here. Empty places are for bots."]]],
};
const TIPS = {
  start: ["Walk over things to pick them up.", "You can swim for 3 seconds. After that it hurts more and more.", "A Crafting Table lets you make a lot more.", "Walls keep monsters busy while you hit them.", "Out of danger for 15 seconds? Then you slowly recover to 20 health.", "Food and water go in your hotbar. Pick one and use it.", "Drag things from your bag to your hotbar.", "Fishing: wait until the float goes under, then click.", "Cooked food fills you much better than raw food."],
  known: ["Every block can go to level 3. That is stronger than two blocks next to each other.", "Standing next to light you hit harder.", "A well-timed swing knocks arrows out of the air.", "Something in your way? Move it. It keeps its level.", "Red circle on your raft? Walk out of it.", "The last 10 seconds of a night nothing new comes.", "Fight at a door: monsters come one by one.", "A boss is slow to turn. Keep walking around it.", "Raw ore needs a Furnace and coal.", "Raiders keep coming as long as their boat floats.", "Small monsters do not like torches.", "Plants only grow when you water them.", "A red wire has power on it.", "Birds fly over your walls. Look up.", "Some monsters only want your raft. Others only want you."],
  campaign: ["Plants grow while you sail from island to island.", "Old writing is never there for nothing.", "On an island nobody hurries you. The clock only runs at night.", "Monsters on an island leave you alone, until you come too close.", "A raft cannot sail backwards. Slow down in time.", "Turning goes faster when you have some speed.", "Did you clear an island already? Sometimes something new has moved in.", "Every level has three stars.", "Thorns burn. Rocks do not like bombs."],
};
export function createLoading(ui, controls) {
  const { el, pic, button } = ui, box = document.getElementById("before");
  function explain(kind, touch) { // also used by the pause menu
    const [name, , text, cards] = MODES[kind], keys = el("div", "lines keys");
    for (const [a, b] of controls(kind, touch)) keys.append(...(touch ? [el("b", "", a)] : [el("span", "", ...b.split(" ").length > 3 ? [b] : [el("kbd", "", b)])]), el("span", "", touch ? b : a));
    return [el("p", "lead", text), el("div", "explain", el("div", "points", ...cards.map(([p, a, b]) => el("div", "", pic(p), el("div", "", el("b", "", a), el("p", "", b))))), keys)];
  }
  let timer = 0, now = 0;
  const close = () => { clearInterval(timer); now++; box.hidden = true; box.replaceChildren(); };
  // steps: [text, work(part)] where part(0 to 1) shows how far it is. go: runs when you press the button.
  async function show({ kind, steps, seen, friend, skip, setSkip, touch, go, stop }) {
    close(); const mine = now, bar = el("i"), what = el("small", "", ""), tip = el("p", "tip", ""), status = el("p", "status", friend ? `${friend} is on board` : ""), list = [...(seen ? TIPS.known : TIPS.start), ...(kind === "campaign" ? TIPS.campaign : [])];
    const check = el("input"); check.type = "checkbox"; check.checked = skip; check.addEventListener("change", () => setSkip(check.checked));
    if (kind === "campaign") return campaign({ mine, steps, touch, go, stop, bar, what, tip, list, short: seen });
    let n = Math.floor(Math.random() * list.length); const next = () => { tip.textContent = `Tip: ${list[n++ % list.length]}`; }; next(); timer = setInterval(next, 5000);
    const start = button("Start", "", () => { start.disabled = true; clearInterval(timer); go(); }); start.disabled = true;
    box.replaceChildren(el("div", "sheet before", el("header", "", pic(MODES[kind][1]), el("h1", "", MODES[kind][0])), ...explain(kind, touch), el("div", "load", el("div", "bar", bar), what), tip, status, el("div", "row", start, button("Stop", "red", stop), el("label", "skip", check, "Start by itself next time")))); box.hidden = false;
    for (const [i, [text, work]] of steps.entries()) { what.textContent = text; const part = (v) => { bar.style.transform = `scaleX(${(i + v) / steps.length})`; }; part(0); await work(part); if (mine !== now) return; part(1); }
    what.textContent = "Ready"; start.disabled = false; start.focus(); if (check.checked) start.click();
  }
  // The Campaign starts by itself. While it loads you see what is coming and which keys you need.
  async function campaign({ mine, steps, touch, go, stop, bar, what, tip, list, short }) {
    const [name, , text, cards] = MODES.campaign, began = performance.now(), keys = el("div", "keycaps", ...controls("campaign", touch).map(([a, b]) => touch ? el("div", "", el("b", "", a), el("span", "", b)) : el("div", "", el("kbd", "", b), el("span", "", a)))), slides = cards.map(([p, a, b]) => el("div", "slide", pic(p), el("b", "", a), el("p", "", b)));
    let n = Math.floor(Math.random() * list.length), at = 0; const turn = () => { slides.forEach((s, i) => s.classList.toggle("on", i === at % slides.length)); if (at++ % 2 === 0) tip.textContent = `Tip: ${list[n++ % list.length]}`; }; turn(); timer = setInterval(turn, 1700);
    const start = button("Sail!", "gold", () => { if (mine !== now) return; now++; clearInterval(timer); go(); }); start.disabled = true;
    box.replaceChildren(el("div", "voyage", el("header", "", el("h1", "", name), el("p", "", text)), el("div", "slides", ...slides), keys, tip, el("div", "load", el("div", "bar", bar), what), el("div", "row", start, button("Back", "red", stop)))); box.hidden = false;
    for (const [i, [label, work]] of steps.entries()) { what.textContent = label; const part = (v) => { bar.style.transform = `scaleX(${(i + v) / (steps.length + 1)})`; }; part(0); await work(part); if (mine !== now) return; part(1); }
    start.disabled = false; start.focus(); what.textContent = "Almost there…"; const from = steps.length / (steps.length + 1), long = Math.max(600, (short ? 3000 : 9000) - (performance.now() - began)), t0 = performance.now();
    while (mine === now && performance.now() - t0 < long) { bar.style.transform = `scaleX(${from + (1 - from) * (performance.now() - t0) / long})`; await new Promise((r) => setTimeout(r, 60)); }
    if (mine === now) start.click();
  }
  return { show, close, explain, status(text) { const s = box.querySelector(".status"); if (s) s.textContent = text; }, get open() { return !box.hidden; } };
}
