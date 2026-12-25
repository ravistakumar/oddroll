// The paper: does the flat net close into a cube, and do the pictures and tabs end up in the right place?
import test from "node:test";
import assert from "node:assert/strict";
import { CELLS, corners, fold, FOLDS, HEIGHT, SIDE, TABS, tabShape, WIDTH } from "../src/core/net.js";
import { faceArt, flips, svgFace, SYMBOLS } from "../src/core/faces.js";

const cube = fold(), key = (p) => p.map((v) => Math.round(v * 2)).join(), center = (c) => c.reduce((s, p) => s.map((v, i) => v + p[i] / 4), [0, 0, 0]), sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const at = (face) => center(cube[CELLS.findIndex((c) => c.face === face)]);
test("the net folds into the six sides of a cube, printed side out", () => {
  assert.equal(new Set(cube.map((c) => key(center(c)))).size, 6); assert.equal(new Set(cube.flat().map(key)).size, 8);
  for (const c of cube) { const n = cross(sub(c[1], c[0]), sub(c[0], c[3])), m = center(c); assert.ok(n.every((v, i) => Math.abs(v - m[i] * 2) < 1e-9), "the picture faces outward and isn't mirrored"); }
});
test("opposite faces are 1 and 6, 2 and 5, 3 and 4", () => { for (const f of [0, 1, 2]) assert.ok(at(f).every((v, i) => Math.abs(v + at(5 - f)[i]) < 1e-9)); });
test("every edge is one fold or one tab, and each tab lands on the edge it is glued to", () => {
  const edges = (i) => [0, 1, 2, 3].map((k) => [cube[i][k], cube[i][(k + 1) % 4]].map(key).sort().join("|")), seen = {}; CELLS.forEach((_, i) => edges(i).forEach((e) => (seen[e] = [...(seen[e] ?? []), i]))); assert.equal(Object.keys(seen).length, 12); for (const e of Object.values(seen)) assert.equal(e.length, 2);
  const side = { top: 0, right: 1, bottom: 2, left: 3 }, tabs = TABS.map((t) => edges(t.cell)[side[t.side]]), folds = FOLDS.map(([a, b]) => edges(a).find((e) => edges(b).includes(e))); assert.deepEqual([...tabs, ...folds].sort(), Object.keys(seen).sort());
});
test("tabs don't cover a face or each other on the flat sheet, and four dice fit on a page", () => {
  const inside = (p, q) => { let hit = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > p[1] !== q[j][1] > p[1] && p[0] < ((q[j][0] - q[i][0]) * (p[1] - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) hit = !hit; return hit; }, shapes = [...CELLS.map(corners), ...TABS.map((t) => tabShape(t))];
  for (let x = 0.013; x < 3; x += 0.04) for (let y = 0.017; y < 4.4; y += 0.04) assert.ok(shapes.filter((s) => inside([x, y], s)).length <= 1, `${x},${y}`);
  assert.ok(2 * WIDTH + 10 <= 190); assert.ok(15 + 2 * HEIGHT + 3 + 7 <= 257); assert.equal(SIDE, 27);
});
test("numbers and words that read differently upside down are underlined", () => {
  for (const f of [6, 9, 66, 16, 89, 60, "no", "on"]) assert.ok(flips(f), f); for (const f of [0, 1, 8, 11, 69, 96, 88, 2, 26, "sos", "yes", "moon"]) assert.ok(!flips(f), f); assert.equal(faceArt(6).length, 2); assert.equal(faceArt(8).length, 1);
});
test("every symbol draws inside its face, and recipe text never becomes markup", () => {
  for (const f of [...SYMBOLS, 0, 7, 10, 88, "wwwwww", "a"]) for (const p of faceArt(f)) for (const [, x, y] of p.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)) assert.ok(x >= 7 && x <= 93 && y >= 7 && y <= 87, `${f}: ${x} ${y}`);
  const out = svgFace("é<b>", { name: "<script>é", color: "#aa0000" }); assert.doesNotMatch(out, /<b>|<script/i);
});
