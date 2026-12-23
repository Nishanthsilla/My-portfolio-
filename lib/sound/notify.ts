/**
 * Little notification sounds for the footer cartoon, made in Web Audio (no files to load).
 * Browsers only allow sound after the visitor has clicked, tapped or pressed a key on the page;
 * before that these stay silent.
 */
export type Notify = "ding" | "alarm" | "pop" | "fine" | "call" | "tada" | "gift";

let ctx: AudioContext | null = null;
function context() {
  if (ctx || typeof window === "undefined") return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const wake = () => void ctx?.resume();
  // iPhones only unlock sound on touchend/click, not on pointerdown
  for (const ev of ["pointerdown", "touchend", "click", "keydown"]) addEventListener(ev, wake, { capture: true });
  return ctx;
}
/** create the audio context as the site loads, so the visitor's very first tap unlocks it */
export function warmNotify() {
  context();
}

/** one soft bell-like note */
function note(c: AudioContext, at: number, freq: number, len: number, vol: number, type: OscillatorType = "sine") {
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + len + 0.02);
}

export function notifySound(kind: Notify) {
  const c = context();
  if (!c || document.hidden) return;
  // the page may already have had a tap (the browser remembers it): wake the context and play then
  if (c.state !== "running") {
    void c.resume().then(() => c.state === "running" && !document.hidden && playNotify(c, kind)).catch(() => {});
    return;
  }
  playNotify(c, kind);
}

function playNotify(c: AudioContext, kind: Notify) {
  const t = c.currentTime + 0.01;
  if (kind === "ding" || kind === "pop") {
    // a soft work-chat "ba-dum": two warm rising notes with a little shimmer
    const lo = kind === "pop" ? 0.84 : 1; // sticky notes sit a touch lower
    for (const [k, f, len, v] of [[0, 622.25, 0.5, 0.13], [0.11, 830.6, 0.7, 0.12]] as const) {
      note(c, t + k, f * lo, len, v, "sine");
      note(c, t + k, f * lo * 2, len * 0.5, v * 0.18, "triangle");
    }
    return;
  } else if (kind === "gift") {
    // a gift box opening: a quick paper/ribbon rustle, then the lid pops off with a soft thump
    const len = 0.42, n = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const k = i / d.length;
      d[i] = (Math.random() * 2 - 1) * (0.35 + 0.65 * Math.abs(Math.sin(k * 38))) * (1 - k); // crinkly bursts
    }
    const rs = c.createBufferSource(), bp = c.createBiquadFilter(), rg = c.createGain();
    rs.buffer = n; bp.type = "bandpass"; bp.frequency.value = 3200; bp.Q.value = 0.7; rg.gain.value = 0.22;
    rs.connect(bp).connect(rg).connect(c.destination); rs.start(t);
    // the lid: a cork-like pop (a fast falling tone) and a low thump
    const pop = t + 0.36;
    const o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(900, pop); o.frequency.exponentialRampToValueAtTime(180, pop + 0.09);
    g.gain.setValueAtTime(0.0001, pop); g.gain.exponentialRampToValueAtTime(0.32, pop + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, pop + 0.12);
    o.connect(g).connect(c.destination); o.start(pop); o.stop(pop + 0.14);
    const th = c.createOscillator(), tg = c.createGain();
    th.type = "sine"; th.frequency.setValueAtTime(140, pop); th.frequency.exponentialRampToValueAtTime(55, pop + 0.2);
    tg.gain.setValueAtTime(0.0001, pop); tg.gain.exponentialRampToValueAtTime(0.28, pop + 0.01); tg.gain.exponentialRampToValueAtTime(0.0001, pop + 0.25);
    th.connect(tg).connect(c.destination); th.start(pop); th.stop(pop + 0.27);
    return;
  } else if (kind === "tada") {
    // the magic-chimes clip Nishanth supplied (public/audio/sfx/magic-chimes.mp3)
    if (chimesBuf) {
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = chimesBuf;
      g.gain.value = 0.8;
      src.connect(g).connect(c.destination);
      src.start(t);
      return;
    }
    // (if the clip couldn't load: "ta-DA!", a short brass pickup, then a big bright major chord with a cymbal shimmer)
    const brass = (at: number, f: number, len: number, vol: number) => {
      const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
      o.type = "sawtooth"; o2.type = "sawtooth";
      o.frequency.setValueAtTime(f * 0.985, at); o.frequency.linearRampToValueAtTime(f, at + 0.05);
      o2.frequency.setValueAtTime(f * 1.004, at);
      lp.type = "lowpass"; lp.frequency.setValueAtTime(900, at); lp.frequency.linearRampToValueAtTime(3200, at + 0.08); lp.frequency.exponentialRampToValueAtTime(1400, at + len);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.03); g.gain.setValueAtTime(vol, at + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(lp); o2.connect(lp); lp.connect(g).connect(c.destination);
      o.start(at); o2.start(at); o.stop(at + len + 0.05); o2.stop(at + len + 0.05);
    };
    // ta
    for (const f of [392, 493.88, 587.33]) brass(t, f, 0.16, 0.035);
    // DA!
    for (const f of [523.25, 659.25, 783.99, 1046.5]) brass(t + 0.2, f, 1.15, 0.04);
    brass(t + 0.2, 261.63, 1.15, 0.05);
    // cymbal: a burst of bright noise that fades out
    const n = c.createBuffer(1, Math.floor(c.sampleRate * 1.2), c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = c.createBufferSource(), hp = c.createBiquadFilter(), g = c.createGain();
    src.buffer = n; hp.type = "highpass"; hp.frequency.value = 6000; g.gain.value = 0.06;
    src.connect(hp).connect(g).connect(c.destination); src.start(t + 0.2);
    return;
  } else if (kind === "alarm") {
    // a tiny alarm-clock double beep for the EOD deadline
    for (const k of [0, 0.13, 0.32, 0.45]) note(c, t + k, 1568, 0.09, 0.1, "square");
  } else if (kind === "call") {
    // the client calls: the ringtone clip Nishanth supplied (public/audio/sfx/client-call.mp3)
    if (callBuf) {
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = callBuf;
      g.gain.value = 0.75;
      src.connect(g).connect(c.destination);
      src.start(t);
      return;
    }
    // (if the clip couldn't load: a soft marimba-like ring, twice)
    const tune = [659.25, 830.6, 987.77, 830.6, 1108.7, 987.77];
    for (let r = 0; r < 2; r++)
      tune.forEach((f, i) => {
        const at = t + r * 1.25 + i * 0.13;
        note(c, at, f, 0.32, 0.1, "sine");
        note(c, at, f * 4, 0.08, 0.025, "sine");
      });
  } else {
    // "I AM FINE.": a calm three-note chime
    note(c, t, 784, 0.5, 0.13);
    note(c, t + 0.14, 988, 0.5, 0.12);
    note(c, t + 0.28, 1175, 0.7, 0.12);
  }
}

let chimesBuf: AudioBuffer | null = null;
let chimesLoading = false;
/** fetch the ta-da chimes ahead of time (the About page's tools section) */
export function loadChimes() {
  const c = context();
  if (!c || chimesBuf || chimesLoading) return;
  chimesLoading = true;
  fetch("/audio/sfx/magic-chimes.mp3")
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
    .then((b) => c.decodeAudioData(b))
    .then((b) => (chimesBuf = b))
    .catch(() => {})
    .finally(() => (chimesLoading = false));
}

let callBuf: AudioBuffer | null = null;
let bgmBuf: AudioBuffer | null = null;
let callLoading = false;
/** create the audio context early (so it can wake on the first click) and fetch the call's ringtone */
export function primeNotify() {
  const c = context();
  if (!c) return;
  loadBgm();
  if (callBuf || callLoading) return;
  callLoading = true;
  fetch("/audio/sfx/client-call.mp3")
    .then((r) => r.arrayBuffer())
    .then((b) => c.decodeAudioData(b))
    .then((b) => (callBuf = b))
    .catch(() => {})
    .finally(() => (callLoading = false));
}
let bgmLoading: Promise<AudioBuffer | null> | null = null;
/** the footer soundtrack, fetched once (and fetched again if an earlier try failed) */
function loadBgm(): Promise<AudioBuffer | null> {
  const c = context();
  if (!c) return Promise.resolve(null);
  if (bgmBuf) return Promise.resolve(bgmBuf);
  if (!bgmLoading)
    bgmLoading = fetch("/audio/sfx/fine-bgm.mp3")
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((b) => c.decodeAudioData(b))
      .then((b) => (bgmBuf = b))
      .catch(() => {
        bgmLoading = null; // try again next time
        return null;
      });
  return bgmLoading;
}

/* ---------------- the fire: a crackle that builds with the flames, then the crumble into ash ---------------- */
let noiseBuf: AudioBuffer | null = null;
function noise(c: BaseAudioContext) {
  if (noiseBuf) return noiseBuf;
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (noiseBuf = b);
}
/** a [time, value] curve on an AudioParam, from audio time t0 */
function curveTo(p: AudioParam, t0: number, keys: [number, number][]) {
  p.setValueAtTime(keys[0][1], t0 + keys[0][0]);
  for (const [k, v] of keys.slice(1)) p.linearRampToValueAtTime(v, t0 + k);
}
/**
 * Starts the fire's sound in step with the 12.5 s cartoon (t = 0 is its first frame):
 * a low roar and a crackle that rise as the room catches (02 → 09), the whoosh and
 * crumble as he turns to ash (11.5 s), then embers dying down. Returns stop().
 */
export function fireSound(): { stop: () => void } {
  const c = context();
  if (!c || c.state !== "running" || document.hidden) return { stop() {} };
  const t0 = c.currentTime + 0.02;
  const out = c.createGain();
  out.gain.value = 1;
  out.connect(c.destination);
  const nodes: AudioScheduledSourceNode[] = [];

  // the roar: filtered noise, swelling with the flames
  const roar = c.createBufferSource();
  roar.buffer = noise(c);
  roar.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  curveTo(lp.frequency, t0, [[0, 300], [6, 600], [10.3, 1400], [12, 700], [16, 400]]);
  const rg = c.createGain();
  curveTo(rg.gain, t0, [[0, 0], [1.5, 0], [3, 0.025], [6, 0.05], [9, 0.1], [10.3, 0.17], [11.5, 0.24], [12.2, 0.14], [15, 0.035], [17, 0]]);
  roar.connect(lp).connect(rg).connect(out);
  roar.start(t0);
  roar.stop(t0 + 17.2);
  nodes.push(roar);

  // the crackle: short noise pops, more and louder as it burns
  const rate = (s: number) => (s < 1.5 ? 0 : s < 6 ? 2 + s : s < 9 ? 8 + (s - 6) * 4 : s < 11.5 ? 22 : s < 12.4 ? 40 : Math.max(0, 10 - (s - 12.4) * 2.2));
  const loud = (s: number) => (s < 6 ? 0.05 : s < 9 ? 0.08 : s < 11.5 ? 0.12 : s < 12.4 ? 0.1 : 0.05);
  for (let s = 1.5; s < 16.5; ) {
    const r = rate(s);
    if (r <= 0) {
      s += 0.25;
      continue;
    }
    s += (-Math.log(1 - Math.random()) / r) || 0.05;
    const at = t0 + s;
    const src = c.createBufferSource();
    src.buffer = noise(c);
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = (s > 11.6 && s < 12.4 ? 700 : 1800) + Math.random() * 2600;
    bp.Q.value = 4;
    const g = c.createGain();
    const len = 0.006 + Math.random() * 0.025;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(loud(s) * (0.4 + Math.random()), at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    src.connect(bp).connect(g).connect(out);
    src.start(at, Math.random() * 1.5, len + 0.02);
    nodes.push(src);
  }

  // 11.5 s: he goes up in smoke — a whoosh, a low thud, and he crumbles
  const ash = t0 + 11.45;
  const wh = c.createBufferSource();
  wh.buffer = noise(c);
  const wf = c.createBiquadFilter();
  wf.type = "lowpass";
  wf.frequency.setValueAtTime(5000, ash);
  wf.frequency.exponentialRampToValueAtTime(250, ash + 1.1);
  const wg = c.createGain();
  wg.gain.setValueAtTime(0.0001, ash);
  wg.gain.exponentialRampToValueAtTime(0.32, ash + 0.12);
  wg.gain.exponentialRampToValueAtTime(0.0001, ash + 1.2);
  wh.connect(wf).connect(wg).connect(out);
  wh.start(ash, 0, 1.3);
  nodes.push(wh);
  const thud = c.createOscillator();
  thud.frequency.setValueAtTime(95, ash + 0.05);
  thud.frequency.exponentialRampToValueAtTime(42, ash + 0.6);
  const tg = c.createGain();
  tg.gain.setValueAtTime(0.0001, ash + 0.05);
  tg.gain.exponentialRampToValueAtTime(0.28, ash + 0.07);
  tg.gain.exponentialRampToValueAtTime(0.0001, ash + 0.7);
  thud.connect(tg).connect(out);
  thud.start(ash + 0.05);
  thud.stop(ash + 0.75);
  nodes.push(thud);

  let stopped = false;
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      const now = c.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + 0.5);
      setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch {} }), 600);
    },
  };
}

/**
 * He burns: from 10.5 s the fire catches and swells on him, at 11.4 it goes up with a whoomp and a
 * long sizzle, and once he's done talking (12.3) the bones settle with a dry rattle.
 * `zero` is the context time of the cartoon's 0 s; anything before `from` seconds is skipped.
 */
export function burnSound(c: BaseAudioContext, to: AudioNode, zero: number, from = 0): AudioScheduledSourceNode[] {
  const nodes: AudioScheduledSourceNode[] = [];
  const out = c.createGain();
  out.gain.value = 0.5; // room for the voice on top
  out.connect(to);
  /** filtered noise: volume and filter frequency as [seconds, value] keys */
  const hiss = (type: BiquadFilterType, q: number, vol: [number, number][], freq: [number, number][]) => {
    const a = vol[0][0], b = vol[vol.length - 1][0];
    if (a < from) return;
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = noise(c);
    src.loop = true;
    f.type = type;
    f.Q.value = q;
    vol.forEach(([t, v], i) => (i ? g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0001), zero + t) : g.gain.setValueAtTime(Math.max(v, 0.0001), zero + t)));
    freq.forEach(([t, v], i) => (i ? f.frequency.exponentialRampToValueAtTime(v, zero + t) : f.frequency.setValueAtTime(v, zero + t)));
    src.connect(f).connect(g).connect(out);
    src.start(zero + a, a % 1);
    src.stop(zero + b + 0.02);
    nodes.push(src);
  };
  // the fire catches and roars up
  hiss("bandpass", 0.7, [[10.5, 0], [10.7, 0.3], [11.3, 0.9], [11.42, 0.95], [11.8, 0.6], [12.5, 0.25], [13.2, 0]], [[10.5, 320], [11.4, 1100], [12.2, 420]]);
  // whoomp: a gust that shuts down fast
  hiss("lowpass", 0.8, [[11.34, 0], [11.42, 0.8], [11.6, 0.5], [12.2, 0]], [[11.34, 5200], [11.7, 700], [12.2, 180]]);
  // the sizzle of what's left
  hiss("highpass", 0.6, [[11.4, 0], [11.5, 0.16], [12.2, 0.07], [13, 0]], [[11.4, 4200], [13, 6800]]);
  if (from < 11.38) {
    const o = c.createOscillator(), g = c.createGain(), t = zero + 11.38;
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.55);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.6, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.75);
    nodes.push(o);
  }
  // crackles, thickest as he goes up
  for (let i = 0; i < 46; i++) {
    const t = 10.6 + 2.2 * ((i + Math.random()) / 46), v = (t > 11 && t < 12 ? 0.55 : 0.28) * (0.4 + Math.random() * 0.6);
    hiss("bandpass", 3, [[t, 0], [t + 0.003, v], [t + 0.012 + Math.random() * 0.025, 0]], [[t, 1400 + Math.random() * 3200]]);
  }
  // the bones settle: a dry, hollow rattle
  [12.3, 12.38, 12.44, 12.53, 12.58, 12.7, 12.86].forEach((at, i) => {
    if (at < from) return;
    const t = zero + at, base = [980, 1240, 860, 1420, 1100, 760, 620][i];
    for (const [m, v] of [[1, 0.6], [2.7, 0.25]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "triangle";
      o.frequency.value = base * m;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.07);
      nodes.push(o);
    }
  });
  return nodes;
}

/**
 * The footer cartoon's soundtrack (/audio/sfx/fine-bgm.mp3: music, fire and the voice the dog
 * lip-syncs to) plus him catching fire and burning down to bones. `at()` says where the cartoon is (seconds, or null when
 * it isn't playing), so the sound always starts in step with the picture:
 *  - if the file is still loading, it starts as soon as it arrives, at the cartoon's current point;
 *  - browsers keep sound off until the first click / tap / key, so until then it waits and joins in
 *    at the right point the moment the visitor interacts.
 * Returns stop().
 */
export function fineSoundtrack(at: () => number | null): { stop: () => void } {
  const c = context();
  if (!c) return { stop() {} };
  let stopped = false, started = false;
  const out = c.createGain();
  out.connect(c.destination);
  const nodes: AudioScheduledSourceNode[] = [];
  const tryStart = () => {
    if (stopped || started || !bgmBuf || c.state !== "running" || document.hidden) return;
    const off = at();
    if (off === null || off >= bgmBuf.duration - 0.1) return;
    started = true;
    // start where the picture will be when this is heard (headphones can add a fifth of a second)
    const wait = 0.02, t0 = c.currentTime + wait;
    const from = off + wait + Math.min(0.4, c.outputLatency || c.baseLatency || 0);
    const src = c.createBufferSource();
    src.buffer = bgmBuf;
    src.connect(out);
    src.start(t0, from);
    nodes.push(src);
    nodes.push(...burnSound(c, out, t0 - from, from));
  };
  const onState = () => tryStart();
  c.addEventListener("statechange", onState);
  if (c.state !== "running") void c.resume().catch(() => {}); // an earlier tap on the page is enough
  loadBgm().then(tryStart);
  tryStart();
  return {
    stop() {
      if (stopped) return;
      stopped = true;
      c.removeEventListener("statechange", onState);
      const now = c.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setValueAtTime(out.gain.value, now);
      out.gain.linearRampToValueAtTime(0, now + 0.4);
      setTimeout(() => nodes.forEach((n) => { try { n.stop(); } catch {} }), 500);
    },
  };
}
