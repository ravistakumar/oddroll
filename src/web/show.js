// Pictures and words about the odds, for the page and for the printed sheet. Everything from a recipe goes in as text or as drawn letters, never as HTML.
import { CELLS, corners, SIDE, TAB, TABS, tabShape, WIDTH, HEIGHT } from "../core/net.js";
import { faceArt, svgFace } from "../core/faces.js";
import { toNumber, worth } from "../core/engine.js";
import { outOf, percent, rulesText, winsText } from "../core/report.js";

export const COLORS = ["#33102f", "#d8412f", "#0b8576", "#c97a00"];
export const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
export const drawing = (markup, box, cls = "") => { const t = document.createElement("template"); t.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"${cls && ` class="${cls}"`}>${markup}</svg>`; return t.content.firstChild; }; // only ever called with paths made here
export const best = (r, d) => d.faces.reduce((a, f) => (worth(r, f) > worth(r, a) || (typeof f === "string" && typeof a !== "string") ? f : a), d.faces[0]);
export const icon = (r, d = r.dice[0]) => drawing(svgFace(best(r, d), d), "0 0 100 100");
export const bean = () => drawing(faceArt("bean").map((p) => (p.fill ? `<path d="${p.d}" fill="#d8412f"/>` : `<path d="${p.d}" fill="none" stroke="#fffaf3" stroke-width="${p.w}" stroke-linecap="round"/>`)).join(""), "14 12 72 72");

// The ring of dice, each with an arrow to the one it beats.
export function ring(r, rep) {
  const n = rep.loop.length, R = 118, at = (a, d = R) => [200 + d * Math.sin(a), 176 - d * Math.cos(a)], s = n > 4 ? 58 : 74; let out = "";
  rep.loop.forEach((x, i) => { const a = (i / n) * 2 * Math.PI, b = ((i + 1) / n) * 2 * Math.PI, gap = (s * 0.74) / R, p = at(a + gap), q = at(b - gap), m = (a + b) / 2, t = b - gap, dir = [Math.cos(t), Math.sin(t)], side = [-dir[1], dir[0]], tip = at(b - gap + 0.09), [w, of] = x.wins.split("/");
    out += `<path class="arrow" pathLength="100" style="animation-delay:${i * 0.3}s" d="M${p.join(" ")}A${R} ${R} 0 0 1 ${q.join(" ")}" fill="none" stroke="#33102f" stroke-width="6" stroke-linecap="round"/><path d="M${tip.join(" ")}L${q[0] + side[0] * 12 - dir[0] * 7} ${q[1] + side[1] * 12 - dir[1] * 7}L${q[0] - side[0] * 12 - dir[0] * 7} ${q[1] - side[1] * 12 - dir[1] * 7}Z" fill="#33102f"/>`;
    const l = at(m, R + 40), anchor = l[0] > 215 ? "start" : l[0] < 185 ? "end" : "middle"; const e = at(m, R + 14); out += `<text x="${anchor === "middle" ? l[0] : e[0]}" y="${l[1] + 6}" text-anchor="${anchor}" font-size="17" font-weight="700" fill="#33102f">${+w} of ${+of}</text>`; });
  rep.loop.forEach((x, i) => { const [cx, cy] = at((i / n) * 2 * Math.PI), d = r.dice.find((o) => o.name === x.die); out += `<g transform="translate(${cx - s / 2} ${cy - s / 2}) scale(${s / 100})">${svgFace(best(r, d), d)}</g>`; });
  const low = 176 + Math.max(...rep.loop.map((_, i) => -R * Math.cos((i / n) * 2 * Math.PI))) + s / 2; const v = drawing(`${out}<text x="200" y="170" text-anchor="middle" font-size="17" font-weight="700" fill="#33102f">Each arrow</text><text x="200" y="190" text-anchor="middle" font-size="17" font-weight="700" fill="#33102f">means "beats"</text>`, `0 14 400 ${low}`, "ring"); v.setAttribute("role", "img"); v.setAttribute("aria-label", rep.loop.map((x) => `${x.die} beats ${x.beats}`).join(", ")); return v;
}

export function facts(r, rep) {
  const g = rep.solved, bar = el("div", { className: "bar" }), who = el("div", { className: "who" }), out = [];
  g.win.forEach((f, i) => { const s = el("i"); s.style.cssText = `width:${toNumber(f) * 100}%;--c:${COLORS[i]}`; bar.append(s); const p = el("p", {}, el("b", { textContent: `${outOf(f)}` }), el("span", { textContent: `${r.players[i].name}, ${percent(f)}` })); p.style.setProperty("--c", COLORS[i]); who.append(p); });
  if (g.tie.n) { const p = el("p", {}, el("b", { textContent: outOf(g.tie) }), el("span", { textContent: `a tie, ${percent(g.tie)}` })); p.style.setProperty("--c", "#cbb3ae"); who.append(p); }
  out.push(bar, who); if (r.play !== "roll") out.push(el("p", { className: "hint", textContent: "This is when everyone makes the best choices." }));
  if (rep.loop) out.push(el("h3", { textContent: "There is no best die" }), el("p", { textContent: `Each one beats the next, all the way round. So whoever picks ${r.players.length === 2 ? "second" : "last"} can always take the die that beats yours.` }), ring(r, rep), el("p", { className: "hint", textContent: "The numbers count one throw of each die." }));
  if (rep.tips.length) out.push(el("h3", { textContent: "How to play well" }), el("ul", {}, ...rep.tips.map((t) => el("li", { textContent: t }))));
  out.push(el("h3", { textContent: "The rules" }), el("ul", {}, ...rulesText(r).map((t) => el("li", { textContent: t })))); return out;
}

// One die to cut out, in real millimetres.
function net(die, x, y) {
  const key = (c, r) => CELLS.findIndex((o) => o.col === c && o.row === r), pt = ([a, b]) => `${(a * SIDE).toFixed(2)} ${(b * SIDE).toFixed(2)}`, sides = [["top", 0, 1, 0, -1], ["right", 1, 2, 1, 0], ["bottom", 2, 3, 0, 1], ["left", 3, 0, -1, 0]]; let cut = "", fold = "", paste = "", tabs = "";
  for (const t of TABS) { const s = tabShape(t); tabs += `M${s.map(pt).join("L")}Z`; cut += `M${s.map(pt).join("L")}`; paste += `M${pt(s[0])}L${pt(s[3])}`; }
  CELLS.forEach((c, i) => { const p = corners(c); for (const [side, a, b, dx, dy] of sides) { const o = key(c.col + dx, c.row + dy); if (o > i) fold += `M${pt(p[a])}L${pt(p[b])}`; else if (o < 0 && !TABS.some((t) => t.cell === i && t.side === side)) cut += `M${pt(p[a])}L${pt(p[b])}`; } });
  return `<g transform="translate(${x} ${y})"><path d="${tabs}" fill="#e4dcd8"/>${CELLS.map((c) => `<g transform="translate(${c.col * SIDE} ${c.row * SIDE}) scale(${SIDE / 100})">${svgFace(die.faces[c.face], die)}</g>`).join("")}<path d="${fold}${paste}" stroke="#fff" stroke-width="1.1"/><path d="${fold}${paste}" stroke="#1d0a1b" stroke-width=".35" stroke-dasharray="1.6 1.2"/><path d="${cut}" fill="none" stroke="#1d0a1b" stroke-width=".4" stroke-linejoin="round" stroke-linecap="round"/><text x="${SIDE * 1.5}" y="${HEIGHT - TAB / 2 + 1}" text-anchor="middle" font-size="3" fill="#1d0a1b">glue last</text></g>`;
}
// A die that is nearly closed, so that nobody has to guess what "fold" means.
const helper = () => drawing(`<g stroke="#1d0a1b" stroke-width="1.1" stroke-linejoin="round"><path d="M4 20L19 26V44L4 37Z" fill="#fff"/><path d="M19 26L34 20V37L19 44Z" fill="#fff"/><path d="M4 20L19 14L34 20L19 26Z" fill="#8f8089"/><path d="M19 14L34 20L38 5L23 0.8Z" fill="#fff"/><path d="M4 20L19 14L18 9L7 13Z" fill="#e4dcd8"/></g><g fill="#1d0a1b"><circle cx="11.5" cy="32" r="2.1"/><circle cx="23" cy="37" r="1.7"/><circle cx="30" cy="27" r="1.7"/></g><path d="M43 6C48 11 47 19 40 22M44 22.5L40 22L41 18" fill="none" stroke="#1d0a1b" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`, "0 0 50 45", "helper");
const foot = (page, pages) => el("div", { className: "foot" }, el("i"), "This line must be 5 cm long. If not, print again at 100%.", el("em", { textContent: `oddroll ${page} / ${pages}` }));
export function sheets(r, rep) {
  const dice = r.dice.flatMap((d) => Array(d.count).fill(d)), pages = []; for (let i = 0; i < dice.length; i += 4) pages.push(dice.slice(i, i + 4)); if (pages.at(-1).length > 2) pages.push([]);
  return pages.map((l, k) => {
    const s = el("div", { className: "sheet" });
    if (l.length) { const how = el("div", { className: "how" }, el("b", { textContent: r.name }), el("br"), "Heavy paper. Cut the solid lines. Score the dashed lines with an empty pen, then fold", el("br"), "so that the pictures stay outside. Glue the grey tabs inside, \"glue last\" at the end.", helper()), left = (190 - 2 * WIDTH - 10) / 2, high = l.length > 2 ? 2 * HEIGHT + 3 : HEIGHT + 1, svg = drawing(l.map((d, i) => net(d, left + (i % 2) * (WIDTH + 10), 0.5 + (i >> 1) * (HEIGHT + 2))).join(""), `0 0 190 ${high}`); svg.style.cssText = `width:190mm;height:${high}mm`; s.append(how, el("div", { className: "nets" }, svg)); }
    if (k === pages.length - 1) { s.append(rules(r, rep, l.length ? 135 : 0)); if (!l.length) { s.querySelector(".rules").style.maxHeight = "148mm"; s.append(el("div", { className: "wins" }, el("h3", { textContent: "Who won? Tick a box." }), ...r.players.map((p) => el("div", {}, el("span", { textContent: p.name }), ...Array.from({ length: 10 }, () => el("i")))))); } }
    s.append(foot(k + 1, pages.length)); return s;
  });
}
function rules(r, rep, top) {
  const box = el("div", { className: "rules" }), left = el("div", {}, el("h2", { textContent: r.name }), ...(r.story ? [el("p", { className: "story", textContent: r.story })] : []), el("ol", {}, ...rulesText(r).map((t) => el("li", { textContent: t })))), right = el("div", {}, el("h3", { textContent: "The true odds" })); box.style.top = `${top}mm`;
  if (rep.odds) { const g = rep.solved; const even = !g.tie.n && g.win.every((f) => toNumber(f) === toNumber(g.win[0])); right.append(...(even ? [el("p", { className: "chances", textContent: `Everyone has the same chance: ${outOf(g.win[0])}.` })] : g.win.map((f, i) => el("p", { className: "chances", textContent: `${winsText(r.players[i].name, f)}.` }))), ...(g.tie.n ? [el("p", { className: "chances", textContent: `It ends in a tie ${outOf(g.tie)}.` })] : [])); if (rep.loop) right.append(ring(r, rep)); else if (rep.tips.length) right.append(el("ul", {}, ...rep.tips.slice(0, 5).map((t) => el("li", { textContent: t })))); }
  right.append(el("p", { className: "note", textContent: `${r.play === "roll" ? "Counted" : "Counted for the best play on both sides,"} with perfect dice. Paper dice are never perfect, so yours will differ a little. Play for beans, points or dares.` })); box.append(left, right); return box;
}
