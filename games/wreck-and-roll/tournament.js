// A tournament: eight rafts, everyone against everyone. Everybody plays Endless on a raft of their own, with the same luck.
// Bots do not really play: for each one it is drawn beforehand how long it will stay above water. There is no page and no 3D here.
export const SEATS = 8, EVERY = 5; // beat this many monsters and one goes to somebody else
const NAMES = ["Olaf", "Saar", "Milo", "Vera", "Teun", "Lotte", "Kobus", "Noor", "Jip", "Bente", "Sil", "Fenna", "Gijs", "Mare", "Tuur", "Wies"];
const GIFTS = [["crab", 1], ["gull", 2], ["slug", 1], ["frog", 3], ["zombie", 4], ["raider", 5]];

function dice(seed) { let a = seed | 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// People first, the empty places are for bots. The same seed gives the same bots on every computer.
export function fillSeats(people, seed) {
  const roll = dice(seed ^ 0x51ed), names = [...NAMES].filter((n) => !people.some((p) => p.name === n)), seats = people.map((p) => ({ ...p, bot: false }));
  while (seats.length < SEATS) seats.push({ name: names.splice(Math.floor(roll() * names.length), 1)[0], bot: true, look: Object.fromEntries([["skin", 6], ["hair", 6], ["hairColor", 6], ["face", 4], ["hat", 1], ["shirt", 6], ["pants", 5]].map(([k, n]) => [k, Math.floor(roll() * n)])) });
  return seats;
}
export function createCup(seed, seats, me, mobs) { // mobs: which kinds of monsters exist
  const roll = dice(seed ^ 0x2f6b), ends = [2.3, 2.8, 3.2, 3.6, 4.2, 5, 6.4].map((v) => v + roll() * .5).sort(() => roll() - .5), news = [], kinds = GIFTS.filter(([id]) => mobs[id]);
  const list = seats.map((s, i) => ({ ...s, i, hp: 1, night: 1, out: 0, place: 0, end: s.bot ? night(ends.pop()) : Infinity, wave: roll() * 9 }));
  let now = 0, next = 0, kills = 0, outs = 0;
  // Nobody sinks by day.
  function night(v) { const n = Math.floor(v), part = v - n; return n + .2 + part * .75; }
  const alive = () => list.filter((s) => !s.out);
  function sink(s) { if (s.out) return; s.place = alive().length; s.out = ++outs; s.hp = 0; news.push({ type: "out", seat: s, place: s.place }); }
  const pickFor = (from) => { const to = alive().filter((s) => s !== from); return to[Math.floor(roll() * to.length)]; };
  function gift(from, to) { const good = kinds.filter(([, n]) => n <= now), [type] = good[Math.floor(roll() * good.length)] || kinds[0]; news.push({ type: "gift", from, to, mob: type }); return type; }
  return {
    list, me: list[me], alive, news,
    // S: your own game. Everybody's nights begin and end at the same moment.
    update(S) {
      now = S.day ? S.night + (S.night ? 1 : 0) : S.night + Math.min(.99, 1 - S.left / S.long); const mine = list[me];
      if (!mine.out) { mine.hp = S.players[0].hp / S.players[0].stats.max; mine.night = S.night; }
      for (const s of list) {
        if (!s.bot || s.out) continue; s.night = S.night; const left = s.end - now;
        s.hp = Math.max(.04, Math.min(1, S.day ? .9 + .1 * Math.sin(s.wave) : .72 + .24 * Math.sin(S.time * .23 + s.wave * 7) - Math.max(0, .5 - left) * 1.2));
        if (left <= 0) sink(s);
      }
      if (S.day || S.left < 12) { next = S.time + 9; return; }
      if (S.time < next) return; next = S.time + 12 + roll() * 14;
      const from = alive().filter((s) => s.bot); if (!from.length) return; const a = from[Math.floor(roll() * from.length)], to = !mine.out && roll() < .35 ? mine : pickFor(a); if (!to) return;
      if (to === mine) gift(a, to); else if (to.bot) to.end -= .015;
    },
    // You beat monsters: sometimes one goes to somebody else. Returns who gets it.
    killed(total) { if (total - kills < EVERY || list[me].out) return null; kills = total; const to = pickFor(list[me]); if (!to) return null; const type = kinds[Math.floor(roll() * kinds.length)][0]; if (to.bot) to.end = Math.max(now + .04, to.end - .05); return { to, type }; },
    // About a real opponent.
    said(i, m) { const s = list[i]; if (!s || s.bot || i === me) return; s.hp = Math.max(0, Math.min(1, Number(m.hp) || 0)); s.night = Number(m.night) || 0; if (m.over) sink(s); },
    left(i) { if (list[i]) sink(list[i]); },
    sink(i) { sink(list[i]); },
    hurry(i) { if (list[i]?.bot) list[i].end = Math.max(now + .04, list[i].end - .05); },
    // Best first. Who is still floating is ranked by how long they would last.
    ranking: () => [...list].sort((a, b) => !a.out - !b.out ? !b.out - !a.out : a.out ? b.out - a.out : (b === list[me]) - (a === list[me]) || b.end - a.end),
  };
}
