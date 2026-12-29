// Which key does what. Every action has one key; the player can change them.
export const ACTIONS = {
  up: ["Walk up", "KeyW"], left: ["Walk left", "KeyA"], down: ["Walk down", "KeyS"], right: ["Walk right", "KeyD"],
  use: ["Use what you hold", "Mouse0"], cancel: ["Cancel", "Mouse2"], act: ["Interact", "KeyE"], bag: ["Bag and crafting", "Tab"], map: ["Map (Campaign)", "KeyM"], turn: ["Turn a block", "KeyR"], ready: ["Start the night", "KeyN"],
};
// These always work and cannot be given to something else.
export const FIXED = { Escape: "Pause", Space: "Use what you hold", ArrowUp: "Walk up", ArrowDown: "Walk down", ArrowLeft: "Walk left", ArrowRight: "Walk right", ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`Digit${n}`, `Choose hotbar slot ${n}`])) };
const ALIAS = { Space: "use", ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
const NEVER = /^(F\d+|Control|Meta|Alt|OS|ContextMenu|PrintScreen|Power|Audio|Browser)/; // the browser or the computer needs these itself

export function keyName(code) {
  return { Mouse0: "Left mouse button", Mouse1: "Middle mouse button", Mouse2: "Right mouse button", Mouse3: "Mouse button 4", Mouse4: "Mouse button 5", ArrowUp: "Arrow up", ArrowDown: "Arrow down", ArrowLeft: "Arrow left", ArrowRight: "Arrow right", ShiftLeft: "Shift", ShiftRight: "Right Shift", Escape: "Esc", Backquote: "`" }[code]
    || code.replace(/^Key|^Digit/, "").replace(/^Numpad/, "Numpad ");
}
export function createControls(store) {
  const clean = (saved) => { // broken or double keys go back to normal
    const out = {}, used = new Set(); for (const id in ACTIONS) { const code = typeof saved?.[id] === "string" && !NEVER.test(saved[id]) && !FIXED[saved[id]] ? saved[id] : ACTIONS[id][1]; out[id] = code; }
    for (const id in out) { if (used.has(out[id])) return Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]])); used.add(out[id]); }
    return out;
  };
  let keys = clean(store.get("keys", {}));
  return {
    actionOf: (code) => ALIAS[code] || Object.keys(keys).find((id) => keys[id] === code) || null,
    key: (id) => keyName(keys[id]), code: (id) => keys[id],
    // Returns "" when it worked, or why not.
    set(id, code) {
      if (NEVER.test(code)) return `${keyName(code)} is used by your browser or computer`;
      if (FIXED[code]) return `${keyName(code)} is always: ${FIXED[code]}`;
      const other = Object.keys(keys).find((k) => keys[k] === code && k !== id); if (other) return `${keyName(code)} is already: ${ACTIONS[other][0]}`;
      keys[id] = code; store.set("keys", keys); return "";
    },
    reset() { keys = clean({}); store.set("keys", keys); },
  };
}
