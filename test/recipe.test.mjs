import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseRecipe, RecipeError, PLAYS } from "../src/core/recipe.js";
import { chatPrompt, changePrompt, fixPrompt, EXAMPLE, GUIDE } from "../src/core/prompt.js";
import { judge, oddsLines, rulesText, winsText } from "../src/core/report.js";
import { SYMBOLS } from "../src/core/faces.js";

const D6 = [1, 2, 3, 4, 5, 6], die = { name: "Red", faces: D6 }, bad = (g, m) => assert.throws(() => parseRecipe(g), (e) => e instanceof RecipeError && e.problems.length > 0 && e.problems.every((p) => typeof p === "string" && p) && (!m || m.test(e.message)), JSON.stringify(g)?.slice(0, 80));
test("finds the recipe inside a chatty answer", () => { assert.equal(parseRecipe(`Sure! Here it is:\n\`\`\`json\n${EXAMPLE}\n\`\`\`\nEnjoy!`).name, "Let sleeping dogs lie"); });
const files = fs.readdirSync(new URL("../examples/", import.meta.url)), read = (f) => fs.readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8");
test("reading a recipe twice changes nothing", () => { for (const t of [...files.map(read), EXAMPLE, JSON.stringify({ goal: "loop", play: "pick", dice: [{ name: "a" }, { name: "b" }, { name: "c" }] })]) { const r = parseRecipe(t); assert.deepEqual(parseRecipe(JSON.parse(JSON.stringify(r))), r); } });
test("every example passes the check, and so does the one in the guide", () => { assert.equal(files.length, 8); for (const t of [...files.map(read), EXAMPLE]) { const r = parseRecipe(t), o = judge(r); assert.deepEqual(o.problems, [], r.name); assert.ok(rulesText(r).length > 1 && oddsLines(r, o).length > 1); } });
test("mistakes are explained, never crash", () => {
  for (const g of ["", "hello", "{", '{"dice":', null, undefined, 7, [], {}, { dice: [] }, { dice: "x" }, { dice: [null] }, { dice: [{}] }, { dice: Array(7).fill(die) }, { dice: [die], players: ["a"] }, { dice: [die], players: Array(5).fill("a") }]) bad(g);
  bad({ dice: [{ faces: [1, 2, 3, 4, 5] }] }, /exactly 6 faces.*has 5/); bad({ dice: [{ faces: [1, 2, 3, 4, 5, "elephant"] }] }, /too much text/); bad({ dice: [{ faces: [1, 2, 3, 4, 5, 6.5] }] }, /whole/); bad({ dice: [{ faces: [1, 2, 3, 4, 5, 100] }] }, /0 to 99/);
  bad({ dice: [{ ...die, color: "#ff0000" }, { ...die, name: "B", color: "#f00505" }] }, /same color/); bad({ dice: [die, die] }, /Two dice are called/); bad({ dice: [{ faces: [10, 1, 2, 3, 4, "io"] }] }, /looks like the number 10/); bad({ dice: [die], players: [{ name: "x", rolls: ["Blue"] }, "y"] }, /no die has that name/);
  bad({ dice: [die], play: "push" }, /needs "bust"/); bad({ dice: [die], play: "push", bust: 6, win: { ties: "again" } }, /best play/); bad({ dice: [die], win: { rounds: 3, first_to: 5 } }, /Nobody can win 5 rounds/); bad({ dice: [die], play: "pick" }, /at least as many dice/); bad({ dice: [die], points: { cow: 3 } }, /no face shows that/); bad({ dice: [die], claims: ["awesome"] }, /A claim should be/);
});
test("money, made-up odds and unchecked promises are refused", () => { bad({ dice: [die], line: "Bet all your money" }, /not for betting/); bad({ dice: [die], story: "You win 55% of the time." }, /Leave odds out/); bad({ dice: [die], story: "A perfectly fair duel." }, /claims/); assert.ok(parseRecipe({ dice: [die], story: "It is not fair at all, says the better baker." })); assert.ok(parseRecipe({ dice: [die], story: "A fair duel.", claims: ["fair"] })); });
test("hostile recipes get an explanation or a finite game", () => {
  let deep = {}; for (let i = 0; i < 4000; i++) deep = { a: deep }; const odd = [1e308, -1, NaN, Infinity, "9e9", true, null, {}, [], deep, "__proto__", "constructor", "<img src=x onerror=1>", "x".repeat(100000)];
  for (const v of odd) for (const g of [{ dice: [{ faces: [v, 1, 2, 3, 4, 5] }] }, { dice: [{ ...die, count: v }] }, { dice: [die], win: { rounds: v, first_to: v, ties: v } }, { dice: [die], points: { [String(v).slice(0, 99)]: 1 } }, { dice: [die], bonus: [v] }, { dice: [die], players: [v, v] }, { dice: [die], claims: [v] }, { dice: [{ name: "a" }, { name: "b" }, { name: "c" }], goal: v }, { dice: [die], play: v }, { goal: { find: "loop", from: v, to: v }, dice: [{ name: "a" }, { name: "b" }, { name: "c" }] }]) {
    try { judge(parseRecipe(g)); } catch (e) { assert.ok(e instanceof RecipeError, e.stack); } }
  bad({ dice: Array(100000).fill(die) }); bad({ dice: [die], bonus: Array(100000).fill({ when: "pair" }) }); bad("{".repeat(150000)); assert.equal({}.polluted, undefined);
});
test("the goals fill in the faces and are checked like a claim", () => {
  const loop = parseRecipe({ goal: "loop", play: "pick", dice: [{ name: "a" }, { name: "b" }, { name: "c" }] }); assert.ok(loop.claims.includes("loop")); assert.deepEqual(judge(loop).problems, []);
  const fair = parseRecipe({ goal: { find: "fair" }, dice: [{ name: "a" }, { name: "b" }], players: [{ name: "x", rolls: "a" }, { name: "y", rolls: "b" }] }); assert.deepEqual(judge(fair).odds.players.map((p) => p.exact), ["1/2", "1/2"]);
  bad({ goal: "loop", dice: [die, { name: "b" }, { name: "c" }] }, /leave "faces" out/); bad({ goal: "loop", dice: [{ name: "a" }, { name: "b" }] }, /3 to 6/); bad({ goal: { find: "loop", from: 1, to: 2 }, dice: [{ name: "a" }, { name: "b" }, { name: "c" }] }, /more numbers/);
});
test("the prompts carry the wish, the guide and the true odds", () => {
  assert.match(chatPrompt("a llama"), /a llama[^]*THE RECIPE[^]*sleeping dogs/); assert.match(changePrompt("add a hat", parseRecipe(EXAMPLE)), /add a hat[^]*sleeping dogs/); assert.match(fixPrompt(["not fair"], "{ broken", ["Ana wins 2 out of 3"]), /not fair[^]*TRUE ODDS[^]*2 out of 3[^]*\{ broken/); for (const w of [...PLAYS, ...SYMBOLS]) assert.ok(GUIDE.includes(w), w);
});
test("sentences are right for you and for others", () => { const f = { n: 1n, d: 2n }; assert.equal(winsText("You", f), "You win 1 out of 2 (50%)"); assert.equal(winsText("Ana", f), "Ana wins 1 out of 2 (50%)"); assert.equal(winsText("You", { n: 0n, d: 1n }), "You never win"); });
test("the printed rules can be read in only one way", () => {
  const rules = (f) => rulesText(parseRecipe(read(f))).join(" "); assert.match(rules("dishes.json"), /take away 5 more \(1 \+ 1 - 5 = -3\)/); assert.match(rules("ghosts.json"), /add 5 more \(5 \+ 3 \+ 5 = 13\)/); assert.match(rules("ghosts.json"), /5 rolls at most, with the first one/);
  assert.doesNotMatch(rules("afteryou.json"), /Tied/); assert.match(rules("dishes.json"), /Tied at the end/);
});
