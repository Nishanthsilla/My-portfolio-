"use client";

import type { ReactNode } from "react";
import { lerp, prog, useLoop } from "../selfready/engine";
import m from "./minimal.module.css";

/**
 * The case study covers: one object, one movement, then a long rest.
 *
 * Each is a single idea drawn in white on the cover's own colour, with everything around the object
 * faded back and at most one accent. A loop moves for a second or two, holds, and quietly returns.
 */
type Clock = { t: number };
const out = (x: number) => 1 - (1 - x) ** 4; // things arriving
const move = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2); // things travelling
/** 0 → 1 between a and b, back to 0 between c and d */
const there = (t: number, a: number, b: number, c: number, d: number) => move(prog(t, a, b)) * (1 - move(prog(t, c, d)));
const W = "#fff";
const ink = "#1d1b19";

function Art({ loop, still, label, children }: { loop: number; still: number; label: string; children: (c: Clock) => ReactNode }) {
  const { ref, t } = useLoop(loop, still, true);
  return (
    <div ref={ref} className={m.art}>
      <svg viewBox="0 0 400 320" role="img" aria-label={label}>{children({ t })}</svg>
    </div>
  );
}
const Check = ({ x, y, s = 1, p, color = ink, w = 6 }: { x: number; y: number; s?: number; p: number; color?: string; w?: number }) => (
  <path d="M-15 1 L-4 12 L16 -11" transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${p} 1`} opacity={p > 0.02 ? 1 : 0} />
);

/** Covasant design system: one component, and the one token that shapes it */
export function OneButton() {
  return (
    <Art loop={7} still={0} label="A single button inside a selection frame; its corner radius changes and returns.">
      {({ t }) => {
        const p = there(t, 1.2, 2.3, 4.5, 5.6);
        const r = lerp(38, 12, p);
        return (
          <>
            <g stroke={W} strokeOpacity={0.13}>
              <path d="M78 -900V1200M322 -900V1200M-900 106H1300M-900 210H1300" />
            </g>
            <rect x={78} y={106} width={244} height={104} fill="none" stroke={W} strokeOpacity={0.55} />
            {[[78, 106], [322, 106], [78, 210], [322, 210]].map(([x, y]) => <rect key={`${x}${y}`} x={x - 3.5} y={y - 3.5} width={7} height={7} fill={ink} stroke={W} />)}
            <rect x={94} y={120} width={212} height={76} rx={r} fill={W} />
            <text x={200} y={167} textAnchor="middle" fontSize={26} fontWeight={600} letterSpacing={-0.5} fill={ink}>Button</text>
            <text x={200} y={238} textAnchor="middle" className={m.mono} fontSize={13} fill={W} fillOpacity={0.75}>radius {Math.round(r)}</text>
          </>
        );
      }}
    </Art>
  );
}

/** SalesPulze: the one score that needs someone, out of all of them */
export function OneCell() {
  const dim = [0.1, 0.16, 0.08, 0.13, 0.1, 0.14, 0.09, 0, 0.12, 0.17, 0.08, 0.13, 0.16, 0.09, 0.12, 0.11, 0.08, 0.14, 0.1, 0.15];
  return (
    <Art loop={7} still={3} label="A faded grid of tiles; one lights up and shows its score, 38.">
      {({ t }) => {
        const p = there(t, 0.8, 1.9, 5, 5.9);
        const s = lerp(1, 1.42, p), n = Math.round(38 * out(prog(t, 1.1, 2.2)));
        return (
          <>
            {dim.map((o, i) => i !== 7 && <rect key={i} x={36 + (i % 5) * 67} y={29 + Math.floor(i / 5) * 67} width={60} height={60} rx={14} fill={W} fillOpacity={o * (1 - 0.35 * p)} />)}
            <g transform={`translate(${36 + 2 * 67 + 30} ${29 + 67 + 30}) scale(${s})`}>
              <rect x={-30} y={-30} width={60} height={60} rx={14} fill={W} fillOpacity={0.12} />
              <rect x={-30} y={-30} width={60} height={60} rx={14} fill="#e8336f" opacity={p} />
              <text y={9.5} textAnchor="middle" fontSize={27} fontWeight={650} letterSpacing={-1} fill={W} opacity={p}>{n}</text>
            </g>
          </>
        );
      }}
    </Art>
  );
}

/** MAO: many agents, one decision */
export function OneDecision() {
  const ys = [84, 160, 236];
  // a point on the curve from an agent (70, y) to the decision (222, 160)
  const on = (y: number, s: number) => {
    const q = 1 - s, b = (a: number, c: number, d: number, e: number) => a * q ** 3 + 3 * c * q * q * s + 3 * d * q * s * s + e * s ** 3;
    return [b(70, 150, 150, 222), b(y, y, 160, 160)];
  };
  return (
    <Art loop={7} still={3.4} label="Three points travel along three lines into one circle, which fills and is ticked.">
      {({ t }) => {
        const back = move(prog(t, 5.3, 6.1));
        const full = out(prog(t, 2, 2.6)) * (1 - back);
        return (
          <>
            {ys.map((y) => <path key={y} d={`M70 ${y} C150 ${y} 150 160 222 160`} fill="none" stroke={W} strokeOpacity={0.24} strokeWidth={2} />)}
            {ys.map((y) => <circle key={y} cx={70} cy={y} r={9} fill={W} fillOpacity={0.24} />)}
            {ys.map((y, i) => {
              const s = move(prog(t, 0.8 + i * 0.12, 1.95 + i * 0.12)), [x, yy] = on(y, s);
              return <circle key={y} cx={s < 1 ? x : 70} cy={s < 1 ? yy : y} r={9} fill={W} opacity={s < 1 ? 1 : back} />;
            })}
            <circle cx={276} cy={160} r={54} fill={W} fillOpacity={0.1} stroke={W} strokeOpacity={0.4} strokeWidth={2} />
            <circle cx={276} cy={160} r={lerp(48, 54, full)} fill={W} opacity={full} />
            <Check x={276} y={160} s={1.35} p={move(prog(t, 2.35, 2.95)) * (1 - back)} color="#2E3A6E" />
          </>
        );
      }}
    </Art>
  );
}

/** Disprz: the numbers go up, and they get there gracefully */
export function OneCurve() {
  const pt = (s: number) => {
    const q = 1 - s;
    return [70 * q ** 3 + 3 * 218 * q * q * s + 3 * 182 * q * s * s + 330 * s ** 3, 250 * q ** 3 + 3 * 250 * q * q * s + 3 * 70 * q * s * s + 70 * s ** 3];
  };
  // the travelled part of the curve, split at s (de Casteljau)
  const part = (s: number) => {
    const P = [[70, 250], [218, 250], [182, 70], [330, 70]], mid = (a: number[], b: number[]) => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];
    const a = mid(P[0], P[1]), b = mid(P[1], P[2]), c = mid(P[2], P[3]), d = mid(a, b), e = mid(b, c), f = mid(d, e);
    return `M${P[0]} C${a} ${d} ${f}`;
  };
  return (
    <Art loop={7} still={3.2} label="A point follows a motion curve upwards and settles at the top.">
      {({ t }) => {
        const s = there(t, 0.8, 2.7, 4.9, 6.4), [x, y] = pt(s);
        return (
          <>
            <path d="M70 250H330M70 250V70" stroke={W} strokeOpacity={0.16} strokeWidth={2} strokeLinecap="round" />
            <path d="M70 250 L218 250 M330 70 L182 70" stroke={W} strokeOpacity={0.3} strokeWidth={2} />
            <circle cx={218} cy={250} r={5} fill={W} fillOpacity={0.45} /><circle cx={182} cy={70} r={5} fill={W} fillOpacity={0.45} />
            <path d="M70 250 C218 250 182 70 330 70" fill="none" stroke={W} strokeOpacity={0.24} strokeWidth={5} strokeLinecap="round" />
            {s > 0.002 && <path d={part(s)} fill="none" stroke={W} strokeWidth={5} strokeLinecap="round" />}
            <circle cx={x} cy={y} r={15} fill="#ff6a55" stroke={W} strokeWidth={4} />
          </>
        );
      }}
    </Art>
  );
}

/** Ambient AI: a workflow, sent to the device in someone's hand */
export function OneHandoff() {
  return (
    <Art loop={7} still={3.4} label="A small card slides across into a handheld device, which lights up.">
      {({ t }) => {
        const go = move(prog(t, 0.9, 2.2)), back = move(prog(t, 5.4, 6.1));
        const lit = out(prog(t, 2, 2.7)) * (1 - back);
        const card = (cx: number, cw: number, o: number) => (
          <g opacity={o}>
            <rect x={cx - cw / 2} y={136} width={cw} height={48} rx={16} fill={W} />
            <circle cx={cx - cw / 2 + 23} cy={160} r={8} fill="#7a6cc4" />
            <rect x={cx - cw / 2 + 40} y={156} width={cw - 58} height={8} rx={4} fill="#d9d3f2" />
          </g>
        );
        return (
          <>
            <rect x={38} y={136} width={132} height={48} rx={16} fill="none" stroke={W} strokeOpacity={0.35 * go * (1 - back)} strokeWidth={2} strokeDasharray="5 6" />
            <path d="M184 160H222" stroke={W} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="5 6" />
            <rect x={234} y={46} width={116} height={228} rx={28} fill={W} fillOpacity={lerp(0.1, 0.3, lit)} stroke={W} strokeOpacity={lerp(0.6, 1, lit)} strokeWidth={3} />
            <rect x={276} y={60} width={32} height={5} rx={2.5} fill={W} fillOpacity={0.5} />
            {card(lerp(104, 292, go), lerp(132, 92, go), 1 - back)}
            {back > 0 && card(104, 132, back)}
          </>
        );
      }}
    </Art>
  );
}

/** Self-Ready: each product on the shelf, recognised */
export function OneShelf() {
  const X = [96, 200, 304];
  const shape = (i: number) => (i === 0 ? "M66 146h60v84h-60z" : i === 1 ? "M190 118h20v20c14 6 20 16 20 30v54a8 8 0 0 1-8 8h-44a8 8 0 0 1-8-8v-54c0-14 6-24 20-30z" : "M274 150h60v12h-4v60a8 8 0 0 1-8 8h-36a8 8 0 0 1-8-8v-60h-4z");
  return (
    <Art loop={8} still={5} label="A frame moves along a shelf of three products and recognises each one.">
      {({ t }) => {
        const a = move(prog(t, 1.5, 2.2)), b = move(prog(t, 3, 3.7)), back = move(prog(t, 6.4, 7.3));
        const x = lerp(lerp(lerp(X[0], X[1], a), X[2], b), X[0], back);
        const seen = [prog(t, 0.6, 0.95), prog(t, 2.2, 2.55), prog(t, 3.7, 4.05)].map((v) => out(v) * (1 - back));
        return (
          <>
            {X.map((c, i) => (
              <g key={c}>
                <path d={shape(i)} fill={W} fillOpacity={lerp(0.26, 1, seen[i])} />
                <rect x={c - [18, 18, 14][i]} y={[172, 178, 184][i]} width={[36, 36, 28][i]} height={22} rx={5} fill="#B9662F" fillOpacity={lerp(0.12, 0.5, seen[i])} />
              </g>
            ))}
            <path d="M40 232H360" stroke={W} strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
            {X.map((c, i) => (
              <g key={c}>
                <rect x={c - 24} y={246} width={48} height={14} rx={7} fill={W} fillOpacity={0.26} />
                <rect x={c - 24} y={246} width={48 * seen[i]} height={14} rx={7} fill={W} opacity={seen[i] > 0.02 ? 1 : 0} />
              </g>
            ))}
            <path transform={`translate(${x} 170)`} d="M-46 -52V-66H-32M32 -66H46V-52M46 46V60M-46 46V60" fill="none" stroke={W} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      }}
    </Art>
  );
}

/** Thriving Springs: watch, learn, done */
export function OneLesson() {
  return (
    <Art loop={7} still={3.8} label="A ring fills around a play button, which becomes a tick.">
      {({ t }) => {
        const back = move(prog(t, 5.3, 6.1)), p = move(prog(t, 0.8, 2.9)) * (1 - back), d = out(prog(t, 2.8, 3.3)) * (1 - back);
        return (
          <>
            <circle cx={200} cy={160} r={92} fill="none" stroke={W} strokeOpacity={0.2} strokeWidth={11} />
            <circle cx={200} cy={160} r={92} fill="none" stroke={W} strokeWidth={11} strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 2`} transform="rotate(-90 200 160)" opacity={p > 0.004 ? 1 : 0} />
            <circle cx={200} cy={160} r={62} fill={W} fillOpacity={lerp(0.14, 1, d)} />
            <path d="M184 134 L226 160 L184 186 Z" fill={W} stroke={W} strokeWidth={7} strokeLinejoin="round" opacity={1 - d} transform={`translate(200 160) scale(${lerp(1, 0.9, d)}) translate(-200 -160)`} />
            <Check x={200} y={160} s={1.6} p={move(prog(t, 3, 3.6)) * (1 - back)} color="#23564A" />
          </>
        );
      }}
    </Art>
  );
}

/** Ryzeup: past the target, and rewarded for it */
export function OneTarget() {
  const star = "M0 -17 L4.8 -6 L16.5 -5 L7.6 2.8 L10.3 14.5 L0 8.2 L-10.3 14.5 L-7.6 2.8 L-16.5 -5 L-4.8 -6 Z";
  return (
    <Art loop={7} still={3.6} label="A bar rises past a dashed target line and a star appears above it.">
      {({ t }) => {
        const p = there(t, 0.8, 2.3, 5.2, 6.2), top = lerp(206, 104, p);
        const s = out(prog(t, 2.1, 2.7)) * (1 - move(prog(t, 5, 5.5)));
        return (
          <>
            <rect x={98} y={182} width={52} height={92} rx={14} fill={W} fillOpacity={0.2} />
            <rect x={250} y={158} width={52} height={116} rx={14} fill={W} fillOpacity={0.2} />
            <path d="M62 130H338" stroke={W} strokeOpacity={0.7} strokeWidth={2.5} strokeDasharray="3 9" strokeLinecap="round" />
            <rect x={174} y={top} width={52} height={274 - top} rx={14} fill={W} />
            <path d={star} transform={`translate(200 ${lerp(84, 72, s)}) scale(${lerp(0.9, 1.15, s)})`} fill="#ffd166" stroke="#ffd166" strokeWidth={4} strokeLinejoin="round" opacity={s} />
          </>
        );
      }}
    </Art>
  );
}

/** This portfolio: four doors, and what's behind one of them */
export function OneDoor() {
  const X = [66, 136, 206, 276], Y = 96, w = 58, h = 138;
  return (
    <Art loop={8} still={3.6} label="Four doors; one opens and a duck looks out.">
      {({ t }) => {
        const o = there(t, 0.9, 1.8, 5.9, 6.7), duck = there(t, 1.5, 2.3, 5.2, 5.9);
        const leaf = lerp(1, 0.2, o), lift = 9 * o;
        return (
          <>
            {X.map((x, i) => i !== 2 && (
              <g key={x} fill={W}><rect x={x} y={Y} width={w} height={h} rx={5} fillOpacity={0.26} /><circle cx={x + w - 11} cy={Y + 72} r={3} fillOpacity={0.6} /></g>
            ))}
            <clipPath id="door-in"><rect x={X[2]} y={Y} width={w} height={h} rx={5} /></clipPath>
            <rect x={X[2]} y={Y} width={w} height={h} rx={5} fill={W} fillOpacity={lerp(0.26, 1, o)} />
            <g clipPath="url(#door-in)"><image href="/images/duck-dance.webp" x={lerp(X[2] + w, X[2] + 8, duck)} y={Y + 78} width={50} height={60} opacity={o > 0.05 ? 1 : 0} /></g>
            {/* the leaf swings on its left edge */}
            <path d={`M${X[2]} ${Y} L${X[2] + w * leaf} ${Y - lift} V${Y + h + lift} L${X[2]} ${Y + h} Z`} fill={W} fillOpacity={lerp(0, 0.55, Math.min(1, o * 3))} />
            <path d={`M${X[2]} ${Y} L${X[2] + w * leaf} ${Y - lift} V${Y + h + lift} L${X[2]} ${Y + h} Z`} fill="#8a5a10" fillOpacity={0.35 * o} />
            <circle cx={X[2] + (w - 11) * leaf} cy={Y + 72} r={3} fill={W} fillOpacity={0.8} />
            <path d="M40 236H360" stroke={W} strokeOpacity={0.45} strokeWidth={2.5} strokeLinecap="round" />
          </>
        );
      }}
    </Art>
  );
}
