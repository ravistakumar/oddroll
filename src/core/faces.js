// Draws what goes on a face, as plain SVG path strings in a box of 100 x 100. The page, the printer and the preview picture all use these.
export const INK = "#33102f";
export const PAPER = "#fffaf3";
const O = (x, y, rx, ry = rx) => { const a = rx * 0.5523, b = ry * 0.5523; return `M${x} ${y - ry}C${x + a} ${y - ry} ${x + rx} ${y - b} ${x + rx} ${y}C${x + rx} ${y + b} ${x + a} ${y + ry} ${x} ${y + ry}C${x - a} ${y + ry} ${x - rx} ${y + b} ${x - rx} ${y}C${x - rx} ${y - b} ${x - a} ${y - ry} ${x} ${y - ry}Z`; };
const f = (d, fill = "c") => ({ d, fill }), s = (d, w = 6, stroke = "k") => ({ d, stroke, w }), eyes = (x1, x2, y, r = 5) => f(O(x1, y, r) + O(x2, y, r), "k");
const ART = {
  star: [f("M50 6L63 36L95 39L71 60L78 92L50 75L22 92L29 60L5 39L37 36Z")],
  heart: [f("M50 90C10 60 4 42 8 27C13 9 38 7 50 28C62 7 87 9 92 27C96 42 90 60 50 90Z")],
  moon: [f("M62 6C30 10 12 32 14 56C16 82 42 98 68 92C76 90 84 85 88 79C62 82 44 68 42 48C40 30 48 14 62 6Z")],
  sun: [s("M50 4L50 16M50 84L50 96M4 50L16 50M84 50L96 50M18 18L26 26M74 74L82 82M82 18L74 26M26 74L18 82", 8, "c"), f(O(50, 50, 24))],
  bolt: [f("M60 4L18 56L46 56L36 96L82 40L53 40Z")],
  ghost: [f("M14 92L14 46C14 20 30 6 50 6C70 6 86 20 86 46L86 92L74 80L62 92L50 80L38 92L26 80Z"), eyes(38, 62, 42, 7), f(O(50, 60, 6, 8), "k")],
  cat: [f("M12 8L36 24C45 21 55 21 64 24L88 8L88 56C88 78 71 92 50 92C29 92 12 78 12 56Z"), eyes(34, 66, 50, 6), f("M43 62L57 62L50 70Z", "k"), s("M50 70L50 76M8 60L26 63M8 74L26 71M92 60L74 63M92 74L74 71", 4)],
  mouse: [f(O(24, 28, 20) + O(76, 28, 20)), f(O(24, 28, 10) + O(76, 28, 10), "w"), f("M50 24C74 24 84 42 78 60C74 76 60 92 50 92C40 92 26 76 22 60C16 42 26 24 50 24Z"), eyes(38, 62, 54, 5), f(O(50, 88, 8, 7), "k")],
  dog: [f("M24 20C36 12 64 12 76 20C84 40 80 90 50 90C20 90 16 40 24 20Z"), f("M24 18C8 18 2 40 6 64C14 72 24 62 26 48ZM76 18C92 18 98 40 94 64C86 72 76 62 74 48Z", "k"), eyes(38, 62, 44, 5), f("M38 58C42 54 58 54 62 58C60 68 54 70 50 70C46 70 40 68 38 58Z", "k"), s("M50 70L50 80", 4)],
  fish: [f("M4 50C22 20 54 18 72 44L94 24L94 76L72 56C54 82 22 80 4 50Z"), f(O(26, 45, 6), "k"), s("M44 34C50 44 50 56 44 66", 4)],
  cheese: [f("M6 56L78 16C90 24 94 40 94 56L94 88L6 88Z"), s("M8 57L93 57", 4), f(O(30, 73, 8) + O(62, 76, 7) + O(70, 38, 7), "w")],
  sock: [f("M36 6L74 6L74 50C74 62 66 66 56 72L36 88C24 96 8 86 12 72C14 64 24 60 30 54C34 50 36 46 36 40Z"), f("M36 6L74 6L74 22L36 22Z", "k"), s("M54 72C48 66 48 58 52 52", 4, "w")],
  bone: [f("M30 60C16 56 6 66 12 78C10 90 26 94 32 84C38 78 36 72 40 66L66 40C72 36 78 38 84 32C94 26 90 10 78 12C66 6 56 16 60 30L30 60Z")],
  leaf: [f("M10 90C4 40 30 8 92 8C94 66 64 96 10 90Z"), s("M10 90L64 36M34 66L34 44M48 52L70 52", 5, "w")],
  crown: [f("M8 26L30 48L50 14L70 48L92 26L84 84L16 84Z"), f(O(8, 24, 6) + O(50, 12, 6) + O(92, 24, 6)), s("M18 72L82 72", 5, "w")],
  cloud: [f("M26 80C8 80 2 58 18 50C16 30 38 20 50 34C62 18 86 28 82 48C98 52 96 80 78 80Z")],
  drop: [f("M50 6C66 32 80 48 80 64C80 82 66 94 50 94C34 94 20 82 20 64C20 48 34 32 50 6Z"), s("M34 66C35 75 41 80 48 81", 5, "w")],
  egg: [f("M50 6C70 6 84 40 84 60C84 80 70 94 50 94C30 94 16 80 16 60C16 40 30 6 50 6Z"), s("M17 58L30 48L42 60L54 48L66 60L83 48", 5, "w")],
  flower: [f(O(50, 24, 18) + O(76, 43, 18) + O(66, 73, 18) + O(34, 73, 18) + O(24, 43, 18)), f(O(50, 51, 13), "w")],
  key: [f(O(28, 50, 24)), f(O(28, 50, 10), "w"), f("M50 44L94 44L94 68L84 68L84 56L76 56L76 66L66 66L66 56L50 56Z")],
  bomb: [f(O(44, 60, 34)), f("M60 18L76 34L68 42L52 26Z", "k"), s("M70 26C78 12 86 14 90 8", 5), s("M26 58C27 48 33 42 42 40", 5, "w")],
  biscuit: [f(O(50, 50, 42)), f(O(34, 34, 6) + O(60, 28, 5) + O(70, 52, 6) + O(44, 58, 6) + O(28, 60, 4) + O(58, 76, 6), "k")],
  paw: [f("M50 48C66 48 80 66 78 78C76 92 60 86 50 86C40 86 24 92 22 78C20 66 34 48 50 48Z" + O(18, 44, 10, 13) + O(38, 24, 10, 14) + O(62, 24, 10, 14) + O(82, 44, 10, 13))],
  bean: [f("M24 14C44 2 58 16 62 32C66 48 78 50 86 62C96 80 76 98 56 90C28 80 2 32 24 14Z"), s("M28 28C34 44 42 58 56 68", 5, "w")],
  spoon: [f(O(50, 28, 20, 24)), s("M50 50L50 92", 11, "c"), s("M42 18C39 24 39 30 41 35", 5, "w")],
  frog: [f(O(28, 26, 16) + O(72, 26, 16)), f(O(50, 58, 42, 32)), f(O(28, 26, 9) + O(72, 26, 9), "w"), eyes(28, 72, 26, 5), s("M26 64C38 78 62 78 74 64", 5)],
};
export const SYMBOLS = Object.keys(ART);

// A small round alphabet: [width, path], 100 high.
const G = {
  0: [62, "M31 0C10 0 0 20 0 50C0 80 10 100 31 100C52 100 62 80 62 50C62 20 52 0 31 0Z"], 1: [26, "M0 20L25 0L25 100"], 2: [58, "M2 27C4 9 14 0 29 0C46 0 57 10 57 27C57 48 30 62 2 100L58 100"],
  3: [58, "M4 0L54 0L26 39C46 37 58 50 58 69C58 88 45 100 28 100C14 100 4 92 1 80"], 4: [66, "M46 100L46 0L0 70L66 70"], 5: [58, "M52 0L10 0L6 44C14 38 22 36 30 36C47 36 58 48 58 67C58 87 46 100 28 100C14 100 5 93 1 82"],
  6: [60, "M44 0C18 20 0 44 0 68C0 88 12 100 30 100C48 100 60 88 60 69C60 50 48 39 31 39C16 39 5 48 1 62"], 7: [56, "M0 0L56 0L20 100"], 8: [58, "M29 46C14 46 4 37 4 23C4 9 14 0 29 0C44 0 54 9 54 23C54 37 44 46 29 46C12 46 0 56 0 73C0 90 12 100 29 100C46 100 58 90 58 73C58 56 46 46 29 46Z"],
  9: [60, "M16 100C42 80 60 56 60 32C60 12 48 0 30 0C12 0 0 12 0 31C0 50 12 61 29 61C44 61 55 52 59 38"],
  A: [70, "M0 100L35 0L70 100M13 66L57 66"], B: [58, "M0 0L0 100L30 100C48 100 58 90 58 74C58 58 48 49 30 49L0 49M0 0L27 0C43 0 52 9 52 24C52 40 43 49 27 49"], C: [66, "M66 20C58 7 48 0 36 0C14 0 0 20 0 50C0 80 14 100 36 100C48 100 58 93 66 80"],
  D: [64, "M0 0L0 100L24 100C50 100 64 82 64 50C64 18 50 0 24 0Z"], E: [50, "M50 0L0 0L0 100L50 100M0 49L42 49"], F: [50, "M50 0L0 0L0 100M0 49L42 49"], G: [68, "M66 20C58 7 48 0 36 0C14 0 0 20 0 50C0 80 14 100 36 100C54 100 67 88 68 56L40 56"],
  H: [62, "M0 0L0 100M62 0L62 100M0 49L62 49"], I: [2, "M1 0L1 100"], J: [44, "M44 0L44 70C44 90 36 100 22 100C9 100 1 92 0 78"], K: [60, "M0 0L0 100M58 0L0 60M21 40L60 100"], L: [48, "M0 0L0 100L48 100"], M: [78, "M0 100L6 0L39 66L72 0L78 100"],
  N: [62, "M0 100L0 0L62 100L62 0"], O: [74, "M37 0C14 0 0 20 0 50C0 80 14 100 37 100C60 100 74 80 74 50C74 20 60 0 37 0Z"], P: [54, "M0 100L0 0L28 0C45 0 54 11 54 28C54 45 45 56 28 56L0 56"], Q: [74, "M37 0C14 0 0 20 0 50C0 80 14 100 37 100C60 100 74 80 74 50C74 20 60 0 37 0ZM48 76L74 104"],
  R: [58, "M0 100L0 0L28 0C45 0 54 11 54 28C54 45 45 56 28 56L0 56M28 56L58 100"], S: [56, "M53 18C49 6 40 0 28 0C12 0 2 9 2 24C2 40 14 45 28 49C44 53 56 59 56 75C56 91 45 100 28 100C13 100 3 93 0 80"], T: [62, "M0 0L62 0M31 0L31 100"], U: [62, "M0 0L0 64C0 88 12 100 31 100C50 100 62 88 62 64L62 0"],
  V: [66, "M0 0L33 100L66 0"], W: [92, "M0 0L22 100L46 20L70 100L92 0"], X: [60, "M0 0L60 100M60 0L0 100"], Y: [62, "M0 0L31 50L62 0M31 50L31 100"], Z: [58, "M2 0L56 0L0 100L58 100"],
  "!": [2, "M1 0L1 66M1 96L1 100"], "?": [50, "M0 22C3 7 12 0 25 0C41 0 50 10 50 24C50 42 26 44 26 66M26 96L26 100"], "+": [48, "M0 54L48 54M24 30L24 78"], "-": [36, "M0 54L36 54"], ".": [2, "M1 96L1 100"], ",": [6, "M6 94L1 112"], "'": [2, "M1 0L1 20"], "/": [40, "M0 106L40 -6"], ":": [2, "M1 40L1 44M1 92L1 96"], "%": [76, "M8 100L68 0M14 0C5 0 0 8 0 20C0 32 5 40 14 40C23 40 28 32 28 20C28 8 23 0 14 0ZM62 60C53 60 48 68 48 80C48 92 53 100 62 100C71 100 76 92 76 80C76 68 71 60 62 60Z"], " ": [22, ""],
};
const plain = (t) => String(t).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
// Can this alphabet write it? Accents and other scripts use the browser's own letters instead.
export const canWrite = (t) => [...String(t).toUpperCase()].every((c) => G[c]);
export const move = (d, k, x, y) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${+(a * k + x).toFixed(2)} ${+(b * k + y).toFixed(2)}`);
// One line of text as a path to stroke. "at" is the left, middle or right end.
export function write(text, x, y, high, { align = "middle", gap = 27, wide = Infinity } = {}) {
  const cs = [...plain(text)].map((c) => G[c] ?? G["?"]), w = cs.reduce((a, c) => a + c[0] + gap, -gap), k = Math.min(high / 100, wide / w); let at = x - (align === "middle" ? (w * k) / 2 : align === "end" ? w * k : 0), d = ""; const top = y - k * 50;
  for (const [cw, p] of cs) { d += move(p, k, at, top); at += (cw + gap) * k; } return { d, high: k * 100, width: w * k };
}

// Upside down, some numbers and words turn into others: 6 and 9, or NO and ON. Those get a line below them.
const TURN = { 0: "0", 1: "1", 6: "9", 8: "8", 9: "6", H: "H", I: "I", N: "N", O: "O", S: "S", X: "X", Z: "Z", M: "W", W: "M" };
export function flips(face) { if (SYMBOLS.includes(face)) return false; const t = [...String(face).toUpperCase()], u = t.map((c) => TURN[c]).reverse(); return !u.includes(undefined) && u.join("") !== t.join("") && !(typeof face === "number" && t.every((c) => c === "0" || c === "1")); }

// The picture in the middle of a face: paths to fill or stroke with the die's color (c), ink (k) or paper (w).
export function faceArt(face) {
  if (ART[face]) return ART[face].map((p) => ({ ...p, d: move(p.d, 0.68, 16, 13), ...(p.w && { w: p.w * 0.68 }) }));
  const t = String(face).toUpperCase(), number = typeof face === "number";
  if (!canWrite(t)) return [{ text: t, size: Math.min(34, 92 / [...t].length), stroke: "k" }, ...(flips(face) ? [s("M30 76L70 76", 5)] : [])];
  const g = write(t, 50, 46, number ? (t.length > 1 ? 42 : 48) : 34, { gap: number ? 30 : 34, wide: 66 }), w = Math.min(number ? 9.5 : 7, g.high * 0.19), y = 46 + g.high / 2 + w / 2 + 6;
  return [s(g.d, w), ...(flips(face) ? [s(`M${50 - g.width / 2} ${y}L${50 + g.width / 2} ${y}`, 4)] : [])];
}
export const LABEL = "M17 7L83 7C89 7 93 11 93 17L93 77C93 83 89 87 83 87L17 87C11 87 7 83 7 77L7 17C7 11 11 7 17 7Z"; // the white part of a face
const safe = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export function svgFace(face, die) {
  const tint = { c: die.color, k: INK, w: PAPER };
  const art = faceArt(face).map((p) => (p.text ? `<text x="50" y="${46 + p.size * 0.36}" font-size="${p.size}" font-weight="800" text-anchor="middle" fill="${INK}">${safe(p.text)}</text>` : p.fill ? `<path d="${p.d}" fill="${tint[p.fill]}"/>` : `<path d="${p.d}" fill="none" stroke="${tint[p.stroke]}" stroke-width="${+p.w.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`)).join("");
  return `<path d="M0 0L100 0L100 100L0 100Z" fill="${die.color}"/><path d="${LABEL}" fill="${PAPER}"/>${art}${svgName(die.name)}`;
}
export function svgName(name) { if (!canWrite(name)) return `<text x="50" y="96.300" font-size="7.500" font-weight="700" text-anchor="middle" fill="#fff">${safe(name)}</text>`; const g = write(name, 50, 93.5, 6, { gap: 40, wide: 78 }); return `<path d="${g.d}" fill="none" stroke="#fff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/>`; }
