// The cut-out for one paper die: a column of four squares with one square on each side of the second, and seven tabs.
// Measured in millimetres. The page folds the same net on screen, so the picture and the paper always agree.
export const SIDE = 27;
export const TAB = 7;
// Where each face of the recipe goes. Faces 1 and 6, 2 and 5, and 3 and 4 end up on opposite sides, as on an ordinary die.
export const CELLS = [{ col: 1, row: 1, face: 0 }, { col: 1, row: 0, face: 1 }, { col: 1, row: 2, face: 4 }, { col: 1, row: 3, face: 5 }, { col: 0, row: 1, face: 2 }, { col: 2, row: 1, face: 3 }];
export const FOLDS = [[0, 1], [0, 2], [2, 3], [0, 4], [0, 5]]; // cell to cell, starting from the middle of the cross
// Tabs hang on the edges of a cell that have no neighbor in the net. Each glues under the edge that folds onto it.
export const TABS = [{ cell: 1, side: "left" }, { cell: 1, side: "right" }, { cell: 2, side: "left" }, { cell: 2, side: "right" }, { cell: 3, side: "left" }, { cell: 3, side: "right" }, { cell: 3, side: "bottom" }];
export const WIDTH = 3 * SIDE;
export const HEIGHT = 4 * SIDE + TAB;
export const corners = ({ col, row }) => [[col, row], [col + 1, row], [col + 1, row + 1], [col, row + 1]];
const EDGE = { top: [0, 1], right: [1, 2], bottom: [2, 3], left: [3, 0] }, OUT = { top: [0, -1], right: [1, 0], bottom: [0, 1], left: [-1, 0] };
export function tabShape({ cell, side }, slope = 0.18) { const c = corners(CELLS[cell]), [i, j] = EDGE[side], a = c[i], b = c[j], o = OUT[side], t = TAB / SIDE, mix = (k) => [a[0] + (b[0] - a[0]) * k + o[0] * t, a[1] + (b[1] - a[1]) * k + o[1] * t]; return [a, mix(slope), mix(1 - slope), b]; }

// Folds the net into a cube, 1 unit wide and printed side out. Gives each cell its corner points in space,
// in the order top left, top right, bottom right, bottom left. x is right, y is up the page, z is towards the reader.
// "part" stops the folding on the way: 0 is the flat sheet and 1 the finished cube.
export function fold(part = 1) {
  const flat = ([x, y]) => [x - 1.5, 1.5 - y, 0.5], sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const turn = (p, at, axis) => { const v = sub(p, at), c = cross(axis, v), d = dot(axis, v); return at.map((o, i) => o + c[i] + axis[i] * d); }; // 90 degrees around an edge
  const a90 = (part * Math.PI) / 2, bend = part === 1 ? turn : (p, at, axis) => { const v = sub(p, at), q = sub(turn(p, at, axis), at), d = dot(axis, v); return at.map((o, i) => o + axis[i] * d + (v[i] - axis[i] * d) * Math.cos(a90) + (q[i] - axis[i] * d) * Math.sin(a90)); };
  const place = CELLS.map((c) => corners(c).map(flat)), kids = (i) => FOLDS.filter(([a]) => a === i).flatMap(([, b]) => [b, ...kids(b)]);
  for (const [a, b] of [...FOLDS].reverse()) { // the outermost folds first
    const A = corners(CELLS[a]).map(flat), B = corners(CELLS[b]).map(flat), hinge = A.filter((p) => B.some((q) => dot(sub(p, q), sub(p, q)) < 1e-9)); let axis = sub(hinge[1], hinge[0]);
    const mid = B.reduce((s, p) => s.map((v, i) => v + p[i] / 4), [0, 0, 0]); if (turn(mid, hinge[0], axis)[2] > 0.5) axis = axis.map((v) => -v); // fold away from the reader
    for (const k of [b, ...kids(b)]) place[k] = place[k].map((p) => bend(p, hinge[0], axis));
  }
  return place;
}
