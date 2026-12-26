// Dice made by hand: the same checks and the same counting as for a recipe from an AI.
import test from "node:test";
import assert from "node:assert/strict";
import { canEdit, look, nudge, opinion, PAINTS, plainDice, setColor, setFace, surprise } from "../src/core/bench.js";
import { parseRecipe } from "../src/core/recipe.js";
import { judge } from "../src/core/report.js";
import { SYMBOLS } from "../src/core/faces.js";
import { fold } from "../src/core/net.js";

const all = (r, die, f) => [0, 1, 2, 3, 4, 5].reduce((a, i) => setFace(a, die, i, f), r), exact = (l) => l.rep.odds.players.map((p) => p.exact);
test("two plain dice are exactly fair, and one changed face moves the true odds", () => {
  const a = look(plainDice()); assert.deepEqual(exact(a), ["1/2", "1/2"]); assert.deepEqual(a.once, { you: 15, cat: 15, tie: 6, of: 36 }); assert.equal(a.key, "fair");
  const b = look(setFace(plainDice(), 0, 0, 9)); assert.deepEqual(b.once, { you: 21, cat: 10, tie: 5, of: 36 }); // 9 beats all six; 2 to 6 win 15, tie 5 and lose 10
  const q = 21 / 31, first3 = q ** 3 * (1 + 3 * (1 - q) + 6 * (1 - q) ** 2); assert.ok(Math.abs(b.p - first3) < 1e-12); assert.deepEqual(b.rep.problems, []);
});
test("a new picture keeps the odds, and its worth changes them for all of its kind", () => {
  const a = setFace(setFace(plainDice(), 0, 5, "star"), 1, 5, "star"); assert.equal(a.points.star, 6); assert.equal(look(a).p, 0.5);
  const b = nudge(setFace(plainDice(), 0, 0, "ghost"), 0, 0, 1); assert.equal(b.points.ghost, 2); assert.ok(look(b).p > 0.5); assert.deepEqual(setFace(b, 0, 0, 1).points, {});
  assert.equal(nudge(all(plainDice(), 0, 0), 0, 0, -1).dice[0].faces[0], 0); assert.equal(nudge(all(plainDice(), 0, 99), 0, 0, 1).dice[0].faces[0], 99);
});
test("any two paints can meet, and the same paint makes the dice swap", () => {
  for (const [, a] of PAINTS) for (const [, b] of PAINTS) { const r = setColor(setColor(plainDice(), 0, a), 1, b), l = look(r); assert.equal(l.recipe.dice[1].color, b); assert.ok(canEdit(l.recipe)); assert.notEqual(l.recipe.dice[0].color, b); }
});
test("one-sided dice are allowed, say so in the recipe, and never-ending ones are not", () => {
  const sure = look(all(plainDice(), 0, 9)); assert.deepEqual(sure.recipe.claims, ["rigged"]); assert.deepEqual(sure.rep.problems, []); assert.equal(sure.key, "sure"); assert.equal(sure.p, 1);
  assert.equal(look(all(plainDice(), 1, 9)).key, "never"); assert.deepEqual(judge(parseRecipe(JSON.parse(JSON.stringify(sure.recipe)))).problems, []);
  assert.match(judge(parseRecipe({ ...sure.recipe, claims: [] })).problems.join(), /almost no hope/); assert.match(judge(parseRecipe({ ...look(plainDice()).recipe, claims: ["rigged"] })).problems.join(), /rigged, but everyone has a real chance/);
  const stuck = look(all(all(plainDice(), 0, 3), 1, 3)); assert.equal(stuck.p, null); assert.equal(stuck.key, "tie"); assert.ok(stuck.rep.problems.length);
  assert.deepEqual(look(setFace(sure.recipe, 0, 0, 1)).recipe.claims, look(setFace(sure.recipe, 0, 0, 1)).p > 0.9 ? ["rigged"] : []);
});
test("every surprise is a game worth playing, and every picture passes the checks", () => {
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 60; i++) { const l = look(surprise(rnd)); assert.deepEqual(l.rep.problems, []); assert.ok(l.p > 0.2 && l.p < 0.8); }
  for (const s of SYMBOLS) assert.equal(look(setFace(plainDice(), 0, 2, s)).p, 0.5, s);
});
test("the cat has an opinion about everything", () => {
  for (const p of [null, 0, 0.05, 0.2, 0.4, 0.47, 0.5, 0.53, 0.6, 0.8, 0.95, 1]) { const o = opinion(p); assert.ok(o.says); if (p) assert.ok(o.youWin, p); if (p !== null && p < 1) assert.ok(o.iWin, p); }
});
test("a duel from an AI can be changed too, without keeping words that stopped being true", () => {
  const ai = parseRecipe({ name: "Duel", story: "A fair duel.", claims: ["fair"], dice: [{ name: "Rust", color: "#d63a2a", faces: [1, 2, 3, 4, 5, "star"] }, { name: "Grape", color: "#5b3fa0", faces: [1, 2, 3, 4, 5, "star"] }], points: { star: 6 }, players: [{ name: "Ana", rolls: "Rust" }, { name: "Ben", rolls: "Grape" }] });
  assert.ok(canEdit(ai)); const l = look(setFace(ai, 0, 0, 7)); assert.ok(l.p > 0.5); assert.equal(l.recipe.story, ""); assert.equal(l.recipe.name, "Duel"); assert.equal(l.recipe.points.star, 6);
  for (const [, c] of PAINTS) for (const d of [0, 1]) assert.equal(look(setColor(ai, d, c)).recipe.dice[d].color, c);
});
test("only a duel with one die each fits on the workbench", () => {
  const r = look(plainDice()).recipe; assert.ok(canEdit(r)); assert.ok(!canEdit({ ...r, play: "pick" })); assert.ok(!canEdit({ ...r, dice: [...r.dice, r.dice[0]] })); assert.ok(!canEdit(parseRecipe({ dice: [{ name: "Red", faces: [1, 2, 3, 4, 5, 6] }], players: ["a", "b"] })));
});
test("the sheet starts flat, ends as the cube, and never tears on the way", () => {
  assert.ok(fold(0).flat().every((p) => Math.abs(p[2] - 0.5) < 1e-9)); const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  for (const t of [0, 0.3, 0.7, 0.999999]) for (const c of fold(t)) for (let i = 0; i < 4; i++) assert.ok(Math.abs(far(c[i], c[(i + 1) % 4]) - 1) < 1e-9);
  fold(0.9999999).flat().forEach((p, i) => assert.ok(far(p, fold().flat()[i]) < 1e-5));
});
