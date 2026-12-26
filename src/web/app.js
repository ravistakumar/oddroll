import { parseRecipe, RecipeError } from "../core/recipe.js";
import { busts, handScore, playOut, roll, table as newTable, toNumber } from "../core/engine.js";
import { does, judge, oddsLines, percent } from "../core/report.js";
import { chatPrompt, changePrompt, fixPrompt } from "../core/prompt.js";
import { makeTable } from "./view.js";
import { canEdit, LINE, look, nudge, opinion, PAINTS, plainDice, setColor, setFace, surprise } from "../core/bench.js";
import { CELLS } from "../core/net.js";
import { faceArt, INK, PAPER, svgFace, SYMBOLS } from "../core/faces.js";
import { bean as beanIcon, COLORS, drawing, el, facts, icon, sheets } from "./show.js";
import { wake, mute, isMuted, knock, bean, win, lose, bust, snip } from "./sound.js";
import { send, shelfOf, chatTrip } from "./trip.js";
import { EXAMPLES } from "./examples.js";

const $ = (id) => document.getElementById(id), online = location.protocol.startsWith("http"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const view = makeTable($("table"), { sound: knock }), small = () => innerWidth <= 820;
let game = null, problems = [], failed = null, link = "", run = 0, spots = [], losses = 0, shown = false, racing = 0, bench = null;
const mine = shelfOf("oddroll"), chatter = () => typeof failed === "string" && !/\{\s*["\u201c\u201d]/.test(failed); // ordinary chat text, not a recipe

function toast(message) { $("toast").textContent = message; $("toast").classList.add("on"); clearTimeout(toast.timer); toast.timer = setTimeout(() => $("toast").classList.remove("on"), 3200); }
function trouble(title, list, { fixable = true } = {}) {
  problems = list; $("fix").hidden = !fixable; $("fix").textContent = chatter() ? "Copy my request again" : "Copy a fix request for my AI"; $("trouble").hidden = !list.length; $("checked").hidden = !!list.length; $("trouble").querySelector("h3").textContent = title;
  $("trouble").querySelector("ul").replaceChildren(...list.map((p) => el("li", { textContent: p })));
}

// --- The host, the score cards and the buttons ---
function say(text, mood = "calm") { $("say").firstElementChild.textContent = text; $("host").dataset.mood = mood; }
addEventListener("pointermove", (e) => { const b = $("host").getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, l = Math.hypot(x, y) || 1, k = Math.min(1, l / 200); $("pupils").setAttribute("transform", `translate(${((x / l) * 6 * k).toFixed(1)} ${((y / l) * 7 * k).toFixed(1)})`); });
const columns = (n) => (n === 1 ? [0.5] : n === 2 ? (small() ? [0.26, 0.74] : [0.3, 0.7]) : Array.from({ length: n }, (_, i) => (i + 0.5) / n));
function cards(t = null, scores = [], fresh = -1, picks = game.picks) {
  if (!t) { $("cards").replaceChildren(); return; } const { r } = game, slots = r.win.by === "rounds" ? r.win.first_to ?? r.win.rounds : 0;
  $("cards").replaceChildren(...r.players.map((p, i) => { const c = el("div", { className: `card${r.players.length > 2 ? " slim" : ""}` }, el("strong", {}, p.name, ...(i === 0 && !/^you$/i.test(p.name) ? [el("small", { textContent: " you" })] : []))), b = el("div", { className: "beans" });
    c.style.cssText = `left:${columns(r.players.length)[i] * 100}%;bottom:${small() ? 126 : 86}px;--c:${picks ? r.dice[picks[i]].color : canEdit(r) ? r.dice[i].color : COLORS[i]}`;
    if (scores[i] !== undefined) c.append(el("em", { textContent: scores[i] }));
    if (slots && slots <= 5) for (let k = 0; k < slots; k++) { const s = beanIcon(); s.classList.add(...(k >= t.totals[i] ? ["off"] : k === t.totals[i] - 1 && fresh === i ? ["new"] : [])); b.append(s); } else { const s = beanIcon(); b.append(s, String(t.totals[i])); if (r.win.first_to) b.append(el("small", { textContent: `of ${r.win.first_to}` })); }
    b.setAttribute("aria-label", `${t.totals[i]} ${r.win.by === "rounds" ? "rounds won" : "points"}`); c.append(b); return c; }));
}
class Stop extends Error {}
const live = (id) => { if (id !== run) throw new Stop(); }, pause = async (ms, id) => { await new Promise((r) => setTimeout(r, calm ? ms * 0.7 : ms)); live(id); };
const ask = (list) => new Promise((done) => { $("moves").replaceChildren(...list.map(([key, text, main]) => el("button", { textContent: text, className: main ? "main" : "", onclick: () => { wake(); if (key !== "hint") quiet(); done(key); } }))); });
function quiet() { $("moves").replaceChildren(); spots = []; $("spots").replaceChildren(); }
// Real buttons on top of the drawn dice, so that they work with a keyboard and a screen reader.
function touch(list) { spots = list; $("spots").replaceChildren(...list.map((s) => { const b = el("button", { onclick: () => { wake(); s.press(); } }, el("span", { textContent: s.label })); if (s.toggle) { b.className = "toggle"; b.setAttribute("aria-pressed", "false"); } b.setAttribute("aria-label", s.title ?? s.label); s.b = b; b.onmouseenter = b.onfocus = () => { if (s.toggle || calm) return; for (const d of s.dice) if (!d.act) view.hop(d, d.p, { high: 0.35, long: 0.32 }); }; return b; })); layoutSpots(); }
function layoutSpots() { for (const s of spots) { const u = view.unit * (s.dice[0].scale ?? 1), xs = s.dice.map((d) => view.at([d.home[0], d.home[1], 0.5 * d.scale])), x0 = Math.min(...xs.map((p) => p[0])) - u * 0.66, x1 = Math.max(...xs.map((p) => p[0])) + u * 0.66, y0 = Math.min(...xs.map((p) => p[1])) - u * 0.75, y1 = Math.max(...xs.map((p) => p[1])) + u * 0.74; s.b.style.cssText = `left:${x0}px;top:${y0}px;width:${x1 - x0}px;height:${y1 - y0}px`; } }

// --- Where things lie on the table, in die widths ---
function layout() {
  const h = $("table").clientHeight, edge = small() ? (bench ? 8 + 104 * 0.86 - 9 : 56 + 116 * 0.86 - 10) : 22 + 176 * 0.86 - 14, low = small() ? 215 : 172, units = small() ? [6.3, 5.4] : [12.5, 4.6];
  view.size([units[0], units[1], ((h - low - edge) * 0.55) / (h - edge)], edge);
}
const across = () => $("table").clientWidth / view.unit;
function grid(n, cx, wide, gap = 1.75) { const per = Math.max(1, Math.min(n, Math.floor((wide + 0.35) / gap))), rows = Math.ceil(n / per); return Array.from({ length: n }, (_, i) => { const row = Math.floor(i / per), inRow = Math.min(per, n - row * per); return [cx + ((i % per) - (inRow - 1) / 2) * gap, (rows - 1) * 0.75 - row * 1.5]; }); }
const settle = (d, [x, y]) => { d.home = [x, y]; return d.home; };

async function throwAll(dice, faces, id) { await Promise.all(dice.map((d, i) => view.throw(d, faces[i], d.home, { wait: calm ? 0 : i * 0.07, calm }))); live(id); }
const index = (d, face) => { const l = d.def.faces.flatMap((f, i) => (f === face ? [i] : [])); return l[Math.floor(Math.random() * l.length)]; };
const rollFaces = (dice) => dice.map((d) => Math.floor(Math.random() * 6));

// --- Playing ---
const you = () => game.r.players[0].name, isYou = (i) => i === 0, talks = () => game.r.players.length === 2, I = (i) => (talks() && i === 1 ? "I" : isYou(i) ? "You" : game.r.players[i].name);
function start() { const id = ++run; quiet(); game.picks = null; cards(); playing(id).catch((e) => { if (!(e instanceof Stop)) { console.error(e); say("Something went wrong here. Try another game.", "sorry"); } }); }
async function playing(id) {
  const { r } = game; if (!game.rep.odds) { lineUp(); say("This game needs a fix first.", "sorry"); return; }
  if (r.play === "pick") await pickGame(id); else if (r.play === "roll") await rollGame(id); else await turnGame(id);
}
// All the dice of the game, as big as the table allows.
function spread(n, room = [view.edge + 24, $("table").clientHeight - 96]) { const wide = across() - 0.5, tall = (room[1] - room[0]) / view.unit; let best = null; for (let per = 1; per <= n; per++) { const rows = Math.ceil(n / per), s = Math.min(1.5, wide / (per * 1.5), tall / (rows * 1.85)); if (!best || s > best.s + 0.01) best = { per, rows, s }; } const { per, rows, s } = best, mid = view.up((room[0] + room[1]) / 2 + view.unit * s * 0.12); return { s, at: Array.from({ length: n }, (_, i) => { const row = Math.floor(i / per), inRow = Math.min(per, n - row * per); return [((i % per) - (inRow - 1) / 2) * Math.min(1.9 * s, wide / per), mid + ((rows - 1) / 2 - row) * 2.15 * s]; }) }; }
function lineUp() { const l = game.r.dice.flatMap((def) => Array.from({ length: def.count }, () => view.make(def, [0, 0]))), { s, at } = spread(l.length); l.forEach((d, i) => { settle(d, at[i]); d.scale = s; d.p = [...d.home, 0.5 * s]; d.alpha = calm ? 1 : 0; }); view.set(l); return l; }
const behind = () => view.up(view.edge) - 0.75; // the far side of the table, where unused dice wait
async function opening(l, id) { await throwAll(l, rollFaces(l), id); }

// New dice arrive as flat paper and fold themselves up. Says whether that happened.
async function entrance(l, id) {
  if (!game.fresh) return false; game.fresh = false; say(game.byHand ? "You made these? Let me look." : "New dice! Stand back, they fold themselves.", "happy"); if (calm) return false; const { scale } = l[0], big = spread(l.length, [view.edge + 24, $("table").clientHeight - ($("cards").children.length ? (small() ? 215 : 172) : 96)]);
  l.forEach((d, i) => { d.p = [...big.at[i], 0]; view.unfolded(d, big.s * 0.5); }); await pause(700, id); await Promise.all(l.map((d, i) => view.foldUp(d, { scale: big.s, long: 1.4, wait: i * 0.25 }))); live(id); await pause(450, id); // as big as the table allows, then each to its own place
  await Promise.all(l.map((d, i) => view.hop(d, d.home, { scale, high: 0.9, long: 0.55, wait: i * 0.1 }))); live(id); return true;
}

async function pickGame(id) {
  const { r, solved } = game, l = lineUp(), groups = r.dice.map((def) => l.filter((d) => d.def === def)); let first = !game.met; game.met = true; const folded = await entrance(l, id);
  say(first ? "Pick a die. Any die you like." : losses ? "Another one? Please. Any die you like." : "Pick a die. I'll take what's left."); if (!folded) await opening(l, id);
  const mine = await new Promise((done) => { if (folded) setTimeout(() => { if (id !== run || !spots.length || !$("truth").hidden || $("spots").contains(document.activeElement)) return; quiet(); say("Shy? I'll pick one for you.", "happy"); setTimeout(() => done(Math.floor(Math.random() * r.dice.length)), 1700); }, 9000); // a new game never waits for ever
    touch(r.dice.map((d, i) => ({ dice: groups[i], label: d.name, title: `Take ${d.name}: ${d.faces.join(", ")}`, press: () => { quiet(); done(i); } }))); }); live(id); wake();
  const picks = [mine]; while (picks.length < r.players.length) picks.push(solved.answer(picks)); game.picks = picks;
  const cols = columns(r.players.length).map((c) => (c - 0.5) * across()), left = r.dice.map((_, i) => i).filter((i) => !picks.includes(i)), move = []; const t = newTable(r, picks);
  left.forEach((i, k) => groups[i].forEach((d) => { d.back = true; move.push(view.hop(d, settle(d, [(k - (left.length - 1) / 2) * 0.9 + (small() ? 1 : 0), behind()]), { scale: 0.5, calm })); }));
  const seat = (who) => { const g = groups[picks[who]], at = grid(g.length, cols[who], across() / r.players.length - 0.3); return g.map((d, i) => view.hop(d, settle(d, at[i]), { scale: 1, wait: who * 0.55, turn: Math.PI * 2, calm })); };
  move.push(...picks.flatMap((_, i) => seat(i))); say(talks() ? `${r.dice[picks[0]].name}? Lovely choice. I'll take ${r.dice[picks[1]].name}, thank you.` : `${r.dice[picks[0]].name} for you. The others take ${picks.slice(1).map((p) => r.dice[p].name).join(" and ")}.`, "happy"); cards(t); await Promise.all(move); await pause(850, id);
  await rounds(id, t, picks.map((p) => groups[p])); await ending(id, t);
}

async function rollGame(id) {
  const { r } = game, t = newTable(r), all = t.dice.map((l) => l.map((def) => view.make(def, [0, 0]))), n = all.length, tight = Math.max(...all.map((l) => l.length)) > 2 && small(), cols = columns(n).map((c) => (c - 0.5) * across());
  const scale = Math.min(canEdit(r) ? 1.35 : 1, (across() / n - 0.2) / (Math.min(2, Math.max(...all.map((l) => l.length))) * 1.35)) * (tight ? 0.8 : 1);
  all.forEach((l, i) => grid(l.length, cols[i], Math.max(1.5, across() / n - 0.3), 1.6 * scale).forEach((p, k) => { const d = l[k]; settle(d, p); d.scale = scale; d.p = [...p, 0.5 * scale]; d.alpha = calm ? 1 : 0; })); view.set(all.flat()); cards(t);
  const auto = game.fresh, folded = await entrance(all.flat(), id); if (game.cat) say(game.cat.says, game.cat.mood); else say(game.word || r.line || `${r.name}. Shall we?`);
  if (folded) await pause(2100, id); else await opening(all.flat(), id); await rounds(id, t, all, !auto); await ending(id, t);
}

// Rounds without decisions. In a pick game they follow each other; otherwise you press Roll.
async function rounds(id, t, sets, press = false) {
  const { r } = game;
  while (t.winner === null) {
    if (!press && t.played) say(["And again.", "Once more."][t.played % 2]);
    if (press) { await ask([["roll", t.played ? "Next round" : "Roll", true]]); live(id); if (t.played) say("Rolling."); } cards(t);
    const scores = r.players.map(() => 0);
    for (let k = 0; k < r.throws; k++) { if (r.throws > 1) say(`Throw ${k + 1} of ${r.throws}.`); const faces = sets.map(rollFaces); await throwAll(sets.flat(), faces.flat(), id); sets.forEach((l, i) => { scores[i] += handScore(r, l.map((d, j) => d.def.faces[faces[i][j]])); }); cards(t, scores); if (r.throws > 1) await pause(500, id); }
    result(t, scores); await pause(press ? 250 : 1250, id);
  }
}
function result(t, scores) {
  const { r } = game, w = t.end(scores), top = [...scores].sort((a, b) => b - a), again = r.win.ties === "again"; t.restarted &&= (say("All square at the end, so we play again."), false);
  cards(t, scores, w); if (r.win.by === "points") { bean(1); if (t.winner === null) { const high = Math.max(...t.totals), up = t.totals.flatMap((x, i) => (x === high ? [i] : [])); say(up.length > 1 ? `It's level at the top, with ${high} each.` : `${isYou(up[0]) ? "You are" : talks() ? "I am" : `${r.players[up[0]].name} is`} ahead with ${high}.`); } return; }
  if (w < 0) say(`${top[0]} each. ${again ? "We roll again." : "Nobody gets a bean."}`); else { bean(t.totals[w]); const beat = top[1] === top[0] ? `${top[0]} each, and ties go to ${r.players[w].name}` : `${top[0]} beats ${top[1]}`; say(`${beat}. ${isYou(w) ? "Your bean." : talks() ? "My bean." : `A bean for ${r.players[w].name}.`}`, isYou(w) || !talks() ? "calm" : "happy"); }
}
async function ending(id, t) {
  const { r, rep } = game, w = t.winner; await pause(500, id);
  if (w === 0) win(); else lose(); if (w > 0) losses++;
  const last = w < 0 ? "Nobody wins. How civilised." : isYou(w) ? (rep.loop ? "You won! That doesn't happen often. Try once more?" : "You won! Well played.") : talks() ? (rep.loop ? ["I win. So sorry. Perhaps another die?", "I win again. Dear me. What a coincidence.", "And again! You must be wondering by now."][Math.min(2, losses - 1)] : "I win. So sorry.") : `${does(r.players[w].name, "win")}!`;
  if (game.cat && w >= 0) say(w ? game.cat.iWin : game.cat.youWin, w ? "happy" : ["treat", "feast"].includes(game.cat.key) ? "shock" : "sorry"); else say(last, w === 0 ? "sorry" : "happy"); if (rep.loop && losses >= 2 && !shown && w > 0) { await pause(1500, id); say("All right. I'll show you my secret.", "happy"); await pause(900, id); truth(true); }
  await ask([["again", r.play === "pick" ? "Pick again" : "Play again", true]]); live(id); start();
}

// Games with decisions: you go first in the first round, then you take turns.
async function turnGame(id) {
  const { r } = game, t = newTable(r); let line = game.word || r.line || `${r.name}. Shall we?`; if (game.fresh) { await entrance(bring(0), id); game.auto = true; } cards(t);
  while (t.winner === null) {
    const scores = []; let other;
    for (const who of t.order()) { const s = r.play === "push" ? await pushTurn(id, t, who, other, line) : await rerollTurn(id, t, who, other, line); line = ""; other ??= s; scores[who] = s; cards(t, scores); await pause(700, id); }
    result(t, scores); await pause(1300, id);
  }
  await ending(id, t);
}
function bring(who) { const defs = newTable(game.r).dice[who], l = defs.map((def) => view.make(def, [0, 0])), { s, at } = spread(l.length, [view.edge + 12, $("table").clientHeight - (small() ? 215 : 172)]); l.forEach((d, i) => { settle(d, at[i]); d.scale = s; d.p = [...d.home, 0.5 * s]; d.alpha = calm ? 1 : 0; }); view.set(l); return l; }
const hands = (l, faces) => l.map((d, i) => d.def.faces[faces[i]]), chance = (p) => `${Math.round(p * 100)} out of 100`;
async function pushTurn(id, t, who, other, line) {
  const { r, solved } = game, l = bring(who), human = isYou(who); let pot = 0, k = 0;
  if (human) { say(line || (other !== undefined ? `${other} to beat. Your turn.` : "You start this round.")); await opening(l, id); if (game.auto) { game.auto = false; await pause(900, id); } else { await ask([["roll", "Roll", true]]); live(id); } } else { say(other !== undefined ? `${other} to beat. My turn.` : "I start this round."); await opening(l, id); await pause(700, id); }
  for (;;) {
    const f = rollFaces(l); await throwAll(l, f, id); const h = hands(l, f); k++;
    if (busts(r, h)) { bust(); say(human ? `Oh no. You lose ${pot ? `all ${pot}` : "the turn"}.` : `Oh dear. There goes my ${pot || "turn"}.`, human ? "happy" : "sorry"); await pause(900, id); return 0; }
    const got = handScore(r, h); pot += got; const sc = []; sc[who] = pot; if (other !== undefined) sc[1 - who] = other; cards(t, sc); bean(Math.min(8, pot / 3));
    if (k === r.max_rolls) { say(`${pot}, and no rolls left.`); await pause(700, id); return pot; }
    const m = solved.push(who, t.totals, t.left, other, pot, k);
    if (human) { say(`${k > 1 ? `Plus ${got} makes ${pot}` : `${pot} so far`}. Roll again, or stop?`); for (;;) { const a = await ask([["go", "Roll again", true], ["stop", `Stop at ${pot}`], ["hint", "Hint"]]); live(id); if (a === "hint") { say(`Stop: you win ${chance(m.stop)}. Roll: ${chance(m.go)}. So ${m.on ? "roll" : "stop"}.`); continue; } if (a === "stop") return pot; break; } }
    else { await pause(500, id); if (!m.on) { say(`I stop at ${pot}.`, "happy"); await pause(700, id); return pot; } say(`${pot}. One more, I think.`); await pause(800, id); }
  }
}
async function rerollTurn(id, t, who, other, line) {
  const { r, solved } = game, l = bring(who), human = isYou(who);
  if (human) { say(line || (other !== undefined ? `${other} to beat. Your turn.` : "You start this round.")); await opening(l, id); if (game.auto) { game.auto = false; await pause(900, id); } else { await ask([["roll", "Roll", true]]); live(id); } } else { say(other !== undefined ? `${other} to beat. My turn.` : "I start this round."); await opening(l, id); await pause(600, id); }
  let f = rollFaces(l); await throwAll(l, f, id);
  for (let q = r.rerolls; ; q--) {
    const h = hands(l, f), s = handScore(r, h), sc = []; sc[who] = s; if (other !== undefined) sc[1 - who] = other; cards(t, sc); if (!q) { say(`${human ? "You have" : "I have"} ${s}.`); await pause(700, id); return s; }
    const m = solved.reroll(who, t.totals, t.left, other, h, q); let redo = l.map(() => false);
    if (human) {
      const buttons = () => { const n = redo.filter(Boolean).length; return n ? [["go", `Roll ${n} again`, true], ["hint", "Hint"]] : [["stop", `Keep all, score ${s}`, true], ["hint", "Hint"]]; };
      say(`That's ${s}. Tap the dice to roll again.`); const keys = spotsFor(l, redo, () => refresh()); let refresh = () => {}; keys();
      const a = await new Promise((done) => { refresh = () => { ask(buttons()).then((v) => { if (v === "hint") { redo.forEach((_, i) => { redo[i] = m.redo[i]; }); mark(l, redo); say(m.redo.some(Boolean) ? `Roll ${redo.filter(Boolean).length} again: you win ${chance(m.best)}. Keep all: ${chance(m.keep)}.` : `Keep all. You win ${chance(m.keep)}.`); refresh(); } else done(v); }); }; refresh(); }); live(id); quiet(); if (a === "stop") return s;
    } else { redo = m.redo; await pause(700, id); if (!redo.some(Boolean)) { say(`I keep these. ${s}.`, "happy"); await pause(700, id); return s; } mark(l, redo); say(`I roll ${redo.filter(Boolean).length === l.length ? "all of them" : redo.filter(Boolean).length} again.`); await pause(900, id); }
    const again = l.filter((_, i) => redo[i]), fresh = rollFaces(again); let k = 0; f = f.map((v, i) => (redo[i] ? fresh[k++] : v)); await throwAll(again, fresh, id);
  }
}
const mark = (l, redo) => l.forEach((d, i) => { d.ring = redo[i]; if (spots[i]) { spots[i].b.setAttribute("aria-pressed", String(redo[i])); spots[i].b.firstChild.textContent = redo[i] ? "roll" : "keep"; } });
const spotsFor = (l, redo, changed) => () => { touch(l.map((d, i) => ({ dice: [d], label: "keep", title: `${d.def.name} shows ${d.def.faces[d.face]}. Roll it again?`, toggle: true, press: () => { redo[i] = !redo[i]; mark(l, redo); changed(); } }))); };

// --- The odds, and 1000 games ---
function truth(on) { shown ||= on; $("truth").hidden = !on; $("room").classList.toggle("open", on); $("odds").setAttribute("aria-expanded", String(on)); if (on) { $("facts").replaceChildren(...facts(game.r, game.rep)); $("more").scrollTop = 0; clearRace(); if (small()) $("close").focus({ preventScroll: true }); } else racing++; relay(); }
$("odds").onclick = () => { if (!game?.rep.odds) { toast("The odds come once the game is fixed."); return; } truth($("truth").hidden); }; $("close").onclick = () => { truth(false); $("odds").focus({ preventScroll: true }); }; addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("truth").hidden) truth(false); });
// Dice keep their place on the table when its size changes.
function relay() { if (!$("table").clientWidth) return; const was = across(); layout(); const k = across() / was; if (Math.abs(k - 1) > 0.001) for (const d of view.dice) { if (d.back) { d.home[1] = d.p[1] = behind(); if (d.act) d.act.to[1] = d.p[1]; } d.p = [d.p[0] * k, d.p[1], d.p[2]]; if (d.home) d.home = [d.home[0] * k, d.home[1]]; if (d.act) { d.act.to = [d.act.to[0] * k, d.act.to[1], d.act.to[2]]; if (d.act.from) d.act.from = [d.act.from[0] * k, d.act.from[1], d.act.from[2]]; } } layoutSpots(); }
const NS = "http://www.w3.org/2000/svg", line = (d, c, w, dash) => { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", c); p.setAttribute("stroke-width", w); if (dash) p.setAttribute("stroke-dasharray", dash); return p; }, label = (x, y, t, c, anchor = "start") => { const e = document.createElementNS(NS, "text"); e.setAttribute("x", x); e.setAttribute("y", y); e.setAttribute("fill", c); e.setAttribute("font-size", 13); e.setAttribute("font-weight", 700); e.setAttribute("text-anchor", anchor); e.textContent = t; return e; };
const X = (n) => 44 + (n / 1000) * 346, Y = (p) => 156 - p * 140;
function clearRace() { racing++; $("run").disabled = false; $("run").textContent = "Play 1000 games"; const { r, rep } = game; $("chart").replaceChildren(...[0, 0.5, 1].flatMap((p) => [line(`M44 ${Y(p)}L390 ${Y(p)}`, "#e6cfc7", 1), label(39, Y(p) + 4, `${p * 100}%`, "#6d4c66", "end")]), label(44, 175, "0", "#6d4c66"), label(390, 175, "1000 games", "#6d4c66", "end"), ...rep.solved.win.map((f, i) => line(`M44 ${Y(toNumber(f))}L390 ${Y(toNumber(f))}`, COLORS[i], 1.6, "5 5"))); $("tally").textContent = "The dashed lines are the exact odds. The games are real rolls, played by your browser."; }
$("run").onclick = () => {
  clearRace(); const id = racing, { r, rep } = game, n = r.players.length, count = Array(n + 1).fill(0), pts = Array.from({ length: n }, () => []), ls = COLORS.slice(0, n).map((c) => line("", c, 3)); $("chart").append(...ls); $("run").disabled = true; let done = 0; const began = performance.now();
  const tick = () => { if (id !== racing) return; const u = calm ? 1 : Math.min(1, (performance.now() - began) / 5200), want = Math.max(1, Math.round(1000 * u ** 2.2)), until = performance.now() + 14;
    while (done < want && performance.now() < until) { const t = playOut(r, rep.solved, Math.random); count[t.winner < 0 ? n : t.winner]++; done++; if (done < 60 || done % 5 === 0) pts.forEach((p, i) => p.push(`${X(done).toFixed(1)} ${Y(count[i] / done).toFixed(1)}`)); }
    ls.forEach((l, i) => l.setAttribute("d", pts[i].length ? `M${pts[i].join("L")}` : "")); $("tally").textContent = `${done < 1000 ? `Game ${done}` : "After 1000 games"}: ${r.players.map((p, i) => `${p.name} ${count[i]}`).join(", ")}${count[n] ? `, nobody ${count[n]}` : ""}.${done === 1000 ? ` The exact odds expect about ${rep.solved.win.map((f) => Math.round(toNumber(f) * 1000)).join(", ").replace(/, (\d+)$/, " and $1")}.` : ""}`;
    if (done < 1000) requestAnimationFrame(tick); else { $("run").disabled = false; $("run").textContent = "Play 1000 more"; } };
  tick();
};

// --- Opening a game ---
function open(input, { key = null, shared = false, fresh = false } = {}) {
  let r, rep; try { r = parseRecipe(input); rep = judge(r); } catch (e) {
    if (!(e instanceof RecipeError)) console.error(e); failed = shared ? null : input; trouble(chatter() ? "That isn't a game yet" : "This recipe needs a fix first", e instanceof RecipeError ? e.problems : ["oddroll couldn't read this. Ask your AI for a simpler game."], { fixable: !shared }); return false;
  }
  if (bench) workbench(null); game = { r, rep, solved: rep.solved, key, fresh, byHand: r.line === LINE, cat: canEdit(r) && r.players[1].name === "The cat" && !rep.problems.length ? opinion(toNumber(rep.solved.win[0])) : null };
  $("make").textContent = editable() ? "Change these dice" : "Make your own dice"; failed = null; link = ""; losses = 0; shown = false; if (!$("truth").hidden) truth(false); for (const b of $("shelf").children) b.setAttribute("aria-current", String(b.dataset.key === key));
  document.title = `${r.name}, an oddroll game`; const lied = rep.problems.some((p) => /^The recipe says/.test(p)); trouble(lied ? "Your AI got the odds wrong" : "This game needs a fix", rep.problems); $("unready").hidden = !rep.problems.length; if (rep.problems.length) game.word = lied ? "Excuse me. Your AI got the odds wrong." : "Excuse me. This game needs a fix."; $("paper").replaceChildren(...sheets(r, rep)); fit(); makeLink(); start(); return true;
}
function fit() { const b = $("paper").querySelector(".rules"); if (!b) return; for (let pt = b.style.maxHeight ? 15 : 13; pt >= 6.5; pt -= 0.25) { b.style.fontSize = `${pt}pt`; if (b.scrollHeight <= b.clientHeight + 1 && [...b.children].every((c) => c.scrollWidth <= c.clientWidth + 1)) break; } }

const mode = () => document.querySelector("[name=mode]:checked").value, hints = { new: "Grandma and the raccoon who steals her pies", change: "Make it for three players, and a bit crueller" };
document.querySelectorAll("[name=mode]").forEach((b) => (b.onchange = () => { $("wish").placeholder = hints[mode()]; })); $("wish").placeholder = hints.new;
const request = () => (mode() === "change" && game ? changePrompt($("wish").value, game.r) : chatPrompt($("wish").value));
const travel = chatTrip({ shelf: mine, say: toast, request, answer: (t) => { $("answer").value = t; readAnswer(); if (problems.length) $("trouble").scrollIntoView({ block: "center" }); } });
$("fix").onclick = () => travel.leave(chatter() ? request() : failed ? fixPrompt(problems, failed) : fixPrompt(problems, game.r, oddsLines(game.r, game.rep)));
const bare = () => history.replaceState(null, "", location.pathname + location.search);
let typing; const topOf = () => scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
function readAnswer() { clearTimeout(typing); if (!$("answer").value.trim()) { failed = null; trouble("", []); return; } if (travel.own($("answer").value)) return; if (open($("answer").value, { fresh: true })) { bare(); travel.home(!problems.length); if (!problems.length) { keepIt(); topOf(); } else toast("Almost. Copy the fix request for your AI."); } }
$("answer").addEventListener("paste", () => setTimeout(readAnswer)); $("answer").addEventListener("input", (e) => { clearTimeout(typing); if (e.inputType !== "insertFromPaste") typing = setTimeout(readAnswer, 700); });
const VOL = (d) => `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="${d}"/></svg>`, ON = VOL("M16.5 8.5a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"), OFF = VOL("m17 9 5 6m0-6-5 6");
$("sound").innerHTML = ON; $("sound").onclick = () => { wake(); const m = !isMuted(); mute(m); $("sound").innerHTML = m ? OFF : ON; $("sound").setAttribute("aria-label", m ? "Turn the sound on" : "Turn the sound off"); };
$("print").onclick = () => { if (problems.length) { toast("Fix the game first, then print it."); return; } fit(); print(); };

// A link holds the whole recipe after the #, which browsers never send to a server.
const squeeze = async (stream, bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
async function pack(data) { const z = await squeeze(new CompressionStream("deflate-raw"), new TextEncoder().encode(JSON.stringify(data))); return btoa(String.fromCharCode(...z)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
async function unpack(s) {
  const bytes = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), decoder = new TextDecoder(); let out = "";
  for (let part; !(part = await reader.read()).done;) { out += decoder.decode(part.value, { stream: true }); if (out.length > 60000) { reader.cancel(); throw new Error("too long"); } }
  return out + decoder.decode();
}
// The link is made as soon as a game opens, because Safari only allows copying right at the click.
function makeLink() { const r = game.r; if (online) pack(r).then((z) => { if (r === game.r) link = `${location.origin}${location.pathname}#game=${z}`; }, () => {}); }
$("share").onclick = () => send({ title: `${game.r.name}, a game with odd dice`, url: link, text: JSON.stringify(game.r, null, 2), say: toast, copied: link ? "Link copied. Send it to someone polite." : "Copied. Your friend can paste it into step 2." });
const brokenLink = () => trouble("This link is broken", ["Part of the link is missing. Ask for it again, or start a new game."], { fixable: false });
async function fromLink() {
  if (!location.hash.startsWith("#game=")) return false; const m = location.hash.match(/^#game=([\w-]+)$/) ?? [];
  try { if (!m[1] || m[1].length > 20000) throw new Error("too long"); return open(JSON.parse(await unpack(m[1])), { shared: true }); } catch { brokenLink(); return false; }
}
addEventListener("hashchange", fromLink);

// The shelf: what you made comes first, then the examples.
function chip(key, raw, own) { const r = parseRecipe(raw), b = el("button", { onclick: () => { wake(); bare(); $("answer").value = ""; open(raw, { key }); topOf(); } }, icon(r), el("span", {}, ...(own ? [el("small", { textContent: "Yours" })] : []), r.name)); b.dataset.key = key; b.setAttribute("aria-current", String(game?.key === key)); return b; }
function fillShelf() { const own = mine.list().flatMap((r, i) => { try { return [chip(`mine${i}`, r, true)]; } catch { return []; } }); $("shelf").replaceChildren(...own, ...Object.entries(EXAMPLES).map(([k, r]) => chip(k, r))); forgettable(); }
const forgettable = () => { $("forget").hidden = !mine.list().length && !mine.wish && !draft.get(); };
function keepIt() { mine.keep(game.r); game.key = "mine0"; fillShelf(); $("shelf").scrollLeft = 0; }

// --- The workbench: two dice laid out flat. Touch a face, change it, and watch the odds and the cat. ---
const draft = { get: () => { try { return JSON.parse(localStorage.getItem("oddroll:draft")); } catch { return null; } }, set: (r) => { try { if (r) localStorage.setItem("oddroll:draft", JSON.stringify(r)); else localStorage.removeItem("oddroll:draft"); } catch { /* the browser keeps nothing */ } } };
$("forget").onclick = () => { mine.clear(); draft.set(null); $("wish").value = ""; travel.home(); if (game.key?.startsWith("mine")) game.key = null; fillShelf(); toast("Forgotten. Nothing of yours is kept here now."); }; $("wish").addEventListener("input", () => forgettable());
const editable = () => canEdit(game.r) && !(game.key in EXAMPLES), nets = [...document.querySelectorAll(".net")], isMe = (i) => /^you$/i.test(bench.r.players[i].name), dieOf = (i) => (isMe(i) ? "Your die" : `${bench.r.players[i].name}'s die`);
const picture = (name, color) => drawing(faceArt(name).map((p) => { const c = { c: color, k: INK, w: PAPER }; return p.fill ? `<path d="${p.d}" fill="${c[p.fill]}"/>` : `<path d="${p.d}" fill="none" stroke="${c[p.stroke]}" stroke-width="${p.w}" stroke-linecap="round" stroke-linejoin="round"/>`; }).join(""), "12 9 76 76");
const press = (b, on) => b.setAttribute("aria-pressed", String(on));
const faces = nets.map((n, die) => {
  const l = CELLS.map((c) => {
    const b = el("button", { onclick: () => { wake(); bench.die = die; bench.face = c.face; snip(c.face); showBench(true); } }); b.style.cssText = `left:calc(${c.col} * var(--f));top:calc(${c.row} * var(--f))`; b.at = c.face;
    b.addEventListener("keydown", (e) => { if (/^\d$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) { bench.die = die; bench.face = c.face; put(Number(e.key)); } }); return b; });
  l.sort((a, b) => a.at - b.at); n.append(el("p"), ...l); return l; });
const numbers = Array.from({ length: 13 }, (_, n) => { const b = el("button", { textContent: n, onclick: () => put(n) }); b.gives = n; return b; });
const pictures = SYMBOLS.map((s) => { const b = el("button", { onclick: () => put(s) }); b.setAttribute("aria-label", s); b.gives = s; return b; });
const paints = PAINTS.map(([name, color]) => { const b = el("button", { onclick: () => change(setColor(bench.r, bench.die, color)) }); b.setAttribute("aria-label", name); b.style.setProperty("--c", color); b.gives = color; return b; });
$("numbers").append(...numbers); $("pictures").append(...pictures); $("paints").append(...paints);
function put(f) { change(setFace(bench.r, bench.die, bench.face, f)); if (calm) return; const b = faces[bench.die][bench.face]; b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); }
function change(r) { wake(); try { look(r); } catch { toast("That doesn't work on this die. Try another."); return; } bench.r = r; draft.set(r); bench.touched = true; showBench(); snip((bench.now.p ?? 0) * 9); }
function showBench(moved = false) {
  const { r, die, face } = bench, d = r.dice[die], f = d.faces[face], now = look(r), win = now.rep.solved?.win, { you, cat, tie } = now.once; bench.now = now;
  nets.forEach((n, i) => { n.setAttribute("aria-label", dieOf(i)); n.firstElementChild.textContent = dieOf(i); });
  faces.forEach((l, i) => l.forEach((b, k) => { const o = r.dice[i], v = o.faces[k], key = `${v} ${o.color} ${o.name}`; if (b.key !== key) { b.key = key; b.replaceChildren(drawing(svgFace(v, o), "0 0 100 100")); } b.setAttribute("aria-label", `${dieOf(i)}, face ${k + 1}: ${v}${typeof v === "string" ? `, worth ${r.points[v] ?? 0}` : ""}`); press(b, i === die && k === face); }));
  for (const b of [...numbers, ...pictures]) press(b, b.gives === f); for (const b of paints) press(b, b.gives === d.color);
  for (const b of pictures) if (b.tint !== d.color) { b.tint = d.color; b.replaceChildren(picture(b.gives, d.color)); }
  if (moved) for (const [strip, l] of [[$("numbers"), numbers], [$("pictures"), pictures]]) { const b = l.find((o) => o.gives === f); if (b) strip.scrollLeft = b.offsetLeft - strip.offsetLeft - strip.clientWidth / 2 + 22; }
  $("worth").querySelector("p").textContent = typeof f === "number" ? `This face is ${f}` : `Every ${f} is worth ${r.points[f] ?? 0}`;
  $("balance").querySelectorAll("b").forEach((b, i) => { b.textContent = win ? `${does(r.players[i].name, "win")} ${percent(win[i])}` : i ? "" : "Nobody can win"; });
  $("balance").querySelectorAll("i").forEach((b, i) => { b.style.cssText = `width:${win ? toNumber(win[i]) * 100 : 0}%;--c:${r.dice[i].color}`; });
  $("balance").querySelector("small").lastElementChild.textContent = `${(r.throws ?? 1) > 1 ? "One round" : "One throw"}: ${you} ways for ${isMe(0) ? "you" : r.players[0].name}, ${cat} for ${r.players[1].name.replace(/^The /, "the ")}${tie ? `, ${tie} tied` : ""}.`;
  $("play").disabled = now.rep.problems.length > 0; if (!moved) say(bench.touched || now.key !== "fair" ? now.says : "Perfectly fair. Perfectly dull. Tap a face and change it.", now.mood);
}
function workbench(r) {
  bench = r && { r, die: 0, face: 0, touched: false }; document.body.classList.toggle("making", !!r); $("bench").hidden = !r; for (const e of [$("shelf"), $("steps"), $("welcome")]) e.inert = !!r; if (!r) { layout(); return; }
  run++; quiet(); cards(); truth(false); view.set([]); layout(); showBench(); scrollTo({ top: 0 }); faces[0][0].focus({ preventScroll: true });
}
const leave = () => { workbench(null); start(); $("make").focus({ preventScroll: true }); };
$("make").onclick = () => { wake(); let r = editable() ? JSON.parse(JSON.stringify(game.r)) : draft.get(); try { if (!r || !canEdit(look(r).recipe)) r = plainDice(); } catch { r = plainDice(); } workbench(r); };
$("leave").onclick = leave; $("surprise").onclick = () => { change(surprise()); showBench(true); }; $("less").onclick = () => change(nudge(bench.r, bench.die, bench.face, -1)); $("more1").onclick = () => change(nudge(bench.r, bench.die, bench.face, 1));
$("plain").onclick = () => { change(plainDice()); draft.set(null); bench.touched = false; showBench(); showBench(true); };
$("play").onclick = () => { const { recipe } = bench.now; wake(); bare(); $("answer").value = ""; if (open(recipe, { fresh: true })) { draft.set(null); keepIt(); topOf(); $("odds").focus({ preventScroll: true }); } };
$("bench").addEventListener("keydown", (e) => { if (e.key === "Escape") leave(); });
fillShelf();
addEventListener("resize", relay); layout(); const tick = (now) => { view.draw(now); requestAnimationFrame(tick); };
const given = $("game-recipe"); // set when an AI agent saved this page with a game inside
if (!(await fromLink())) { const [key, r] = Object.entries(EXAMPLES)[0], bad = problems.length; if (!(given && open(given.textContent, { shared: true }))) open(r, { key }); if (bad) brokenLink(); }
requestAnimationFrame(tick);
window.oddroll = { view, get game() { return game; } };
