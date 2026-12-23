"use client";

import { Fragment, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { fineSoundtrack, notifySound, primeNotify, type Notify } from "@/lib/sound/notify";
import { paper } from "./ink";
import { drawScene, DUR, type Face } from "./scene";
import f from "./fine.module.css";

/**
 * The footer cartoon: a designer's dog, a room on fire, and a client who has one more thing.
 * 12.5 s, plays once when it's on screen and holds the last picture (still chilling, still burning).
 * The picture is drawn on a canvas (scene.ts) about 12 times a second, like a hand-drawn film; the
 * messages and subtitles sit on top as CSS on the same clock. Reduced motion: the last picture, still.
 */

const INK = "#2b1809";

/* the stage is 1440 × 250 with the dog at x = 660; the viewBox follows the box's shape (see fit) */
const DOG_X = 660;

type V = CSSProperties & Record<`--${string}`, string | number>;

/* ---------- lip sync: his mouth follows the voice in the soundtrack ---------- */
/**
 * Lip sync, from the words: every sound in /audio/sfx/fine-bgm.mp3 was timed against what he says,
 * and each gets its mouth drawing — [second it starts, drawing]:
 * 0 lips shut (m, b) · 1 a little open (i, n, k) · 2 open (e, uh) · 3 wide (a, ah) · 4 round (o, w) ·
 * 5 teeth (s, t, ee) · 6 teeth on lip (f, v) · 7 tongue (th, l).
 */
const TALK: { from: number; to: number; words: [number, string][]; mouth: [number, number][] }[] = [
  {
    from: 4.12, to: 5.02,
    words: [[4.12, "This"], [4.3, "is"], [4.47, "fine."]],
    mouth: [[4.12, 7], [4.16, 1], [4.24, 5], [4.3, 1], [4.38, 5], [4.47, 6], [4.55, 3], [4.76, 2], [4.84, 5], [4.91, 1]],
  },
  {
    from: 5.59, to: 8.14,
    words: [[5.59, "I'm"], [5.75, "okay"], [6.13, "with"], [6.27, "the"], [6.37, "events"], [6.78, "that"], [6.92, "are"], [7.02, "unfolding"], [7.58, "currently."]],
    mouth: [
      [5.59, 3], [5.65, 5], [5.69, 0], [5.75, 4], [5.86, 1], [6.0, 2], [6.07, 5], [6.13, 4], [6.18, 1], [6.24, 7], [6.32, 2], [6.39, 5],
      [6.46, 6], [6.52, 2], [6.62, 1], [6.68, 5], [6.78, 7], [6.82, 3], [6.88, 5], [6.92, 3], [6.98, 1], [7.02, 2], [7.08, 1], [7.14, 6],
      [7.24, 4], [7.36, 7], [7.42, 5], [7.46, 1], [7.58, 5], [7.64, 2], [7.78, 1], [7.86, 5], [7.93, 7], [7.98, 5],
    ],
  },
  {
    from: 10.06, to: 10.7,
    words: [[10.06, "That's"], [10.29, "okay."]],
    mouth: [[10.06, 7], [10.1, 3], [10.18, 5], [10.29, 4], [10.4, 1], [10.49, 2], [10.58, 5]],
  },
  {
    from: 11.27, to: 12.42,
    words: [[11.27, "Things"], [11.51, "are"], [11.58, "going"], [11.72, "to"], [11.81, "be"], [11.98, "okay."]],
    mouth: [[11.27, 7], [11.31, 5], [11.4, 1], [11.46, 5], [11.51, 3], [11.58, 1], [11.63, 4], [11.68, 1], [11.72, 5], [11.75, 4], [11.81, 0], [11.86, 5], [11.98, 4], [12.08, 1], [12.21, 2], [12.31, 5]],
  },
];
/** drawings a second: 12 like the rest of the film, 24 while he talks so no sound is skipped */
const FPS = 12, TALK_FPS = 24;
/** the mouth leads the sound by a hair, as animators draw it (and it covers the frame it takes to show) */
const LEAD = 0.03;
/** which mouth / eyes show when (seconds) */
const FACE: Record<string, [number, number][]> = {
  mSmile: [[0, 3], [8.5, 10.06], [12.42, 13]],
  mFlat: [[3, 4.4], [8.14, 8.5]],
  mWavy: [[5.02, 5.55]],
  mGrin: [[10.75, 11.24]],
  eHalf: [[3, 4.1], [8.14, 8.5]],
  eShut: [[8.5, 9.35]],
};
const during = (w: [number, number][], t: number) => w.some(([a, b]) => t >= a && t < b);
/** his face at time t: the voice picks the mouth while he talks */
function faceAt(t: number): Face {
  const eyes = during(FACE.eShut, t) ? "shut" : during(FACE.eHalf, t) ? "half" : "open";
  const said = TALK.find((l) => t + LEAD >= l.from && t < l.to);
  if (said) return { eyes, mouth: said.mouth.findLast(([at]) => at <= t + LEAD)![1] };
  return { eyes, mouth: during(FACE.mGrin, t) ? -4 : during(FACE.mWavy, t) ? -3 : during(FACE.mFlat, t) ? -2 : during(FACE.mSmile, t) ? -1 : 0 };
}
const pct = (s: number) => ((s / DUR) * 100).toFixed(2);
/** on/off keyframes for a list of time windows (a hard cut, like a cel swap) */
function onOff(name: string, wins: [number, number][]) {
  const k: string[] = [`0%{opacity:${wins.some(([a]) => a <= 0) ? 1 : 0}}`];
  for (const [a, b] of wins) {
    if (a > 0) k.push(`${pct(a - 0.01)}%{opacity:0}`, `${pct(a)}%{opacity:1}`);
    if (b < DUR) k.push(`${pct(b - 0.01)}%{opacity:1}`, `${pct(b)}%{opacity:0}`);
  }
  k.push(`100%{opacity:${wins.some(([, b]) => b >= DUR) ? 1 : 0}}`);
  return `@keyframes fine-${name}{${k.join("")}}`;
}
const anim = (n: string): CSSProperties => ({ animationName: `fine-${n}` });

/** subtitles: each word shows up as he says it, and the line stays a moment after */
const SUB_CSS = TALK.map((l, i) => l.words.map(([at], j) => onOff(`sub${i}-${j}`, [[at, Math.min(l.to + 0.25, DUR - 0.05)]])).join("")).join("");

/** a card cut by hand: no side is quite straight */
const cut = (w: number, h: number) =>
  `M11 1Q${w * 0.5} ${-2} ${w - 10} 1Q${w} 2 ${w - 1} 12Q${w + 2} ${h * 0.5} ${w} ${h - 11}Q${w - 1} ${h} ${w - 12} ${h}Q${w * 0.45} ${h + 2.5} 10 ${h - 1}Q0 ${h} 1 ${h - 12}Q${-2} ${h * 0.5} 0 11Q1 1 11 1Z`;

/** a white chat card (client messages) */
function Card({ x, y, mx, my, t, d, w, title, lines, icon, tag }: { x: number; y: number; mx: number; my: number; t: number; d: number; w: number; title?: string; lines: string[]; icon?: ReactNode; tag?: string }) {
  const h = 22 + (title ? 18 : 0) + lines.length * 17;
  const tx = icon ? 40 : 14;
  return (
    <g className={f.pos} style={{ "--x": x, "--y": y, "--mx": mx, "--my": my } as V}>
      <g className={`${f.tl} ${f.pop}`} style={{ "--t": t, "--d": d } as V} data-sfx={tag ? "alarm" : "ding"}>
        <path d={cut(w, h)} transform="translate(4 5)" fill={INK} />
        <path d={cut(w, h)} fill="#fbf4e2" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        {icon && <g transform={`translate(12 ${title ? 12 : 10})`}>{icon}</g>}
        <text className={f.cardText} x={tx} y={title ? 22 : 24}>
          {title && <tspan className={f.cardTitle} x={tx}>{title}</tspan>}
          {lines.map((l, i) => (
            <tspan key={i} x={tx} dy={i === 0 && !title ? 0 : 17}>{l}</tspan>
          ))}
        </text>
        {tag && (
          <g transform={`translate(${w / 2 - 30} -16) rotate(-3)`}>
            <rect width={60} height={24} rx={5} fill="#e8322a" stroke={INK} strokeWidth={2} />
            <text className={f.tag} x={30} y={17} textAnchor="middle">{tag}</text>
          </g>
        )}
      </g>
    </g>
  );
}

/** a yellow sticky note with a red pin */
function Sticky({ x, y, mx, my, r, t, d, lines, w = 118 }: { x: number; y: number; mx: number; my: number; r: number; t: number; d: number; lines: string[]; w?: number }) {
  const h = 26 + lines.length * 17;
  return (
    <g className={f.pos} style={{ "--x": x, "--y": y, "--mx": mx, "--my": my, "--r": `${r}deg` } as V}>
      <g className={`${f.tl} ${f.drop}`} style={{ "--t": t, "--d": d } as V} data-sfx="pop">
        <rect x={3} y={4} width={w} height={h} fill="rgba(43,24,9,0.35)" />
        <rect width={w} height={h} fill="#ffe243" stroke={INK} strokeWidth={3} />
        <circle cx={w / 2} cy={7} r={5} fill="#e8322a" stroke={INK} strokeWidth={1.5} />
        <text className={f.stickyText} x={w / 2} y={28} textAnchor="middle">
          {lines.map((l, i) => (
            <tspan key={i} x={w / 2} dy={i === 0 ? 0 : 17}>{l}</tspan>
          ))}
        </text>
      </g>
    </g>
  );
}

/* little app marks for the cards (generic shapes, no brand logos) */
const ChatMark = (
  <g>
    <rect x={0} y={4} width={8} height={4} rx={2} fill="#36c5f0" />
    <rect x={10} y={0} width={4} height={8} rx={2} fill="#2eb67d" />
    <rect x={6} y={10} width={8} height={4} rx={2} fill="#ecb22e" />
    <rect x={0} y={6} width={4} height={8} rx={2} fill="#e01e5a" />
  </g>
);
const DesignMark = (
  <g>
    <circle cx={5} cy={4} r={4} fill="#f24e1e" />
    <circle cx={13} cy={4} r={4} fill="#ff7262" />
    <circle cx={5} cy={12} r={4} fill="#a259ff" />
    <circle cx={13} cy={12} r={4} fill="#1abcfe" />
    <circle cx={5} cy={20} r={4} fill="#0acf83" />
  </g>
);
const MailMark = (
  <g>
    <rect x={0} y={2} width={20} height={14} rx={2} fill="#fff" stroke="#e8322a" strokeWidth={2} />
    <path d="M1 3l9 7 9-7" fill="none" stroke="#e8322a" strokeWidth={2} />
  </g>
);
const Sparkle = <path d="M10 0c1 6 3 8 10 10-7 2-9 4-10 10-1-6-3-8-10-10 7-2 9-4 10-10z" fill="#8b5cf6" />;

export default function DesignerChaosFooterAnimation({ className = "" }: { className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current, s = svg.current, cv = canvas.current, ctx = cv?.getContext("2d");
    if (!el || !s || !cv || !ctx) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const view = { x: 0, y: 0, w: 1440, h: 250 };
    let grain: CanvasPattern | null = null, raf = 0, last = -1, seen = false;
    /** one drawing: the scene, then the paper over it */
    const draw = (t: number, live: number) => {
      const k = cv.width / view.w;
      grain ??= ctx.createPattern(paper(), "repeat");
      ctx.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
      drawScene({ ctx, boil: Math.floor(live * 8) % 4 }, view, t, faceAt(t), live);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (grain) {
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = grain;
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.globalCompositeOperation = "source-over";
      }
    };
    // keep the dog and the messages in view at any width: scale to the height, or to a 470-wide core on phones
    const fit = () => {
      const { width: W, height: H } = s.getBoundingClientRect();
      if (!W || !H) return;
      const k = Math.min(H / 250, W / 470);
      const vw = W / k, vh = H / k;
      Object.assign(view, { x: DOG_X + 60 - vw / 2, y: 250 - vh, w: vw, h: vh });
      s.setAttribute("viewBox", `${view.x.toFixed(1)} ${view.y.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
      const d = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(W * d);
      cv.height = Math.round(H * d);
      last = -1;
      if (seen) paint();
    };
    // plays once, when most of it is on screen; loops (flicker, steam) only run while visible
    const html = document.documentElement;
    /** where the cartoon is, in seconds (null before it starts or once it's over) */
    const playhead = () => {
      const a = el.getAnimations({ subtree: true }).find((x) => x.effect?.getTiming().iterations === 1 && x.effect?.getTiming().duration === 12500);
      const ms = a ? Number(a.currentTime ?? 0) : 0;
      return a && ms < 12500 ? ms / 1000 : el.classList.contains(f.play) ? null : 0;
    };
    /** the drawing for right now; the fire keeps burning after the story ends */
    const paint = () => {
      if (calm.matches) return draw(DUR, DUR);
      const t = playhead() ?? DUR;
      draw(t, t < DUR ? t : performance.now() / 1000);
    };
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = playhead() ?? DUR, fps = TALK.some((l) => t > l.from - 0.1 && t < l.to + 0.1) ? TALK_FPS : FPS;
      const n = Math.floor((performance.now() * fps) / 1000);
      if (n === last || html.dataset.paging !== undefined) return;
      last = n;
      paint();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(s);
    let fire: { stop: () => void } | null = null;
    const io = new IntersectionObserver(
      ([e]) => {
        el.classList.toggle(f.vis, e.isIntersecting);
        cancelAnimationFrame(raf);
        seen = e.isIntersecting;
        if (seen) {
          if (calm.matches) paint();
          else tick();
        }
        if (e.intersectionRatio >= 0.55 && !el.classList.contains(f.play)) {
          el.classList.add(f.play);
          if (!calm.matches) fire = fineSoundtrack(playhead);
        } else if (e.isIntersecting && !fire && el.classList.contains(f.play) && !calm.matches) {
          // back on screen mid-cartoon: the sound picks up where the picture is
          fire = fineSoundtrack(playhead);
        }
        // the chat face steps aside so the cartoon is clear
        if (e.isIntersecting) html.dataset.footerFine = "";
        else delete html.dataset.footerFine;
        // scrolled away: the fire's sound dies down (the cartoon pauses too)
        if (!e.isIntersecting && fire) {
          fire.stop();
          fire = null;
        }
      },
      { threshold: [0, 0.55] },
    );
    io.observe(el);
    // a notification sound as each message pops in (not with reduced motion: the frames jump straight to the end)
    primeNotify();
    const onStart = (e: AnimationEvent) => {
      const kind = (e.target as Element).getAttribute?.("data-sfx") as Notify | null;
      if (kind && !calm.matches) notifySound(kind);
    };
    el.addEventListener("animationstart", onStart);
    return () => {
      el.removeEventListener("animationstart", onStart);
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      fire?.stop();
      delete html.dataset.footerFine;
    };
  }, []);

  return (
    <div ref={root} className={`${f.root} ${className}`} role="img" aria-label="A hand-drawn cartoon: a designer dog in a black hoodie and round glasses calmly drinks coffee while client requests pile up and the room catches fire. He ends up a skeleton in sunglasses, still holding his coffee and saying things are going to be okay.">
      <style>{SUB_CSS}</style>
      <canvas ref={canvas} className={f.canvas} aria-hidden="true" />
      <svg ref={svg} className={f.svg} viewBox="0 0 1440 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {/* ---------- the messages ---------- */}
        {/* 02 */}
        <Card x={790} y={14} mx={700} my={-104} t={1.5} d={1.5} w={196} title="Client" lines={["Can we make the", "logo bigger?"]} icon={ChatMark} />
        {/* 03 */}
        <Card x={800} y={6} mx={486} my={-112} t={3} d={1.5} w={208} lines={["Can you try", "one more version?"]} icon={DesignMark} />
        <Card x={1030} y={46} mx={716} my={-62} t={3.25} d={1.25} w={176} lines={["Just a tiny", "change. 🙏"]} icon={MailMark} />
        {/* 04 */}
        <Card x={810} y={26} mx={720} my={-82} t={4.5} d={1.5} w={176} lines={["Need this", "by EOD! ⏰"]} tag="EOD!" />
        {/* 05 */}
        <Card x={800} y={10} mx={700} my={-104} t={6} d={1} w={232} title="Can we add AI to this?" lines={["It'll be more innovative. ✨"]} icon={Sparkle} />
        {/* 06 */}
        <Sticky x={306} y={18} mx={498} my={-96} r={-6} t={7} d={1} lines={["Add", "10 more", "screens?"]} w={104} />
        <Sticky x={820} y={10} mx={800} my={-110} r={7} t={7.15} d={0.85} lines={["Can you", "make it", "pop?"]} w={104} />
        {/* 07 */}
        <Sticky x={300} y={20} mx={488} my={-114} r={-7} t={8} d={1} lines={["The CEO has", "a small", "suggestion."]} w={124} />
        <Sticky x={820} y={8} mx={650} my={-120} r={4} t={8.12} d={0.88} lines={["Let's discuss", "in another", "meeting."]} w={124} />
        <Sticky x={1000} y={30} mx={810} my={-104} r={8} t={8.24} d={0.76} lines={["Actually, can", "we go back", "to v1? 😅"]} w={124} />
        {/* the client calls (06–07): a ringing card */}
        <g className={f.pos} style={{ "--x": 1150, "--y": 28, "--mx": 750, "--my": -20 } as V}>
          <g className={`${f.tl} ${f.pop}`} style={{ "--t": 7.45, "--d": 1.45 } as V} data-sfx="call">
            <g className={`${f.lp} ${f.ring}`}>
              <rect x={4} y={5} width={204} height={56} rx={14} fill={INK} />
              <rect width={204} height={56} rx={14} fill="#2b2a33" stroke={INK} strokeWidth={2.5} />
              <circle cx={28} cy={28} r={15} fill="#7b83eb" />
              <text x={28} y={33} textAnchor="middle" className={f.callInitial}>C</text>
              <text className={f.callName} x={52} y={24}>Client</text>
              <text className={f.callSub} x={52} y={41}>Incoming call…</text>
              <circle cx={158} cy={28} r={12} fill="#e5484d" />
              <path transform="translate(18 0)" d="M134 29.5c3-2.4 9-2.4 12 0l-1.4 2.4-2.6-.8v-2c-1.3-.4-2.7-.4-4 0v2l-2.6.8z" fill="#fff" />
              <circle cx={186} cy={28} r={12} fill="#30a46c" />
              <path transform="translate(18 0)" d="M163.5 23.5c.8-.8 2-.6 2.5.3l.9 1.6c.3.6.2 1.3-.3 1.7l-.8.7c.6 1.3 1.6 2.3 2.9 2.9l.7-.8c.4-.5 1.1-.6 1.7-.3l1.6.9c.9.5 1.1 1.7.3 2.5-1.3 1.3-3.3 1.5-4.8.5a14 14 0 0 1-4.8-4.8c-1-1.5-.8-3.5.5-4.8z" fill="#fff" />
            </g>
          </g>
        </g>
      </svg>
      {/* subtitles: small pixel type, only while he speaks */}
      <div className={f.subs} aria-hidden="true">
        {TALK.map((l, i) => (
          <p key={i} className={f.sub}>
            {l.words.map(([, word], j) => (
              <Fragment key={j}>
                <span className={`${f.tl} ${f.word}`} style={anim(`sub${i}-${j}`)}>{word}</span>{" "}
              </Fragment>
            ))}
          </p>
        ))}
      </div>
    </div>
  );
}
