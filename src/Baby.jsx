import React from "react";

export const SKINS = ["#FBE0CF", "#F1C4A0", "#D9A07A", "#B07850", "#8A5A3B", "#5E3B26"];
export const HAIRS = ["#2A1A14", "#5A3420", "#9A5B2E", "#E2B25E", "#C2502E", "#1A1A2A"];
export const HAIR_STYLES = [
  { k: "tuft", l: "Little curl" },
  { k: "curls", l: "Curly" },
  { k: "puffs", l: "Puffs" },
  { k: "bun", l: "Top bun" },
  { k: "fluff", l: "Fluffy" },
];
export const ONESIES = ["#FFB8C8", "#A9D8FF", "#FFE08A", "#B9E6C9", "#D8C4FF", "#FFC9A3", "#F5F0E8", "#2F2A3A"];
export const STAGES = [
  { name: "Newborn", xp: 0 },
  { name: "Baby", xp: 150 },
  { name: "Toddler", xp: 450 },
  { name: "Little one", xp: 1000 },
];
export const STATS = {
  hunger: { label: "Tummy", icon: "🍼", rate: 6, color: "#FF9F7A" },
  clean: { label: "Clean", icon: "🛁", rate: 3.2, color: "#7EC8E3" },
  fun: { label: "Joy", icon: "🧸", rate: 5, color: "#FFC94D" },
  energy: { label: "Sleep", icon: "🌙", rate: 4, color: "#B3A0FF" },
};

export const SHOP = {
  food: [
    { k: "milk", n: "Warm milk", e: "🍼", price: 10, hunger: 35 },
    { k: "puree", n: "Mango purée", e: "🥭", price: 16, hunger: 50, fun: 5 },
    { k: "banana", n: "Banana", e: "🍌", price: 8, hunger: 20 },
    { k: "cookie", n: "Cookie", e: "🍪", price: 12, hunger: 15, fun: 15 },
    { k: "pancake", n: "Pancakes", e: "🥞", price: 22, hunger: 65, fun: 10, minStage: 1 },
    { k: "jollof", n: "Mini jollof", e: "🍛", price: 25, hunger: 80, fun: 10, minStage: 2 },
  ],
  hats: [
    { k: "beanie", n: "Cozy beanie", e: "🧶", price: 60 },
    { k: "bunny", n: "Bunny ears", e: "🐰", price: 90 },
    { k: "crown", n: "Tiny crown", e: "👑", price: 150 },
    { k: "flowers", n: "Flower crown", e: "🌼", price: 110 },
    { k: "bow", n: "Big bow", e: "🎀", price: 50 },
    { k: "sun", n: "Sun hat", e: "👒", price: 80 },
  ],
  extras: [
    { k: "paci", n: "Pacifier", e: "🍭", price: 30 },
    { k: "teddy", n: "Teddy bear", e: "🧸", price: 70, fun: 20 },
    { k: "duck", n: "Rubber duck", e: "🦆", price: 35 },
    { k: "glasses", n: "Heart shades", e: "🕶️", price: 85, minStage: 1 },
  ],
  onesies: ONESIES.map((c, i) => ({ k: "onesie" + i, n: "Onesie", c, price: i < 2 ? 0 : 45 })),
};

const clamp = (v) => Math.max(0, Math.min(100, v));
export function statValue(baby, key, now = Date.now()) {
  const s = baby?.stats?.[key];
  if (!s) return 70;
  const hrs = (now - s.t) / 3600e3;
  if (key === "energy" && baby.sleepUntil > now) return clamp(s.v + hrs * 25);
  return clamp(s.v - hrs * STATS[key].rate);
}
export function stageOf(xp = 0) {
  let i = 0;
  STAGES.forEach((s, j) => { if (xp >= s.xp) i = j; });
  return i;
}
export function moodOf(baby, now = Date.now()) {
  if (!baby) return "happy";
  if (baby.sleepUntil > now) return "sleep";
  const vals = Object.keys(STATS).map((k) => statValue(baby, k, now));
  const min = Math.min(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (min < 15) return "cry";
  if (avg < 40) return "sad";
  if (avg < 65) return "ok";
  return "happy";
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

const GEO = [
  { cx: 100, cy: 104, r: 60 },
  { cx: 100, cy: 92, r: 60 },
  { cx: 100, cy: 80, r: 55 },
  { cx: 100, cy: 72, r: 51 },
];

export function BabySVG({ baby = {}, mood = "happy", size = 200, action, className = "" }) {
  const stage = Math.min(3, baby.stage ?? stageOf(baby.xp));
  const skin = baby.skin || SKINS[1];
  const skinD = shade(skin, -28);
  const hair = baby.hair || HAIRS[0];
  const style = baby.hairStyle || "tuft";
  const onesie = baby.onesie || (baby.gender === "girl" ? ONESIES[0] : ONESIES[1]);
  const onesieD = shade(onesie, -30);
  const { cx, cy, r } = GEO[stage];
  const eyeY = cy + r * 0.12, eyeDX = r * 0.36, erx = r * 0.15, ery = r * 0.19;
  const hat = baby.hat;
  const id = "b" + stage;

  const eyes = mood === "sleep" ? (
    <g stroke="#2A1B18" strokeWidth={r * 0.05} strokeLinecap="round" fill="none">
      <path d={`M${cx - eyeDX - erx} ${eyeY} q${erx} ${ery * 0.8} ${erx * 2} 0`} />
      <path d={`M${cx + eyeDX - erx} ${eyeY} q${erx} ${ery * 0.8} ${erx * 2} 0`} />
    </g>
  ) : mood === "happy" && action ? (
    <g stroke="#2A1B18" strokeWidth={r * 0.055} strokeLinecap="round" fill="none">
      <path d={`M${cx - eyeDX - erx} ${eyeY + 3} q${erx} ${-ery * 1.2} ${erx * 2} 0`} />
      <path d={`M${cx + eyeDX - erx} ${eyeY + 3} q${erx} ${-ery * 1.2} ${erx * 2} 0`} />
    </g>
  ) : (
    <g className="eyes">
      {[-1, 1].map((s) => (
        <g key={s} className="eye">
          <ellipse cx={cx + s * eyeDX} cy={eyeY} rx={erx} ry={ery} fill={`url(#${id}eye)`} />
          <circle cx={cx + s * eyeDX + erx * 0.35} cy={eyeY - ery * 0.38} r={erx * 0.42} fill="#fff" />
          <circle cx={cx + s * eyeDX - erx * 0.4} cy={eyeY + ery * 0.42} r={erx * 0.2} fill="#fff" fillOpacity=".9" />
          {(mood === "sad" || mood === "cry") && <path d={`M${cx + s * eyeDX - erx * 1.1} ${eyeY - ery * 1.25} l${erx * 2.2} ${s * -ery * 0.35}`} stroke={hair} strokeWidth={r * 0.035} strokeLinecap="round" transform={s === 1 ? "" : ""} />}
        </g>
      ))}
    </g>
  );

  const mouthY = cy + r * 0.42;
  const mouth = {
    happy: <g><path d={`M${cx - r * 0.16} ${mouthY - 2} q${r * 0.16} ${r * 0.22} ${r * 0.32} 0 z`} fill="#8C2F3A" /><path d={`M${cx - r * 0.08} ${mouthY + r * 0.07} q${r * 0.08} -${r * 0.06} ${r * 0.16} 0 q-${r * 0.08} ${r * 0.05} -${r * 0.16} 0z`} fill="#FF7D8C" /></g>,
    ok: <path d={`M${cx - r * 0.1} ${mouthY} q${r * 0.1} ${r * 0.1} ${r * 0.2} 0`} stroke="#8C2F3A" strokeWidth={r * 0.045} fill="none" strokeLinecap="round" />,
    sad: <path d={`M${cx - r * 0.1} ${mouthY + 4} q${r * 0.1} -${r * 0.1} ${r * 0.2} 0`} stroke="#8C2F3A" strokeWidth={r * 0.045} fill="none" strokeLinecap="round" />,
    cry: <ellipse cx={cx} cy={mouthY + 2} rx={r * 0.11} ry={r * 0.09} fill="#8C2F3A" />,
    sleep: <ellipse cx={cx} cy={mouthY} rx={r * 0.05} ry={r * 0.04} fill="#8C2F3A" />,
  }[action === "eat" ? "cry" : mood] || null;

  let hairEl = null;
  const top = cy - r;
  if (style === "tuft") hairEl = <path d={`M${cx - 6} ${top + 6} c-4 -14 10 -22 16 -12 c3 5 -2 10 -7 8`} stroke={hair} strokeWidth={r * 0.09} fill="none" strokeLinecap="round" />;
  if (style === "curls") hairEl = <g fill={hair}>{[-0.62, -0.32, 0, 0.32, 0.62].map((x, i) => <circle key={i} cx={cx + x * r} cy={top + r * (0.12 + Math.abs(x) * 0.25)} r={r * 0.24} />)}<path d={`M${cx - r * 0.85} ${cy - r * 0.2} Q${cx} ${top - r * 0.15} ${cx + r * 0.85} ${cy - r * 0.2} Q${cx} ${top + r * 0.35} ${cx - r * 0.85} ${cy - r * 0.2}z`} /></g>;
  if (style === "puffs") hairEl = <g fill={hair}><circle cx={cx - r * 0.78} cy={top + r * 0.18} r={r * 0.3} /><circle cx={cx + r * 0.78} cy={top + r * 0.18} r={r * 0.3} /><path d={`M${cx - r * 0.9} ${cy - r * 0.15} Q${cx} ${top - r * 0.1} ${cx + r * 0.9} ${cy - r * 0.15} Q${cx} ${top + r * 0.3} ${cx - r * 0.9} ${cy - r * 0.15}z`} /></g>;
  if (style === "bun") hairEl = <g fill={hair}><circle cx={cx} cy={top - r * 0.08} r={r * 0.26} /><path d={`M${cx - r * 0.88} ${cy - r * 0.18} Q${cx} ${top - r * 0.12} ${cx + r * 0.88} ${cy - r * 0.18} Q${cx} ${top + r * 0.32} ${cx - r * 0.88} ${cy - r * 0.18}z`} /></g>;
  if (style === "fluff") hairEl = <g fill={hair}><path d={`M${cx - r * 0.95} ${cy - r * 0.05} C${cx - r} ${top - r * 0.1}, ${cx + r} ${top - r * 0.1}, ${cx + r * 0.95} ${cy - r * 0.05} C${cx + r * 0.6} ${top + r * 0.45}, ${cx + r * 0.2} ${top + r * 0.2}, ${cx} ${top + r * 0.4} C${cx - r * 0.2} ${top + r * 0.2}, ${cx - r * 0.6} ${top + r * 0.45}, ${cx - r * 0.95} ${cy - r * 0.05}z`} /></g>;

  const body = [
    // newborn swaddle
    <g key="b0">
      <path d={`M${cx - 58} 150 q-10 70 58 76 q68 -6 58 -76 q-20 -22 -58 -22 q-38 0 -58 22z`} fill={onesie} />
      <path d={`M${cx - 52} 160 q52 30 104 0`} stroke={onesieD} strokeWidth="5" fill="none" strokeLinecap="round" opacity=".5" />
      <path d={`M${cx - 40} 190 q40 22 80 0`} stroke={onesieD} strokeWidth="4" fill="none" strokeLinecap="round" opacity=".35" />
    </g>,
    // sitting baby
    <g key="b1">
      <ellipse cx={cx - 34} cy={214} rx="20" ry="13" fill={skin} />
      <ellipse cx={cx + 34} cy={214} rx="20" ry="13" fill={skin} />
      <path d={`M${cx - 46} 214 q-6 -62 46 -66 q52 4 46 66 q-46 14 -92 0z`} fill={onesie} />
      <ellipse cx={cx - 50} cy={182} rx="13" ry="19" fill={onesie} transform={`rotate(20 ${cx - 50} 182)`} />
      <ellipse cx={cx + 50} cy={182} rx="13" ry="19" fill={onesie} transform={`rotate(-20 ${cx + 50} 182)`} />
      <circle cx={cx - 55} cy={198} r="10" fill={skin} />
      <circle cx={cx + 55} cy={198} r="10" fill={skin} />
      <circle cx={cx} cy={185} r="5" fill={onesieD} opacity=".5" />
    </g>,
    // toddler
    <g key="b2">
      <rect x={cx - 26} y={176} width="20" height="44" rx="10" fill={skin} />
      <rect x={cx + 6} y={176} width="20" height="44" rx="10" fill={skin} />
      <ellipse cx={cx - 16} cy={222} rx="15" ry="8" fill={onesieD} />
      <ellipse cx={cx + 16} cy={222} rx="15" ry="8" fill={onesieD} />
      <path d={`M${cx - 38} 192 q-4 -56 38 -60 q42 4 38 60 q-38 10 -76 0z`} fill={onesie} />
      <rect x={cx - 56} y={140} width="18" height="44" rx="9" fill={onesie} transform={`rotate(14 ${cx - 47} 140)`} />
      <rect x={cx + 38} y={140} width="18" height="44" rx="9" fill={onesie} transform={`rotate(-14 ${cx + 47} 140)`} />
      <circle cx={cx - 56} cy={186} r="9" fill={skin} />
      <circle cx={cx + 56} cy={186} r="9" fill={skin} />
    </g>,
    // little one
    <g key="b3">
      <rect x={cx - 24} y={176} width="19" height="50" rx="9.5" fill={skin} />
      <rect x={cx + 5} y={176} width="19" height="50" rx="9.5" fill={skin} />
      <ellipse cx={cx - 15} cy={226} rx="14" ry="7.5" fill="#fff" stroke={onesieD} strokeWidth="3" />
      <ellipse cx={cx + 15} cy={226} rx="14" ry="7.5" fill="#fff" stroke={onesieD} strokeWidth="3" />
      <path d={`M${cx - 36} 196 q-6 -64 36 -70 q42 6 36 70 q-36 8 -72 0z`} fill={onesie} />
      <path d={`M${cx - 36} 186 q36 12 72 0 l2 10 q-38 10 -76 0z`} fill={onesieD} opacity=".6" />
      <rect x={cx - 52} y={132} width="17" height="50" rx="8.5" fill={onesie} transform={`rotate(12 ${cx - 43} 132)`} />
      <rect x={cx + 35} y={132} width="17" height="50" rx="8.5" fill={onesie} transform={`rotate(-12 ${cx + 43} 132)`} />
      <circle cx={cx - 54} cy={184} r="8.5" fill={skin} />
      <circle cx={cx + 54} cy={184} r="8.5" fill={skin} />
    </g>,
  ][stage];

  const hatEl = {
    beanie: <g><path d={`M${cx - r * 0.92} ${cy - r * 0.32} Q${cx} ${top - r * 0.45} ${cx + r * 0.92} ${cy - r * 0.32}z`} fill="#F28C8C" /><rect x={cx - r * 0.98} y={cy - r * 0.42} width={r * 1.96} height={r * 0.24} rx={r * 0.12} fill="#FFD0C2" /><circle cx={cx} cy={top - r * 0.22} r={r * 0.16} fill="#FFD0C2" /></g>,
    bunny: <g fill="#fff" stroke="#F3D9DE" strokeWidth="3"><ellipse cx={cx - r * 0.38} cy={top - r * 0.38} rx={r * 0.17} ry={r * 0.5} transform={`rotate(-12 ${cx - r * 0.38} ${top})`} /><ellipse cx={cx + r * 0.38} cy={top - r * 0.38} rx={r * 0.17} ry={r * 0.5} transform={`rotate(12 ${cx + r * 0.38} ${top})`} /><ellipse cx={cx - r * 0.38} cy={top - r * 0.38} rx={r * 0.07} ry={r * 0.32} fill="#FFC2CF" stroke="none" transform={`rotate(-12 ${cx - r * 0.38} ${top})`} /><ellipse cx={cx + r * 0.38} cy={top - r * 0.38} rx={r * 0.07} ry={r * 0.32} fill="#FFC2CF" stroke="none" transform={`rotate(12 ${cx + r * 0.38} ${top})`} /></g>,
    crown: <g><path d={`M${cx - r * 0.4} ${top + r * 0.08} l-${r * 0.04} -${r * 0.42} l${r * 0.2} ${r * 0.2} l${r * 0.24} -${r * 0.3} l${r * 0.24} ${r * 0.3} l${r * 0.2} -${r * 0.2} l-${r * 0.04} ${r * 0.42}z`} fill="#FFC94D" stroke="#E9A21F" strokeWidth="2.5" strokeLinejoin="round" /><circle cx={cx} cy={top - r * 0.08} r={r * 0.06} fill="#F0506E" /></g>,
    flowers: <g>{[-0.7, -0.35, 0, 0.35, 0.7].map((x, i) => <g key={i}><circle cx={cx + x * r} cy={top + r * (0.12 + Math.abs(x) * 0.28)} r={r * 0.13} fill={["#FFB8C8", "#FFE08A", "#fff", "#FFE08A", "#FFB8C8"][i]} /><circle cx={cx + x * r} cy={top + r * (0.12 + Math.abs(x) * 0.28)} r={r * 0.05} fill="#F0A04B" /></g>)}</g>,
    bow: <g transform={`translate(${cx + r * 0.5} ${top + r * 0.22}) rotate(18)`}><path d={`M0 0 l-${r * 0.32} -${r * 0.2} q-${r * 0.06} ${r * 0.2} 0 ${r * 0.4}z M0 0 l${r * 0.32} -${r * 0.2} q${r * 0.06} ${r * 0.2} 0 ${r * 0.4}z`} fill="#FF6F91" /><circle r={r * 0.08} fill="#E2486F" /></g>,
    sun: <g><ellipse cx={cx} cy={cy - r * 0.55} rx={r * 1.25} ry={r * 0.22} fill="#F6D49A" /><path d={`M${cx - r * 0.65} ${cy - r * 0.6} Q${cx} ${top - r * 0.5} ${cx + r * 0.65} ${cy - r * 0.6}z`} fill="#F6D49A" /><path d={`M${cx - r * 0.66} ${cy - r * 0.64} q${r * 0.66} ${r * 0.12} ${r * 1.32} 0`} stroke="#F0506E" strokeWidth={r * 0.09} fill="none" /></g>,
  }[hat];

  const girlBow = baby.gender === "girl" && !hat && style !== "bun" ? hatEl === undefined && (
    <g transform={`translate(${cx + r * 0.48} ${top + r * 0.24}) rotate(18)`}><path d={`M0 0 l-${r * 0.22} -${r * 0.14} q-${r * 0.05} ${r * 0.14} 0 ${r * 0.28}z M0 0 l${r * 0.22} -${r * 0.14} q${r * 0.05} ${r * 0.14} 0 ${r * 0.28}z`} fill="#FF8FAB" /><circle r={r * 0.055} fill="#F0506E" /></g>
  ) : null;

  return (
    <svg viewBox="0 0 200 240" width={size} height={size * 1.2} className={`baby ${mood} ${action ? "act-" + action : ""} ${className}`} aria-label="Your baby">
      <defs>
        <radialGradient id={`${id}eye`} cx="0.4" cy="0.35" r="0.8"><stop offset="0" stopColor="#5A3A30" /><stop offset=".55" stopColor="#2A1B18" /><stop offset="1" stopColor="#120A08" /></radialGradient>
        <radialGradient id={`${id}face`} cx="0.42" cy="0.35" r="0.75"><stop offset="0" stopColor={shade(skin, 14)} /><stop offset="1" stopColor={skin} /></radialGradient>
      </defs>
      <ellipse cx="100" cy="230" rx={stage === 0 ? 62 : 52} ry="7" fill="#000" opacity=".08" className="baby-shadow" />
      <g className="baby-body">
        {body}
        {baby.extras?.teddy && baby.equip?.teddy && <g transform={`translate(${cx + (stage === 0 ? 46 : 52)} ${stage === 0 ? 168 : 178}) scale(${stage === 0 ? 0.8 : 1})`}><circle cx="-10" cy="-20" r="7" fill="#C08552" /><circle cx="10" cy="-20" r="7" fill="#C08552" /><circle cy="-8" r="15" fill="#C9935F" /><ellipse cy="14" rx="15" ry="17" fill="#C9935F" /><circle cx="-5" cy="-10" r="2" fill="#2A1B18" /><circle cx="5" cy="-10" r="2" fill="#2A1B18" /><ellipse cy="-3" rx="5" ry="3.5" fill="#E8C9A4" /></g>}
        <g className="baby-head">
          <circle cx={cx - r * 0.95} cy={cy + r * 0.12} r={r * 0.17} fill={skin} />
          <circle cx={cx + r * 0.95} cy={cy + r * 0.12} r={r * 0.17} fill={skin} />
          <circle cx={cx - r * 0.95} cy={cy + r * 0.12} r={r * 0.08} fill={skinD} opacity=".35" />
          <circle cx={cx + r * 0.95} cy={cy + r * 0.12} r={r * 0.08} fill={skinD} opacity=".35" />
          <circle cx={cx} cy={cy} r={r} fill={`url(#${id}face)`} />
          {hairEl}
          {eyes}
          <ellipse cx={cx - r * 0.56} cy={cy + r * 0.38} rx={r * 0.15} ry={r * 0.09} fill="#FF7A93" opacity=".42" />
          <ellipse cx={cx + r * 0.56} cy={cy + r * 0.38} rx={r * 0.15} ry={r * 0.09} fill="#FF7A93" opacity=".42" />
          <ellipse cx={cx} cy={cy + r * 0.28} rx={r * 0.055} ry={r * 0.04} fill={skinD} opacity=".55" />
          {baby.extras?.paci && baby.equip?.paci && mood !== "cry" ? (
            <g><ellipse cx={cx} cy={mouthY + 3} rx={r * 0.2} ry={r * 0.13} fill="#9AD7F0" /><circle cx={cx} cy={mouthY + 3} r={r * 0.08} fill="#fff" /><circle cx={cx} cy={mouthY + 3} r={r * 0.05} fill="#9AD7F0" /></g>
          ) : mouth}
          {mood === "cry" && <><path d={`M${cx - eyeDX} ${eyeY + ery} q-3 10 0 16 q3 -6 0 -16z`} fill="#8ED8FF" className="tear" /><path d={`M${cx + eyeDX} ${eyeY + ery} q-3 10 0 16 q3 -6 0 -16z`} fill="#8ED8FF" className="tear t2" /></>}
          {baby.extras?.glasses && baby.equip?.glasses && <g fill="#F0506E" opacity=".92"><path d={`M${cx - eyeDX} ${eyeY + ery * 0.9} c-${erx * 1.6} -${ery} -${erx * 1.6} -${ery * 2.2} 0 -${ery * 1.2} c${erx * 1.6} -${ery} ${erx * 1.6} ${ery * 0.2} 0 ${ery * 1.2}z`} /><path d={`M${cx + eyeDX} ${eyeY + ery * 0.9} c-${erx * 1.6} -${ery} -${erx * 1.6} -${ery * 2.2} 0 -${ery * 1.2} c${erx * 1.6} -${ery} ${erx * 1.6} ${ery * 0.2} 0 ${ery * 1.2}z`} /><rect x={cx - eyeDX + erx} y={eyeY - 2} width={eyeDX * 2 - erx * 2} height="3" rx="1.5" /></g>}
          {hatEl}
          {girlBow}
        </g>
      </g>
      {mood === "sleep" && <g className="zzz" fill="#9C8CFF" fontWeight="800" fontFamily="ui-rounded, Nunito, sans-serif"><text x="150" y="40" fontSize="20">z</text><text x="164" y="24" fontSize="14">z</text><text x="174" y="12" fontSize="10">z</text></g>}
      {action === "bath" && <g className="bubbles">{[[40, 150, 12], [160, 140, 16], [60, 90, 9], [150, 70, 11], [30, 200, 14], [172, 195, 10], [100, 30, 8]].map(([x, y, rr], i) => <circle key={i} cx={x} cy={y} r={rr} fill="#DDF4FF" stroke="#9AD7F0" strokeWidth="2" style={{ animationDelay: i * 0.12 + "s" }} />)}</g>}
      {action === "play" && <g className="notes" fill="#F0506E" fontSize="22">{["♪", "♥", "♫", "✦"].map((t, i) => <text key={i} x={[30, 160, 45, 150][i]} y={[70, 60, 140, 150][i]} style={{ animationDelay: i * 0.15 + "s" }}>{t}</text>)}</g>}
      {baby.extras?.duck && baby.equip?.duck && <g transform={`translate(${stage === 0 ? 34 : 28} 214)`}><ellipse rx="13" ry="9" fill="#FFD23F" /><circle cx="7" cy="-9" r="7" fill="#FFD23F" /><path d="M13 -9 l6 2 -6 2z" fill="#FF8C42" /><circle cx="8" cy="-11" r="1.4" fill="#2A1B18" /></g>}
    </svg>
  );
}
