// Reads what a chatbot wrote and turns it into a clean game, or a list of things to fix.
import { SYMBOLS } from "./faces.js";
import { findLoop, findFair, GOALS } from "./search.js";
export class RecipeError extends Error { constructor(problems) { super(problems.join("\n")); this.problems = problems; } }
export const PLAYS = ["pick", "roll", "reroll", "push"];
export const SCORES = ["sum", "highest", "lowest", "matches"];
export const SHOWS = ["pair", "three the same", "four the same", "all same", "all different", "run"];
export const COLORS = ["#d8412f", "#5b3fa0", "#0f8f7e", "#e08a00", "#c42d78", "#3f7d20"];
const COLOR = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

// Every whole { ... } in the text, newest first: a copied chat starts with the request, and the example in it is not the answer.
// Small ones are left out, because an AI may quote a piece of its recipe afterwards. An object that never ends means the answer was cut off.
function objects(text) {
  const all = []; let start = -1, depth = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
    if (depth && c === '"') quoted = true;
    else if (c === "{") { if (depth || /^\{\s*["\u201c\u201d]/.test(text.slice(i, i + 80))) { if (!depth++) start = i; } }
    else if (c === "}" && depth && !--depth) all.push(text.slice(start, i + 1));
  }
  const keys = (t) => { try { return Object.keys(JSON.parse(t)); } catch { return []; } }, most = all.reduce((a, t) => (t.length > a.length ? t : a), ""), like = keys(most);
  // An answer that was cut off hides the ones after it, so look for a later recipe that is whole.
  if (depth && like.length) for (let at = text.lastIndexOf("{"), tries = 0; at > start && tries < 400; at = text.lastIndexOf("{", at - 1), tries++) {
    for (let end = text.lastIndexOf("}"), k = 0; end > at && k < 6; end = text.lastIndexOf("}", end - 1), k++) { const t = text.slice(at, end + 1); if (keys(t).filter((k) => like.includes(k)).length > 2) return { whole: [t], cut: false }; }
  }
  return { whole: all.filter((t) => t.length > most.length * 0.3 || keys(t).filter((k) => like.includes(k)).length > 2).reverse(), cut: depth > 0 && all.length > 0 && text.length - start > 40 };
}
function readJson(input) {
  if (input && typeof input === "object") return input;
  const text = String(input ?? "");
  if (text.length > 200000) throw new RecipeError(["That is far too long to be a dice game."]);
  const { whole, cut } = objects(text), tries = [text, ...(cut ? [] : [...whole, ...[...text.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map((m) => m[1]).reverse(), text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)])];
  for (const t of tries) for (const fix of [(x) => x, (x) => x.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1")]) {
    try { const v = JSON.parse(fix(t.trim())); if (v && typeof v === "object") return v; } catch { /* try the next one */ }
  }
  throw new RecipeError([/\{\s*["\u201c\u201d]/.test(text) ? "The answer is cut off or has a typing mistake in it. Ask your AI to send the whole recipe again as one JSON code block." : "There is no dice game in this text. Copy your AI's whole answer, with the part between { and }."]);
}
const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, 2000).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, max) : "");
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
export const distance = (a, b) => Math.hypot(...[1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)));

export function parseRecipe(input) {
  const raw = readJson(input), problems = [], say = (p) => { if (problems.length < 12) problems.push(p); };
  const whole = (v, what, min, max, usual) => { if (v === undefined || v === null) return usual; const n = typeof v === "object" || typeof v === "boolean" || v === "" ? NaN : Number(v); if (!Number.isInteger(n) || n < min || n > max) { say(`${what} should be a whole number from ${min} to ${max}.`); return usual; } return n; };
  const one = (v, what, all, usual) => { if (v === undefined || v === null) return usual; const t = text(v, 30).toLowerCase(); if (all.includes(t)) return t; say(`${what} should be one of: ${all.join(", ")}.`); return usual; };
  const list = (v, what, most) => { if (v === undefined || v === null) return []; if (!Array.isArray(v)) { say(`${what} should be a list.`); return []; } if (v.length > most) say(`${what} can hold at most ${most}.`); return v.slice(0, most); };
  // A face is a whole number, the name of a symbol, or a short word.
  const face = (v, what) => {
    if (typeof v !== "string" && typeof v !== "number") { say(`${what}: every face should be a number, a symbol or a short word.`); return 0; }
    const t = text(v, 60); if (/^[-+]?\d+(\.\d+)?$/.test(t)) { const n = Number(t); if (Number.isInteger(n) && n >= 0 && n <= 99) return n; say(`${what}: ${t.slice(0, 12)} can't go on a face. Numbers should be whole, from 0 to 99.`); return 0; }
    const w = t.toLowerCase(); if (SYMBOLS.includes(w)) return w;
    if (!/^[\p{L}\p{M}\p{N}!?+& -]+$/u.test(w)) { say(`${what}: "${t.slice(0, 20)}" can't go on a face. Use a number, a word of up to 6 letters, or one of these symbols: ${SYMBOLS.join(", ")}.`); return 0; }
    if ([...w].length > 6) { say(`${what}: "${t.slice(0, 20)}" is too much text for a face. Use up to 6 letters, or one of these symbols: ${SYMBOLS.join(", ")}.`); return 0; }
    return w;
  };

  const r = { name: text(raw.name, 40) || "A game with odd dice", line: text(raw.line, 120), story: text(raw.story, 300), dice: [], players: [], play: one(raw.play, '"play"', PLAYS, "roll"), score: one(raw.score, '"score"', SCORES, "sum") };
  if (!Array.isArray(raw.dice) || !raw.dice.length) throw new RecipeError(['The recipe needs "dice", for example "dice": [{ "name": "Plum", "color": "#5b3fa0", "faces": [2, 2, 4, 4, 9, 9] }].']);

  // The dice. With a goal, the faces may be left out, and a search fills them in.
  const g = typeof raw.goal === "string" ? { find: raw.goal } : obj(raw.goal); let goal = null;
  if (raw.goal !== undefined && raw.goal !== null) {
    goal = one(g?.find, '"goal"', GOALS, null);
    if (goal && raw.dice.some((d) => obj(d)?.faces !== undefined)) { say('With a "goal", leave "faces" out of all the dice: oddroll finds the numbers. Or leave "goal" out and write the faces yourself.'); goal = null; }
  }
  list(raw.dice, '"dice"', 6).forEach((l, i) => {
    const d = obj(l); if (!d) { say(`Die ${i + 1} should look like { "name": "Plum", "color": "#5b3fa0", "faces": [2, 2, 4, 4, 9, 9] }.`); return; }
    const name = text(d.name, 12) || `Die ${i + 1}`, w = `"${name}"`; let color = COLORS[i]; if (d.color !== undefined) { if (COLOR(d.color)) color = d.color.toLowerCase(); else say(`${w}: "color" should look like "#5b3fa0".`); }
    if (r.dice.some((o) => same(o.name, name))) say(`Two dice are called ${w}. Give each its own name, or use "count" for dice that are exactly the same.`);
    let faces = [];
    if (!goal && !(raw.goal !== undefined && d.faces === undefined)) { if (!Array.isArray(d.faces) || d.faces.length !== 6) say(`${w} needs exactly 6 faces, for example "faces": [2, 2, 4, 4, 9, 9].${Array.isArray(d.faces) ? ` It has ${d.faces.length}.` : ""}`); else faces = d.faces.map((f) => face(f, w)); }
    r.dice.push({ name, color, faces, count: whole(d.count, `${w}: "count"`, 1, 5, 1) });
  });
  const total = r.dice.reduce((a, d) => a + d.count, 0); if (total > 6) say(`That is ${total} dice to cut out. Use at most 6, counting copies.`);
  if (goal && !problems.length) {
    const from = whole(g.from, '"goal": "from"', 0, 98, goal === "loop" ? 0 : 1), to = whole(g.to, '"goal": "to"', 1, 99, goal === "loop" ? 9 : r.dice.length * 6), n = r.dice.length;
    if (goal === "loop" && (n < 3 || r.dice.some((d) => d.count > 1))) say('The goal "loop" needs 3 to 6 different dice, each with a count of 1.');
    else if (goal === "fair" && (n < 2 || n > 4 || r.dice.some((d) => d.count > 1))) say('The goal "fair" needs 2 to 4 different dice, each with a count of 1.');
    else if (goal === "fair" && to - from + 1 < n * 6) say(`The goal "fair" puts a different number on every face, so ${n} dice need ${n * 6} numbers. Make "to" at least ${from + n * 6 - 1}.`);
    else if (goal === "loop" && to - from < 3) say('The goal "loop" needs more numbers to choose from. Make "to" at least 4 higher than "from".');
    else if (!problems.length) { const found = goal === "loop" ? findLoop(n, from, to, r.name) : findFair(n, from, to, r.name); if (found) found.forEach((f, i) => { r.dice[i].faces = f; }); else say(`No dice were found for the goal "${goal}" with numbers from ${from} to ${to}. Allow more numbers.`); }
  }
  for (let i = 0; i < r.dice.length; i++) for (let j = 0; j < i; j++) if (distance(r.dice[i].color, r.dice[j].color) < 60) say(`"${r.dice[j].name}" and "${r.dice[i].name}" have almost the same color. Make them easy to tell apart.`);
  const shown = new Set(r.dice.flatMap((d) => d.faces)), known = (t) => [...shown].find((f) => String(f) === String(t).toLowerCase());
  for (const f of shown) if (typeof f === "string" && shown.has(Number(f.replaceAll("o", "0").replaceAll(/[il]/g, "1")))) say(`The word "${f.toUpperCase()}" looks like the number ${Number(f.replaceAll("o", "0").replaceAll(/[il]/g, "1"))}, which is also on a face. Use something else.`);

  // The players, and which dice each one rolls.
  const everything = r.dice.map((d) => d.name);
  list(raw.players ?? ["You", "Me"], '"players"', 4).forEach((l, i) => {
    const o = obj(l), name = text(o ? o.name : l, 14) || `Player ${i + 1}`; if (r.players.some((p) => same(p.name, name))) say(`Two players are called "${name}".`);
    if (same(name, "nobody") || same(name, "again")) say(`A player can't be called "${name}", because the rules use that word.`);
    let rolls = everything; if (o && o.rolls !== undefined && r.play !== "pick") { rolls = list(typeof o.rolls === "string" ? [o.rolls] : o.rolls, `"${name}": "rolls"`, 6).map((v) => { const t = text(v, 12), d = everything.find((e) => same(e, t)); if (!d) say(`"${name}" rolls "${t}", but no die has that name.`); return d; }).filter(Boolean); rolls = [...new Set(rolls)]; if (!rolls.length) say(`"${name}" needs at least one die in "rolls".`); }
    r.players.push({ name, rolls });
  });
  if (r.players.length < 2) say('"players" needs 2 to 4 names.');
  if (r.play === "pick" && r.dice.length < Math.max(2, r.players.length)) say("Everyone picks a different die, so there should be at least as many dice as players.");
  if ((r.play === "reroll" || r.play === "push") && r.players.length > 2) say(`A game with "play": "${r.play}" is for exactly 2 players or teams, so that the best play can be worked out.`);
  if (r.play !== "pick" && r.play !== "push") for (const d of r.dice) if (r.players.length > 1 && !r.players.some((p) => p.rolls.includes(d.name))) say(`Nobody ever rolls "${d.name}". Give it to a player, or leave it out.`);

  // Scoring.
  const points = []; if (raw.points !== undefined && raw.points !== null) { const o = obj(raw.points); if (!o) say('"points" should look like { "star": 3, "ghost": 0 }.'); else for (const [k, v] of Object.entries(o).slice(0, 40)) { const f = known(text(k, 20)); if (f === undefined) say(`"points" has "${text(k, 20)}", but no face shows that.`); else if (typeof f === "number") say(`"points" is only for symbols and words. The number ${f} always counts as ${f}.`); else points.push([f, whole(v, `"points" for "${f}"`, -20, 50, 0)]); } }
  r.points = Object.fromEntries(points);
  r.bonus = list(raw.bonus, '"bonus"', 6).map((l) => {
    const o = obj(l); if (!o || (o.when === undefined) === (o.show === undefined)) { say(`Each bonus should look like { "when": "pair", "points": 5 } or { "show": ["star", "star"], "points": 5 }. "when" is one of: ${SHOWS.join(", ")}.`); return null; }
    const p = whole(o.points, 'The "points" of a bonus', -50, 50, 1); if (o.when !== undefined) return { when: one(o.when, '"when"', SHOWS, "pair"), points: p };
    const show = list(o.show, '"show"', 6).map((f) => { const k = known(text(f, 20)); if (k === undefined) say(`A bonus needs "${text(f, 20)}", but no face shows that.`); return k; }).filter((f) => f !== undefined); if (!show.length) say('"show" needs at least one face.'); return { show, points: p };
  }).filter(Boolean);
  if (r.play === "roll") r.throws = whole(raw.throws, '"throws"', 1, 3, 1); else if (r.play === "pick") r.throws = whole(raw.throws, '"throws"', 1, 3, 1);
  if (r.play === "reroll") r.rerolls = whole(raw.rerolls, '"rerolls"', 1, 2, 1);
  if (r.play === "push") {
    r.max_rolls = whole(raw.max_rolls, '"max_rolls"', 2, 10, 6);
    r.bust = [...new Set(list(typeof raw.bust === "string" || typeof raw.bust === "number" ? [raw.bust] : raw.bust, '"bust"', 6).map((f) => { const k = known(text(f, 20)); if (k === undefined) say(`"bust" names "${text(f, 20)}", but no face shows that.`); return k; }).filter((f) => f !== undefined))];
    if (!r.bust.length && !problems.length) say('A "push" game needs "bust": the face that ends a turn and loses its points, for example "bust": "ghost".');
  }

  // Winning.
  const w = raw.win === undefined || raw.win === null ? {} : obj(raw.win); if (!w) say('"win" should look like { "by": "rounds", "rounds": 5, "first_to": 3, "ties": "again" }.');
  const by = one(w?.by, '"win": "by"', ["rounds", "points"], "rounds"), rounds = whole(w?.rounds, '"win": "rounds"', 1, 20, 1), first = whole(w?.first_to, '"win": "first_to"', 1, 200, null), choice = r.play === "reroll" || r.play === "push";
  const tie = text(w?.ties, 14) || (choice ? "nobody" : "again"), who = r.players.find((p) => same(p.name, tie));
  if (!who && !["again", "nobody"].includes(tie.toLowerCase())) say(`"win": "ties" should be "again", "nobody" or a player's name.`);
  if (choice && same(tie, "again")) say(`In a "${r.play}" game "ties" should be "nobody" or a player's name, so that the best play can be worked out.`);
  if (by === "rounds" && first !== null && first > rounds) say(`Nobody can win ${first} rounds when only ${rounds} are played. Change "rounds" or "first_to".`);
  r.win = { by, rounds, ...(first !== null && { first_to: first }), ties: who ? who.name : tie.toLowerCase() };

  // What the recipe says about itself. The report compares it with the real odds.
  const player = (v) => r.players.find((p) => same(p.name, text(v, 14)))?.name, die = (v) => r.dice.find((d) => same(d.name, text(v, 12)))?.name;
  r.claims = list(raw.claims, '"claims"', 8).map((c) => {
    if (typeof c === "string") { const t = text(c, 30).toLowerCase(); if (["fair", "nearly fair", "loop", "rigged"].includes(t)) return t; } const o = obj(c);
    if (o && o.favors !== undefined && player(o.favors)) return { favors: player(o.favors) };
    if (o && Array.isArray(o.beats) && o.beats.length === 2 && o.beats.every(die)) return { beats: o.beats.map(die) };
    if (o && Array.isArray(o.chance) && player(o.chance[0]) && /^\d{1,6}\/[1-9]\d{0,5}$/.test(text(o.chance[1], 20))) return { chance: [player(o.chance[0]), text(o.chance[1], 20)] };
    say(`A claim should be "fair", "nearly fair", "loop", "rigged", { "favors": "a player" }, { "beats": ["a die", "a die"] } or { "chance": ["a player", "7/12"] }.`); return null;
  }).filter(Boolean);
  if (goal && !r.claims.includes(goal) && !(goal === "fair" && r.play === "pick")) r.claims.push(goal);
  const words = [r.name, r.line, r.story, ...r.players.map((p) => p.name), ...r.dice.map((d) => d.name)].join(" ");
  if (/\b(bets?|betting|wagers?|casino|jackpot|gambl\w*|cash|money|dollars?|euros?|poker)\b|[$€£]/i.test(words)) say("oddroll is for fun, not for betting. Play for beans, points or dares, and leave money out of the words.");
  if (/\d\s*%|\bpercent\b|\d+\s*(in|out of)\s*\d+|\d+\s*\/\s*\d+/.test(`${r.line} ${r.story}`)) say('Leave odds out of "line" and "story". oddroll works them out and prints the true ones.');
  if (/\b(fair|equal chances?|even chances?)\b/i.test(`${r.line} ${r.story}`) && !/\b(un|not |isn.t |never |n.t )fair/i.test(`${r.line} ${r.story}`) && !r.claims.some((c) => c === "fair" || c === "nearly fair")) say('The words say the game is fair. Add "claims": ["fair"] so that this gets checked, or change the words.');
  if (problems.length) throw new RecipeError(problems);
  return r;
}
