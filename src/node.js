// Shared by the command line and the MCP server: check a game and save it as a page and a preview picture.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { parseRecipe } from "./core/recipe.js";
import { judge, oddsLines, outOf } from "./core/report.js";
import { faceArt, INK, LABEL, move, PAPER, write } from "./core/faces.js";
import { toNumber } from "./core/engine.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
export const fileName = (name) => name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "dice";

export function gamePage(recipe) {
  const page = fs.readFileSync(path.join(root, "oddroll.html"), "utf8");
  const data = `<script type="application/json" id="game-recipe">${JSON.stringify(recipe).replace(/</g, "\\u003c")}</script>\n`;
  const at = page.lastIndexOf('<script type="module">');
  return page.slice(0, at) + data + page.slice(at);
}

// A very small painter for the paths in faces.js: it fills and strokes them into dots, twice as big, and shrinks the result.
function painter(width, height) {
  const W = width * 2, H = height * 2, px = new Uint8Array(W * H * 3);
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), dot = (i, c) => { px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; };
  const lines = (d) => { const out = []; let at = null, start = null, cur = null; for (const [, k, rest] of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) { const n = (rest.match(/-?[\d.]+/g) ?? []).map((v) => v * 2); if (k === "M") { cur = [[n[0], n[1]]]; out.push(cur); at = start = cur[0]; for (let i = 2; i < n.length; i += 2) cur.push(at = [n[i], n[i + 1]]); } else if (k === "L") for (let i = 0; i < n.length; i += 2) cur.push(at = [n[i], n[i + 1]]); else if (k === "Z") cur.push(at = start); else for (let i = 0; i < n.length; i += 6) { const p = at, q = n.slice(i, i + 6); for (let t = 1; t <= 12; t++) { const u = t / 12, v = 1 - u; cur.push([0, 1].map((a) => v * v * v * p[a] + 3 * v * v * u * q[a] + 3 * v * u * u * q[2 + a] + u * u * u * q[4 + a])); } at = [q[4], q[5]]; } } return out; };
  return {
    fill(d, color) { const c = rgb(color), polys = lines(d), ys = polys.flat().map((p) => p[1]); for (let y = Math.max(0, Math.floor(Math.min(...ys))); y < Math.min(H, Math.max(...ys)); y++) { const hits = []; for (const p of polys) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (a[1] <= y + 0.5 !== b[1] <= y + 0.5) hits.push([a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]), b[1] > a[1] ? 1 : -1]); } hits.sort((a, b) => a[0] - b[0]); let w = 0; hits.forEach(([x, s], i) => { w += s; if (w && hits[i + 1]) for (let k = Math.max(0, Math.round(x)); k < Math.min(W, Math.round(hits[i + 1][0])); k++) dot(y * W + k, c); }); } },
    stroke(d, w, color) { const c = rgb(color); for (const p of lines(d)) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1; for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - w)); y <= Math.min(H - 1, Math.max(a[1], b[1]) + w); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - w)); x <= Math.min(W - 1, Math.max(a[0], b[0]) + w); x++) { const t = Math.max(0, Math.min(1, ((x + 0.5 - a[0]) * dx + (y + 0.5 - a[1]) * dy) / l)); if (Math.hypot(x + 0.5 - a[0] - t * dx, y + 0.5 - a[1] - t * dy) <= w) dot(y * W + x, c); } } },
    png() {
      const rows = Buffer.alloc((width * 3 + 1) * height); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let c = 0; c < 3; c++) { const i = (y * 2 * W + x * 2) * 3 + c; rows[y * (width * 3 + 1) + 1 + x * 3 + c] = (px[i] + px[i + 3] + px[i + W * 3] + px[i + W * 3 + 3]) >> 2; }
      const chunk = (type, body) => { const b = Buffer.concat([Buffer.from(type), body]), out = Buffer.alloc(b.length + 8); out.writeUInt32BE(body.length); b.copy(out, 4); let crc = 0xffffffff; for (const v of b) { crc ^= v; for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1; } out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, b.length + 4); return out; };
      const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2; return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
    },
  };
}
const box = (x, y, w, h) => `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;

// Every face of every die, and a bar with the odds, as a PNG file. This is how an AI can look at its own game.
export function snapshot(recipe, report = judge(recipe)) {
  const S = 104, W = 760, top = 78, H = top + recipe.dice.length * (S + 14) + (report.odds ? 96 : 10), p = painter(W, H), say = (t, x, y, h, o = {}, color = INK) => { const g = write(t, x, y, h, o); p.stroke(g.d, g.high * 0.17, color); };
  p.fill(box(0, 0, W, H), "#ffe9e2"); say(recipe.name, W / 2, 40, 28, { wide: W - 60 });
  recipe.dice.forEach((d, i) => { const y = top + i * (S + 14); d.faces.forEach((f, j) => {
    const x = 24 + j * (S + 8), k = S / 100, put = (path) => move(path, k, x, y), tint = { c: d.color, k: INK, w: PAPER }; p.fill(box(x, y, S, S), d.color); p.fill(put(LABEL), PAPER);
    for (const a of faceArt(f)) if (a.text) say(a.text, x + S / 2, y + 0.46 * S, 26, { wide: 66 }); else if (a.fill) p.fill(put(a.d), tint[a.fill]); else p.stroke(put(a.d), a.w * k, tint[a.stroke]); });
  if (d.count > 1) say(`x${d.count}`, W - 30, y + S / 2, 22, { wide: 36 }); });
  if (report.odds) { const y = H - 84, all = report.solved, bar = ["#33102f", "#d8412f", "#0b8576", "#c97a00"], w = W - 48; let x = 24; p.fill(box(24, y, w, 30), "#c9a9a4"); all.win.forEach((f, i) => { const wide = w * toNumber(f); if (wide >= 1) p.fill(box(x, y, wide, 30), bar[i]); say(recipe.players[i].name, 24 + (w * (i + 0.5)) / all.win.length, y + 47, 13, { wide: w / all.win.length - 16 }, bar[i]); say(outOf(f), 24 + (w * (i + 0.5)) / all.win.length, y + 67, 12, { wide: w / all.win.length - 16 }, bar[i]); x += wide; }); }
  return p.png();
}

// Writes <name>.html, and <name>.png if a picture is wanted, once the game passes. Existing files are
// never replaced: the next game with the same name gets a number.
export function saveGame(input, folder, { withPicture = false } = {}) {
  const recipe = parseRecipe(input), report = judge(recipe), truth = oddsLines(recipe, report), extra = (o) => Object.defineProperties(o, { recipe: { value: recipe }, report: { value: report }, truth: { value: truth } });
  if (!report.works) return extra({ ...report });
  fs.mkdirSync(folder, { recursive: true });
  let base = path.join(folder, fileName(recipe.name));
  for (let i = 2, first = base; fs.existsSync(`${base}.html`) || fs.existsSync(`${base}.png`); i++) base = `${first}-${i}`;
  fs.writeFileSync(`${base}.html`, gamePage(recipe), { flag: "wx" });
  if (withPicture) fs.writeFileSync(`${base}.png`, snapshot(recipe, report), { flag: "wx" });
  return extra({ ...report, dice: recipe.dice, html: `${base}.html`, ...(withPicture && { picture: `${base}.png` }) });
}
