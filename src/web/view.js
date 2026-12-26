// The table: paper dice in 3D on a plain 2D canvas, seen straight from the side like a drawing, so every face stays sharp.
// Which face comes up is decided first, by a fair random number. Then a small physics model throws a cube, and the cube
// is turned before the throw so that the right face lands on top. The tumbling is honest physics, but it decides nothing.
import { CELLS, fold } from "../core/net.js";
import { faceArt, INK, LABEL, PAPER, svgName, write, canWrite } from "../core/faces.js";

const CUBE = fold(), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const NORMAL = CUBE.map((c) => c.reduce((s, p) => s.map((v, i) => v + p[i] / 2), [0, 0, 0])), UP = CUBE.map((c) => sub(c[0], c[3])); // outward, and the top of the picture
const apply = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)], T = (m) => [0, 1, 2].map((i) => m.map((r) => r[i])), mul = (a, b) => { const t = T(b); return a.map((r) => t.map((c) => dot(r, c))); };
const frame = (x, z) => T([x, cross(z, x), z]), unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const tidy = (m) => { const [x, , z] = T(m), n = unit(z); return frame(unit(sub(x, n.map((v) => v * dot(x, n)))), n); }; // back to a true rotation
export const spin = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
// The turn that puts a face on top with its picture upright, plus a little twist.
export function lying(face, twist = 0) { const c = CELLS.findIndex((x) => x.face === face), u = UP[c], n = NORMAL[c], local = [cross(u, n), u, n]; return mul(spin(twist), local); }
const onTop = (m) => { let best = 0, top = -2; NORMAL.forEach((n, i) => { const z = dot(m[2], n); if (z > top) { top = z; best = i; } }); return CELLS[best].face; };

// One throw: a cube, gravity, a floor, a bit of bounce and friction.
// Of a few throws, takes the one that stays lowest on the screen, so that dice roll in from the front and not over the cat.
export function tumble(face, rnd = Math.random) { let best; for (let i = 0; i < 8 && !(best?.high < 1.4); i++) { const t = toss(face, rnd); t.high = Math.max(...t.frames.map((f) => f.p[1] * S + f.p[2] * C)); if (!best || t.high < best.high) best = t; } return best; }
function toss(face, rnd) {
  const step = 1 / 360, corner = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5]), q = (a) => (rnd() - 0.5) * 2 * a, from = rnd() < 0.5 ? -1 : 1;
  let p = [0, 0, 2.6 + rnd()], v = [from * (5 + rnd() * 2), q(1.5), 1 + rnd() * 2], w = [q(9), from * (7 + rnd() * 6), q(6)], m = tidy([[q(1), q(1), q(1)], [q(1), q(1), q(1)], [q(1), q(1), q(1)]]), calm = 0; const path = [], hits = [];
  for (let k = 0; k < 1100 && calm < 24; k++) {
    v[2] -= 30 * step; p = p.map((x, i) => x + v[i] * step); const wm = [[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]], d = mul(wm, m); m = m.map((r, i) => r.map((x, j) => x + d[i][j] * step)); if (k % 4 === 0) m = tidy(m);
    let deep = 0, hard = 0;
    for (const c of corner) { const r = apply(m, c), z = p[2] + r[2]; if (z >= 0) continue; deep = Math.max(deep, -z); const s = cross(w, r), u = [v[0] + s[0], v[1] + s[1], v[2] + s[2]]; if (u[2] >= 0) continue;
      const push = (n, wish) => { const rn = cross(r, n), j = wish / (1 + 6 * dot(rn, rn)); return j; }, hit = (n, j) => { v = v.map((x, i) => x + n[i] * j); const t = cross(r, n); w = w.map((x, i) => x + t[i] * j * 6); };
      const jn = push([0, 0, 1], -u[2] * (u[2] < -1 ? 1.38 : 1)); hit([0, 0, 1], jn); hard = Math.max(hard, jn); const side = Math.hypot(u[0], u[1]); if (side > 1e-4) { const t = [-u[0] / side, -u[1] / side, 0]; hit(t, Math.min(push(t, side), jn * 0.45)); } }
    if (deep) { p[2] += deep * 0.6; v = v.map((x) => x * 0.999); w = w.map((x) => x * 0.992); } if (hard > 0.35 && (!hits.length || k * step - hits.at(-1).t > 0.045)) hits.push({ t: k * step, loud: Math.min(1, hard / 5) });
    calm = deep && Math.hypot(...v) < 0.25 && Math.hypot(...w) < 0.35 && Math.max(...m[2].map(Math.abs)) > 0.995 ? calm + 1 : 0; if (k % 6 === 0) path.push({ p, m });
  }
  // Turn the whole throw so that it ends in the right place, with the right face up and its picture nearly upright.
  const end = path.at(-1), was = onTop(end.m), pick = lying(face), flat = lying(was), relabel = mul(T(flat), pick), last = mul(end.m, relabel), top = apply(last, UP[CELLS.findIndex((x) => x.face === face)]), twist = Math.atan2(top[1], top[0]) - Math.PI / 2, want = q(0.3), whole = spin(want - twist), goal = lying(face, want);
  const n = path.length, frames = path.map((f, i) => { let mm = mul(whole, mul(f.m, relabel)), z = f.p[2]; const k = Math.max(0, (i - n + 9) / 8); if (k > 0) { mm = tidy(mm.map((r, a) => r.map((x, b) => x + (goal[a][b] - x) * k))); z += (0.5 - z) * k; } const o = apply(whole, sub(f.p, end.p)); return { m: mm, p: [o[0], o[1], z] }; });
  return { frames, hits, long: n / 60 };
}

const TILT = 54 * Math.PI / 180, S = Math.sin(TILT), C = Math.cos(TILT), EYE = [0, -C, S], LIGHT = unit([-0.45, -0.5, 1]);
const paths = new Map(), path = (d) => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };
const SQUARE = "M0 0L100 0L100 100L0 100Z";
function drawFace(x, face, def) {
  x.fillStyle = def.color; x.fill(path(SQUARE)); x.fillStyle = PAPER; x.fill(path(LABEL)); const tint = { c: def.color, k: INK, w: PAPER }; x.lineCap = x.lineJoin = "round";
  for (const p of faceArt(face)) if (p.text) { x.fillStyle = INK; x.font = `800 ${p.size}px system-ui, sans-serif`; x.textAlign = "center"; x.fillText(p.text, 50, 46 + p.size * 0.36); } else if (p.fill) { x.fillStyle = tint[p.fill]; x.fill(path(p.d)); } else { x.strokeStyle = tint[p.stroke]; x.lineWidth = p.w; x.stroke(path(p.d)); }
  x.strokeStyle = x.fillStyle = "#fff"; if (canWrite(def.name)) { x.lineWidth = 1.15; x.stroke(path(write(def.name, 50, 93.5, 6, { gap: 40, wide: 78 }).d)); }
}

export function makeTable(canvas, { sound = () => {} } = {}) {
  const x = canvas.getContext("2d"); let dice = [], w = 0, h = 0, k = 1, unitPx = 80, mid = [0, 0], cloth = null, top = 0;
  const at = ([a, b, c]) => [mid[0] + a * unitPx, mid[1] - (b * S + c * C) * unitPx];
  function size(units, edge) { if (!canvas.clientWidth) return; // units: how many die widths fit across; edge: where the far side of the table is, in CSS pixels
    k = Math.min(2, devicePixelRatio || 1); const cw = canvas.clientWidth, ch = canvas.clientHeight; top = edge; unitPx = Math.min(cw / units[0], (ch - edge) / (units[1] * S + 0.4)); mid = [cw / 2, edge + (ch - edge) * units[2]];
    if (w === cw && h === ch && canvas.width === Math.round(cw * k) && cloth?.edge === edge && cloth.u === unitPx) return; w = cw; h = ch; canvas.width = Math.round(cw * k); canvas.height = Math.round(ch * k);
    cloth = document.createElement("canvas"); cloth.width = canvas.width; cloth.height = canvas.height; cloth.edge = edge; cloth.u = unitPx; const c = cloth.getContext("2d"); c.scale(k, k); c.fillStyle = "#fff6f1"; c.fillRect(0, edge, cw, ch - edge); c.fillStyle = "rgba(233, 96, 104, .3)"; const g = Math.max(26, Math.min(44, cw / 26)), gy = g * S;
    for (let i = -Math.ceil(cw / g / 2) * 2 - 0.5; i * g < cw; i += 2) c.fillRect(cw / 2 + i * g, edge, g, ch - edge); for (let y = edge; y < ch; y += gy * 2) c.fillRect(0, y, cw, gy);
    const shade = c.createLinearGradient(0, edge, 0, edge + 26); shade.addColorStop(0, "rgba(51,16,47,.22)"); shade.addColorStop(1, "rgba(51,16,47,0)"); c.fillStyle = shade; c.fillRect(0, edge, cw, 26);
  }
  const poly = (pts) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); };
  const hull = (pts) => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l) => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(p), ...half(p.reverse())]; };
  const pose = (d) => ({ p: d.p, m: d.m, s: (d.scale ?? 1) });
  function shadow(d) { const { p, m, s } = pose(d), pts = (d.sheet ?? CUBE).flat().map((c) => { const r = apply(m, c), z = p[2] + r[2] * s; return at([p[0] + r[0] * s + z * 0.42, p[1] + r[1] * s - z * 0.1, 0]); }); poly(hull(pts)); x.fillStyle = `rgba(51,16,47,${(0.24 * (d.sheet ? d.folded : 1)) / (1 + Math.max(0, p[2] - 0.5) * 0.35)})`; x.fill(); }
  // A die that is still being folded: the far parts first, and plain paper where you see the inside.
  function sheet(d) {
    const { p, m, s } = pose(d), mid = (q) => q.reduce((a, v) => a.map((o, j) => o + v[j] / 4), [0, 0, 0]);
    d.sheet.map((c, i) => { const q = c.map((v) => apply(m, v)); return { q, i, far: dot(mid(q), EYE), n: cross(sub(q[1], q[0]), sub(q[0], q[3])) }; }).sort((a, b) => a.far - b.far).forEach(({ q: r, i, n }) => {
      const q = r.map((v) => at([p[0] + v[0] * s, p[1] + v[1] * s, p[2] + v[2] * s])), front = dot(n, EYE) > 0; if (front) { x.save(); x.transform((q[1][0] - q[0][0]) / 100, (q[1][1] - q[0][1]) / 100, (q[3][0] - q[0][0]) / 100, (q[3][1] - q[0][1]) / 100, q[0][0], q[0][1]); drawFace(x, d.def.faces[CELLS[i].face], d.def); x.restore(); }
      poly(q); x.fillStyle = front ? `rgba(51,16,47,${Math.max(0, 0.34 - dot(n, LIGHT) * 0.38)})` : "#efe4da"; x.fill(); x.lineJoin = "round"; x.lineWidth = Math.max(1.5, unitPx * s * 0.035); x.strokeStyle = d.def.color; x.stroke(); });
  }
  function die(d) {
    if (d.sheet) { sheet(d); return; }
    const { p, m, s } = pose(d); x.globalAlpha = d.alpha ?? 1;
    if (d.ring) { const o = [[-0.62, -0.62], [0.62, -0.62], [0.62, 0.62], [-0.62, 0.62]].map(([a, b]) => at([p[0] + a * s, p[1] + b * s, 0])); poly(o); x.setLineDash([unitPx * 0.12, unitPx * 0.1]); x.lineWidth = Math.max(2, unitPx * 0.05); x.strokeStyle = INK; x.stroke(); x.setLineDash([]); }
    CUBE.forEach((c, i) => { const n = apply(m, NORMAL[i]); if (dot(n, EYE) <= 0.001) return; const q = c.map((v) => { const r = apply(m, v); return at([p[0] + r[0] * s, p[1] + r[1] * s, p[2] + r[2] * s]); });
      x.save(); x.transform((q[1][0] - q[0][0]) / 100, (q[1][1] - q[0][1]) / 100, (q[3][0] - q[0][0]) / 100, (q[3][1] - q[0][1]) / 100, q[0][0], q[0][1]); drawFace(x, d.def.faces[CELLS[i].face], d.def); x.restore();
      const lit = dot(n, LIGHT); poly(q); x.fillStyle = `rgba(51,16,47,${Math.max(0, 0.34 - lit * 0.38)})`; x.fill(); x.lineJoin = "round"; x.lineWidth = Math.max(1.5, unitPx * s * 0.035); x.strokeStyle = d.def.color; x.stroke(); x.strokeStyle = "rgba(51,16,47,.16)"; x.stroke(); });
    x.globalAlpha = 1;
  }
  function move(now) { for (const d of dice) { const a = d.act; if (!a) continue; const t = (now - a.start) / 1000; if (t < 0) continue;
    if (a.fold) { const u = Math.min(1, t / a.long), e = u * u * (3 - 2 * u); d.scale = a.s0 + (a.s1 - a.s0) * e; d.m = lying(0, a.twist * e); d.sheet = fold(e); d.folded = e; d.p[2] = -Math.min(...d.sheet.flat().map((c) => c[2])) * d.scale; if (u === 1) { d.sheet = null; d.act = null; sound(0.45); a.done(); } continue; }
    if (a.frames) { while (a.hits.length && a.hits[0].t <= t) sound(a.hits.shift().loud); const i = Math.min(a.frames.length - 1, t * 60), f = a.frames[Math.floor(i)], g = a.frames[Math.min(a.frames.length - 1, Math.floor(i) + 1)], u = i % 1; d.m = f.m; d.p = f.p.map((v, j) => (v + (g.p[j] - v) * u) * d.scale + a.to[j]); d.alpha = 1; if (i >= a.frames.length - 1) { d.act = null; a.done(); } }
    else { const u = Math.min(1, t / a.long), e = u * u * (3 - 2 * u); d.p = [0, 1, 2].map((j) => a.from[j] + (a.to[j] - a.from[j]) * e); d.p[2] += a.high * 4 * u * (1 - u); d.m = u < 1 ? tidy(mul(spin(a.turn * e), a.m0.map((r, i) => r.map((v, j) => v + (a.m1[i][j] - v) * e)))) : a.m1; d.scale = a.s0 + (a.s1 - a.s0) * e; if (u === 1) { d.act = null; if (a.high > 0.2) sound(0.25); a.done(); } } } }
  function draw(now) { move(now); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, canvas.width, canvas.height); if (cloth?.width && cloth.height) x.drawImage(cloth, 0, 0); x.scale(k, k); const l = [...dice].filter((d) => (d.alpha ?? 1) > 0).sort((a, b) => b.p[1] - a.p[1]); x.save(); x.beginPath(); x.rect(0, top, 1e4, 1e4); x.clip(); for (const d of l) shadow(d); x.restore(); for (const d of l) die(d); }
  return {
    size, draw, at, get dice() { return dice; }, get unit() { return unitPx; }, get edge() { return top; }, up: (y) => (mid[1] - y) / (unitPx * S), showing: (d) => d.def.faces[onTop(d.m)],
    set(list) { for (const d of dice) d.act?.done(); dice = list; },
    make: (def, p, face = 0, twist = 0) => ({ def, p: [p[0], p[1], 0.5], m: lying(face, twist), face, scale: 1, alpha: 1 }),
    // Both return a promise that is kept when the die lies still.
    throw(d, face, to, { wait = 0, calm = false } = {}) { d.face = face; d.ring = false; d.scale = d.scale || 1; if (calm) { d.p = [to[0], to[1], 0.5 * d.scale]; d.m = lying(face, (Math.random() - 0.5) * 0.3); d.alpha = 1; return new Promise((r) => setTimeout(r, 250)); } const t = tumble(face); if (wait) d.alpha = d.alpha ?? 1; return new Promise((done) => { d.act?.done(); d.act = { frames: t.frames, hits: t.hits, start: performance.now() + wait * 1000, to: [to[0], to[1], 0], done }; }); },
    // A flat sheet of paper that folds itself into the die.
    unfolded(d, scale) { d.sheet = fold(0); d.folded = 0; d.scale = scale; d.m = lying(0); d.face = 0; d.alpha = 1; d.p[2] = -0.5 * scale; },
    foldUp(d, { scale = 1, long = 1.1, wait = 0 } = {}) { return new Promise((done) => { d.act = { fold: true, s0: d.scale, s1: scale, long, twist: (Math.random() - 0.5) * 0.3, start: performance.now() + wait * 1000, done, from: null, to: [...d.p] }; }); },
    hop(d, to, { scale = d.scale, high = 0.9, long = 0.5, wait = 0, turn = 0, face = d.face, calm = false } = {}) { d.face = face; const m1 = lying(face), p = [to[0], to[1], 0.5 * scale]; if (calm) { d.p = p; d.scale = scale; d.m = m1; return Promise.resolve(); } return new Promise((done) => { d.act?.done(); d.act = { from: d.p, to: p, m0: d.m, m1, s0: d.scale, s1: scale, high, long, turn, start: performance.now() + wait * 1000, done }; }); },
  };
}
