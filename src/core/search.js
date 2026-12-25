// Finds dice that do something special, so that nobody has to guess numbers. The same name always gives the same dice.
export const GOALS = ["loop", "fair"];
export function random(seed) { let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const edge = (a, b) => { let w = 0; for (const x of a) for (const y of b) w += x > y ? 1 : x < y ? -1 : 0; return w; };
const sorted = (d) => d.map((f) => [...f].sort((x, y) => x - y));

// Each die beats the next one and the last beats the first. Climbs from random dice, and keeps the strongest weakest link.
export function findLoop(n, from, to, seed) {
  const rnd = random(`loop ${seed}`), pick = () => from + Math.floor(rnd() * (to - from + 1)); let best = null, top = -Infinity;
  const value = (d) => { let low = 99, sum = 0; for (let i = 0; i < n; i++) { const e = edge(d[i], d[(i + 1) % n]); low = Math.min(low, e); sum += Math.min(e, 12); } return low * 100 + sum; };
  for (let start = 0; start < 14; start++) {
    let d = Array.from({ length: n }, () => Array.from({ length: 6 }, pick)), v = value(d);
    for (let k = 0; k < 5000; k++) { const i = Math.floor(rnd() * n), j = Math.floor(rnd() * 6), old = d[i][j]; d[i][j] = pick(); const next = value(d), heat = 160 * (1 - k / 4200); if (next >= v || (heat > 0 && rnd() < Math.exp((next - v) / heat))) v = next; else d[i][j] = old; if (v > top) { top = v; best = d.map((f) => [...f]); } }
    if (top >= (n === 3 ? 600 : 800)) break;
  }
  return top > 0 && best.every((d, i) => edge(d, best[(i + 1) % n]) > 0) ? sorted(best) : null;
}

// Highest roll wins, every face is different, so there are no ties, and everyone has exactly the same chance.
export function findFair(n, from, to, seed) {
  const rnd = random(`fair ${seed}`), size = n * 6, want = 6 ** n / n;
  const wins = (owner) => { const below = Array(n).fill(0), w = Array(n).fill(0); for (const o of owner) { let p = 1; for (let i = 0; i < n; i++) if (i !== o) p *= below[i]; w[o] += p; below[o]++; } return w; };
  const off = (owner) => wins(owner).reduce((a, x) => a + Math.abs(x - want), 0);
  for (let start = 0; start < 60; start++) {
    const owner = Array.from({ length: size }, (_, i) => i % n); for (let i = size - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [owner[i], owner[j]] = [owner[j], owner[i]]; }
    let v = off(owner);
    for (let k = 0; k < 4000 && v; k++) { const i = Math.floor(rnd() * size), j = Math.floor(rnd() * size); if (owner[i] === owner[j]) continue; [owner[i], owner[j]] = [owner[j], owner[i]]; const next = off(owner), heat = (want / 12) * (1 - k / 3000); if (next <= v || (heat > 0 && rnd() < Math.exp((v - next) / heat))) v = next; else [owner[i], owner[j]] = [owner[j], owner[i]]; }
    if (!v) { const room = to - from + 1 - size, extra = Array.from({ length: size }, () => Math.floor(rnd() * (Math.min(room, size) + 1))).sort((a, b) => a - b), dice = Array.from({ length: n }, () => []); owner.forEach((o, i) => dice[o].push(from + i + extra[i])); return dice; }
  }
  return null;
}
