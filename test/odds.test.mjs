// The exact odds against answers from elsewhere: published dice, closed forms, and counting by brute force in another way.
import test from "node:test";
import assert from "node:assert/strict";
import { parseRecipe } from "../src/core/recipe.js";
import { duels, playOut, solve, soloTurn, toNumber, handScore } from "../src/core/engine.js";
import { judge } from "../src/core/report.js";
import { findFair, findLoop, random } from "../src/core/search.js";

const D6 = [1, 2, 3, 4, 5, 6], is = (f, n, d) => assert.equal(f.n * BigInt(d), f.d * BigInt(n), `${f.n}/${f.d} is not ${n}/${d}`);
const pair = (...faces) => parseRecipe({ play: "pick", dice: faces.map((f, i) => ({ name: `d${i}`, faces: f })) });
const single = (a, b, win = { ties: "nobody" }) => solve(parseRecipe({ dice: [{ name: "a", faces: a }, { name: "b", faces: b }], players: [{ name: "x", rolls: "a" }, { name: "y", rolls: "b" }], win }));

test("two ordinary dice tie 6 times in 36", () => { const o = single(D6, D6); is(o.win[0], 15, 36); is(o.win[1], 15, 36); is(o.tie, 6, 36); });
test("Efron's dice each beat the next 2 times in 3", () => {
  const d = duels(pair([0, 0, 4, 4, 4, 4], [3, 3, 3, 3, 3, 3], [2, 2, 2, 2, 6, 6], [1, 1, 1, 5, 5, 5])); for (let i = 0; i < 4; i++) assert.deepEqual([d[i][(i + 1) % 4].win, d[i][(i + 1) % 4].of], [24n, 36n]);
});
test("Miwin's dice each win 17 of 36 and lose 16", () => {
  const d = duels(pair([1, 2, 5, 6, 7, 9], [1, 3, 4, 5, 8, 9], [2, 3, 4, 6, 7, 8])); const o = [d[0][1], d[1][2], d[2][0]].map((x) => [Number(x.win), Number(x.lose), Number(x.tie)]), back = o.every(([w]) => w === 16);
  for (const [w, l, t] of o) { assert.deepEqual([Math.max(w, l), Math.min(w, l), t], [17, 16, 3]); assert.equal(w < l, back); } // the ring runs one way or the other
});
test("Sicherman's dice add up like two ordinary dice", () => {
  const r = parseRecipe({ dice: [{ name: "n", faces: D6, count: 2 }, { name: "a", faces: [1, 2, 2, 3, 3, 4] }, { name: "b", faces: [1, 3, 4, 5, 6, 8] }], players: [{ name: "x", rolls: "n" }, { name: "y", rolls: ["a", "b"] }] }), [n, s] = solve(r).spreads, sort = (m) => [...m].sort((p, q) => p[0] - q[0]);
  assert.deepEqual(sort(n), sort(s)); assert.deepEqual(sort(n).map((x) => Number(x[1])), [1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]);
});
test("three dice that decide who goes first give everyone 1 in 3", () => {
  const f = [[1, 5, 10, 11, 13, 17], [3, 4, 7, 12, 15, 16], [2, 6, 8, 9, 14, 18]], o = solve(parseRecipe({ dice: f.map((faces, i) => ({ name: `d${i}`, faces })), players: f.map((_, i) => ({ name: `p${i}`, rolls: `d${i}` })) })); for (const w of o.win) is(w, 1, 3);
});
test("five of a kind in three rolls, played well: 347897 in 7558272, the published figure", () => {
  const r = parseRecipe({ play: "reroll", rerolls: 2, score: "matches", dice: [{ faces: D6, count: 5 }] }); is(soloTurn(r, Array(5).fill(r.dice[0]), (s) => s === 5), 347897, 7558272);
});
test("best of five follows the binomial formula", () => { // each round is won with 2/3, ties can't happen
  const o = single([4, 4, 4, 4, 0, 0], [3, 3, 3, 3, 3, 3], { rounds: 5, first_to: 3 }), p = 2 / 3, q = 1 / 3; is(o.win[0], 64, 81); assert.ok(Math.abs(o.rounds - (3 * (p ** 3 + q ** 3) + 4 * 3 * (p ** 3 * q + q ** 3 * p) + 5 * 6 * p * p * q * q)) < 1e-9);
});

// Goes through every possible roll of a short game without decisions, one round after the other.
function brute(r, sets) {
  const n = sets.length, out = Array(n + 1).fill(0), hands = (s) => s.reduce((l, d) => l.flatMap((h) => d.faces.map((f) => [...h, f])), [[]]).map((h) => handScore(r, h)), all = sets.map(hands), { by, rounds, first_to: goal = 1e9, ties } = r.win, fav = r.players.findIndex((p) => p.name === ties); let length = 0;
  const top = (l) => { const m = Math.max(...l), w = l.flatMap((x, i) => (x === m ? [i] : [])); return w.length === 1 ? w[0] : w.includes(fav) ? fav : n; }, every = all.reduce((l, s) => l.flatMap((h) => s.map((x) => [...h, x])), [[]]);
  const go = (tot, k, p) => { if (k === rounds || tot.some((x) => x >= goal)) { out[top(tot)] += p; length += p * k; return; } for (const h of every) { const t = [...tot]; if (by === "points") h.forEach((x, i) => { t[i] += x; }); else { const w = top(h); if (w < n) t[w]++; } go(t, k + 1, p / every.length); } }; go(Array(n).fill(0), 0, 1); return { out, length };
}
test("games without decisions agree with going through every roll", () => {
  const rnd = random("brute"), face = () => Math.floor(rnd() * 6);
  for (let i = 0; i < 24; i++) {
    const n = i % 4 === 3 ? 3 : 2, dice = Array.from({ length: n }, (_, k) => ({ name: `d${k}`, faces: Array.from({ length: 6 }, face) })), players = dice.map((d, k) => ({ name: `p${k}`, rolls: d.name })), by = i % 2 ? "points" : "rounds", rounds = n === 3 ? 2 : 3;
    const r = parseRecipe({ dice, players, win: { by, rounds, ...(i % 3 ? { first_to: by === "points" ? 6 : 2 } : {}), ties: i % 5 ? "nobody" : "p1" } }), o = solve(r), b = brute(r, r.dice.map((d) => [d]));
    [...o.win, o.tie].forEach((f, k) => assert.ok(Math.abs(toNumber(f) - b.out[k]) < 1e-9, `game ${i}`)); assert.ok(Math.abs(o.rounds - b.length) < 1e-9);
  }
});

// Best play worked out again with ordinary numbers, written the slow and obvious way.
function slowPush(r) {
  const [die] = r.dice, { rounds, first_to: goal = 1e9, by } = r.win, fav = r.players.findIndex((p) => p.name === r.win.ties), memo = new Map(), sign = (a, b) => (a > b ? 1 : a < b ? -1 : fav === 0 ? 1 : fav === 1 ? -1 : 0);
  const turn = (who, end) => { const best = (pot, k) => { const stop = end(pot); if (k === r.max_rolls) return stop; const go = roll(pot, k); return who === 0 ? Math.max(stop, go) : Math.min(stop, go); }, roll = (pot, k) => die.faces.reduce((a, f) => a + (r.bust.includes(f) ? end(0) : best(pot + f, k + 1)) / 6, 0); return roll(0, 0); };
  const game = (a, b, k) => { if (k === rounds || a >= goal || b >= goal) return sign(a, b); const key = `${a},${b},${k}`; if (memo.has(key)) return memo.get(key); const one = k % 2, after = (x, y) => { if (by === "points") return game(a + x, b + y, k + 1); const s = sign(x, y); return game(a + (s > 0), b + (s < 0), k + 1); };
    const v = turn(one, (s) => turn(1 - one, (z) => (one ? after(z, s) : after(s, z)))); memo.set(key, v); return v; }; return game(0, 0, 0);
}
test("the best play in push games agrees with a second, slower solver", () => {
  for (const [faces, win, max] of [[[1, 2, 3, 0, 0, 9], { rounds: 1 }, 3], [[1, 1, 2, 3, 5, 9], { rounds: 3, first_to: 2 }, 3], [[1, 2, 2, 4, 9, 9], { rounds: 2, by: "points" }, 2], [[1, 2, 3, 4, 5, 9], { rounds: 3, by: "points", first_to: 6, ties: "Me" }, 2]]) {
    const o = solve(parseRecipe({ play: "push", bust: 9, max_rolls: max, dice: [{ faces }], win })), r = parseRecipe({ play: "push", bust: 9, max_rolls: max, dice: [{ faces }], win }); assert.ok(Math.abs(toNumber(o.win[0]) - toNumber(o.win[1]) - slowPush(r)) < 1e-9, JSON.stringify(win));
  }
});
test("the best play in a reroll game agrees with trying every choice by hand", () => { // two dice, one reroll, one round
  const faces = [0, 0, 1, 2, 2, 5], r = parseRecipe({ play: "reroll", rerolls: 1, dice: [{ faces, count: 2 }], bonus: [{ when: "pair", points: 3 }], win: { rounds: 1 } }), score = (h) => handScore(r, h), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  const turn = (end, pick) => mean(faces.flatMap((a) => faces.map((b) => pick(end(score([a, b])), mean(faces.map((c) => end(score([c, b])))), mean(faces.map((c) => end(score([a, c])))), mean(faces.flatMap((c) => faces.map((d) => end(score([c, d]))))))))), cache = {};
  const want = turn((s) => (cache[s] ??= turn((z) => Math.sign(s - z), Math.min)), Math.max), o = solve(r); assert.ok(Math.abs(toNumber(o.win[0]) - toNumber(o.win[1]) - want) < 1e-9);
});
test("real rolls of whole games come close to the exact odds", () => { // the player of games shares no counting with the odds
  const games = [{ play: "pick", dice: [[0, 0, 4, 4, 4, 4], [3, 3, 3, 3, 3, 3], [2, 2, 2, 2, 6, 6], [1, 1, 1, 5, 5, 5]].map((faces, i) => ({ name: `d${i}`, faces })), win: { rounds: 5, first_to: 3 } }, { play: "push", bust: 1, max_rolls: 5, dice: [{ faces: D6 }], win: { rounds: 3 } }, { play: "reroll", rerolls: 2, score: "matches", dice: [{ faces: D6, count: 3 }], win: { by: "points", rounds: 2 } }, { throws: 2, dice: [{ faces: D6, count: 2 }], players: ["a", "b", "c"], win: { by: "points", rounds: 6, first_to: 40 } }];
  for (const g of games) { const r = parseRecipe(g), o = solve(r), rnd = random("seed 7"), N = 8000, c = Array(r.players.length + 1).fill(0); let long = 0; for (let i = 0; i < N; i++) { const t = playOut(r, o, rnd); c[t.winner < 0 ? r.players.length : t.winner]++; long += t.played; }
    [...o.win, o.tie].forEach((f, i) => { const p = toNumber(f); assert.ok(Math.abs(c[i] / N - p) < 4 * Math.sqrt((p * (1 - p)) / N) + 1e-9, `${g.play} ${c[i] / N} ${p}`); }); assert.ok(Math.abs(long / N - o.rounds) < 0.15); }
});

test("the search finds loops and fair dice that hold when counted by hand", () => {
  const wins = (a, b) => a.reduce((s, x) => s + b.filter((y) => x > y).length, 0);
  for (const n of [3, 4, 5, 6]) for (const seed of ["a", "b"]) { const d = findLoop(n, 0, 9, seed); d.forEach((x, i) => { const y = d[(i + 1) % n]; assert.ok(wins(x, y) > wins(y, x)); assert.ok(x.every((f) => f >= 0 && f <= 9)); }); assert.deepEqual(findLoop(n, 0, 9, seed), d); }
  for (const n of [2, 3, 4]) { const d = findFair(n, 1, n * 6 + 5, "x"), c = Array(n).fill(0); assert.equal(new Set(d.flat()).size, n * 6); for (const h of d.reduce((l, f) => l.flatMap((p) => f.map((x) => [...p, x])), [[]])) c[h.indexOf(Math.max(...h))]++; assert.ok(c.every((x) => x === 6 ** n / n)); }
});

const says = (g) => judge(parseRecipe(g)).problems.join(" "), three = [{ name: "A", faces: [2, 2, 4, 4, 9, 9] }, { name: "B", faces: [1, 1, 6, 6, 8, 8] }, { name: "C", faces: [3, 3, 5, 5, 7, 7] }], own = (a, b) => ({ dice: [{ name: "A", faces: a }, { name: "B", faces: b }], players: [{ name: "Ana", rolls: "A" }, { name: "Ben", rolls: "B" }] });
test("false claims are caught, and the true odds are given", () => {
  assert.equal(says({ play: "pick", dice: three, claims: ["loop", { beats: ["A", "B"] }] }), "");
  assert.match(says({ play: "pick", dice: three, claims: [{ beats: ["B", "A"] }] }), /wins only 16 out of 36 and loses 20/);
  const g = own([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 5]); assert.match(says({ ...g, claims: ["fair"] }), /isn.t: Ana wins 8 out of 15 .* Ben wins 7 out of 15/); assert.equal(says({ ...own(D6, D6), claims: ["fair", { chance: ["Ana", "1/2"] }] }), "");
  assert.match(says({ ...g, claims: [{ favors: "Ben" }] }), /favors "Ben", but it doesn't/); assert.match(says({ ...g, claims: [{ chance: ["Ana", "7/12"] }] }), /but really Ana wins/); assert.match(says({ ...g, claims: ["nearly fair"] }), /points apart/); assert.match(says({ ...g, claims: ["loop"] }), /at least 3 dice/);
});
test("boring, hopeless and endless games are caught", () => {
  assert.match(says(own([5, 5, 5, 5, 5, 5], [5, 5, 5, 5, 5, 5])), /never ends/); assert.match(says(own([1, 1, 1, 1, 1, 2], [2, 3, 4, 5, 6, 6])), /"Ana" has almost no hope/);
  assert.match(says({ play: "pick", dice: [...three, { name: "Dud", color: "#111111", faces: [0, 0, 0, 0, 0, 1] }] }), /Nobody should ever pick "Dud"/);
  assert.match(says({ play: "push", bust: 0, max_rolls: 3, dice: [{ faces: [0, 0, 0, 0, 0, 1] }] }), /too many ties|no real choice/i); assert.match(says({ play: "push", bust: 0, max_rolls: 2, dice: [{ faces: [0, 90, 90, 90, 90, 90] }], win: { by: "points", rounds: 1 } }), /keep rolling/);
  assert.match(says({ ...own(D6, D6), bonus: [{ when: "pair", points: 3 }] }), /can never happen/);
});
test("a game that is too big gets an answer quickly", () => { const t = Date.now(); assert.match(says({ play: "push", bust: 0, max_rolls: 10, dice: [{ faces: [0, 11, 23, 37, 59, 97], count: 4 }], win: { by: "points", rounds: 20, first_to: 200 } }), /too many possible situations/); assert.match(says({ play: "reroll", rerolls: 2, dice: Array.from({ length: 6 }, (_, i) => ({ name: `d${i}`, faces: [i, 10, 20, 30, 40, 50] })) }), /too many/); assert.ok(Date.now() - t < 15000); });
