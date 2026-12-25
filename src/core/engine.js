// Works out the exact odds of a game by counting every possible roll. Whole numbers only (BigInt), no simulation.
export class TooBig extends Error {}
const LIMIT = 9e6; // steps. Keeps the answer within a few seconds on a phone.
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
export const frac = (n, d) => { const g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; };
export const toNumber = ({ n, d }) => Number((n * 10n ** 15n) / d) / 1e15;
const more = (p, q) => p.n * q.d > q.n * p.d;

// --- One hand of dice ---
export const worth = (r, face) => (typeof face === "number" ? face : r.points[face] ?? 0);
export function handScore(r, hand) {
  const v = hand.map((f) => worth(r, f));
  let s = r.score === "sum" ? v.reduce((a, b) => a + b, 0) : r.score === "highest" ? Math.max(...v) : r.score === "lowest" ? Math.min(...v) : most(hand);
  for (const b of r.bonus) if (earns(b, hand)) s += b.points;
  return s;
}
const most = (hand) => { let top = 0; for (const f of hand) { let n = 0; for (const g of hand) if (g === f) n++; if (n > top) top = n; } return top; };
export function earns(b, hand) {
  if (b.show) return b.show.every((f) => hand.filter((g) => g === f).length >= b.show.filter((g) => g === f).length);
  const m = most(hand), size = hand.length;
  switch (b.when) {
    case "pair": return m >= 2; case "three the same": return m >= 3; case "four the same": return m >= 4;
    case "all same": return size > 1 && m === size; case "all different": return size > 1 && m === 1;
    default: return size > 2 && m === 1 && hand.every((f) => typeof f === "number") && Math.max(...hand) - Math.min(...hand) === size - 1; // a run
  }
}
export const busts = (r, hand) => r.play === "push" && hand.some((f) => r.bust.includes(f));
export const diceOf = (r, names) => names.flatMap((n) => { const d = r.dice.find((x) => x.name === n); return Array(d.count).fill(d); });
const tally = (faces) => [...faces.reduce((m, f) => m.set(f, (m.get(f) ?? 0) + 1), new Map())];
export function everyHand(dice, visit) { const faces = dice.map((d) => tally(d.faces)), hand = []; const go = (i, w) => { if (i === dice.length) return visit(hand, w); for (const [f, n] of faces[i]) { hand[i] = f; go(i + 1, w * n); } }; go(0, 1); }
const add = (m, k, v) => m.set(k, (m.get(k) ?? 0n) + v);
const convolve = (a, b) => { const o = new Map(); for (const [x, p] of a) for (const [y, q] of b) add(o, x + y, p * q); return o; };
// How often each score comes up for these dice, thrown this many times and added up.
export function spread(r, dice, throws = 1) { const one = new Map(); everyHand(dice, (h, w) => add(one, handScore(r, h), BigInt(w))); let all = one; for (let i = 1; i < throws; i++) all = convolve(all, one); return all; }
const size = (m) => { let s = 0n; for (const v of m.values()) s += v; return s; };

// --- Who has the highest score ---
// Counts the cases each player wins, and last the cases nobody does. "favored" wins a tie that they are part of.
export function winners(spreads, favored = -1) {
  const n = spreads.length, out = Array(n + 1).fill(0n), below = Array(n).fill(0n), scores = [...new Set(spreads.flatMap((m) => [...m.keys()]))].sort((a, b) => a - b);
  for (const s of scores) {
    const at = spreads.map((m) => m.get(s) ?? 0n), upto = below.map((b, i) => b + at[i]), prod = (f) => { let p = 1n; for (let i = 0; i < n; i++) p *= f(i); return p; };
    let rest = prod((i) => upto[i]) - prod((i) => below[i]);
    for (let i = 0; i < n; i++) { const alone = prod((j) => (j === i ? at[i] : below[j])); out[i] += alone; rest -= alone; }
    if (favored >= 0) { const p = prod((j) => (j === favored ? at[j] : upto[j])) - prod((j) => (j === favored ? at[j] : below[j])); out[favored] += p; rest -= p; }
    out[n] += rest; for (let i = 0; i < n; i++) below[i] = upto[i];
  }
  return out;
}
export function leader(totals, favored) { const top = Math.max(...totals), at = totals.flatMap((t, i) => (t === top ? [i] : [])); return at.length === 1 ? at[0] : at.includes(favored) ? favored : -1; }

// --- A whole game without decisions ---
function wholeGame(r, spreads, favored, spend) {
  const n = spreads.length, { by, rounds: N, first_to: goal = Infinity, ties } = r.win, again = ties === "again", out = Array(n + 1).fill(0n); let length = 0n, all, stretch = [1n, 1n];
  if (by === "rounds") {
    const w = winners(spreads, favored), full = w.reduce((a, b) => a + b, 0n); if (again) w[n] = 0n;
    const D = again ? full - winners(spreads, favored)[n] : full; if (!D) return null; stretch = [full, D]; all = D ** BigInt(N);
    let now = new Map([[Array(n).fill(0).join(), 1n]]);
    for (let k = 1; k <= N; k++) {
      const next = new Map(), scale = D ** BigInt(N - k);
      for (const [key, p] of now) { const t = key.split(",").map(Number); for (let i = 0; i <= n; i++) { if (!w[i]) continue; spend(1); const u = [...t]; if (i < n) u[i]++; const q = p * w[i];
        if (k === N || Math.max(...u) >= goal) { const l = leader(u, favored); out[l < 0 ? n : l] += q * scale; length += q * scale * BigInt(k); } else add(next, u.join(), q); } }
      now = next;
    }
  } else {
    // Players score independently, so it is enough to follow each one's total, split into "not there yet" and "there".
    const D = spreads.reduce((a, m) => a * size(m), 1n); all = D ** BigInt(N); let alive = spreads.map(() => new Map([[0, 1n]]));
    for (let k = 1; k <= N; k++) {
      const total = alive.map((m, i) => { spend(m.size * spreads[i].size); return convolve(m, spreads[i]); }); alive = total.map((m) => new Map([...m].filter(([s]) => s < goal)));
      if (k < N && total.every((m, i) => m.size === alive[i].size)) continue;
      const w = winners(total, favored), not = k < N ? winners(alive, favored) : w.map(() => 0n), scale = D ** BigInt(N - k);
      spend(400); w.forEach((x, i) => { const q = (x - not[i]) * scale; out[i] += q; length += q * BigInt(k); });
    }
  }
  return settle(out, all, length, again, stretch);
}
// With "again", a tie starts the game over, so the ties are left out and the rest is scaled up.
function settle(out, all, length, again, stretch = [1n, 1n]) {
  const n = out.length - 1, kept = again ? all - out[n] : all; if (!kept) return null;
  return { win: out.slice(0, n).map((x) => frac(x, kept)), tie: again ? frac(0n, 1n) : frac(out[n], kept), rounds: toNumber(frac(length * stretch[0], kept * stretch[1])) };
}

// --- Decisions: two players, who both play as well as possible ---
// Every value is three whole numbers: [2 x wins + ties, wins, rounds] for the first player, out of a known total.
function decide(r, favored, spend) {
  const { by, rounds: N, first_to: goal = Infinity } = r.win, dice = r.players.map((p) => diceOf(r, p.rolls)), push = r.play === "push";
  const kits = dice.map((d) => (push ? pushKit(r, d) : rerollKit(r, d))), D = kits[0].total * kits[1].total, memo = new Map(), replies = new Map();
  const final = (a, b, k) => { const l = leader([a, b], favored), p = D ** BigInt(k), len = p * BigInt(N - k); return l === 0 ? [2n * p, p, len] : l === 1 ? [0n, 0n, len] : [p, 0n, len]; };
  const over = (a, b, left) => left === 0 || a >= goal || b >= goal;
  const next = (a, b, sa, sb) => { if (by === "points") return [a + sa, b + sb]; const l = leader([sa, sb], favored); return [a + (l === 0), b + (l === 1)]; };
  // Players take turns starting a round. Without a finishing line only the lead matters, which saves a lot of counting.
  const starter = (left) => (N - left) % 2, sign = (who) => (who ? -1 : 1), lead = (a, b) => (goal === Infinity ? [a - b, 0] : [a, b]);
  const first = (a, b, left) => { const at = lead(a, b), key = `${at},${left}`, who = starter(left); let t = memo.get(key); if (!t) memo.set(key, t = kits[who].solve((s) => second(...at, left, s).start, sign(who), spend)); return t; };
  const second = (a, b, left, s) => {
    const one = starter(left); let at = lead(a, b), had = s; if (by === "points") { at = lead(at[0] + (one ? 0 : s), at[1] + (one ? s : 0)); had = 0; } const key = `${at},${left},${had}`; let t = replies.get(key);
    if (!t) replies.set(key, t = kits[1 - one].solve((z) => { const [x, y] = next(...at, one ? z : had, one ? had : z); return over(x, y, left - 1) ? final(x, y, left - 1) : first(x, y, left - 1).start; }, sign(1 - one), spend)); return t;
  };
  const root = first(0, 0, N), all = D ** BigInt(N), [x, w, len] = root.start, t = x - 2n * w;
  return { win: [frac(w, all), frac(all - w - t, all)], tie: frac(t, all), rounds: toNumber(frac(len, all)), first, second, starter, kits, D };
}
const chance = ([x, w], all, who) => toNumber(frac(who === 0 ? w : all - (x - w), all));

// Push your luck: roll, then stop or roll again. A bad face loses everything from this turn.
function pushKit(r, dice) {
  const rolls = new Map(); let bad = 0n; everyHand(dice, (h, w) => { if (busts(r, h)) bad += BigInt(w); else add(rolls, handScore(r, h), BigInt(w)); });
  const M = r.max_rolls, O = 6n ** BigInt(dice.length), pow = Array.from({ length: M + 1 }, (_, k) => O ** BigInt(M - k));
  return { total: pow[0], bad, O, rolls, solve(term, sign, spend) {
    const seen = new Map(), ends = new Map(), end = (p) => { let v = ends.get(p); if (!v) ends.set(p, v = term(p)); return v; };
    const go = (pot, k) => { const sum = [0n, 0n, 0n], mix = (w, v) => { for (let i = 0; i < 3; i++) sum[i] += w * v[i]; }; spend(rolls.size + 1); for (const [s, w] of rolls) mix(w, node(pot + s, k + 1).best); if (bad) mix(bad * pow[k + 1], end(0)); return sum; };
    const node = (pot, k) => { const key = pot * 16 + k; let n = seen.get(key); if (n) return n; const e = end(pot), stop = e.map((v) => v * pow[k]); n = { stop, best: stop, on: false, edge: 0 }; if (k < M) { n.go = go(pot, k); const d = n.go[0] - stop[0]; n.edge = d === 0n ? 0 : (d > 0n ? 1 : -1) * sign; if (n.edge > 0) { n.best = n.go; n.on = true; } } seen.set(key, n); return n; };
    return { start: go(0, 0), node };
  } };
}

// Reroll any dice, up to a set number of times. Dice that are exactly the same are sorted, which keeps the list short.
function rerollKit(r, dice) {
  const k = dice.length, R = r.rerolls, S = 6n ** BigInt(k), faces = dice.map((d) => tally(d.faces)), groups = []; dice.forEach((d, i) => { const g = groups.find((o) => o.d === d); if (g) g.at.push(i); else groups.push({ d, at: [i] }); });
  let room = 1; for (const g of groups) { const f = tally(g.d.faces).length; let c = 1; for (let i = 1; i <= g.at.length; i++) c = (c * (f + i)) / i; room *= c; } if (room > 5000) throw new TooBig();
  const tidy = (h) => { const o = [...h]; for (const g of groups) if (g.at.length > 1) { const s = g.at.map((i) => h[i]).sort((a, b) => a - b); g.at.forEach((i, j) => { o[i] = s[j]; }); } return o; };
  const index = new Map(), nodes = [], order = [], visit = (hand) => { // -1 stands for a die that is about to be rolled
    const h = tidy(hand), key = h.join(); if (index.has(key)) return index.get(key); const open = h.indexOf(-1), n = { h, kids: null, open: h.filter((v) => v < 0).length }; const id = nodes.push(n) - 1; index.set(key, id);
    if (open >= 0) n.kids = faces[open].map(([, w], c) => { const u = [...h]; u[open] = c; return [visit(u), BigInt(w)]; }); else n.score = handScore(r, h.map((c, i) => faces[i][c][0])); order.push(id); return id; };
  const top = visit(Array(k).fill(-1)); for (const n of nodes.filter((o) => !o.open)) { const opts = new Map(); for (let m = 1; m < 1 << k; m++) { const id = visit(n.h.map((c, i) => ((m >> i) & 1 ? -1 : c))); if (!opts.has(id)) opts.set(id, m); } n.opts = [...opts]; }
  const pad = Array.from({ length: k + 1 }, (_, u) => 6n ** BigInt(k - u));
  const solve = (term, sign, spend) => {
    const ends = new Map(), end = (s) => { let v = ends.get(s); if (!v) ends.set(s, v = term(s)); return v; }; let val = [], levels = [];
    for (const [id, n] of nodes.entries()) if (!n.open) val[id] = end(n.score);
    const fill = () => { for (const id of order) { const n = nodes[id]; if (!n.open) continue; const sum = [0n, 0n, 0n]; for (const [c, w] of n.kids) for (let i = 0; i < 3; i++) sum[i] += w * val[c][i]; val[id] = sum; } spend(nodes.length * 3); };
    fill();
    for (let q = 1; q <= R; q++) {
      const now = [], pick = [], P = S ** BigInt(q);
      for (const [id, n] of nodes.entries()) { if (n.open) continue; const e = end(n.score); let best = e.map((v) => v * P), m = 0; const keep = best; for (const [o, mask] of n.opts) { const v = val[o], p = pad[nodes[o].open], x = v[0] * p; if ((x - best[0]) * BigInt(sign) > 0n) { best = [x, v[1] * p, v[2] * p]; m = mask; } } spend(n.opts.length); now[id] = best; pick[id] = { keep, best, mask: m }; }
      levels[q] = pick; val = now; fill();
    }
    // For a hand in any order: which of its dice to roll again.
    const advise = (hand, left) => { const h = hand.map((f, i) => faces[i].findIndex(([g]) => g === f)), t = tidy(h), a = levels[left][index.get(t.join())], redo = Array(k).fill(false); for (const g of groups) { const want = g.at.filter((i) => (a.mask >> i) & 1).map((i) => t[i]); for (const v of want) redo[g.at.find((i) => !redo[i] && h[i] === v)] = true; } return { redo, keep: a.keep, best: a.best }; };
    return { start: val[top], levels, advise };
  };
  return { total: S ** BigInt(R + 1), S, solve };
}

// The chance that one player reaches a goal in one turn of rerolls, played as well as possible. Used by the tests.
export function soloTurn(r, dice, good) { const kit = r.play === "push" ? pushKit(r, dice) : rerollKit(r, dice), v = kit.solve((s) => (good(s) ? [2n, 1n, 0n] : [0n, 0n, 0n]), 1, () => {}).start; return frac(v[1], kit.total); }

// One throw of every die against every other: in how many cases it wins, loses and ties.
export function duels(r, spreads = r.dice.map((d) => spread(r, diceOf(r, [d.name]), r.throws ?? 1))) { return spreads.map((a, i) => spreads.map((b, j) => { if (i === j) return null; const [win, lose, tie] = winners([a, b]); return { win, lose, tie, of: win + lose + tie }; })); }

// --- The whole recipe ---
export function solve(r) {
  let steps = 0; const spend = (n) => { steps += n; if (steps > LIMIT) throw new TooBig(); }, n = r.players.length, favored = r.players.findIndex((p) => p.name === r.win.ties);
  if (r.play === "roll") { const s = r.players.map((p) => spread(r, diceOf(r, p.rolls), r.throws)), o = wholeGame(r, s, favored, spend); return o ? { ...o, spreads: s, favored } : { endless: true, favored }; }
  if (r.play === "pick") {
    const s = r.dice.map((d) => spread(r, diceOf(r, [d.name]), r.throws)), m = r.dice.length, cache = new Map(), nodes = [];
    const duel = duels(r, s);
    const play = (picks) => { const k = picks.join(); if (!cache.has(k)) cache.set(k, wholeGame(r, picks.map((d) => s[d]), favored, spend)); return cache.get(k); };
    let endless = false; const score = (o, who) => frac(2n * o.win[who].n * o.tie.d + o.tie.n * o.win[who].d, o.win[who].d * o.tie.d);
    // Every player picks what is best for them, knowing what is taken and that the others will do the same.
    const choose = (picks) => { const who = picks.length; if (who === n) { const o = play(picks); if (!o) endless = true; return o && { ...o, picks }; }
      let best = null; const all = []; for (let d = 0; d < m; d++) if (!picks.includes(d)) { const o = choose([...picks, d]); if (o) all.push([d, o, score(o, who)]); } for (const a of all) if (!best || more(a[2], best[2])) best = a;
      if (best) nodes.push({ picks, best: all.filter((a) => !more(best[2], a[2])).map((a) => a[0]), options: all.length }); return best?.[1]; };
    const o = choose([]); if (endless || !o) return { endless: true, duel, favored };
    return { ...o, duel, spreads: s, favored, play, nodes, answer: (picks) => nodes.find((q) => q.picks.join() === picks.join())?.best[0] ?? r.dice.findIndex((_, d) => !picks.includes(d)) };
  }
  const g = decide(r, favored, spend), N = r.win.rounds, odds = (v, left, who, ownLeft) => chance(v, ownLeft * g.D ** BigInt(left - 1) * (who === g.starter(left) ? g.kits[1 - who].total : 1n), who);
  const turn = (who, [a, b], left, other) => (who === g.starter(left) ? g.first(a, b, left) : g.second(a, b, left, other));
  return { win: g.win, tie: g.tie, favored, first: () => g.first(0, 0, N), kits: g.kits,
    // The best move in a turn, and the chance to win with each move. "other" is what the player who started this round scored.
    push(who, totals, left, other, pot, k) { const q = turn(who, totals, left, other).node(pot, k), own = g.kits[who].O ** BigInt(r.max_rolls - k); return { on: q.on, stop: odds(q.stop, left, who, own), go: q.go ? odds(q.go, left, who, own) : null }; },
    reroll(who, totals, left, other, hand, q) { const a = turn(who, totals, left, other).advise(hand, q), own = g.kits[who].S ** BigInt(q); return { redo: a.redo, keep: odds(a.keep, left, who, own), best: odds(a.best, left, who, own) }; },
    rounds: g.rounds, replies: (sa) => g.second(0, 0, N, sa) };
}

// --- Playing it, one roll at a time. The page and the race use this, and it shares no counting with the odds above. ---
export function table(r, picks) {
  const favored = r.players.findIndex((p) => p.name === r.win.ties), n = r.players.length, { by, rounds: N, first_to: goal = Infinity, ties } = r.win;
  const t = { totals: Array(n).fill(0), left: N, order: () => { const a = r.players.map((_, i) => i), k = r.play === "push" || r.play === "reroll" ? (N - t.left) % 2 : 0; return k ? a.reverse() : a; }, played: 0, winner: null, dice: r.players.map((p, i) => (picks ? diceOf(r, [r.dice[picks[i]].name]) : diceOf(r, p.rolls))),
    end(scores) { // returns who won the round, or -1. Sets winner when the game is over: a player, or -1 for a tie.
      t.played++; const l = leader(scores, favored); if (by === "rounds" && l < 0 && ties === "again") return -1; t.left--;
      if (by === "rounds") { if (l >= 0) t.totals[l]++; } else scores.forEach((s, i) => { t.totals[i] += s; });
      if (t.left === 0 || t.totals.some((x) => x >= goal)) { const w = leader(t.totals, favored); if (w < 0 && ties === "again") { t.totals.fill(0); t.left = N; t.restarted = true; } else t.winner = w; } return l;
    } };
  return t;
}
export const roll = (die, rnd) => die.faces[Math.floor(rnd() * 6)];
export function playOut(r, solved, rnd, picks) {
  const t = table(r, r.play === "pick" ? picks ?? solved.picks : null), throwAll = (d) => d.map((x) => roll(x, rnd));
  for (let guard = 0; t.winner === null && guard < 5000; guard++) {
    const scores = []; let other; for (const who of t.order()) {
      const d = t.dice[who], done = (s) => { scores[who] = s; other ??= s; };
      if (r.play === "push") { let pot = 0, k = 0; for (;;) { const h = throwAll(d); k++; if (busts(r, h)) { pot = 0; break; } pot += handScore(r, h); if (k === r.max_rolls || !solved.push(who, t.totals, t.left, other, pot, k).on) break; } done(pot); }
      else if (r.play === "reroll") { let h = throwAll(d); for (let q = r.rerolls; q > 0; q--) { const { redo } = solved.reroll(who, t.totals, t.left, other, h, q); if (!redo.some(Boolean)) break; h = h.map((f, i) => (redo[i] ? roll(d[i], rnd) : f)); } done(handScore(r, h)); }
      else { let s = 0; for (let i = 0; i < r.throws; i++) s += handScore(r, throwAll(d)); done(s); }
    } t.end(scores);
  }
  return t;
}
