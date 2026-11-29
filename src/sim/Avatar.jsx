import React from "react";
import { CLOTHES, SKINS, HAIR_COLORS } from "./catalog";

const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return "#" + ((1 << 24) + (c(n >> 16) << 16) + (c((n >> 8) & 255) << 8) + c(n & 255)).toString(16).slice(1);
};
export const DEFAULT_LOOK = { skin: SKINS[3], hair: HAIR_COLORS[0], style: "afro", top: "tee", bottom: "jeans", dress: null, shoes: "#222222", lips: "#B4535E" };

/** A chibi adult. pose: stand | walk | sit | dance | sleep | hug | kiss | wave */
export function Avatar({ look = DEFAULT_LOOK, pose = "stand", size = 90, face = 1, name, bubble }) {
  const L = { ...DEFAULT_LOOK, ...look };
  const skin = L.skin, skinD = shade(skin, -26), hair = L.hair;
  const top = CLOTHES.find((c) => c.k === L.top) || CLOTHES[0];
  const bottom = CLOTHES.find((c) => c.k === L.bottom) || CLOTHES[6];
  const dress = L.dress ? CLOTHES.find((c) => c.k === L.dress) : null;
  const sit = pose === "sit";
  const legY = sit ? 128 : 118;
  const hairBack = {
    long: <path d="M27 38 Q24 82 34 98 L66 98 Q76 82 73 38 Z" fill={hair} />,
    braids: <g fill={hair}>{[-1, 1].map((s) => <rect key={s} x={50 + s * 21 - 4} y="36" width="8" height="62" rx="4" />)}</g>,
    locs: <g fill={hair}>{[-18, -10, 10, 18].map((x) => <rect key={x} x={50 + x - 3} y="40" width="6" height="46" rx="3" />)}</g>,
  }[L.style];
  const hairFront = {
    afro: <g fill={hair}><circle cx="50" cy="26" r="25" /><circle cx="30" cy="36" r="12" /><circle cx="70" cy="36" r="12" /></g>,
    long: <path d="M28 40 Q28 12 50 12 Q72 12 72 40 Q64 22 50 24 Q36 22 28 40 Z" fill={hair} />,
    braids: <path d="M28 40 Q28 12 50 12 Q72 12 72 40 Q60 24 50 26 Q40 24 28 40 Z" fill={hair} />,
    bun: <g fill={hair}><circle cx="50" cy="10" r="10" /><path d="M28 38 Q28 14 50 14 Q72 14 72 38 Q62 24 50 25 Q38 24 28 38 Z" /></g>,
    short: <path d="M28 36 Q28 12 50 12 Q72 12 72 36 Q68 22 50 22 Q32 22 28 36 Z" fill={hair} />,
    fade: <path d="M30 32 Q31 15 50 15 Q69 15 70 32 Q62 22 50 22 Q38 22 30 32 Z" fill={hair} opacity=".92" />,
    curly: <g fill={hair}>{[[32, 26], [40, 18], [50, 15], [60, 18], [68, 26], [72, 36], [28, 36]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" />)}</g>,
    locs: <path d="M28 40 Q28 12 50 12 Q72 12 72 40 Q60 22 50 24 Q40 22 28 40 Z" fill={hair} />,
  }[L.style];
  const body = dress ? (
    dress.agbada
      ? <path d="M22 66 Q50 58 78 66 L86 150 Q50 160 14 150 Z" fill={dress.c} stroke={shade(dress.c, -25)} strokeWidth="1.5" />
      : <path d={sit ? "M34 64 Q50 60 66 64 L72 128 Q50 134 28 128 Z" : "M34 64 Q50 60 66 64 L74 140 Q50 146 26 140 Z"} fill={dress.c} />
  ) : (
    <g>
      <path d="M33 64 Q50 59 67 64 L68 108 Q50 112 32 108 Z" fill={top.c} />
      {top.suit && <path d="M46 64 L50 82 L54 64 Z" fill="#fff" />}
      {top.suit && <path d="M49 70 L50 80 L51 70 Z" fill="#B4233C" />}
      {bottom.skirt
        ? <path d="M32 106 L68 106 L74 132 Q50 137 26 132 Z" fill={bottom.c} />
        : <path d="M33 106 L67 106 L66 112 Z" fill={bottom.c} />}
    </g>
  );
  const legs = sit ? (
    <g>
      <rect x="34" y="112" width="15" height="12" rx="6" fill={dress || bottom.skirt || bottom.short ? skin : bottom.c} />
      <rect x="51" y="112" width="15" height="12" rx="6" fill={dress || bottom.skirt || bottom.short ? skin : bottom.c} />
      <rect x="34" y="118" width="11" height="22" rx="5" fill={skinD} opacity={dress ? 1 : 0} />
      <ellipse cx="38" cy="142" rx="8" ry="4.5" fill={L.shoes} /><ellipse cx="62" cy="142" rx="8" ry="4.5" fill={L.shoes} />
    </g>
  ) : (
    <g>
      {[[36, 1], [52, -1]].map(([x, s]) => {
        const bare = dress || bottom.skirt || bottom.short;
        return <g key={x} className={pose === "walk" ? (s > 0 ? "leg-a" : "leg-b") : ""} style={{ transformOrigin: `${x + 6}px ${legY - 8}px` }}>
          <rect x={x} y={legY - 12} width="12" height={bottom.short && !dress ? 14 : 42} rx="6" fill={bare ? skin : bottom.c} />
          {bottom.short && !dress && <rect x={x} y={legY + 2} width="12" height="28" rx="6" fill={skin} />}
          <ellipse cx={x + 6} cy={legY + 32} rx="9" ry="5" fill={L.shoes} />
        </g>;
      })}
    </g>
  );
  const armUp = pose === "wave" || pose === "dance";
  const hugging = pose === "hug" || pose === "kiss";
  const sleeve = dress ? (dress.agbada ? dress.c : skin) : top.c;
  const arms = (
    <g>
      <g style={{ transformOrigin: "34px 68px", transform: armUp ? "rotate(150deg)" : hugging ? "rotate(-55deg)" : "rotate(8deg)" }} className={pose === "dance" ? "arm-dance" : ""}>
        <rect x="28" y="66" width="10" height="34" rx="5" fill={sleeve} /><circle cx="33" cy="101" r="5.5" fill={skin} />
      </g>
      <g style={{ transformOrigin: "66px 68px", transform: hugging ? "rotate(-60deg)" : pose === "dance" ? "rotate(-150deg)" : "rotate(-8deg)" }}>
        <rect x="62" y="66" width="10" height="34" rx="5" fill={sleeve} /><circle cx="67" cy="101" r="5.5" fill={skin} />
      </g>
    </g>
  );
  const eyesClosed = pose === "sleep" || pose === "kiss";
  return (
    <div className={`av av-${pose}`} style={{ width: size, height: size * 1.9, transform: `scaleX(${face})` }}>
      {bubble && <div className="av-bubble" style={{ transform: `scaleX(${face})` }}>{bubble}</div>}
      <svg viewBox="0 0 100 190" width={size} height={size * 1.9} className="av-svg">
        <ellipse cx="50" cy={sit ? 148 : 154} rx="26" ry="5" fill="#000" opacity=".15" />
        <g className="av-body">
          {hairBack}
          {legs}
          {body}
          {arms}
          <rect x="45" y="54" width="10" height="12" rx="4" fill={skinD} />
          <circle cx="50" cy="38" r="22" fill={skin} />
          <circle cx="28.5" cy="40" r="4" fill={skin} /><circle cx="71.5" cy="40" r="4" fill={skin} />
          {hairFront}
          {eyesClosed ? (
            <g stroke="#2A1B18" strokeWidth="1.8" strokeLinecap="round" fill="none"><path d="M39 41 q4 3 8 0" /><path d="M53 41 q4 3 8 0" /></g>
          ) : (
            <g className="av-eyes"><ellipse cx="42" cy="40" rx="3.4" ry="4.2" fill="#2A1B18" /><ellipse cx="58" cy="40" rx="3.4" ry="4.2" fill="#2A1B18" /><circle cx="43.2" cy="38.6" r="1.3" fill="#fff" /><circle cx="59.2" cy="38.6" r="1.3" fill="#fff" /></g>
          )}
          <path d="M37 33 q5 -3 9 0 M54 33 q5 -3 9 0" stroke={shade(hair, 10)} strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <ellipse cx="36" cy="47" rx="4" ry="2.3" fill="#FF7A93" opacity=".35" /><ellipse cx="64" cy="47" rx="4" ry="2.3" fill="#FF7A93" opacity=".35" />
          {pose === "kiss" ? <ellipse cx="50" cy="50" rx="3" ry="2.6" fill={L.lips} /> : <path d="M44 49 q6 5 12 0" stroke={L.lips} strokeWidth="2.2" strokeLinecap="round" fill="none" />}
        </g>
      </svg>
      {name && <div className="av-name" style={{ transform: `scaleX(${face})` }}>{name}</div>}
    </div>
  );
}
