import { SONGS, createMusic } from "./music.js";

// All sounds and music are made with code. Browsers only allow sound after a click, so start() is called then.
export function createAudio(settings) {
  let ctx, out, soundBus, musicBus, noiseBuffer, music, tuneBus, beat = 0, nextAt = 0, mood = "menu", chain = 0, chainAt = 0;
  const last = {};
  function start() {
    if (ctx) return ctx.resume();
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    soundBus = ctx.createGain(); musicBus = ctx.createGain(); soundBus.connect(out); musicBus.connect(out);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuffer.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply();
    tuneBus = ctx.createGain(); tuneBus.connect(musicBus); music = createMusic(ctx, tuneBus, flavour());
    nextAt = ctx.currentTime + .1; setInterval(schedule, 60);
  }
  function apply() { if (!ctx) return; soundBus.gain.value = settings.sound / 100 * .7; musicBus.gain.value = settings.music / 100 * .8; }
  function tone(freq, length, { type = "sine", to = freq, vol = .3, at = 0, bus = soundBus, attack = .005 } = {}) {
    const t = Math.max(at, ctx.currentTime), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + length);
    o.connect(g).connect(bus); o.start(t); o.stop(t + length + .02);
  }
  function hiss(length, freq, { vol = .3, q = 1, to = freq, type = "bandpass", at = 0, bus = soundBus } = {}) {
    const t = Math.max(at, ctx.currentTime), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuffer; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + length);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + length);
  }
  const chord = (notes, gap, length, opts) => notes.forEach((n, i) => tone(n, length, { ...opts, at: ctx.currentTime + i * gap }));
  const wobble = () => .93 + Math.random() * .14;
  const quack = (v) => { for (const i of [0, .13]) tone(420, .1, { to: 300, type: "sawtooth", vol: .16 * v, at: ctx.currentTime + i }); };
  const SOUNDS = {
    swing: () => hiss(.11, 900, { vol: .1, to: 2200 }),
    hit(e) { tone(170 * wobble(), .1, { to: 60, vol: .4, type: "triangle" }); hiss(.07, 1600, { vol: .28 }); if (e.crit) tone(900, .16, { to: 1500, type: "square", vol: .08 }); },
    kill: () => { tone(300 * wobble(), .2, { to: 70, type: "square", vol: .13 }); hiss(.18, 700, { vol: .25, to: 200 }); },
    pickup() { const t = performance.now(); chain = t - chainAt < 700 ? Math.min(chain + 1, 14) : 0; chainAt = t; const f = 520 * 2 ** ([0, 2, 4, 7, 9][chain % 5] / 12 + Math.floor(chain / 5)); tone(f, .12, { vol: .14, type: "triangle" }); tone(f * 2, .08, { vol: .05 }); },
    place: () => { tone(150, .13, { to: 70, vol: .5, type: "triangle" }); hiss(.08, 500, { vol: .4 }); tone(660, .1, { vol: .07, at: ctx.currentTime + .05 }); },
    chip: () => hiss(.05, 1100 * wobble(), { vol: .16, q: 3 }),
    break: () => { hiss(.35, 900, { vol: .45, to: 150 }); tone(110, .25, { to: 40, vol: .4, type: "triangle" }); },
    remove: () => hiss(.15, 600, { vol: .3, to: 250 }),
    craft: () => { for (const [i, f] of [1250, 1500, 1900].entries()) { tone(f, .16, { vol: .1, type: "triangle", at: ctx.currentTime + i * .09 }); hiss(.04, 3500, { vol: .14, at: ctx.currentTime + i * .09 }); } },
    equip: () => { hiss(.07, 2500, { vol: .2 }); tone(500, .1, { to: 760, vol: .14, type: "triangle" }); },
    upgrade: () => chord([523, 659, 784, 1047, 1319], .06, .4, { type: "triangle", vol: .17 }),
    level: () => { chord([392, 523, 659, 784, 1047], .08, .6, { type: "triangle", vol: .2 }); chord([196, 262], .16, .7, { type: "sawtooth", vol: .05 }); },
    chosen: () => chord([784, 1175, 1568], .05, .3, { type: "triangle", vol: .15 }),
    parry: () => { tone(1500, .12, { to: 1100, type: "square", vol: .08 }); hiss(.05, 4000, { vol: .25 }); },
    hurt: () => { tone(220, .2, { to: 90, type: "sawtooth", vol: .16 }); hiss(.1, 400, { vol: .3 }); },
    boom: () => { hiss(.5, 500, { vol: .6, to: 60, type: "lowpass" }); tone(90, .4, { to: 30, vol: .5 }); },
machine: (e) => (({
      cannon: () => { hiss(.25, 400, { vol: .5, to: 80, type: "lowpass" }); tone(120, .2, { to: 40, vol: .4 }); }, coconutGun: () => { tone(240, .08, { to: 120, vol: .2, type: "triangle" }); hiss(.08, 1800, { vol: .14, to: 600 }); },
      glove: () => { tone(300, .14, { to: 700, vol: .15 }); hiss(.08, 500, { vol: .4 }); }, fishSlapper: () => { for (const i of [0, .09]) hiss(.06, 1300, { vol: .35, at: ctx.currentTime + i }); }, eelTank: () => { tone(1800, .16, { to: 300, type: "sawtooth", vol: .1 }); hiss(.14, 5000, { vol: .2 }); },
      bubbler: () => { for (let i = 0; i < 5; i++) tone(400 + i * 90, .08, { to: 900 + i * 90, vol: .08, at: ctx.currentTime + i * .05 }); }, sprinkler: () => hiss(.3, 3000, { vol: .2, to: 1200 }), duck: () => quack(1),
    })[e.block]?.()),
    swoosh: () => hiss(.3, 700, { vol: .3, to: 2600 }), snap: () => { hiss(.05, 2600, { vol: .6 }); tone(180, .1, { to: 60, vol: .4, type: "square" }); }, slip: () => tone(500, .3, { to: 1500, vol: .14 }),
    zap: () => { tone(1600, .1, { to: 400, type: "sawtooth", vol: .06 }); hiss(.08, 5000, { vol: .1 }); }, freeze: () => { chord([1600, 2100, 2600], .04, .3, { vol: .08 }); hiss(.3, 6000, { vol: .15 }); }, splat: () => { hiss(.2, 500, { vol: .4, to: 200 }); tone(160, .2, { to: 70, vol: .3 }); },
    special: (e) => ({ conch: () => { tone(146, 1.2, { to: 155, type: "sawtooth", vol: .25, attack: .1 }); tone(220, 1.2, { to: 233, type: "sawtooth", vol: .12, attack: .15 }); }, soda: () => hiss(.5, 5000, { vol: .3 }), gullWhistle: () => { for (let i = 0; i < 3; i++) tone(1300, .16, { to: 900, type: "square", vol: .06, at: ctx.currentTime + i * .2 }); }, cookie: () => chord([1047, 1319, 1568], .06, .2, { vol: .12 }), medusa: () => tone(80, .9, { to: 50, type: "sawtooth", vol: .2 }), smoke: () => hiss(.5, 500, { vol: .4, to: 200 }), bubbleShield: () => chord([600, 800, 1000], .05, .3, { vol: .12 }), pearlHome: () => chord([500, 750, 1000, 1500], .04, .2, { vol: .1 }) }[e.item] || (() => hiss(.25, 700, { vol: .25, to: 1800 })))(),
    down: () => chord([330, 262, 196], .14, .5, { type: "triangle", vol: .2 }), ready: () => chord([660, 880], .06, .2, { type: "triangle", vol: .15 }), goal: () => chord([784, 988, 1175], .07, .3, { type: "triangle", vol: .14 }),
    eat: () => { for (let i = 0; i < 3; i++) hiss(.05, 900 + i * 200, { vol: .25, at: ctx.currentTime + i * .09 }); tone(600, .2, { to: 900, vol: .1, at: ctx.currentTime + .25 }); },
    plant: () => hiss(.14, 500, { vol: .3, to: 250 }), harvest: () => chord([660, 880, 990], .06, .2, { type: "triangle", vol: .15 }),
    ripe: () => chord([880, 1100], .08, .2, { vol: .08 }),
    night: (e) => { tone(98, 1.6, { to: 92, type: "sawtooth", vol: .13, attack: .2 }); tone(147, 1.6, { to: 139, type: "sawtooth", vol: .09, attack: .25 }); if (e.boss) tone(49, 2.4, { type: "sawtooth", vol: .25, attack: .3 }); },
    day: () => chord([523, 659, 784, 1047], .11, .7, { type: "triangle", vol: .14 }),
    revive: () => chord([262, 392, 523, 784, 1047], .09, .6, { vol: .2 }),
    over: () => chord([392, 330, 262, 196], .22, .7, { type: "triangle", vol: .22 }),
    no: () => { tone(170, .09, { type: "square", vol: .08 }); tone(130, .13, { type: "square", vol: .08, at: ctx.currentTime + .09 }); },
    click: () => { tone(420, .07, { to: 640, type: "triangle", vol: .2 }); hiss(.03, 2500, { vol: .1 }); },
    splash: () => { hiss(.5, 1400, { vol: .5, to: 350, q: .6 }); tone(190, .2, { to: 60, vol: .3 }); for (let i = 0; i < 4; i++) tone(500 + Math.random() * 500, .07, { to: 1300, vol: .06, at: ctx.currentTime + .15 + i * .07 }); },
    climb: () => { hiss(.25, 2200, { vol: .25, to: 900, q: .7 }); tone(120, .12, { to: 60, vol: .3, type: "triangle", at: ctx.currentTime + .08 }); },
    stroke: () => hiss(.28, 900 * wobble(), { vol: .16, to: 420, q: .8 }),
    gasp: () => { tone(300, .25, { to: 120, vol: .25 }); for (let i = 0; i < 5; i++) tone(350 + Math.random() * 300, .08, { to: 900, vol: .1, at: ctx.currentTime + i * .06 }); },
    // Campaign
    steer: () => { for (const i of [0, .08, .16]) hiss(.04, 700, { vol: .25, at: ctx.currentTime + i }); }, bump: () => { tone(95, .2, { to: 45, vol: .45, type: "triangle" }); hiss(.15, 400, { vol: .25 }); },
    zone: () => chord([262, 330, 392, 494], .16, 1, { type: "triangle", vol: .13 }), found: () => chord([523, 659, 880], .09, .45, { type: "triangle", vol: .15 }), news: () => chord([587, 784], .1, .35, { type: "triangle", vol: .13 }),
    talk: () => { for (let i = 0; i < 4; i++) tone(260 + Math.random() * 160, .07, { type: "triangle", vol: .16, at: ctx.currentTime + i * .08 }); }, read: () => hiss(.12, 2600, { vol: .2, to: 1500 }),
    opened: (e) => { hiss(.25, 500, { vol: .3, to: 1200 }); chord(e.big ? [196, 262, 330, 392] : [440, 554, 659], .07, .4, { type: "triangle", vol: .15 }); }, turned: () => { hiss(.35, 250, { vol: .5, to: 160 }); }, squeak: () => quack(1.2),
    secret: () => chord([740, 698, 587, 415, 392, 659, 831, 1047], .1, .3, { type: "triangle", vol: .12 }), checkpoint: () => chord([330, 415, 494, 659, 831, 988], .09, .8, { type: "triangle", vol: .18 }),
    quest: () => chord([523, 659, 784, 1047], .08, .5, { type: "triangle", vol: .17 }), accept: () => chord([523, 698], .08, .25, { type: "triangle", vol: .13 }), part: () => { for (const i of [0, .12, .24]) { tone(1100, .1, { type: "triangle", vol: .15, at: ctx.currentTime + i }); hiss(.05, 3000, { vol: .2, at: ctx.currentTime + i }); } chord([392, 523, 659], .1, .6, { type: "triangle", vol: .15 }); },
    blueprint: () => chord([392, 494, 587, 784, 988, 1175], .1, .9, { type: "triangle", vol: .18 }), award: () => chord([784, 988, 1175, 1568], .07, .5, { type: "triangle", vol: .16 }), finished: () => chord([262, 330, 392, 523, 659, 784, 1047, 1319], .16, 1.6, { type: "triangle", vol: .2 }),
    boss: () => { tone(55, 2.2, { type: "sawtooth", vol: .3, attack: .3 }); tone(82, 2, { to: 78, type: "sawtooth", vol: .15, attack: .3 }); }, calm: () => chord([392, 330], .2, .6, { type: "triangle", vol: .12 }), whale: () => tone(180, 1.8, { to: 420, vol: .25, attack: .4 }),
    warn: () => hiss(.3, 4000, { vol: .06, to: 6000 }), strike: () => { hiss(.9, 900, { vol: .7, to: 80, type: "lowpass" }); hiss(.08, 6000, { vol: .5 }); }, cast: () => { hiss(.2, 1800, { vol: .15, to: 3200 }); tone(700, .06, { to: 300, vol: .1, at: ctx.currentTime + .22 }); }, puff: () => hiss(.3, 1200, { vol: .2, to: 500 }),
    bite: () => { tone(500, .07, { to: 260, vol: .2 }); hiss(.12, 1500, { vol: .22, to: 500 }); tone(880, .1, { vol: .12, type: "triangle", at: ctx.currentTime + .08 }); }, caught: () => { hiss(.25, 1300, { vol: .3, to: 400 }); chord([523, 659, 880], .07, .3, { type: "triangle", vol: .13 }); }, missed: () => tone(300, .25, { to: 150, vol: .1 }), reel: () => { for (const i of [0, 1, 2, 3]) hiss(.02, 3800, { vol: .12, at: ctx.currentTime + i * .05 }); },
    drink: () => { for (const i of [0, 1, 2]) tone(260 + i * 50, .08, { to: 420 + i * 60, vol: .12, at: ctx.currentTime + i * .13 }); }, watered: () => hiss(.4, 2600, { vol: .14, to: 1200 }), switch: () => { hiss(.03, 1800, { vol: .3 }); tone(220, .05, { to: 330, type: "square", vol: .06 }); }, fuelled: () => { for (const i of [0, 1, 2]) tone(150 + i * 25, .12, { to: 110 + i * 25, vol: .16, at: ctx.currentTime + i * .1 }); },
    plug: () => { hiss(.05, 5200, { vol: .2 }); tone(660, .12, { to: 990, type: "square", vol: .05 }); }, unplug: () => tone(520, .12, { to: 240, type: "square", vol: .05 }), melt: () => hiss(.5, 500, { vol: .22, to: 1100, type: "lowpass" }), molten: () => { hiss(.35, 5200, { vol: .1, to: 2400 }); tone(1180, .3, { vol: .08, type: "triangle" }); },
    need: () => { tone(330, .16, { to: 260, vol: .12, type: "triangle" }); tone(262, .24, { to: 200, vol: .12, type: "triangle", at: ctx.currentTime + .16 }); }, big: () => tone(70, .9, { to: 48, type: "sawtooth", vol: .22, attack: .1 }), sail: () => { tone(196, 1.1, { type: "sawtooth", vol: .13, attack: .1 }); tone(147, 1.1, { type: "sawtooth", vol: .13, attack: .1, at: ctx.currentTime + .35 }); }, bump: () => { tone(80, .3, { to: 38, vol: .45, type: "triangle" }); hiss(.25, 700, { vol: .3, to: 200 }); }, cannon: () => { tone(110, .35, { to: 35, vol: .4, type: "triangle" }); hiss(.3, 500, { vol: .4, to: 100, type: "lowpass" }); },
    thud: () => { tone(120, .16, { to: 45, vol: .5, type: "triangle" }); hiss(.07, 500, { vol: .3 }); },
  };
  function play(name, e = {}) {
    if (!ctx || !settings.sound || !SOUNDS[name] || ctx.state !== "running") return;
    const now = performance.now(), gap = { chip: 70, hit: 25, kill: 40, pickup: 35, machine: 60, zap: 60, swing: 50 }[name] || 0;
    if (now - (last[name] || 0) < gap) return;
    last[name] = now; SOUNDS[name](e);
  }
  // The tune keeps playing: full in the menu and at night, calmer while you build.
  function schedule() {
    if (ctx.state !== "running" || !settings.music) { nextAt = ctx.currentTime + .1; return; }
    if (beat >= music.length(playing)) { another(); return; } // the song is over: time for the next one
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + .05; // the tab was asleep
    while (nextAt < ctx.currentTime + .2) nextAt += music.step(playing, beat++, nextAt, mood !== "day");
  }
  // Which songs fit which moment. Every time you get another one than the last time.
  const MOODS = { menu: ["duck", "shanty", "calypso"], day: ["horizon", "flag", "clock", "shanty", "calypso", "harbor"], night: ["moon", "kraken", "wreckers", "drums", "lantern", "neon"], boss: ["storm", "stand", "rapids", "drums"], duel: ["shark", "neon", "rapids", "wreckers"] }, before = {};
  let playing = "duck";
  // The same song never sounds quite the same: a bit higher or lower, faster or slower.
  function flavour() { return { shift: Math.floor(Math.random() * 6) - 3, tempo: .95 + Math.random() * .1 }; }
  // One you have not heard for the longest time comes first.
  function another() { const heard = before[mood] ||= [], list = MOODS[mood], fresh = list.filter((id) => !heard.includes(id)), from = fresh.length ? fresh : list.filter((id) => id !== heard.at(-1)); playing = from[Math.floor(Math.random() * from.length)]; if (!fresh.length) heard.length = 0; heard.push(playing); restart(); }
  function restart() { // fade the old tune out and start at the beginning
    beat = 0;
    if (!ctx) return;
    const old = tuneBus; old.gain.setTargetAtTime(0, ctx.currentTime, .08); setTimeout(() => old.disconnect(), 3000);
    tuneBus = ctx.createGain(); tuneBus.connect(musicBus); music = createMusic(ctx, tuneBus, flavour());
    nextAt = ctx.currentTime + .12;
  }
  return { start, apply, play, get playing() { return playing; }, mood(m) { if (m === mood) return; mood = m; another(); } };
}
