// Making your own dice by hand: one die for you, one for the cat. Every change gives a new recipe that is read and
// counted by the same code as a recipe from an AI, so the odds on the workbench are the true ones.
import { distance, parseRecipe } from "./recipe.js";
import { judge } from "./report.js";
import { SYMBOLS } from "./faces.js";
import { duels, toNumber, worth } from "./engine.js";

export const PAINTS = [["Tomato", "#d8412f"], ["Plum", "#5b3fa0"], ["Teal", "#0b8576"], ["Mustard", "#c97a00"], ["Berry", "#b8246d"], ["Moss", "#3f7d20"], ["Ink", "#28407a"], ["Cocoa", "#7a4a2b"]];
const paintName = (color) => PAINTS.find((p) => p[1] === color)?.[0], painted = (name) => PAINTS.some((p) => p[0] === name), copy = (r) => JSON.parse(JSON.stringify(r)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const LINE = "Made by hand, checked by a cat.";
export function plainDice() {
  const dice = PAINTS.slice(0, 2).map(([name, color]) => ({ name, color, faces: [1, 2, 3, 4, 5, 6] }));
  return tidy({ name: "", line: LINE, dice, players: ["You", "The cat"].map((name, i) => ({ name, rolls: [dice[i].name] })), play: "roll", score: "sum", points: {}, win: { by: "rounds", rounds: 5, first_to: 3, ties: "again" } });
}
// Two players with one die each: that is what fits on the workbench.
export const canEdit = (r) => r.play === "roll" && r.dice.length === 2 && r.players.length === 2 && r.dice.every((d) => d.count === 1) && r.players.every((p, i) => p.rolls.length === 1 && p.rolls[0] === r.dice[i].name);

// Keeps the recipe honest after a change: no points for pictures that are gone, no old promises, and names that fit.
function tidy(r) {
  const on = new Set(r.dice.flatMap((d) => d.faces)); r.points = Object.fromEntries(Object.entries(r.points ?? {}).filter(([k]) => on.has(k)));
  if (r.claims?.length && /fair|equal|even/i.test(`${r.line} ${r.story}`)) { r.line = LINE; r.story = ""; } delete r.claims; // the old words may no longer be true
  if (r.bonus) r.bonus = r.bonus.filter((b) => !b.show || b.show.every((f) => on.has(f)));
  if (r.players[1].name === "The cat") r.name = `${r.dice[0].name} against ${r.dice[1].name}`; return r;
}
export function setFace(old, die, i, face) {
  const r = copy(old), was = worth(r, r.dice[die].faces[i]); r.dice[die].faces[i] = face;
  if (typeof face === "string" && r.points[face] === undefined) r.points[face] = clamp(was, -20, 50); // a new picture counts what was there before, so only the look changes
  return tidy(r);
}
// A number goes up or down by itself. A picture keeps its look, and all of its kind change what they are worth.
export function nudge(old, die, i, by) {
  const f = old.dice[die].faces[i]; if (typeof f === "number") return setFace(old, die, i, clamp(f + by, 0, 99));
  const r = copy(old); r.points[f] = clamp(worth(r, f) + by, -20, 50); return tidy(r);
}
export function setColor(old, die, color) {
  const r = copy(old), d = r.dice[die], o = r.dice[1 - die], old1 = d.color, near = (a, b) => distance(a, b) < 60; if (d.color === color) return r;
  const dress = (x, c, name) => { x.color = c; if (painted(x.name) && name) x.name = name; };
  if (near(o.color, color)) { const c = near(old1, color) ? PAINTS.find((p) => !near(p[1], color))[1] : old1; dress(o, c, paintName(c)); } dress(d, color, paintName(color)); // the same paint twice: the dice swap
  if (o.name === d.name) o.name = d.name === "Plum" ? "Tomato" : "Plum";
  r.players.forEach((p, i) => { p.rolls = [r.dice[i].name]; }); return tidy(r);
}
export function surprise(rnd = Math.random) {
  const some = (n) => Math.floor(rnd() * n); let r = plainDice();
  for (let tries = 0; tries < 50; tries++) {
    r = plainDice(); const a = some(PAINTS.length); r = setColor(r, 0, PAINTS[a][1]); r = setColor(r, 1, PAINTS[(a + 1 + some(PAINTS.length - 1)) % PAINTS.length][1]);
    for (const d of [0, 1]) { const pic = SYMBOLS[some(SYMBOLS.length)], many = 1 + some(3), low = some(4), high = 4 + some(6); for (let i = 0; i < 6; i++) r = setFace(r, d, i, i < many ? pic : some(2) ? low : high); r.points[pic] = 1 + some(12); }
    const l = look(r); if (l.p !== null && l.p > 0.2 && l.p < 0.8) return r;
  } return r;
}

// What the cat thinks of a pair of dice. p is your chance to win a game, or null when nobody ever can.
const MOODS = [
  [(p) => p === null, "tie", "sorry", "Every throw is a tie. We'd be here forever. Change a face."],
  [(p) => p === 1, "sure", "shock", "I can never win? Never? Do go on. I'm taking notes.", "", "You win. I'm astonished. Truly."],
  [(p) => p > 0.9, "huge", "shock", "Excuse me? I'm only here for decoration?", "I won! With these dice! Frame this moment.", "You win. What a surprise. For nobody."],
  [(p) => p > 0.65, "big", "sorry", "That leans your way. I noticed. Cats notice.", "I win anyway. How embarrassing for you.", "You win. The dice did most of the work."],
  [(p) => p > 0.55, "some", "calm", "A little kind to yourself. I'd do the same.", "I win. Your little trick didn't work.", "You win. By a whisker you gave yourself."],
  [(p) => p === 0.5, "fair", "calm", "Perfectly fair. How noble. How dull.", "I win, and it was a fair fight.", "You win, fair and square. Annoying."],
  [(p) => p >= 0.45, "near", "calm", "Nearly fair. Suspiciously nearly.", "I win. It was very nearly fair, too.", "You win. That was close to a fair fight."],
  [(p) => p >= 0.35, "gift", "happy", "A small gift for me? You shouldn't have.", "I win. Thank you for the head start.", "You win? But I had the better die."],
  [(p) => p >= 0.1, "treat", "happy", "Oh, I like my die. I like it very much.", "I win. Well, you built it that way.", "You win?! With that die? Respect."],
  [(p) => p > 0, "feast", "happy", "You did this to yourself. I'm delighted.", "I win. You made this very easy.", "Impossible. I'd like to see that die."],
  [() => true, "never", "happy", "You can never win. Are you feeling all right?", "I win. As I always will. Purr."],
];
export function opinion(p) { const [, key, mood, says, iWin, youWin] = MOODS.find((m) => m[0](p)); return { key, mood, says, iWin, youWin }; }

export const RIGGED = "rigged";
// The finished recipe with everything worth knowing about it. One-sided dice are allowed here, but the recipe has to say so.
export function look(draft) {
  let r = parseRecipe(tidy(copy(draft))), rep = judge(r); const chance = rep.solved?.win ? rep.solved.win.map(toNumber) : null;
  if (chance && Math.min(...chance) < 0.1) { r = parseRecipe({ ...r, claims: [RIGGED] }); rep = judge(r); }
  const { win, lose, tie, of } = duels(r)[0][1]; return { recipe: r, rep, p: chance && chance[0], once: { you: Number(win), cat: Number(lose), tie: Number(tie), of: Number(of) }, ...opinion(chance && chance[0]) };
}
