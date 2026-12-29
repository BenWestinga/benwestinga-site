// Original tunes, played by small instruments made with code.
// Tunes are written as "note:length", with lengths in sixteenths. r = rest. Every song has two parts (lead and lead2) of 8 bars with 8 chords.
const NAMES = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const midi = (s) => NAMES[s[0]] + (s[1] === "#" ? 1 : s[1] === "b" && s.length > 2 ? -1 : 0) + 12 * (Number(s.at(-1)) + 1);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function tune(text) {
  const notes = new Map();
  let at = 0;
  for (const word of text.trim().split(/\s+/)) {
    if (word === "|") continue;
    const [name, length] = word.split(":");
    if (name !== "r") notes.set(at, [midi(name), Number(length)]);
    at += Number(length);
  }
  return { notes, length: at };
}
// "Dm", "Bb", "F#"... to [bass note, third, fifth] around the third octave
const chord = (name) => { const minor = name.endsWith("m"), root = midi(`${name.replace("m", "").toLowerCase()}2`); return [root, root + (minor ? 3 : 4), root + 7]; };

export const SONGS = {
  storm: {
    name: "Storm Raiders", mood: "Epic and fast", bpm: 138, bar: 16, chords: "Dm Bb F C Dm Bb Gm A",
    lead: "d5:6 a4:2 d5:4 e5:4 | f5:8 e5:4 d5:4 | c5:6 a4:2 c5:4 f5:4 | e5:12 r:4 | d5:4 e5:2 f5:2 a5:8 | g5:4 f5:4 d5:8 | g5:6 f5:2 e5:4 d5:4 | c#5:8 e5:4 a5:4",
    chords2: "Bb C Dm Dm Gm Bb A A",
    lead2: "f5:4 d5:4 bb4:8 | g5:4 e5:4 c5:8 | a5:6 g5:2 f5:4 e5:4 | d5:16 | bb5:6 a5:2 g5:4 d5:4 | f5:8 d5:8 | e5:4 c#5:4 e5:4 a5:4 | a5:12 r:4",
  },
  kraken: {
    name: "Wake the Kraken", mood: "Epic, dark and heavy", bpm: 88, bar: 16, chords: "Cm Ab Db G Cm Ab Db G",
    lead: "c4:6 g3:2 c4:4 d4:4 | eb4:8 d4:4 c4:4 | db4:6 f4:2 ab4:8 | g4:12 r:4 | c5:6 g4:2 eb4:4 g4:4 | ab4:8 c5:4 eb5:4 | db5:6 c5:2 ab4:4 f4:4 | g4:8 b4:8",
    chords2: "Fm Cm G Cm Fm Ab Db G",
    lead2: "f4:4 ab4:4 c5:8 | eb5:6 d5:2 c5:8 | b4:4 d5:4 g4:8 | c5:12 r:4 | ab5:4 g5:4 f5:8 | eb5:6 c5:2 ab4:8 | f5:4 db5:4 ab4:8 | g4:6 b4:2 d5:8",
  },
  flag: {
    name: "Black Flag Jig", mood: "Pirate adventure", bpm: 172, bar: 12, chords: "Am G Am Em F C G Am",
    lead: "a4:4 c5:2 e5:4 c5:2 | d5:4 b4:2 g4:4 b4:2 | c5:2 d5:2 e5:2 a5:4 e5:2 | g5:2 e5:2 b4:2 e5:6 | f5:4 a5:2 g5:2 f5:2 e5:2 | e5:4 c5:2 g4:6 | d5:2 e5:2 d5:2 b4:4 g4:2 | b4:2 a4:10",
    chords2: "F G Am Am F G E Am",
    lead2: "f5:2 a5:4 c6:4 a5:2 | g5:2 b5:4 g5:4 d5:2 | e5:4 a5:2 e5:4 c5:2 | a4:12 | f5:4 e5:2 d5:4 c5:2 | b4:4 d5:2 g5:6 | g#4:4 b4:2 e5:6 | a4:10 r:2",
  },
  neon: {
    name: "Neon Tide", mood: "Epic electronic", bpm: 122, bar: 16, chords: "Em C G D Em C Am B",
    lead: "b4:3 e5:3 g5:2 f#5:4 e5:4 | g5:6 e5:2 c5:8 | d5:3 g5:3 b5:2 a5:4 g5:4 | f#5:12 r:4 | b5:3 g5:3 e5:2 g5:4 b5:4 | c6:6 b5:2 g5:8 | a5:4 c6:4 e5:4 a5:4 | f#5:8 d#5:8",
    chords2: "Am Em C D Am Em B B",
    lead2: "a5:6 e5:2 c5:4 e5:4 | g5:8 b4:8 | c5:3 e5:3 g5:2 c6:8 | b5:4 a5:4 f#5:8 | e5:3 a5:3 c6:2 b5:4 a5:4 | g5:12 e5:4 | f#5:4 d#5:4 b4:8 | b5:16",
  },
  stand: {
    name: "The Last Stand", mood: "Epic and proud", bpm: 96, bar: 16, chords: "Am F C G Am F Dm E",
    lead: "a4:4 c5:4 e5:8 | f5:6 e5:2 c5:8 | g4:4 c5:4 e5:4 g5:4 | d5:12 b4:4 | a4:2 b4:2 c5:4 e5:4 a5:4 | a5:6 g5:2 f5:8 | f5:4 e5:4 d5:4 a4:4 | b4:4 e5:4 g#5:8",
    chords2: "F G Am C F G E E",
    lead2: "a5:6 g5:2 f5:4 c5:4 | b5:6 a5:2 g5:4 d5:4 | c6:8 b5:4 a5:4 | g5:16 | f5:4 a5:4 c6:8 | b5:4 g5:4 d5:8 | e5:4 g#5:4 b5:8 | e5:12 r:4",
  },
  shark: {
    name: "Shark Chase", mood: "Very fast", bpm: 166, bar: 16, chords: "Em Em C D Em G A B",
    lead: "e5:3 e5:3 g5:2 e5:2 d5:2 b4:4 | e5:3 e5:3 b5:2 a5:2 g5:2 e5:4 | c5:3 e5:3 g5:2 g5:4 e5:4 | d5:3 f#5:3 a5:2 a5:8 | b5:3 b5:3 g5:2 e5:4 g5:4 | b5:4 a5:4 g5:4 d5:4 | c#5:3 e5:3 a5:2 e5:4 c#5:4 | d#5:6 f#5:2 b5:8",
    chords2: "C D Em Em C D B B",
    lead2: "g5:4 e5:4 c5:4 g5:4 | a5:4 f#5:4 d5:4 a5:4 | b5:2 a5:2 g5:2 f#5:2 e5:8 | r:8 e5:2 g5:2 b5:4 | c6:6 b5:2 g5:8 | a5:6 g5:2 f#5:8 | b5:4 a5:4 f#5:4 d#5:4 | b4:16",
  },
  horizon: {
    name: "Golden Horizon", mood: "Happy hero", bpm: 126, bar: 16, chords: "D A Bm G D A G A",
    lead: "d5:6 e5:2 f#5:4 a5:4 | e5:6 c#5:2 a4:8 | b4:4 d5:4 f#5:4 b5:4 | a5:6 g5:2 d5:8 | f#5:4 a5:4 d6:8 | c#6:4 b5:4 a5:4 e5:4 | g5:4 b5:4 a5:4 g5:4 | a5:12 r:4",
    chords2: "Bm G D A Bm G A A",
    lead2: "b5:4 f#5:4 d5:8 | g5:6 f#5:2 d5:8 | a5:4 f#5:4 a5:4 d6:4 | c#6:12 a5:4 | b5:6 a5:2 f#5:8 | g5:4 b5:4 d6:8 | c#6:4 a5:4 e5:8 | a5:16",
  },
  moon: {
    name: "Moonlit Tide", mood: "Slow and mysterious", bpm: 84, bar: 12, chords: "Fm Db Ab Eb Fm Db Bbm C",
    lead: "c5:4 ab4:2 f4:6 | f5:4 eb5:2 db5:6 | c5:4 eb5:2 ab5:6 | g5:4 f5:2 eb5:6 | c5:2 f5:4 ab5:6 | f5:4 ab5:2 db6:6 | c6:4 bb5:2 f5:6 | e5:4 g5:2 c5:6",
    chords2: "Db Ab Bbm Fm Db Ab C C",
    lead2: "f5:6 ab5:6 | eb5:8 c5:4 | db5:4 f5:2 bb5:6 | ab5:12 | db6:4 c6:2 ab5:6 | c6:4 bb5:2 ab5:6 | g5:6 e5:6 | c5:10 r:2",
  },
  clock: {
    name: "Clockwork Pirates", mood: "Old arcade game", bpm: 144, bar: 16, chords: "Gm Eb F Dm Gm Eb D D",
    lead: "g4:2 bb4:2 d5:2 g5:2 f5:2 d5:2 bb4:4 | eb5:2 g5:2 bb5:4 g5:2 eb5:2 bb4:4 | f5:2 c5:2 a4:2 c5:2 f5:4 a5:4 | f5:2 d5:2 a4:4 d5:8 | g5:2 g5:2 r:2 g5:2 bb5:4 d5:4 | eb5:4 d5:2 eb5:2 g5:4 bb5:4 | a5:2 f#5:2 d5:2 f#5:2 a5:4 c6:4 | d6:4 a5:4 f#5:4 d5:4",
    chords2: "Cm Gm D Gm Cm Eb D D",
    lead2: "c5:2 eb5:2 g5:4 eb5:4 c5:4 | d5:2 g5:2 bb5:4 g5:8 | f#5:2 a5:2 d6:4 c6:4 a5:4 | bb5:4 a5:4 g5:8 | eb5:2 g5:2 c6:4 g5:4 eb5:4 | bb5:4 g5:4 eb5:8 | a5:4 c6:4 a5:4 f#5:4 | d5:12 r:4",
  },
  shanty: {
    name: "Heave Ho", mood: "Sailors singing", bpm: 132, bar: 12, chords: "G D Em C G D C G",
    lead: "g4:2 b4:2 d5:2 g5:6 | f#5:4 d5:2 a4:6 | g5:4 e5:2 b4:6 | c5:4 e5:2 g5:6 | b5:4 a5:2 g5:4 d5:2 | a5:4 f#5:2 d5:6 | e5:4 g5:2 c5:4 e5:2 | g4:12",
    chords2: "C G D Em C G D G",
    lead2: "e5:4 g5:2 c6:6 | b5:4 g5:2 d5:6 | a5:4 f#5:2 d5:6 | b4:6 e5:6 | c5:4 e5:2 g5:6 | d5:4 g5:2 b5:6 | a5:4 c6:2 a5:4 f#5:2 | g5:12",
  },
  calypso: {
    name: "Coconut Beat", mood: "Sunny island", bpm: 112, bar: 16, chords: "F Bb C F Dm Bb C F",
    lead: "a4:3 c5:3 f5:2 a5:4 g5:4 | f5:3 d5:3 bb4:2 d5:8 | e5:3 g5:3 c5:2 e5:4 g5:4 | a5:6 f5:2 c5:8 | d5:3 f5:3 a5:2 f5:8 | bb5:3 a5:3 g5:2 f5:4 d5:4 | e5:2 g5:2 bb5:4 a5:4 g5:4 | f5:12 r:4",
    chords2: "Bb F C Dm Bb F C C",
    lead2: "d6:4 bb5:4 f5:8 | c6:4 a5:4 f5:8 | g5:3 e5:3 c5:2 g5:8 | a5:4 f5:4 d5:8 | bb5:3 d6:3 bb5:2 f5:8 | a5:3 c6:3 a5:2 f5:8 | g5:4 a5:4 bb5:4 g5:4 | c6:12 r:4",
  },
  harbor: {
    name: "Quiet Harbour", mood: "A slow waltz", bpm: 92, bar: 12, chords: "C Am F G C Em F G",
    lead: "e5:4 g5:4 c5:4 | a4:4 c5:4 e5:4 | f5:6 e5:2 c5:4 | d5:12 | g5:4 e5:4 c6:4 | b5:8 g5:4 | a5:4 f5:4 c5:4 | b4:8 d5:4",
    chords2: "F C Dm Am F C G G",
    lead2: "a5:8 c6:4 | g5:8 e5:4 | f5:6 e5:2 d5:4 | c5:12 | a5:4 c6:4 f5:4 | e5:8 g5:4 | d5:4 f5:4 b5:4 | g5:12",
  },
  wreckers: {
    name: "Wreckers' Tango", mood: "Sneaky", bpm: 118, bar: 16, chords: "Dm A A Dm Gm Dm A Dm",
    lead: "a4:4 d5:3 e5:1 f5:4 e5:2 d5:2 | c#5:6 e5:2 a5:8 | g5:4 f5:2 e5:2 c#5:4 a4:4 | d5:12 r:4 | bb5:4 a5:3 g5:1 g5:4 d5:4 | a5:4 f5:3 d5:1 a4:8 | c#5:4 e5:4 g5:4 bb5:4 | a5:4 f5:4 d5:8",
    chords2: "Bb F Gm A Bb C Dm A",
    lead2: "d5:4 f5:4 bb5:8 | a5:4 c6:4 a5:8 | g5:3 bb5:3 d6:2 bb5:8 | a5:12 g5:4 | f5:4 d5:4 bb4:8 | e5:4 g5:4 c6:8 | d6:6 a5:2 f5:8 | e5:8 c#5:8",
  },
  drums: {
    name: "Drums of the Deep", mood: "Only drums and horns", bpm: 108, bar: 16, chords: "Em Em F Em Am Em F B",
    lead: "e4:6 b4:2 e5:8 | g5:4 f#5:4 e5:8 | f5:6 c5:2 a4:8 | b4:16 | c5:4 e5:4 a5:8 | g5:6 e5:2 b4:8 | a5:4 f5:4 c5:8 | b4:8 d#5:8",
    chords2: "Am G F Em Am G F B",
    lead2: "a5:8 e5:8 | g5:8 d5:8 | f5:4 a5:4 c6:8 | b5:12 r:4 | c6:4 b5:4 a5:4 e5:4 | b5:4 a5:4 g5:4 d5:4 | a5:4 g5:4 f5:4 c5:4 | f#5:16",
  },
  lantern: {
    name: "Paper Lanterns", mood: "Very quiet", bpm: 76, bar: 16, chords: "Am F G Em Am F Dm E",
    lead: "e5:8 a5:8 | c6:6 a5:2 f5:8 | d5:8 g5:8 | b5:12 r:4 | a5:6 b5:2 c6:8 | a5:8 f5:8 | d5:4 f5:4 a5:8 | g#5:12 r:4",
    chords2: "F G Am Am F G Am E",
    lead2: "c6:8 a5:8 | b5:8 g5:8 | a5:4 e5:4 c5:8 | e5:16 | f5:4 a5:4 c6:8 | d6:6 b5:2 g5:8 | c6:8 a5:8 | b5:16",
  },
  rapids: {
    name: "White Water", mood: "Faster and faster", bpm: 152, bar: 16, chords: "Am G F E Am C Dm E",
    lead: "a4:2 c5:2 e5:2 a5:2 g5:4 e5:4 | g5:2 d5:2 b4:2 d5:2 g5:8 | f5:2 a5:2 c6:2 a5:2 f5:4 c5:4 | e5:4 g#5:4 b5:8 | c6:3 b5:3 a5:2 e5:8 | g5:3 e5:3 c5:2 g5:8 | f5:3 a5:3 d6:2 a5:8 | b5:4 g#5:4 e5:8",
    chords2: "F G Am Am Dm C Bb E",
    lead2: "a5:4 c6:4 f5:8 | b5:4 d6:4 g5:8 | c6:2 b5:2 a5:2 e5:2 a5:8 | e5:12 r:4 | d5:2 f5:2 a5:4 d6:8 | c6:4 g5:4 e5:8 | bb5:4 f5:4 d5:8 | e5:8 g#5:8",
  },
  // Only in the menu.
  duck: {
    menu: 1, name: "Rubber Duck Shuffle", mood: "Funny", bpm: 116, bar: 16, swing: 1, chords: "C F C G C F G C",
    lead: "g4:2 r:2 e4:2 g4:2 c5:4 r:2 g4:2 | a4:2 r:2 f4:2 a4:2 c5:4 r:4 | e5:2 d5:2 c5:2 d#5:1 e5:1 c5:4 g4:4 | b4:2 r:2 d5:2 r:2 g4:4 f#4:2 g4:2 | g4:2 r:2 e4:2 g4:2 c5:4 r:2 g4:2 | a4:2 b4:2 c5:2 d5:2 f5:4 r:4 | e5:2 d5:2 b4:2 g4:2 a4:2 b4:2 d5:4 | c5:2 r:2 g4:2 r:2 c4:4 r:4",
    chords2: "Am Em F C Dm G C C",
    lead2: "a4:4 c5:4 e5:8 | g4:4 b4:4 e5:8 | f5:2 e5:2 f5:2 a5:2 c6:8 | g5:4 e5:4 c5:8 | d5:2 f5:2 a5:4 f5:8 | b4:2 d5:2 g5:4 f5:4 d5:4 | e5:4 r:4 g5:4 r:4 | c5:8 r:8",
  },
};
for (const s of Object.values(SONGS)) Object.assign(s, { lead: tune(s.lead), chords: s.chords.split(" ").map(chord), lead2: tune(s.lead2), chords2: s.chords2.split(" ").map(chord) });

// How a song is put together. A: the first part, B: the second one, -: only the instruments. The number says how full it sounds.
const FORM = [["A", 0], ["A", 1], ["B", 0], ["A", 2], ["-", 2], ["B", 1]];
export function createMusic(ctx, out, { shift = 0, tempo = 1 } = {}) {
  const dry = ctx.createGain(), room = ctx.createConvolver(), wet = ctx.createGain();
  const rate = ctx.sampleRate, noise = ctx.createBuffer(1, rate, rate), hall = ctx.createBuffer(2, rate * 2.2, rate);
  const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  for (const c of [0, 1]) { const d = hall.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.8; }
  room.buffer = hall; wet.gain.value = .32;
  dry.connect(out); dry.connect(room); room.connect(wet); wet.connect(out);

  // One voice: some oscillators through a low-pass filter with a volume curve.
  function voice(m, at, len, { waves = ["sawtooth"], spread = 0, vol = .1, cut = 2000, open = cut, attack = .01, release = .08, hold = .7, shake = 0, slide = 0 } = {}) {
    const f = ctx.createBiquadFilter(), g = ctx.createGain(), end = at + len + release;
    f.type = "lowpass"; f.Q.value = .8; f.frequency.automationRate = "k-rate"; // much lighter for phones
    f.frequency.setValueAtTime(cut, at); f.frequency.linearRampToValueAtTime(open, at + Math.max(attack, .02)); f.frequency.linearRampToValueAtTime(cut, end);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.linearRampToValueAtTime(vol * hold, at + Math.max(attack + .01, len)); g.gain.linearRampToValueAtTime(0, end);
    f.connect(g).connect(dry);
    waves.forEach((type, i) => {
      const o = ctx.createOscillator(); o.type = type; o.detune.automationRate = "k-rate"; o.detune.value = (i - (waves.length - 1) / 2) * spread;
      o.frequency.setValueAtTime(hz(m + shift) * (slide ? 2 ** (slide / 12) : 1), at); if (slide) o.frequency.exponentialRampToValueAtTime(hz(m + shift), at + .07);
      if (shake) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = 5.6; d.gain.setValueAtTime(0, at); d.gain.linearRampToValueAtTime(shake, at + Math.min(.3, len)); l.connect(d).connect(o.detune); l.start(at); l.stop(end); }
      o.connect(f); o.start(at); o.stop(end + .02);
    });
  }
  function drum(from, to, len, vol, at) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + len * .6);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0008, at + len);
    o.connect(g).connect(dry); o.start(at); o.stop(at + len);
  }
  function hiss(type, freq, len, vol, at) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0008, at + len);
    s.connect(f).connect(g).connect(dry); s.start(at, Math.random() * .5, len);
  }
  const strings = (m, at, len, vol) => voice(m, at, len, { waves: ["sawtooth", "sawtooth"], spread: 14, vol, cut: 900, open: 2600, attack: .012, release: .06, hold: .4 });
  const brass = (m, at, len, vol) => voice(m, at, len, { waves: ["sawtooth", "sawtooth", "sawtooth"], spread: 11, vol, cut: 700, open: 2700, attack: .05, release: .16, hold: .75, shake: 9 });
  const pad = (m, at, len, vol) => voice(m, at, len, { waves: ["sawtooth", "triangle", "sawtooth"], spread: 20, vol, cut: 620, open: 1000, attack: .3, release: .5, hold: 1 });
  const synth = (m, at, len, vol) => voice(m, at, len, { waves: ["sawtooth", "square", "sawtooth"], spread: 18, vol, cut: 1400, open: 3600, attack: .01, release: .2, hold: .6, shake: 7 });
  const flute = (m, at, len, vol) => voice(m, at, len, { waves: ["triangle", "square"], spread: 6, vol, cut: 1900, open: 2600, attack: .02, release: .09, hold: .7, shake: 12 });
  const kazoo = (m, at, len, vol) => voice(m, at, len, { waves: ["square", "sawtooth"], spread: 8, vol, cut: 1500, open: 2300, attack: .015, release: .04, hold: .8, shake: 26, slide: -2 });
  const bass = (m, at, len, vol, wave = "sawtooth") => voice(m, at, len, { waves: [wave, "sine"], vol, cut: 420, open: 900, attack: .008, release: .05, hold: .6 });
  const accordion = (m, at, len, vol) => voice(m, at, len, { waves: ["square", "sawtooth", "square"], spread: 16, vol, cut: 1300, open: 1900, attack: .04, release: .07, hold: .9, shake: 5 });
  const violin = (m, at, len, vol) => voice(m, at, len, { waves: ["sawtooth", "sawtooth"], spread: 7, vol, cut: 1500, open: 3000, attack: .05, release: .09, hold: .85, shake: 20, slide: -1 });
  const marimba = (m, at, vol) => voice(m, at, .05, { waves: ["sine", "triangle"], vol, cut: 2600, attack: .003, release: .28, hold: .45 });
  const pluck = (m, at, vol) => voice(m, at, .06, { waves: ["triangle", "sawtooth"], spread: 5, vol, cut: 900, open: 2600, attack: .004, release: .6, hold: .4 });
  const taiko = (at, vol) => { drum(130, 46, .5, vol, at); hiss("lowpass", 420, .12, vol * .6, at); };
  const kick = (at, vol) => drum(150, 44, .22, vol, at);
  const snare = (at, vol) => { hiss("highpass", 1500, .16, vol, at); drum(220, 150, .1, vol * .7, at); };
  const hat = (at, vol) => hiss("highpass", 7500, .045, vol, at);
  const crash = (at, vol) => hiss("highpass", 4200, 1.3, vol, at);
  const block = (at, vol, m = 84) => voice(m, at, .03, { waves: ["triangle"], vol, cut: 4000, release: .04 });

  // big: 0 while you build during the day, 1 in the menu and at night.
  const PLAY = {
    storm(i, bar, c, lead, at, u, big, round) {
      strings(c[[0, 2, 1, 2][i % 4]] + (i % 8 > 5 ? 24 : 12), at, u * .8, (i % 4 ? .085 : .13) * (big ? 1 : .8));
      if (i === 0) { for (const m of c) pad(m + 12, at, u * 15, .055); if (big) bass(c[0], at, u * 15, .2); }
      if (big ? [0, 6, 8, 12, 14].includes(i) : i === 0) taiko(at, i ? .5 : .8);
      if (big && round && (i === 4 || i === 12)) snare(at, .16);
      if (big && i === 0 && bar % 4 === 0) crash(at, .12);
      if (lead) { brass(lead[0], at, u * lead[1] * .95, big ? .13 : .07); if (big && round === 1) brass(lead[0] - 12, at, u * lead[1] * .95, .09); }
    },
    kraken(i, bar, c, lead, at, u, big, round) {
      if (i === 0) for (const m of c) pad(m + 12, at, u * 15.5, .085);
      if (i % 4 === 0 || i === 14) bass(c[0] - (c[0] > 41 ? 12 : 0), at, u * 1.8, big ? .3 : .18);
      if (big && [0, 3, 8, 11].includes(i)) taiko(at, i % 8 ? .5 : 1);
      if (big && round && i === 8) { snare(at, .3); hiss("lowpass", 700, .5, .25, at); }
      if (i % 2 === 0) strings(c[(i / 2) % 3] + 24, at, u * 1.2, big ? .05 : .035);
      if (big && i === 0 && bar % 4 === 0) crash(at, .15);
      if (lead) { brass(lead[0], at, u * lead[1], big ? .15 : .08); if (big && round === 1) brass(lead[0] + 7 - (([0, 2, 3, 5, 7, 8, 10].includes((lead[0] + 7) % 12)) ? 0 : 1), at, u * lead[1], .05); }
    },
    flag(i, bar, c, lead, at, u, big, round) {
      if (i === 0 || i === 6) bass(c[i ? 2 : 0], at, u * 3, .24, "triangle");
      if (i % 6 === 2 || i % 6 === 4) for (const m of c) strings(m + 12, at, u, .05);
      if (big && (i === 0 || i === 6)) taiko(at, i ? .5 : .75);
      if (i % 2 === 0) hat(at, i % 6 ? .035 : .07);
      if (big && round && i % 6 === 4) snare(at, .09);
      if (i === 0 && big) for (const m of c) pad(m + 12, at, u * 11, .04);
      if (lead) { flute(lead[0] + 12, at, u * lead[1] * .85, .075); if (big) (round === 1 ? brass : strings)(lead[0], at, u * lead[1] * .9, .1); }
    },
    neon(i, bar, c, lead, at, u, big, round) {
      if (i % 2 === 0) bass(c[0] + (i % 8 === 6 ? 12 : 0), at, u * 1.5, .22);
      synth(c[[0, 1, 2, 1][i % 4]] + 24 + (i % 8 > 3 ? 12 : 0), at, u * .7, big ? .035 : .028);
      if (i === 0) for (const m of c) pad(m + 12, at, u * 15.5, .06);
      if (big ? i % 4 === 0 : i % 8 === 0) kick(at, big ? .75 : .45);
      if (big && i % 8 === 4) { snare(at, .24); }
      if (big && i % 4 === 2) hat(at, .1);
      if (big && i === 0 && bar % 8 === 0) crash(at, .12);
      if (lead) synth(lead[0], at, u * lead[1] * .95, big ? .085 : .05);
      if (lead && big && round === 1) synth(lead[0] + 12, at + u * 3, u * lead[1] * .5, .025); // echo
    },
    stand(i, bar, c, lead, at, u, big, round) {
      if (i === 0) { for (const m of c) pad(m + 24, at, u * 15.5, .05); for (const m of c) pad(m + 12, at, u * 15.5, .06); bass(c[0], at, u * 15, big ? .24 : .15); }
      if (i % 4 === 0 || i % 8 === 6) strings(c[0] + 12, at, u * 1.6, big ? .12 : .07);
      if (big && [0, 6, 8, 14].includes(i)) taiko(at, i % 8 ? .45 : .95);
      if (big && round && i % 2 === 0) snare(at, i % 8 === 4 ? .18 : .05);
      if (big && i === 0 && bar % 2 === 0) crash(at, .1);
      if (lead) { brass(lead[0], at, u * lead[1] * .97, big ? .14 : .07); if (big && round === 1) flute(lead[0] + 12, at, u * lead[1] * .9, .05); }
    },
    shark(i, bar, c, lead, at, u, big, round) {
      bass(c[0] + (i % 4 === 3 ? 12 : 0), at, u * .7, i % 2 ? .13 : .22);
      if (big ? [0, 5, 10].includes(i) : i === 0) kick(at, .8);
      if (big && (i === 4 || i === 12)) snare(at, .28);
      if (i % 2 === 0) hat(at, big ? .08 : .04);
      if (i === 0) for (const m of c) pad(m + 12, at, u * 15, .045);
      if (big && round && i % 4 === 2) strings(c[2] + 12, at, u, .08);
      if (big && i === 0 && bar % 4 === 0) crash(at, .12);
      if (lead) (round === 1 ? synth : brass)(lead[0], at, u * lead[1] * .85, big ? .11 : .055);
    },
    horizon(i, bar, c, lead, at, u, big, round) {
      if (i % 2 === 0) strings(c[[0, 1, 2, 1, 2, 1, 2, 1][i / 2]] + 24, at, u * 1.4, .06);
      if (i % 8 === 0) bass(c[i ? 2 : 0], at, u * 7, .22, "triangle");
      if (i === 0) for (const m of c) pad(m + 12, at, u * 15.5, .05);
      if (big ? [0, 8, 10].includes(i) : i === 0) taiko(at, i ? .5 : .8);
      if (big && i % 8 === 4) snare(at, .14);
      if (big && i === 0 && bar % 4 === 0) crash(at, .12);
      if (lead) { brass(lead[0] - (round === 1 ? 0 : 12), at, u * lead[1] * .95, big ? .12 : .07); flute(lead[0], at, u * lead[1] * .9, .06); }
    },
    moon(i, bar, c, lead, at, u, big, round) {
      if (i === 0) { for (const m of c) pad(m + 12, at, u * 11.8, .075); bass(c[0] - (c[0] > 41 ? 12 : 0), at, u * 10, .24, "triangle"); }
      if (i % 2 === 0) voice(c[[0, 1, 2, 1, 2, 1][i / 2]] + 24, at, u * .4, { waves: ["triangle", "sine"], vol: .08, cut: 3000, release: .5, hold: .4 }); // music box
      if (big && (i === 0 || i === 8)) taiko(at, i ? .25 : .5);
      if (big && round && i === 6) hiss("lowpass", 900, .6, .12, at);
      if (lead) { flute(lead[0], at, u * lead[1] * .98, big ? .1 : .07); if (round === 1) strings(lead[0] - 12, at, u * lead[1], .07); }
    },
    clock(i, bar, c, lead, at, u, big, round) {
      const beep = (m, len, vol) => voice(m, at, len, { waves: ["square"], vol, cut: 3800, attack: .004, release: .03, hold: .6 });
      if (i % 4 === 0) bass(c[0] + (i % 8 ? 12 : 0), at, u * 1.6, .26, "square");
      beep(c[[0, 2, 1, 2][i % 4]] + 24, u * .5, .028);
      block(at, i % 4 ? .02 : .06, i % 8 ? 91 : 86); // tick tock
      if (big && i % 8 === 0) kick(at, .7);
      if (big && i % 8 === 4) snare(at, .16);
      if (big && i % 2 === 0) hat(at, .04);
      if (lead) { beep(lead[0] + (round === 1 ? 12 : 0), u * lead[1] * .8, big ? .075 : .05); if (big && round === 1) brass(lead[0], at, u * lead[1] * .9, .07); }
    },
    shanty(i, bar, c, lead, at, u, big, round) {
      if (i === 0 || i === 6) bass(c[i ? 2 : 0], at, u * 4, .26, "triangle");
      if (i % 6 === 2 || i % 6 === 4) for (const m of c) accordion(m + 12, at, u * 1.3, .032);
      if (i === 0) hiss("lowpass", 380, .14, big ? .5 : .28, at); if (i === 6) hiss("bandpass", 1700, .07, big ? .22 : .12, at); // stamp and clap
      if (big && round && i % 2 === 0) hat(at, .03);
      if (lead) { accordion(lead[0], at, u * lead[1] * .92, .085); if (round === 1) for (const k of [-12, -5]) brass(lead[0] + k, at, u * lead[1] * .9, .035); }
    },
    calypso(i, bar, c, lead, at, u, big, round) {
      if ([0, 6, 8, 14].includes(i)) bass(c[i === 6 ? 1 : i === 14 ? 2 : 0], at, u * 1.6, .24, "triangle");
      if ([3, 6, 10, 12].includes(i)) marimba(c[1] + 24, at, .05), marimba(c[2] + 24, at, .045);
      block(at, [0, 3, 6, 10, 12].includes(i) ? .09 : 0, 88); if (i % 2) hat(at, big ? .05 : .03);
      if (big && [0, 7, 10].includes(i)) taiko(at, .35);
      if (lead) { marimba(lead[0] + 12, at, .13); marimba(lead[0], at, .1); if (lead[1] > 5) marimba(lead[0] + 12, at + u * 2, .06); if (round) flute(lead[0] + 12, at, u * lead[1] * .9, .045); }
    },
    harbor(i, bar, c, lead, at, u, big, round) {
      if (i === 0) { bass(c[0], at, u * 10, .2, "triangle"); for (const m of c) pad(m + 12, at, u * 11.6, .045); }
      if (i === 4 || i === 8) for (const m of c) pluck(m + 24, at, .045);
      if (lead) { pluck(lead[0], at, .13); if (round) accordion(lead[0], at, u * lead[1] * .95, .04); }
    },
    wreckers(i, bar, c, lead, at, u, big, round) {
      if ([0, 4, 8, 12, 14].includes(i)) { bass(c[0], at, u * 1.2, i === 14 ? .16 : .28, "triangle"); for (const m of c) strings(m + 12, at, u * .9, .04); }
      if (i === 14) snare(at, big ? .12 : .06); if (big && (i === 0 || i === 6)) taiko(at, .45);
      if (round && i % 4 === 2) pluck(c[(i / 4 | 0) % 3] + 24, at, .05);
      if (lead) (round === 1 ? violin : accordion)(lead[0], at, u * lead[1] * .9, round === 1 ? .08 : .07);
    },
    drums(i, bar, c, lead, at, u, big, round) {
      const beat = [1, 0, .35, .6, 0, .35, .8, 0, 1, .35, 0, .6, .8, 0, .5, .5][i]; if (beat && (big || i % 4 === 0)) taiko(at, beat * (big ? .9 : .5));
      if (big && round && [4, 12, 13].includes(i)) snare(at, .16); if (bar === 7 && i > 7 && big) drum(210 - i * 8, 60, .25, .5, at);
      if (i === 0) { bass(c[0] - (c[0] > 41 ? 12 : 0), at, u * 14, .22); if (big && bar % 4 === 0) crash(at, .12); }
      if (lead) { brass(lead[0] - 12, at, u * lead[1] * .95, .13); if (round) brass(lead[0], at, u * lead[1] * .95, .07); }
    },
    lantern(i, bar, c, lead, at, u, big, round) {
      if (i === 0) { for (const m of c) pad(m + 12, at, u * 15.8, .06); bass(c[0] - (c[0] > 41 ? 12 : 0), at, u * 14, .2, "triangle"); }
      if (i % 4 === 2) pluck(c[(i / 4 | 0) % 3] + 24, at, .06); if (round && i === 8) hiss("bandpass", 2600, .9, .025, at);
      if (lead) { pluck(lead[0], at, .15); if (round === 1) flute(lead[0], at + u * .5, u * lead[1] * .9, .05); }
    },
    rapids(i, bar, c, lead, at, u, big, round) {
      bass(c[0] + [0, 0, 12, 0, 7, 0, 12, 0][i % 8], at, u * .7, i % 4 ? .13 : .2);
      if (big ? i % 4 === 0 : i % 8 === 0) kick(at, .7); if (big && i % 8 === 4) snare(at, .24); if (big && i % 2) hat(at, .06);
      if (i % 4 === 0) for (const m of c) strings(m + 12, at, u * 1.4, .035); if (big && i === 0 && bar % 4 === 0) crash(at, .12);
      if (lead) (round === 1 ? violin : synth)(lead[0], at, u * lead[1] * .85, big ? .085 : .055);
    },
    duck(i, bar, c, lead, at, u, big, round) {
      if (i % 8 === 0) bass(c[i ? 2 : 0], at, u * 2.4, .38, "square");
      if (i % 8 === 4) for (const m of c) strings(m + 12, at, u * 1.1, .055);
      if (i % 4 === 2) block(at, .11, i % 8 === 2 ? 84 : 79);
      if (big && i % 8 === 4) snare(at, .08);
      if (big && i % 2 === 0) hat(at, .045);
      if (lead) (round === 1 ? flute : kazoo)(lead[0] + (round === 1 ? 12 : 0), at, u * lead[1] * .75, .1);
      if (bar % 4 === 3 && i === 12) for (const [k, m] of [70, 66].entries()) voice(m, at + k * u * 1.6, .07, { waves: ["sawtooth", "square"], vol: .13, cut: 900, open: 2600, attack: .01, release: .05, slide: 5 }); // quack
    },
  };
  // Plays one sixteenth and returns how long it lasts.
  function step(id, beat, at, big) {
    const s = SONGS[id], u = 15 / (s.bpm * tempo * (big ? 1 : .94)), whole = beat % (s.bar * 8), i = whole % s.bar, bar = Math.floor(whole / s.bar), [part, round] = FORM[Math.floor(beat / (s.bar * 8)) % FORM.length], second = part === "B";
    PLAY[id](i, bar, (second ? s.chords2 : s.chords)[bar], part === "-" ? null : (second ? s.lead2 : s.lead).notes.get(whole), at + (s.swing && i % 4 === 2 ? u * .5 : 0), u, big, round);
    return u;
  }
  // After this many sixteenths a song is over.
  const length = (id) => SONGS[id].bar * 8 * FORM.length;
  return { step, length };
}
