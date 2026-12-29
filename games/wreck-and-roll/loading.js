// The screen before a game: what you are going to do, which keys you need, and what is being loaded.
const MODES = {
  campaign: ["Campaign", "ship:mast", "You wake up on a few planks in a big sea. Sail to islands, help people, and find out what lies in the dark deep.", [
    ["ship:mast", "Sail by day", "Take the wheel. Up is faster, down is slower, left and right turn the raft."], ["thing:beacon", "Light beacons", "Only there your game is saved as a checkpoint. If you sink, you go back to the last one."],
    ["ship:telescope", "Make your own map", "The map is dark until you have been there."], ["mob:raider:normal", "Nights are dangerous", "Every sea has its own monsters. Further away means harder."]]],
  endless: ["Endless", "cutlass", "One raft, and every night more monsters. How long can you stay above water?", [
    ["campfire", "By day", "Make things and build. The days get longer."], ["mob:crab:normal", "By night", "Monsters come from the water. Pick up what they drop."],
    ["egg", "Level up", "Pick one of three upgrades every time."], ["mob:kingCrab:normal", "Every 5 nights", "A boss visits you."]]],
  versus: ["1 against 1", "angryMask", "You both have your own raft, with the same monsters and the same luck. Whoever lasts longest wins.", [
    ["angryMask", "Same luck", "The same things fall from the same monsters."], ["clockPost", "No waiting", "The match goes on when you open the menu."], ["bomb", "No blueprints", "What you unlocked does not count here. Only what you do."]]],
};
const TIPS = {
  start: ["Walk over things to pick them up.", "You can swim for 3 seconds. After that it hurts more and more.", "A Crafting Table lets you make a lot more.", "Walls keep monsters busy while you hit them.", "Out of danger for 15 seconds? Then you slowly recover to 20 health.", "Food goes in your hotbar. Pick it and use it to eat."],
  known: ["Every block can go to level 3. That is stronger than two blocks next to each other.", "Standing next to light you hit harder.", "A well-timed swing knocks arrows out of the air.", "Something in your way? Move it. It keeps its level.", "Fight at a door: monsters come one by one.", "A boss is slow to turn. Keep walking around it."],
  campaign: ["A quiet day is a good day to fish.", "People remember who helped them. Some of them pay well.", "Rain makes your plants grow faster. Wind makes you sail faster.", "Not everything is on the map.", "Old writing is never there for nothing.", "Every sixth night is special. Look at the sea the day after.", "By day most monsters leave you alone, unless you come too close. But keep an eye on the water.", "A raft cannot sail backwards. Slow down in time.", "Turning goes faster when you have some speed."],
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
    let n = Math.floor(Math.random() * list.length); const next = () => { tip.textContent = `Tip: ${list[n++ % list.length]}`; }; next(); timer = setInterval(next, 5000);
    const start = button("Start", "", () => { start.disabled = true; clearInterval(timer); go(); }); start.disabled = true;
    box.replaceChildren(el("div", "sheet before", el("header", "", pic(MODES[kind][1]), el("h1", "", MODES[kind][0])), ...explain(kind, touch), el("div", "load", el("div", "bar", bar), what), tip, status, el("div", "row", start, button("Stop", "red", stop), el("label", "skip", check, "Start by itself next time")))); box.hidden = false;
    for (const [i, [text, work]] of steps.entries()) { what.textContent = text; const part = (v) => { bar.style.transform = `scaleX(${(i + v) / steps.length})`; }; part(0); await work(part); if (mine !== now) return; part(1); }
    what.textContent = "Ready"; start.disabled = false; start.focus(); if (check.checked) start.click();
  }
  return { show, close, explain, status(text) { const s = box.querySelector(".status"); if (s) s.textContent = text; }, get open() { return !box.hidden; } };
}
