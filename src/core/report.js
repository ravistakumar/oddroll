// Looks at a finished game: the true odds, what the recipe claims about itself, and whether it is any fun to play.
import { diceOf, duels, earns, everyHand, frac, handScore, solve, toNumber, TooBig, spread, worth } from "./engine.js";

export const percent = (f) => { const p = toNumber(f) * 100; return `${p > 0 && p < 0.05 ? "under 0.1" : p < 100 && p > 99.95 ? "over 99.9" : p.toFixed(1).replace(/\.0$/, "")}%`; };
export function outOf(f) { if (f.n === 0n) return "never"; if (f.n === f.d) return "always"; if (f.d <= 1000n) return `${f.n} out of ${f.d}`; const p = Math.round(toNumber(f) * 100); return p < 1 ? "less than 1 out of 100" : p > 99 ? "more than 99 out of 100" : `about ${p} out of 100`; }
const full = (f) => (f.n === 0n || f.n === f.d ? outOf(f) : `${outOf(f)}${f.d === 100n ? "" : ` (${percent(f)})`}`), half = (a, b) => a.n * b.d === b.n * a.d;
// "Cat wins", but "You win".
export const does = (name, verb) => `${name} ${/^(you|we|i|they|us|them)$/i.test(name) ? verb : verb.replace(/(s|sh|ch|x|o)$/, "$1e") + "s"}`;
const mid = (name) => name.replace(/^(You|Your|The|My|Our)\b/, (w) => w.toLowerCase()); // inside a sentence
export const winsText = (name, f) => (f.n === 0n ? does(name, "win").replace(/ (\w+)$/, " never $1") : f.n === f.d ? does(name, "win").replace(/ (\w+)$/, " always $1") : `${does(name, "win")} ${full(f)}`);
export const and = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);

// The longest ring of dice in which each one beats the next, starting from the first die.
export function findRing(duel) {
  const n = duel.length, beats = (i, j) => duel[i][j].win > duel[i][j].lose, share = (i, j) => Number(duel[i][j].win) / Number(duel[i][j].of); let best = null, worst = 0;
  const walk = (path) => { const last = path.at(-1); if (path.length > 2 && beats(last, path[0])) { const low = Math.min(...path.map((d, k) => share(d, path[(k + 1) % path.length]))); if (!best || path.length > best.length || (path.length === best.length && low > worst)) { best = [...path]; worst = low; } } for (let j = path[0] + 1; j < n; j++) if (!path.includes(j) && beats(last, j)) walk([...path, j]); };
  for (let i = 0; i < n; i++) walk([i]); return best;
}
// "Stop at 9 or more", when the best way to play a first turn is that simple.
function stopAt(turn, kit, max) {
  const stops = [], goes = [], seen = new Set(), walk = (pot, k) => { if (k === max || seen.has(`${pot},${k}`)) return; seen.add(`${pot},${k}`); const q = turn.node(pot, k); (q.edge > 0 ? goes : q.edge < 0 ? stops : []).push(pot); if (q.on) for (const s of kit.rolls.keys()) walk(pot + s, k + 1); };
  for (const s of kit.rolls.keys()) walk(s, 1);
  return { stops, goes, at: stops.length && Math.min(...stops) > Math.max(-Infinity, ...goes) ? Math.min(...stops) : null };
}

export function judge(r) {
  const problems = [], tips = [], out = (extra) => { const o = { name: r.name, works: !problems.length, problems, odds: null, ...extra }; const solved = o.solved; delete o.solved; Object.defineProperty(o, "solved", { value: solved, enumerable: false }); return o; };
  let g; try { g = solve(r); } catch (e) { if (!(e instanceof TooBig)) throw e; problems.push('This game has too many possible situations to count exactly. Use fewer rounds, a lower "first_to", fewer "max_rolls" or fewer different dice.'); return out(); }
  const ids = r.dice.map((d) => d.name), players = r.players.map((p) => p.name), wants = r.claims.some((c) => c === "loop" || c.beats), duel = g.duel ?? (r.dice.length > 1 && wants ? duels(r) : null);
  if (g.endless) { problems.push(`Every ${r.win.by === "rounds" ? "round" : "game"} ends in a tie, and a tie is played again, so this never ends. Change the dice or the scoring.`); return out(); }
  const ring = duel && findRing(duel), pct = g.win.map(toNumber), tie = toNumber(g.tie), n = players.length;
  if (tie > 0.5) problems.push(`Too many ties: nobody wins ${full(g.tie)}. Set "ties" to a player's name${r.play === "roll" || r.play === "pick" ? ' or "again"' : ""}, or change the dice.`);
  pct.forEach((p, i) => { if (p < 0.1 && tie <= 0.5 && !r.claims.includes("rigged")) problems.push(`"${players[i]}" has almost no hope: ${winsText(players[i], g.win[i])}${r.play === "roll" ? "" : ", even with the best play"}. Give this player better dice or an easier way to win.`); });

  // Bonuses that can't happen.
  const hands = r.play === "pick" ? r.dice.map((d) => diceOf(r, [d.name])) : r.players.map((p) => diceOf(r, p.rolls));
  for (const b of r.bonus) { let hit = false; for (const h of hands) if (!hit) everyHand(h, (x) => { if (!hit && earns(b, x)) hit = true; }); if (!hit) problems.push(`The bonus for ${b.show ? b.show.join(" + ") : `"${b.when}"`} can never happen, because no player can roll that. Change it or leave it out.`); }

  // Choices that aren't real choices.
  if (r.play === "pick") {
    const good = new Set(g.nodes.filter((q) => q.options > 1).flatMap((q) => q.best));
    ids.forEach((d, i) => { if (!good.has(i)) problems.push(`Nobody should ever pick "${d}": another die is always the better choice. Change its faces.`); });
    if (n === 2) { for (let i = 0; i < ids.length; i++) { const a = g.answer([i]), o = g.play([i, a]); tips.push(`If ${does(mid(players[0]), "pick")} ${ids[i]}, ${mid(players[1])} should pick ${ids[a]}. Then ${winsText(mid(players[1]), o.win[1])}.`); } }
  }
  if (r.play === "push") {
    const all = [stopAt(g.first(), g.kits[0], r.max_rolls), ...[...new Set([0, ...g.kits[0].rolls.keys()])].map((s) => stopAt(g.replies(s), g.kits[1], r.max_rolls))], goes = all.flatMap((a) => a.goes);
    if (!goes.length) problems.push('There is no real choice: it is always best to stop after the first roll. Use fewer "bust" faces or lower numbers.');
    else if (all[0].goes.length && !all[0].stops.length) problems.push(`Whoever starts a round has no real choice: it is always best to keep rolling until the ${r.max_rolls} rolls are used up. Use more "bust" faces or allow more rolls.`);
    if (all[0].at !== null && all[0].goes.length) tips.push(`Best first turn for ${players[0]}: stop at ${all[0].at} or more.`); else if (!all[0].goes.length) tips.push(`Best first turn for ${players[0]}: stop after one roll.`);
    if (r.win.rounds === 1) tips.push(`${players[1]} already ${does(players[1], "know").slice(players[1].length + 1)} the score to beat, and should roll until ahead.`);
  }
  if (r.play === "reroll" && g.first().levels.slice(1).every((l) => Object.values(l).every((p) => !p.mask))) problems.push("There is no real choice: it is never better to roll again. Change the scoring.");
  if (r.play !== "roll" && r.play !== "pick" && r.players[0].rolls.join() === r.players[1].rolls.join() && pct[0] !== pct[1] && g.favored < 0) tips.push(`${does(players[0], "start").replace(/ (\w+)$/, (_, v) => ` ${v}`)} the game, and that is ${pct[0] > pct[1] ? "an advantage" : "a disadvantage"}.`);
  if (r.play === "pick" && n === 2 && !half(g.win[0], g.win[1])) tips.push(`Picking ${pct[0] > pct[1] ? "first" : "second"} is an advantage.`);

  // What the recipe says about itself.
  const gap = Math.max(...pct) - Math.min(...pct), truth = and(g.win.map((f, i) => winsText(i ? mid(players[i]) : players[i], f)));
  for (const c of r.claims) {
    if (c === "fair" && !g.win.every((f) => half(f, g.win[0]))) problems.push(`The recipe says the game is fair, but it isn't: ${truth}.`);
    if (c === "nearly fair" && gap > 0.05) problems.push(`The recipe says the game is nearly fair, but the players are ${(gap * 100).toFixed(1)} points apart: ${truth}. Nearly fair means at most 5 points apart.`);
    if (c === "rigged" && Math.min(...pct) >= 0.1) problems.push(`The recipe says the dice are rigged, but everyone has a real chance: ${truth}. Leave that claim out.`);
    if (c.favors) { const i = players.indexOf(c.favors); if (pct.some((p, j) => j !== i && p >= pct[i])) problems.push(`The recipe says the game favors "${c.favors}", but it doesn't: ${truth}.`); }
    if (c.chance) { const i = players.indexOf(c.chance[0]), [a, b] = c.chance[1].split("/").map(BigInt); if (!half(frac(a, b), g.win[i])) problems.push(`The recipe says "${c.chance[0]}" wins ${a} out of ${b}, but really ${winsText(c.chance[0], g.win[i])}.`); }
    if (c.beats) { const [i, j] = c.beats.map((d) => ids.indexOf(d)), o = i !== j && duel?.[i][j]; if (!o) problems.push("A die can't beat itself. Name two different dice in that claim."); else if (o.win <= o.lose) problems.push(`The recipe says "${ids[i]}" beats "${ids[j]}", but it wins only ${o.win} out of ${o.of} and loses ${o.lose}.`); }
    if (c === "loop" && ring?.length !== ids.length) problems.push(`The recipe says the dice form a loop where each beats the next, but they don't. ${ids.length < 3 ? "A loop needs at least 3 dice. " : `Really: ${duel.flatMap((row, i) => row.map((o, j) => (o && i < j ? (o.win === o.lose ? `${ids[i]} and ${ids[j]} are equal` : o.win > o.lose ? `${ids[i]} beats ${ids[j]} ${o.win} to ${o.lose}` : `${ids[j]} beats ${ids[i]} ${o.lose} to ${o.win}`) : null))).filter(Boolean).slice(0, 8).join(", ")}. `}You can leave out all "faces" and write "goal": "loop" to get dice that work.`);
  }
  const pack = (f) => { const t = `${f.n}/${f.d}`; return { percent: +(toNumber(f) * 100).toFixed(4), says: outOf(f), ...(t.length < 200 && { exact: t }) }; };
  return out({ odds: { players: g.win.map((f, i) => ({ name: players[i], ...pack(f) })), tie: pack(g.tie) }, rounds: +g.rounds.toFixed(2),
    ...(g.picks && { best_picks: g.picks.map((d) => ids[d]) }), ...(ring && { loop: ring.map((i, k) => { const o = duel[i][ring[(k + 1) % ring.length]]; return { die: ids[i], beats: ids[ring[(k + 1) % ring.length]], wins: `${o.win}/${o.of}` }; }) }), tips, solved: g });
}

// The odds as sentences. The fix request, the command line and the MCP server all tell the AI the truth this way.
export function oddsLines(r, o) {
  if (!o.odds) return []; const g = o.solved, l = [`${r.play === "roll" ? "" : "With the best play on both sides: "}${and(g.win.map((f, i) => winsText(i || r.play !== "roll" ? mid(r.players[i].name) : r.players[i].name, f)))}.${g.tie.n ? ` It ends in a tie ${full(g.tie)}.` : ""}`];
  if (o.best_picks) l.push(`Best picks: ${and(o.best_picks.map((d, i) => `${does(mid(r.players[i].name), "take")} ${d}`))}.`);
  if (o.loop) l.push(`One throw each, around the loop: ${o.loop.map((x) => `${x.die} beats ${x.beats} ${x.wins.replace("/", " times in ")}`).join(", ")}.`);
  return [...l, ...o.tips, `A game takes ${o.rounds === 1 ? "1 round" : `${o.rounds % 1 ? "about " : ""}${+o.rounds.toFixed(1)} rounds`}.`];
}

// The rules in plain sentences, for the card and the page. They come from the recipe, so they always match the odds.
// Can two players score the same in a round? With some dice they never can, and then the rules don't mention it.
function canTie(r) {
  const all = (r.play === "pick" ? r.dice.map((d) => Array(d.count).fill(d)) : r.players.map((p) => diceOf(r, p.rolls))).map((d) => new Set(spread(r, d, r.throws ?? 1).keys())), seen = new Set();
  for (const s of all) for (const v of s) { if (seen.has(v)) return true; seen.add(v); } return false;
}
export function rulesText(r) {
  const show = (f) => (typeof f === "number" ? String(f) : /^[a-z]/.test(f) ? `a ${f}`.replace(/^a (?=[aeio])/, "an ") : f), names = r.players.map((p) => p.name), l = [], mine = r.players.every((p) => p.rolls.join() === r.players[0].rolls.join()), copies = (d) => { const c = r.dice.find((x) => x.name === d).count; return c > 1 ? `${c} x ${d}` : d; };
  const times = (r.throws ?? 1) === 1 ? "" : r.throws === 2 ? " twice and adds both scores" : " three times and adds the scores", many = r.dice.reduce((a, d) => a + d.count, 0) > 1, single = r.play === "pick" ? r.dice.every((d) => d.count === 1) : r.players.every((p) => diceOf(r, p.rolls).length === 1);
  if (r.play === "pick") l.push(`${and(names.map((p, i) => (i ? p : `${does(p, "pick")} a die first`)))}${names.length > 2 ? " follow in that order" : " picks another one"}. Keep it for the whole game.`.replace(/ and (\S.*?) picks another one/, ", then $1 picks another one"));
  l.forEach((t, i) => { l[i] = t.replace(/, then (\w+)/, (_, w) => `, then ${mid(w)}`); });
  const who = r.play === "pick" ? "their own die" : mine ? (many ? "all the dice" : "the die") : null;
  const start = who ? `everyone rolls ${who}` : `${and(r.players.map((p) => `${does(mid(p.name), "roll")} ${and(p.rolls.map(copies))}`))}`;
  if (r.play === "push") l.push(`On your turn, roll ${who ?? "your dice"} and add up the points. Stop when you like, or roll again. You have ${r.max_rolls} rolls at most, with the first one. If you roll ${r.bust.map(show).join(" or ")}, your turn ends and scores nothing.${who ? "" : ` ${start}.`}`, `${does(names[0], "go")} first. ${r.win.rounds > 1 ? "Take turns starting a round." : ""}`.trim());
  else if (r.play === "reroll") l.push(`On your turn, roll ${who ?? "your dice"}. Then keep the ones you like and roll the others again, ${r.rerolls === 1 ? "once" : "up to twice"}.${who ? "" : ` ${start}.`}`, `${does(names[0], "go")} first. ${r.win.rounds > 1 ? "Take turns starting a round." : ""}`.trim());
  else l.push(`In each round ${start}${times}.`);
  const words = [...new Set(r.dice.flatMap((d) => d.faces))].filter((f) => typeof f === "string" && !r.bust?.includes(f));
  if (r.score === "matches") l.push("Your score is the size of your biggest group of matching faces."); else if (!single && r.score !== "sum") l.push(`Only your ${r.score} face counts.`); else if (!single && r.play !== "push") l.push("Add up your faces.");
  if (words.length && r.score !== "matches") l.push(`${words.map((f) => `${show(f)} = ${r.points[f] ?? 0}`).join(", ")}.`.replace(/^a/, "A"));
  const sign = (n) => (n < 0 ? "-" : "+"), sum = (b) => { const v = b.show.map((f) => worth(r, f)); return `${v.map((n, i) => (i ? `${sign(n)} ${Math.abs(n)}` : n)).join(" ")} ${sign(b.points)} ${Math.abs(b.points)} = ${v.reduce((x, y) => x + y, b.points)}`; };
  for (const b of r.bonus) l.push(`${b.show ? and(b.show.map(show)) : { pair: "A pair", "three the same": "Three the same", "four the same": "Four the same", "all same": "All the same", "all different": "All different", run: "Numbers in a row" }[b.when]}${b.show ? " together" : ""}: ${b.points < 0 ? "take away" : "add"} ${Math.abs(b.points)} more${b.show && r.score === "sum" ? ` (${sum(b)})` : ""}.`.replace(/^a/, "A"));
  const { by, rounds: N, first_to: k, ties } = r.win, person = names.includes(ties);
  if (N === 1) l.push("The highest score wins."); else if (by === "rounds") l.push(`The highest score wins the round. ${k ? `First to win ${k} round${k > 1 ? "s" : ""} wins the game${k * 2 - 1 < N || ties === "nobody" || names.length > 2 ? `. Stop after ${N} rounds` : ""}.` : `After ${N} rounds, whoever won the most wins the game.`}`); else l.push(`Keep adding your points. ${k ? `When a player has ${k} or more at the end of a round, the highest total wins. Stop after ${N} rounds.` : `After ${N} rounds, the highest total wins.`}`);
  l.push(person ? `${does(ties, "win")} ties.` : ties === "again" ? (by === "rounds" ? (canTie(r) ? "Tied? Roll that round again." : "") : "Tied at the end? Play again.") : "If it's a tie, nobody wins it."); return l.filter(Boolean);
}
