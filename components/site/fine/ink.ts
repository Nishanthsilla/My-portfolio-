/**
 * A tiny "ink and paper" kit for the footer cartoon: shapes with a brushed outline that swells and
 * thins, redrawn a little differently on every drawing (so the lines are alive), over flat colour.
 */
export type P = [number, number];
type Ctx = CanvasRenderingContext2D;

export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** smooth 1-D noise, −1…1 */
export const noise = (x: number, seed = 0) => {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (hash(i + seed * 57.3) * (1 - u) + hash(i + 1 + seed * 57.3) * u) * 2 - 1;
};
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ramp = (t: number, a: number, b: number) => { const v = clamp((t - a) / (b - a)); return v * v * (3 - 2 * v); };

/** a smooth line through points (Catmull–Rom); a point written twice is a corner */
export function curve(pts: P[], closed = false, step = 5): P[] {
  const n = pts.length, out: P[] = [];
  const at = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (len < 0.01) continue;
    const k = Math.max(2, Math.ceil(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)) as P);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export type Pen = {
  ctx: Ctx;
  /** which drawing this is; the wobble changes with it */
  boil: number;
  ink: string;
};

/** push a line around a little, differently on each drawing */
function wobble(line: P[], pen: Pen, seed: number, amt: number): P[] {
  const s = seed + pen.boil * 13.7;
  return line.map(([x, y], i) => [x + noise(i * 0.16, s) * amt, y + noise(i * 0.16 + 40, s + 5) * amt]);
}

function trace(ctx: Ctx, line: P[], closed: boolean) {
  ctx.beginPath();
  line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (closed) ctx.closePath();
}

/** a brush line: a filled ribbon whose width swells and thins along the way */
export function brush(pen: Pen, line: P[], w: number, seed: number, closed = false, color = pen.ink) {
  const n = line.length;
  if (n < 2) return;
  const L: P[] = [], R: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = line[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1;
    const ends = closed ? 1 : Math.min(1, 0.35 + Math.min(i, n - 1 - i) / 5);
    // heavier underneath and on the right, as if the light came from the top left
    const heavy = 1 + 0.28 * (dx / m) * -1 * (closed ? 1 : 0);
    const h = (w / 2) * (0.92 + 0.34 * noise(i * 0.13, seed + 9)) * ends * heavy;
    L.push([line[i][0] - (dy / m) * h, line[i][1] + (dx / m) * h]);
    R.push([line[i][0] + (dy / m) * h, line[i][1] - (dx / m) * h]);
  }
  const { ctx } = pen;
  ctx.fillStyle = color;
  ctx.beginPath();
  L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (closed) {
    ctx.closePath();
    R.reverse().forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  } else R.reverse().forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
}

type Opt = { fill?: string; w?: number; seed?: number; wob?: number; closed?: boolean; color?: string; sharp?: boolean };
/** a filled, outlined shape */
export function shape(pen: Pen, pts: P[], { fill, w = 3, seed = 1, wob = 0.7, closed = true, color, sharp }: Opt = {}) {
  const base = sharp ? bowed(pts, closed) : curve(pts, closed);
  const line = wobble(base, pen, seed, wob);
  if (fill) {
    trace(pen.ctx, line, true);
    pen.ctx.fillStyle = fill;
    pen.ctx.fill();
  }
  if (w > 0) brush(pen, line, w, seed, closed, color);
  return line;
}
export const stroke = (pen: Pen, pts: P[], w = 2.4, seed = 1, wob = 0.6, color?: string) => shape(pen, pts, { w, seed, wob, closed: false, color });

/** straight-ish sides with a slight bow, and sharp corners */
function bowed(pts: P[], closed: boolean): P[] {
  const out: P[] = [], n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i], b = pts[(i + 1) % n], len = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(2, Math.ceil(len / 6));
    const bow = (hash(i * 3.1) - 0.5) * 0.03 * len;
    for (let j = 0; j < k; j++) {
      const t = j / k, o = Math.sin(t * Math.PI) * bow;
      out.push([mix(a[0], b[0], t) - ((b[1] - a[1]) / (len || 1)) * o, mix(a[1], b[1], t) + ((b[0] - a[0]) / (len || 1)) * o]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}
export const box = (x: number, y: number, w: number, h: number, skew = 0): P[] => [[x, y], [x + w, y + skew], [x + w, y + h + skew], [x, y + h]];
export function oval(cx: number, cy: number, rx: number, ry: number, n = 10, turn = 0): P[] {
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as P; });
}

/** watercolour paper: soft blotches, a little grain and a few fibres, multiplied over the picture */
export function paper(size = 512): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d")!, img = x.createImageData(size, size);
  const lat = (n: number, s: number) => { // tiling value noise
    const g = Array.from({ length: n * n }, (_, i) => hash(i * 1.7 + s));
    return (u: number, v: number) => {
      const a = u * n, b = v * n, i = Math.floor(a), j = Math.floor(b), f = a - i, h = b - j, p = f * f * (3 - 2 * f), q = h * h * (3 - 2 * h);
      const at = (r: number, t: number) => g[(((t % n) + n) % n) * n + (((r % n) + n) % n)];
      return mix(mix(at(i, j), at(i + 1, j), p), mix(at(i, j + 1), at(i + 1, j + 1), p), q);
    };
  };
  const A = lat(4, 1), B = lat(9, 2), C = lat(26, 3), D = lat(90, 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size;
    const blot = A(u, v) * 0.5 + B(u, v) * 0.32 + C(u, v) * 0.18;
    const edge = Math.abs(blot - 0.5) < 0.012 ? 0.35 : 0; // the rim a drying wash leaves
    const val = 255 - (Math.pow(clamp(blot * 1.25 - 0.18), 1.5) * 46 + D(u, v) * 13 + hash(i * 3.3 + j * 91.7) * 9 + edge * 14);
    const k = (j * size + i) * 4;
    img.data[k] = val; img.data[k + 1] = val - 2; img.data[k + 2] = val - 9; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
