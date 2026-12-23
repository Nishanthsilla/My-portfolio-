import { box, brush, clamp, curve, hash, mix, noise, oval, ramp, shape, stroke, type P, type Pen } from "./ink";

/**
 * The footer cartoon's drawings: a designer's room that slowly fills with fire and smoke, and the
 * dog who isn't bothered. Everything is drawn from the time on the clock, about eight drawings a
 * second. The stage is the cartoon's own space: 250 high, the dog near x = 680, the floor at 222.
 */
export type View = { x: number; y: number; w: number; h: number };
export type Face = { mouth: number; eyes: "open" | "half" | "shut" };
export const DUR = 12.5;
const INK = "#22160c", BROWN = "#5a2f0e";
const C = {
  wall: "#bcd88b", wall2: "#a8c876", floor: "#a07a5f", trim: "#7d5a44",
  fire: "#ffe243", rim: "#c79312", hot: "#fff3a0", smoke: "#6a6052", smoke2: "#544a3f",
  fur: "#d99a4e", furD: "#b9772f", cream: "#f6e7cb", pink: "#e8a58c", hood: "#38343d", hoodL: "#4c4753",
  chair: "#c56a4a", wood: "#cf9562", woodD: "#b0723f", mug: "#f4eedd", bone: "#f3ead2", lap: "#8f9aa0", lapD: "#5d676c",
};

/* ---------- the camera: cuts, like the film ---------- */
type Cam = { z: number; x: number; y: number };
/** z = how close, x/y = the point that sits in the middle of the frame's lower part */
export function camera(t: number): Cam {
  const cut = (z: number, x: number, y: number, from: number, push = 0.012): Cam => ({ z: z * (1 + push * (t - from)), x, y });
  if (t < 4.05) return cut(0.94, 720, 256, 0, 0.008);
  if (t < 8.2) return cut(1.52, 742, 160, 4.05); // close, while he says he's fine
  if (t < 9.9) return cut(0.94, 720, 256, 8.2, 0.01);
  if (t < 11.1) return cut(1.72, 742, 143, 9.9, 0.02); // very close
  return cut(0.98, 720, 254, 11.1, 0.006);
}

/* ---------- fire ---------- */
/** a bank of flames from x0 to x1: jagged, leaning tongues, an even ochre rim round flat yellow */
function flames(pen: Pen, x0: number, x1: number, base: number, high: (x: number) => number, step: number, seed: number, k: number, rim = 9, w = 2.6) {
  const { ctx } = pen, a = Math.floor(x0 / step), b = Math.ceil(x1 / step);
  const pts: P[] = [[a * step - 40, base + 90]];
  let any = false;
  const V = (p: P) => pts.push(p, p); // a sharp corner
  for (let i = a; i <= b; i++) {
    const x = i * step + (hash(seed + i) - 0.5) * step * 0.3, big = high(x);
    const sink = (1 - clamp(big / 26)) * 80; // no fire here yet: the edge waits below the picture
    if (sink < 40) any = true;
    const h = big * (0.6 + 0.65 * hash(seed + i * 2.3)) * (1 + 0.16 * noise(k * 0.7 + i * 3.1, seed)), g = base + sink;
    const lean = (0.16 + 0.2 * noise(k * 0.45 + i * 1.7, seed + 3)) * Math.min(h, 110);
    const H = step * 0.5, dip = g - h * (0.12 + 0.2 * hash(seed + i * 5.1));
    V([x - H * 0.96, dip]);
    pts.push([x - H * 0.86, g - h * 0.42], [x - H * 0.3 + lean * 0.35, g - h * 0.74]);
    V([x + lean, g - h]);
    pts.push([x + H * 0.18 + lean * 0.5, g - h * 0.66]);
    // a smaller lick on the way down
    V([x + H * 0.28 + lean * 0.2, g - h * 0.44]);
    pts.push([x + H * 0.52 + lean * 0.3, g - h * 0.54]);
    V([x + H * 0.72 + lean * 0.45, g - h * (0.62 + 0.1 * hash(seed + i * 8.3))]);
    pts.push([x + H * 0.74 + lean * 0.1, g - h * 0.36]);
  }
  if (!any) return;
  pts.push([b * step + 60, base + 90]);
  const line = curve(pts, false, 6).map(([x, y], i) => [x + noise(i * 0.2, seed + pen.boil * 13) * 0.8, y] as P);
  ctx.save();
  ctx.beginPath();
  line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = C.fire; ctx.fill();
  ctx.clip();
  ctx.strokeStyle = C.rim; ctx.lineWidth = rim * 2; ctx.lineJoin = "miter"; ctx.miterLimit = 7; ctx.stroke();
  ctx.restore();
  brush(pen, line, w, seed, false, BROWN);
  for (let i = a; i <= b; i++) { // a few quick ticks inside the flame
    const x = i * step, h = high(x);
    if (h < 60 || hash(seed + i * 9.7) < 0.4) continue;
    for (let j = 0; j < 3; j++) {
      const u = x + j * 7 - 8, y = base - 4 - hash(seed + i + j) * 12;
      stroke(pen, [[u, y], [u + 2, y - 9 - 8 * hash(i + j * 3.3)]], 1.7, seed + i + j, 0.4, BROWN);
    }
  }
}

/** the smoke along the ceiling: heavy scalloped banks, rolling slowly to the left */
function smoke(pen: Pen, v: View, low: number, t: number, k: number) {
  if (low <= v.y + 4) return;
  const bank = (y: number, size: number, fill: string, seed: number, speed: number, lines: boolean) => {
    const from = v.x - 80, to = v.x + v.w + 80, off = (((t * speed) % size) + size) % size;
    const pts: P[] = [[from, v.y - 60]];
    const first = Math.floor((t * speed) / size);
    for (let i = -1; from + i * size - off < to; i++) {
      const id = i + first, x = from + i * size - off, d = y + hash(seed + id) * size * 0.24 + noise(k * 0.3 + id, seed) * 1.6;
      const e = y - size * 0.15 + hash(seed + id * 3.7) * 5;
      pts.push([x, e], [x, e], [x + size * 0.26, d + size * 0.13], [x + size * 0.7, d + size * 0.12]);
    }
    pts.push([to, v.y - 60]);
    shape(pen, pts, { fill, w: 3.1, seed, wob: 0.8 });
    if (lines) for (let i = 0; from + i * size - off < to; i++) {
      const id = i + first, x = from + i * size - off + size * 0.35, yy = y - size * (0.5 + 0.35 * hash(id + seed));
      stroke(pen, [[x, yy - 5], [x + size * 0.3, yy + size * 0.13], [x + size * 0.66, yy - 2]], 2, seed + id, 0.6);
    }
  };
  bank(low, 88, C.smoke, 21, 9, true);
  bank(mix(v.y, low, 0.5), 116, C.smoke2, 47, 15, true);
}

/* ---------- the room ---------- */
function room(pen: Pen, v: View, t: number) {
  const { ctx } = pen, dark = ramp(t, 6.5, 11);
  ctx.fillStyle = C.wall;
  ctx.fillRect(v.x - 20, v.y - 20, v.w + 40, v.h + 40);
  ctx.fillStyle = C.wall2; // a darker wash low on the wall
  ctx.fillRect(v.x - 20, 150, v.w + 40, 60);
  // the floor and its boards
  shape(pen, [[v.x - 40, 206], [v.x - 40, 206], [v.x + v.w + 40, 205], [v.x + v.w + 40, 205], [v.x + v.w + 40, 330], [v.x - 40, 330]], { fill: C.floor, w: 2.6, seed: 3, sharp: true });
  for (let i = 0; i < 40; i++) {
    const x = -300 + i * 53 + hash(i) * 30, y = 215 + hash(i * 2.1) * 30, l = 14 + hash(i * 4.4) * 26;
    if (x < v.x - 50 || x > v.x + v.w + 50) continue;
    stroke(pen, [[x, y], [x + l, y + 0.5]], 1.4, i, 0.4);
    if (i % 2) stroke(pen, [[x + 6, y + 5], [x + l * 0.8, y + 5.4]], 1.2, i + 60, 0.4);
  }
  const pic = (x: number, y: number, w: number, h: number, fill: string, seed: number) => {
    shape(pen, box(x + 3, y + 4, w, h, 1), { fill: INK, w: 0, sharp: true, seed });
    shape(pen, box(x, y, w, h, 1), { fill: C.woodD, w: 3, sharp: true, seed });
    shape(pen, box(x + 6, y + 6, w - 12, h - 12, 1), { fill, w: 1.8, sharp: true, seed: seed + 1 });
  };
  // a window, a shelf of books, the framed n, a clock and a poster; the edges repeat them for very wide screens
  for (const ox of [-560, 0, 1180]) {
    pic(ox + 196, 36, 82, 104, "#8fb3b0", 11 + ox);
    stroke(pen, [[ox + 237, 43], [ox + 237, 134]], 2.4, 12);
    for (const [a, b] of [[212, 72], [220, 78], [250, 104]]) stroke(pen, [[ox + a, b], [ox + a + 13, b - 24]], 1.6, a);
  }
  shape(pen, box(338, 104, 118, 9), { fill: C.woodD, w: 2.6, sharp: true, seed: 16 });
  ["#c4553c", "#e0a83a", "#5f7f58", "#c4553c", "#e9dcc0", "#4e6a86", "#b98a5e"].forEach((c, i) => {
    const h = 34 + hash(i + 3) * 14, x = 346 + i * 14.5;
    shape(pen, i === 5 ? [[x + 3, 103], [x + 14, 103 - h + 4], [x + 25, 103 - h + 9], [x + 14, 103]] : box(x, 103 - h, 12.5, h), { fill: c, w: 2, sharp: true, seed: 30 + i });
  });
  pic(500, 44, 64, 78, C.cream, 40);
  ctx.fillStyle = INK; ctx.font = "800 46px Georgia, 'Times New Roman', serif"; ctx.textAlign = "center";
  ctx.fillText("n", 532 + noise(pen.boil, 43) * 0.5, 97);
  shape(pen, oval(1090, 76, 25, 25, 12), { fill: C.cream, w: 3.2, seed: 50 });
  stroke(pen, [[1090, 76], [1090, 60]], 2.8, 51); stroke(pen, [[1090, 76], [1102, 82]], 2.8, 52);
  pic(1156, 38, 74, 98, C.cream, 55);
  shape(pen, oval(1193, 74, 17, 17, 10), { fill: "#d8513a", w: 2, seed: 57 });
  stroke(pen, [[1172, 108], [1214, 109]], 2.4, 58); stroke(pen, [[1172, 117], [1202, 118]], 2.4, 59);
  plant(pen, 588, 208, 1, dark); plant(pen, 1290, 210, 1.1, dark); plant(pen, 306, 210, 1, dark);
}
function plant(pen: Pen, x: number, y: number, s: number, dead: number) {
  const q = (a: number, b: number): P => [x + a * s, y + b * s];
  const g = dead > 0.5 ? "#8a7340" : "#6f9a4a";
  const L = [[-26, -88, -9], [-8, -104, -2], [12, -98, 5], [30, -78, 10], [-34, -62, -12]];
  L.forEach(([tx, ty, b], i) => shape(pen, [q(b - 5, -34), q(tx * 0.7 - 9, ty * 0.66), q(tx, ty * (1 - 0.25 * dead)), q(tx, ty * (1 - 0.25 * dead)), q(tx * 0.72 + 9, ty * 0.6), q(b + 5, -34)], { fill: g, w: 2.4, seed: 70 + i + x }));
  shape(pen, [q(-20, -38), q(-20, -38), q(20, -38), q(20, -38), q(15, 6), q(15, 6), q(-15, 6), q(-15, 6)], { fill: C.chair, w: 3, seed: 80 + x });
  stroke(pen, [q(-19, -29), q(19, -29)], 2, 81);
}

/* ---------- the desk ---------- */
function desk(pen: Pen, t: number, mug: boolean) {
  for (const x of [806, 1000]) shape(pen, box(x, 168, 11, 62), { fill: C.woodD, w: 2.8, sharp: true, seed: x });
  shape(pen, [[780, 168], [796, 150], [1022, 150], [1040, 168], [1038, 178], [782, 178]], { fill: C.wood, w: 3.3, seed: 90, sharp: true });
  stroke(pen, [[781, 168], [900, 169], [1039, 168]], 2, 91);
  // the laptop, open towards us: a thin lid with a dark bezel, a hinge, and a deck of keys with a trackpad
  shape(pen, [[868, 146], [868, 84], [872, 80], [966, 80], [970, 84], [970, 146]], { fill: "#c3cacc", w: 3, seed: 92, sharp: true, wob: 0.5 });
  shape(pen, box(872, 84, 94, 60), { fill: "#1f1c22", w: 0, sharp: true, seed: 93, wob: 0.4 });
  shape(pen, box(876, 89, 86, 51), { fill: "#f7f4ea", w: 0, sharp: true, seed: 94, wob: 0.4 });
  shape(pen, oval(919, 86.5, 1.2, 1.2, 6), { fill: "#8fa0a4", w: 0, seed: 95 });
  // a design file: layers on the left, artboards, a cursor
  shape(pen, box(876, 89, 86, 7), { fill: "#3a3640", w: 0, sharp: true, seed: 96, wob: 0.3 });
  shape(pen, box(876, 96, 15, 44), { fill: "#dcd8cc", w: 0, sharp: true, seed: 97, wob: 0.3 });
  for (const y of [102, 108, 114, 120]) stroke(pen, [[879, y], [887, y]], 1.6, y, 0.2, "#8a8478");
  shape(pen, box(897, 101, 27, 20), { fill: "#ff6a55", w: 1.5, sharp: true, seed: 98, wob: 0.4 });
  shape(pen, box(931, 101, 19, 32), { fill: "#8fb0d8", w: 1.5, sharp: true, seed: 99, wob: 0.4 });
  stroke(pen, [[898, 127], [922, 127]], 1.9, 100, 0.3); stroke(pen, [[898, 133], [914, 133]], 1.9, 101, 0.3);
  shape(pen, [[944, 121], [944, 121], [944, 133], [944, 133], [947, 130], [952, 130], [952, 130]], { fill: INK, w: 0, seed: 102, wob: 0.2 });
  shape(pen, box(884, 145, 70, 4), { fill: "#5d676c", w: 1.8, sharp: true, seed: 103, wob: 0.3 });
  shape(pen, [[862, 149], [976, 149], [992, 169], [846, 169]], { fill: "#d5dadb", w: 2.8, sharp: true, seed: 104, wob: 0.5 });
  shape(pen, [[846, 169], [992, 169], [990, 173], [848, 173]], { fill: "#98a2a5", w: 2.4, sharp: true, seed: 105, wob: 0.4 });
  for (let j = 0; j < 3; j++) { // the keys
    const y = 151.5 + j * 3.7, l = 868 - j * 2.8, w = (102 + j * 5.6) / 11;
    for (let i = 0; i < 11; i++) shape(pen, box(l + i * w + 0.7, y, w - 1.6, 2.7), { fill: "#2b2830", w: 0, sharp: true, seed: 106, wob: 0.2 });
  }
  shape(pen, [[901, 163.4], [937, 163.4], [939, 167.6], [899, 167.6]], { fill: "#bfc6c8", w: 1.3, sharp: true, seed: 107, wob: 0.2 });
  shape(pen, box(1000, 141, 28, 6), { fill: "#c4553c", w: 2, sharp: true, seed: 99 });
  shape(pen, box(997, 147, 33, 7), { fill: "#5f7f58", w: 2, sharp: true, seed: 100 });
  if (mug) cup(pen, 806, 137, 0, t);
}
function cup(pen: Pen, x: number, y: number, tilt: number, t: number) {
  const { ctx } = pen;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt);
  shape(pen, [[11, -8], [22, -9], [23, 6], [11, 7]], { fill: C.mug, w: 2.6, seed: 110 });
  shape(pen, [[13, -4], [18, -4], [18, 3], [13, 3]], { fill: C.wall2, w: 1.4, seed: 111 });
  shape(pen, [[-13, -14], [-13, -14], [13, -14], [13, -14], [12, 13], [9, 16], [-9, 16], [-12, 13]], { fill: C.mug, w: 3, seed: 112 });
  shape(pen, oval(0, -14, 13, 3.4, 10), { fill: "#3a2414", w: 2.2, seed: 113 });
  ctx.restore();
  if (Math.abs(tilt) < 0.2) for (const i of [0, 1]) {
    const o = noise(t * 1.4, 120 + i) * 3;
    stroke(pen, [[x - 5 + i * 9, y - 21], [x - 8 + i * 9 + o, y - 29], [x - 3 + i * 9 - o, y - 36], [x - 6 + i * 9 + o, y - 44]], 1.7, 121 + i, 0.5, "#fffdf2");
  }
}

/* ---------- him ---------- */
type Dog = { t: number; face: Face; look: P; sip: number; shades: boolean; soot: number; bones: boolean; bob: number; sweat: boolean };
function dog(pen: Pen, d: Dog) {
  const { ctx } = pen, fur = d.soot > 0.5 ? "#6b4a2c" : C.fur, cream = d.soot > 0.5 ? "#a58c6c" : C.cream, hood = d.soot > 0.5 ? "#1d1a1f" : C.hood, chair = d.bones ? "#4a3026" : C.chair; // the chair chars too
  // the chair
  shape(pen, [[596, 112], [606, 103], [626, 106], [634, 196], [606, 198]], { fill: chair, w: 3.2, seed: 130 });
  stroke(pen, [[613, 108], [620, 194]], 2, 131);
  for (const x of [614, 682]) shape(pen, box(x, 198, 9, 34), { fill: chair, w: 2.6, sharp: true, seed: 132 + x });
  shape(pen, box(604, 190, 98, 13), { fill: chair, w: 3.2, sharp: true, seed: 134 });
  if (d.bones) { skeleton(pen, d); return; }
  // legs: dangling off the seat
  const leg = (x: number, s: number) => shape(pen, [[x - 34, 178], [x - 4, 174], [x + 12, 182], [x + 11, 208], [x + 24, 213], [x + 25, 221], [x - 2, 221], [x - 5, 196], [x - 34, 196]], { fill: fur, w: 3, seed: s });
  leg(716, 140); leg(700, 141);
  // the hoodie
  shape(pen, [[650, 118], [630, 134], [622, 168], [624, 196], [660, 200], [704, 196], [712, 166], [704, 134], [690, 118]], { fill: hood, w: 3.4, seed: 145 });
  stroke(pen, [[638, 144], [634, 168], [638, 188]], 2, 146, 0.6, "#15121a");
  shape(pen, [[676, 166], [704, 163], [703, 184], [672, 187]], { fill: C.hoodL, w: 2, seed: 147, color: "#15121a" });
  head(pen, d, fur, cream);
  // drawstrings
  stroke(pen, [[684, 127], [688, 141], [686, 152]], 2.4, 150, 0.5, C.cream);
  stroke(pen, [[696, 125], [701, 138], [700, 147]], 2.4, 151, 0.5, C.cream);
  // the arm, and the mug that goes with it
  const mx = mix(806, 777, d.sip), my = mix(137, 101, d.sip), tilt = -0.75 * d.sip;
  if (d.sip > 0.02) cup(pen, mx, my, tilt, d.t);
  const hx = mx - 13, hy = my + 3;
  shape(pen, [[660, 140], [676, 132], [708, mix(150, 138, d.sip)], [hx - 14, hy - 8], [hx - 12, hy + 9], [704, mix(176, 160, d.sip)], [668, 168]], { fill: hood, w: 3.2, seed: 155 });
  shape(pen, [[hx - 17, hy - 9], [hx - 8, hy - 9], [hx - 8, hy + 10], [hx - 15, hy + 11]], { fill: C.hoodL, w: 2.4, seed: 156 });
  shape(pen, [[hx - 9, hy - 7], [hx + 4, hy - 10], [hx + 13, hy - 5], [hx + 13, hy + 5], [hx + 3, hy + 9], [hx - 9, hy + 7]], { fill: cream, w: 2.8, seed: 157 });
  stroke(pen, [[hx + 5, hy - 3], [hx + 13, hy - 2]], 1.8, 158); stroke(pen, [[hx + 5, hy + 3], [hx + 12, hy + 3]], 1.8, 159);
  ctx.globalAlpha = 1;
}

function head(pen: Pen, d: Dog, fur: string, cream: string) {
  const { ctx } = pen;
  ctx.save();
  ctx.translate(676, 116); ctx.rotate(-0.16 * d.sip + 0.015 * Math.sin(d.t * 2.2)); ctx.translate(-676, -116 + d.bob);
  // the hood, bunched behind his neck
  if (!d.bones) shape(pen, [[634, 96], [624, 112], [634, 128], [668, 134], [702, 130], [710, 118], [700, 108]], { fill: C.hoodL, w: 3.2, seed: 160 });
  if (d.bones) skull(pen, d);
  else {
    // the far ear folds over, the near one stands up
    shape(pen, [[676, 40], [688, 8], [700, 3], [716, 16], [722, 32], [722, 32], [708, 28], [700, 44]], { fill: C.furD, w: 3, seed: 161 });
    // head and muzzle in one line
    shape(pen, [[644, 118], [636, 92], [636, 64], [648, 42], [672, 32], [702, 30], [724, 37], [738, 54], [760, 65], [772, 76], [768, 92], [746, 104], [716, 110], [700, 120], [672, 126]], { fill: fur, w: 3.6, seed: 162 });
    // pale muzzle and brow
    shape(pen, [[716, 82], [736, 72], [762, 72], [768, 80], [764, 92], [744, 101], [720, 104], [706, 96]], { fill: cream, w: 0, seed: 163 });
    shape(pen, [[640, 58], [630, 26], [630, -2], [630, -2], [648, 10], [666, 38]], { fill: fur, w: 3.4, seed: 164 });
    shape(pen, [[643, 46], [637, 24], [637, 12], [647, 20], [656, 38]], { fill: C.pink, w: 0, seed: 165 });
    stroke(pen, [[652, 104], [658, 110], [666, 112]], 2, 166);
    // the nose
    shape(pen, [[752, 62], [766, 58], [780, 64], [779, 75], [767, 80], [756, 74]], { fill: "#2a1a14", w: 2.6, seed: 167 });
    stroke(pen, [[762, 65], [769, 63]], 2, 168, 0.3, "#fff8e8");
    for (const [x, y] of [[738, 88], [744, 92], [750, 87]]) shape(pen, oval(x, y, 1.1, 1.1, 6), { fill: INK, w: 0, seed: 169 });
    mouth(pen, d.face.mouth);
    eyes(pen, d, fur);
  }
  glasses(pen, d.shades);
  if (d.sweat) shape(pen, [[657, 70], [657, 70], [664, 82], [660, 90], [652, 88], [650, 81]], { fill: "#a9dcee", w: 2.2, seed: 170 });
  if (d.soot > 0 && !d.bones) for (let i = 0; i < 9; i++) { // smudges
    ctx.globalAlpha = 0.35 * d.soot;
    shape(pen, oval(648 + hash(i) * 92, 46 + hash(i * 3.1) * 62, 4 + hash(i * 7) * 7, 3 + hash(i * 5) * 4, 7), { fill: INK, w: 0, seed: 171 + i });
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function eyes(pen: Pen, d: Dog, fur: string) {
  if (d.shades) return;
  const { eyes: e } = d.face;
  const one = (x: number, y: number, r: number, s: number) => {
    if (e === "shut") { stroke(pen, [[x - r * 0.75, y], [x, y + r * 0.42], [x + r * 0.75, y]], 3, s); return; }
    shape(pen, oval(x, y, r, r, 12), { fill: "#fffdf4", w: 0, seed: s });
    const p = d.sweat ? 0.3 : 0.5; // small pupils when it gets tense
    shape(pen, oval(x + d.look[0] * r * 0.34, y + d.look[1] * r * 0.34, r * p, r * p * 1.1, 10), { fill: INK, w: 0, seed: s + 1 });
    if (e === "half") {
      const lid = curve([[x - r - 1, y + 1], [x - r * 0.9, y - r * 0.8], [x, y - r - 1.5], [x + r * 0.9, y - r * 0.8], [x + r + 1, y + 1]]);
      shape(pen, lid, { fill: fur, w: 0, seed: s + 2, sharp: true });
      stroke(pen, [[x - r, y + 1], [x, y + 2], [x + r, y + 1]], 2.8, s + 3, 0.4);
    }
  };
  one(726, 54, 11.5, 180); one(697, 62, 16, 184);
  const up = e === "half" ? 4 : d.sweat ? -5 : 0;
  stroke(pen, [[682, 39 + up], [696, 34 + up * 0.6], [708, 38 + up * 0.3]], 3.4, 188);
}
function glasses(pen: Pen, dark: boolean) {
  const f = dark ? "#17141b" : undefined;
  stroke(pen, [[681, 60], [664, 56], [648, 60]], 3.8, 190);
  shape(pen, oval(726, 54, 14, 14.5, 14), { fill: f, w: 3.8, seed: 191, wob: 0.5 });
  shape(pen, oval(697, 62, 19, 19.5, 14), { fill: f, w: 4.2, seed: 192, wob: 0.5 });
  if (dark) for (const [x, y] of [[686, 54], [719, 48]]) { stroke(pen, [[x, y + 7], [x + 9, y - 3]], 3, x, 0.3, "#fffdf4"); stroke(pen, [[x + 7, y + 8], [x + 13, y + 1]], 2, x + 1, 0.3, "#fffdf4"); }
}
/** 0 closed · 1 a little open · 2 open · 3 wide · 4 round · 5 teeth · 6 teeth on lip · 7 tongue · −1 a smile · −2 flat · −3 a nervous wobble · −4 a big grin */
function mouth(pen: Pen, m: number) {
  const s = 200;
  if (m === -1) { stroke(pen, [[704, 90], [712, 99], [734, 104], [756, 95]], 3, s); stroke(pen, [[700, 87], [705, 88], [708, 84]], 2.2, s + 1); return; }
  if (m === -2 || m === 0) { stroke(pen, [[710, 98], [732, 101], [754, 95]], 3, s); return; }
  if (m === -3) { stroke(pen, [[706, 98], [714, 94], [721, 101], [729, 96], [737, 102], [745, 96], [754, 97]], 3, s, 0.9); return; }
  if (m === 6) { // f, v: the top teeth rest on the lower lip
    stroke(pen, [[704, 91], [730, 97], [756, 92]], 2.8, s);
    shape(pen, [[711, 94], [730, 98], [750, 94], [747, 100], [730, 104], [714, 100]], { fill: "#fffdf4", w: 1.8, seed: s + 1, wob: 0.4 });
    stroke(pen, [[708, 101], [730, 108], [751, 100]], 3, s + 2);
    return;
  }
  const wide = m === -4, h = [0, 8, 16, 24, 17, 9, 0, 13][wide ? 5 : m] + (wide ? 6 : 0), a = m === 4 ? 720 : 706, b = m === 4 ? 744 : 755;
  const top: P[] = m === 4 ? [[a, 98], [732, 95], [b, 97]] : [[a, 91], [730, 98], [b, 93]];
  const line: P[] = [...top, [b - 5, 97 + h * 0.62], [mix(a, b, 0.5), 99 + h], [a + 5, 95 + h * 0.66]];
  // the jaw drops with it
  if (h > 10) shape(pen, [[a - 4, 98], [a + 2, 103 + h * 0.8], [mix(a, b, 0.5), 107 + h], [b - 1, 101 + h * 0.7], [b + 2, 94]], { fill: C.fur, w: 3.2, seed: s + 2 });
  shape(pen, line, { fill: "#4a1712", w: 2.8, seed: s + 3, wob: 0.5 });
  if (m === 5 || wide) { shape(pen, [[a + 4, 94], [730, 100], [b - 4, 95], [b - 7, 95 + h * 0.55], [730, 100 + h * 0.72], [a + 7, 95 + h * 0.6]], { fill: "#fffdf4", w: 1.8, seed: s + 4 }); for (const x of [718, 729, 740]) stroke(pen, [[x, 98], [x, 98 + h * 0.62]], 1.4, x, 0.2); }
  else if (m !== 4) shape(pen, [[a + 5, 94], [730, 100], [b - 5, 95], [b - 8, 99], [730, 105], [a + 9, 99]], { fill: "#fffdf4", w: 1.2, seed: s + 4 });
  if (m === 7) shape(pen, [[718, 108], [722, 100], [732, 98], [742, 100], [746, 107], [732, 111]], { fill: "#d8705e", w: 1.6, seed: s + 5, wob: 0.3 }); // th, l: the tongue comes up
  if (h > 15) shape(pen, oval(732, 96 + h * 0.86, 11, 5, 9), { fill: "#d8705e", w: 0, seed: s + 5 });
}
/** what's left: a very relaxed skull, glasses still on */
function skull(pen: Pen, d: Dog) {
  shape(pen, [[650, 116], [642, 92], [640, 64], [652, 42], [676, 34], [702, 40], [716, 56], [738, 66], [764, 68], [772, 78], [764, 88], [722, 92], [704, 104], [690, 116]], { fill: C.bone, w: 3.6, seed: 210 });
  const h = d.face.mouth > 0 ? [0, 5, 11, 15, 11, 6, 3, 7][d.face.mouth] : 0;
  shape(pen, [[704, 98], [722, 94 + h * 0.4], [764, 91 + h], [766, 98 + h], [738, 108 + h], [708, 110 + h * 0.4]], { fill: C.bone, w: 3.2, seed: 211 });
  for (let i = 0; i < 7; i++) stroke(pen, [[724 + i * 6.2, 87 + (i % 2)], [724 + i * 6.2, 96 + h * 0.4]], 1.8, 212 + i, 0.3);
  stroke(pen, [[718, 92], [742, 92], [766, 89]], 2.2, 220);
  shape(pen, [[758, 68], [768, 68], [770, 76], [760, 76]], { fill: INK, w: 0, seed: 221 });
  stroke(pen, [[664, 44], [670, 52], [666, 58]], 2, 222);
}

/** one bone: a shaft with two knuckles at each end */
function bone(pen: Pen, a: P, b: P, w: number, seed: number) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
  const q = (u: number, v: number): P => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v];
  shape(pen, [q(w, -w * 0.45), q(L - w, -w * 0.45), q(L - w * 0.3, -w * 1.05), q(L + w * 0.6, -w * 0.75), q(L + w * 0.25, 0), q(L + w * 0.6, w * 0.75), q(L - w * 0.3, w * 1.05), q(L - w, w * 0.45), q(w, w * 0.45), q(w * 0.3, w * 1.05), q(-w * 0.6, w * 0.75), q(-w * 0.25, 0), q(-w * 0.6, -w * 0.75), q(w * 0.3, -w * 1.05)], { fill: C.bone, w: 2.5, seed, wob: 0.4 });
}
/** all that's left of him: no fur, no hoodie, just bones in a burnt chair, mug in hand */
function skeleton(pen: Pen, d: Dog) {
  // what was the hoodie: ash on the seat and under the chair
  shape(pen, [[626, 193], [640, 187], [662, 189], [684, 186], [700, 193], [664, 195]], { fill: "#2a2422", w: 2, seed: 260 });
  shape(pen, [[628, 236], [648, 226], [672, 229], [696, 224], [722, 236], [676, 240]], { fill: "#2a2422", w: 2, seed: 261 });
  // the far leg, then the near one
  for (const [o, s] of [[12, 270], [0, 280]]) {
    bone(pen, [668 + o, 187], [703 + o, 181], 5, s);
    bone(pen, [705 + o, 185], [708 + o, 212], 4.6, s + 1);
    shape(pen, [[701 + o, 213], [712 + o, 212], [728 + o, 216], [731 + o, 221], [702 + o, 221]], { fill: C.bone, w: 2.4, seed: s + 2 });
    for (const x of [716, 722]) stroke(pen, [[x + o, 215], [x + o + 2, 220]], 1.5, s + x, 0.2);
  }
  // the spine, one knuckle at a time, curving down from the skull
  const spine = (u: number): P => [668 - Math.sin(u * Math.PI) * 13 - u * 4, 116 + u * 66];
  for (let i = 0; i <= 8; i++) { const [x, y] = spine(i / 8); shape(pen, oval(x, y, 6.4, 3.9, 8), { fill: C.bone, w: 2.2, seed: 290 + i, wob: 0.4 }); }
  // the pelvis
  shape(pen, [[646, 178], [660, 183], [678, 177], [688, 182], [682, 194], [664, 197], [648, 191]], { fill: C.bone, w: 2.6, seed: 300 });
  shape(pen, oval(667, 188, 4, 3, 7), { fill: INK, w: 0, seed: 301 });
  // ribs: open hoops off the spine, with the fire showing through
  for (let i = 0; i < 5; i++) {
    const [x, y] = spine(0.2 + i * 0.125), r = [34, 41, 43, 39, 30][i];
    const hoop: P[] = [[x + 2, y], [x + r * 0.45, y - 5], [x + r * 0.95, y + 1], [x + r, y + 7], [x + r * 0.7, y + 9]];
    stroke(pen, hoop, 7.4, 310 + i, 0.4);
    stroke(pen, hoop, 3.9, 310 + i, 0.4, C.bone);
  }
  stroke(pen, [[694, 128], [698, 146], [692, 162]], 7, 320, 0.4); stroke(pen, [[694, 129], [698, 146], [692, 161]], 3.6, 320, 0.4, C.bone);
  head(pen, d, C.bone, C.bone);
  // shoulder, arm and fingers, still round the mug
  bone(pen, [672, 134], [716, 160], 5, 330);
  bone(pen, [720, 160], [782, 143], 4.4, 331);
  for (let i = 0; i < 4; i++) { const y = 133 + i * 4.4, f: P[] = [[785, 141], [794, y - 0.5], [805, y]]; stroke(pen, f, 5.4, 340 + i, 0.3); stroke(pen, f, 2.6, 340 + i, 0.3, C.bone); }
}

/** he's on fire: a blaze standing up behind him, and a few tongues on his back, sleeve and legs */
function ablaze(pen: Pen, a: number, k: number, front: boolean) {
  if (a <= 0) return;
  const spots = front
    ? [[634, 134, 46], [650, 196, 62], [690, 192, 50], [728, 162, 38], [768, 152, 30], [716, 218, 34]]
    : [[628, 190, 150], [646, 120, 128], [672, 70, 96], [704, 64, 88], [736, 150, 96], [612, 210, 96]];
  spots.forEach(([x, y, size], i) => {
    const h = size * a * (0.9 + 0.3 * noise(k * 0.9 + i * 2.3, 350)), w = h * (front ? 0.36 : 0.3), l = h * (0.12 + 0.14 * noise(k * 0.6 + i, 360));
    const q = (u: number, v: number): P => [x + u * w + l * v * v, y - v * h];
    const V = (u: number, v: number) => [q(u, v), q(u, v)];
    shape(pen, [...V(-1, 0), q(-1.05, 0.25), ...V(-0.95, 0.52), q(-0.55, 0.4), q(-0.4, 0.7), ...V(0.1, 1), q(0.3, 0.68), ...V(0.42, 0.46), q(0.62, 0.56), ...V(0.95, 0.72), q(1.02, 0.3), ...V(0.9, 0)], { fill: C.rim, w: 2.4, seed: 370 + i, color: BROWN });
    shape(pen, [...V(-0.72, 0), q(-0.72, 0.18), ...V(-0.68, 0.3), q(-0.36, 0.3), q(-0.18, 0.5), ...V(0.06, 0.76), q(0.12, 0.5), ...V(0.4, 0.28), q(0.6, 0.36), ...V(0.74, 0.46), q(0.76, 0.2), ...V(0.64, 0)], { fill: C.fire, w: 0, seed: 380 + i });
  });
}

/** the puff of smoke he goes up in */
function puff(pen: Pen, p: number, k: number) {
  if (p <= 0 || p >= 1) return;
  pen.ctx.globalAlpha = 1 - ramp(p, 0.42, 1);
  const g = 0.5 + 0.9 * ramp(p, 0, 0.35);
  [[650, 70, 48], [712, 62, 52], [676, 122, 60], [746, 110, 42], [620, 132, 40], [700, 28, 36]].forEach(([x, y, r], i) => {
    const e = r * g, n = 9;
    const pts: P[] = [];
    for (let j = 0; j < n; j++) { const a = (j / n) * 6.283 + i, b = ((j + 0.5) / n) * 6.283 + i; const c: P = [x + Math.cos(a) * e * 0.86, y - 26 * p + Math.sin(a) * e * 0.8]; pts.push(c, c); for (const o of [-0.17, 0.17]) pts.push([x + Math.cos(b + o) * e * (1.06 + 0.04 * noise(k + j, i)), y - 26 * p + Math.sin(b + o) * e]); }
    shape(pen, pts, { fill: i % 2 ? C.smoke : "#7d7263", w: 3, seed: 230 + i });
  });
  pen.ctx.globalAlpha = 1;
}

function papers(pen: Pen, t: number) {
  if (t < 9) return;
  [[540, 66], [842, 34], [1060, 118], [420, 128], [1210, 60], [260, 60]].forEach(([x, y], i) => {
    const a = t * 1.7 + i * 2, dx = Math.sin(a) * 9, dy = Math.cos(a * 0.8) * 7 - (t - 9) * 3, r = Math.sin(a * 0.9) * 0.35 + (i % 2 ? 0.3 : -0.25);
    const q = (u: number, w: number): P => [x + dx + u * Math.cos(r) - w * Math.sin(r), y + dy + u * Math.sin(r) + w * Math.cos(r)];
    shape(pen, [q(-13, -17), q(13, -17), q(13, 17), q(-13, 17)], { fill: C.mug, w: 2.4, sharp: true, seed: 240 + i });
    for (const w of [-8, -1, 6]) stroke(pen, [q(-7, w), q(7, w)], 1.4, 250 + i + w, 0.3);
  });
}

/** draw the whole picture at time t into the view (stage units); `still` holds the last drawing */
export function drawScene(pen: Omit<Pen, "ink">, v: View, t: number, face: Face, live: number) {
  const ink: Pen = { ...pen, ink: INK }, { ctx } = pen, k = live * 8; // the fire has a new drawing eight times a second
  const cam = camera(t);
  // on narrow screens the frame is taller than the stage: don't push in as far
  const z = v.w < 700 ? 1 + Math.max(0, cam.z - 1) * 0.42 : cam.z, mx = v.x + v.w / 2;
  const s: View = { w: v.w / z, h: v.h / z, x: 0, y: 0 };
  const px = v.w < 700 ? 0.5 : cam.z > 1.5 ? 0.43 : 0.5; // close-ups leave room on the right for the messages
  s.x = (cam.z > 1.05 ? cam.x : mx) - s.w * px;
  s.y = (cam.z > 1.05 ? mix(250, cam.y, v.w < 700 ? 0.3 : 1) : v.w < 700 ? 250 : cam.y) - s.h;
  ctx.save();
  ctx.translate(v.x, v.y); ctx.scale(z, z); ctx.translate(-s.x, -s.y);
  room(ink, s, t);
  const far = (x: number) => clamp((Math.abs(x - 750) - 150) / 480); // it closes in from the sides
  const edge0 = s.x - 60, edge1 = s.x + s.w + 60;
  const near = cam.z > 1.5 && v.w >= 700; // in the close-ups the fire is right behind him
  if (near) flames(ink, edge0, edge1, s.y + s.h + 8, (x) => 34 + ramp(t, 4.6, 7) * 26 + ramp(t, 9.5, 11) * 34 + 22 * far(x), 62, 351, k, 8);
  else flames(ink, edge0, edge1, 226, (x) => ramp(t, 1.2, 4.2) * (14 + 62 * far(x)) + ramp(t, 5, 8.4) * (34 + 62 * far(x)) + ramp(t, 8.4, 11) * (52 + 30 * far(x)), 58, 301, k, 9);
  smoke(ink, s, s.y + (ramp(t, 2.4, 6) * 0.17 + ramp(t, 7, 11.4) * 0.09) * Math.min(s.h, 260), live, k);
  desk(ink, t, sipAt(t) <= 0.02);
  const bones = t > 11.54;
  if (!bones) ablaze(ink, ramp(t, 10.5, 11.2), k, false);
  dog(ink, {
    t: live, face, sip: sipAt(t), shades: t > 9.9, soot: ramp(t, 10.9, 11.4), bones, sweat: t > 4.95 && t < 5.5 || (t > 8 && t < 9.3),
    look: t < 1.5 ? [0.5, 0.2] : t < 3 ? [1, -0.5] : t < 4.4 ? [0.9, 0.3] : t < 5.5 ? [0, 0] : t < 7.6 ? [0.35, 0] : [0.7, -0.6],
    bob: Math.round(Math.sin(live * 2.4) * 2) * 0.5,
  });
  if (!bones) ablaze(ink, ramp(t, 10.55, 11.25), k, true);
  puff(ink, (t - 11.28) / 0.74, k);
  papers(ink, live);
  flames(ink, edge0, edge1, 268, (x) => far(x) * (ramp(t, 3, 7) * 100 + ramp(t, 7.2, 11.2) * 95) + ramp(t, 8, 11.2) * 44, 104, 401, k, 14, 3.1);
  // the light goes orange as it burns
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = `rgba(255, ${Math.round(mix(255, 196, ramp(t, 6, 11)))}, ${Math.round(mix(255, 120, ramp(t, 6, 11)))}, ${0.75 * ramp(t, 5, 11)})`;
  ctx.fillRect(s.x, s.y, s.w, s.h);
  ctx.globalCompositeOperation = "source-over";
  ctx.restore();
}
/** he picks the coffee up for a calm sip in the thick of it */
export const sipAt = (t: number) => ramp(t, 8.3, 8.7) * (1 - ramp(t, 9.4, 9.8));
