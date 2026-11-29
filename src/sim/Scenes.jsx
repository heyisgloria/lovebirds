import React from "react";

const shade = (hex, amt) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return "#" + ((1 << 24) + (c(n >> 16) << 16) + (c((n >> 8) & 255) << 8) + c(n & 255)).toString(16).slice(1);
};
export const isNight = () => { const h = new Date().getHours(); return h < 6 || h >= 19; };

function Window({ x, y, w, h, night }) {
  return (
    <g>
      <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx="4" fill="#fff" />
      <rect x={x} y={y} width={w} height={h} rx="2" fill={night ? "url(#skyN)" : "url(#skyD)"} />
      {night ? <g fill="#FFF7C2">{[[0.2, 0.25], [0.7, 0.2], [0.45, 0.5], [0.85, 0.6]].map(([a, b], i) => <circle key={i} cx={x + a * w} cy={y + b * h} r="1.2" />)}<circle cx={x + w * 0.75} cy={y + h * 0.3} r={w * 0.09} fill="#FDF6D8" /></g>
        : <g fill="#fff" opacity=".9"><ellipse cx={x + w * 0.3} cy={y + h * 0.35} rx={w * 0.14} ry={h * 0.07} /><ellipse cx={x + w * 0.4} cy={y + h * 0.33} rx={w * 0.1} ry={h * 0.07} /></g>}
      <rect x={x + w / 2 - 1.5} y={y} width="3" height={h} fill="#fff" />
      <rect x={x} y={y + h / 2 - 1.5} width={w} height="3" fill="#fff" />
      <path d={`M${x - 8} ${y - 8} q${w * 0.15} ${h * 0.6} 0 ${h + 16} M${x + w + 8} ${y - 8} q${-w * 0.15} ${h * 0.6} 0 ${h + 16}`} stroke="#E9B4C0" strokeWidth="10" fill="none" opacity=".85" />
    </g>
  );
}
const Defs = () => (
  <defs>
    <linearGradient id="skyD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7EC8F5" /><stop offset="1" stopColor="#CFEAFB" /></linearGradient>
    <linearGradient id="skyN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#141A3A" /><stop offset="1" stopColor="#2E3B6E" /></linearGradient>
    <linearGradient id="floorShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".18" /><stop offset=".3" stopColor="#000" stopOpacity="0" /></linearGradient>
    <radialGradient id="vignette" cx=".5" cy=".45" r=".75"><stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".25" /></radialGradient>
  </defs>
);

/* Rooms: back wall, floor in perspective, window showing the real time of day */
export function RoomBG({ house, room }) {
  const wall = room === "baby" ? "#E8F1FB" : room === "kitchen" ? "#F4F0E8" : room === "bedroom" ? shade(house?.wall || "#EDE6F2", -8) : house?.wall || "#F3E9DC";
  const floor = room === "kitchen" ? "#E7E2DA" : house?.floor || "#C9A27E";
  const night = isNight();
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <Defs />
      <rect width="300" height="230" fill={wall} />
      {room === "baby" && <g fill="#B9D4F2" opacity=".6">{Array.from({ length: 24 }, (_, i) => <text key={i} x={(i % 6) * 52 + 10} y={Math.floor(i / 6) * 50 + 30} fontSize="14">★</text>)}</g>}
      {room === "kitchen" && <g>{Array.from({ length: 30 }, (_, i) => <rect key={i} x={(i % 10) * 30} y={140 + Math.floor(i / 10) * 30} width="29" height="29" fill="#fff" stroke="#E3DDD3" />)}<rect x="0" y="128" width="300" height="12" fill="#8B6B4E" /></g>}
      {room === "bedroom" && <rect x="60" y="40" width="180" height="150" rx="90" fill={shade(wall, -14)} opacity=".5" />}
      <Window x={room === "kitchen" ? 200 : 110} y={room === "kitchen" ? 40 : 40} w={room === "kitchen" ? 70 : 80} h={room === "kitchen" ? 70 : 90} night={night} />
      <rect x="0" y="222" width="300" height="10" fill={shade(wall, -30)} />
      {/* floor planks with perspective */}
      <path d="M0 230 L300 230 L300 400 L0 400 Z" fill={floor} />
      {room === "kitchen"
        ? Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${150 + (i - 6) * 20} 230 L${150 + (i - 6) * 70} 400`} stroke={shade(floor, -18)} strokeWidth="1" />)
        : Array.from({ length: 9 }, (_, i) => <path key={i} d={`M0 ${236 + i * i * 2.2 + i * 6} L300 ${236 + i * i * 2.2 + i * 6}`} stroke={shade(floor, -22)} strokeWidth="1.2" opacity=".6" />)}
      <rect x="0" y="230" width="300" height="170" fill="url(#floorShade)" />
      <rect x="18" y="120" width="40" height="102" rx="2" fill={shade(wall, -22)} />
      <circle cx="52" cy="172" r="2.5" fill="#C9A45C" />
      <rect width="300" height="400" fill="url(#vignette)" />
    </svg>
  );
}

export function MallBG({ dept }) {
  const tint = { furniture: "#F2E6D8", decor: "#F7E6EC", groceries: "#E6F2E6", fashion: "#EAE6F7" }[dept] || "#EEE";
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <Defs />
      <rect width="300" height="230" fill={tint} />
      {[0, 1, 2].map((r) => <g key={r}><rect x="10" y={40 + r * 58} width="280" height="6" fill="#B9A58C" />{Array.from({ length: 9 }, (_, i) => <rect key={i} x={18 + i * 31} y={16 + r * 58} width="22" height="24" rx="3" fill={["#F0506E", "#FFD23F", "#7FC8A9", "#8FB8FF", "#C9A7FF"][(i + r) % 5]} opacity=".55" />)}</g>)}
      <rect x="0" y="222" width="300" height="10" fill="#C9C2B8" />
      <path d="M0 230 L300 230 L300 400 L0 400 Z" fill="#E9E6E1" />
      {Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${150 + (i - 4) * 40} 230 L${150 + (i - 4) * 120} 400`} stroke="#D6D1C9" />)}
      <rect width="300" height="400" fill="url(#vignette)" />
    </svg>
  );
}

export function AgentBG() {
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <Defs />
      <rect width="300" height="230" fill="#EEF2F6" />
      <rect x="30" y="30" width="240" height="120" rx="8" fill="#fff" stroke="#D8DEE6" />
      {["🏢", "🏡", "🏘️", "🏖️"].map((e, i) => <text key={i} x={58 + i * 60} y="100" fontSize="34" textAnchor="middle">{e}</text>)}
      <text x="150" y="132" textAnchor="middle" fontSize="11" fill="#475569" fontFamily="Poppins">HOMES FOR SALE</text>
      <path d="M0 230 L300 230 L300 400 L0 400 Z" fill="#C7B299" />
      <rect x="80" y="250" width="140" height="18" rx="4" fill="#6B4E37" /><rect x="90" y="268" width="10" height="40" fill="#5A412D" /><rect x="200" y="268" width="10" height="40" fill="#5A412D" />
      <rect width="300" height="400" fill="url(#vignette)" />
    </svg>
  );
}

export function RoadBG({ moving = true }) {
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className={"scene-bg road" + (moving ? " moving" : "")}>
      <Defs />
      <rect width="300" height="260" fill={isNight() ? "url(#skyN)" : "url(#skyD)"} />
      <g className="city">{Array.from({ length: 14 }, (_, i) => <rect key={i} x={i * 44} y={150 - (i * 37) % 70} width="36" height={110 + (i * 37) % 70} fill={isNight() ? "#26304F" : "#9FB3C8"} />)}</g>
      <g className="city2">{Array.from({ length: 14 }, (_, i) => <rect key={i} x={i * 44 + 600} y={150 - (i * 37) % 70} width="36" height={110 + (i * 37) % 70} fill={isNight() ? "#26304F" : "#9FB3C8"} />)}</g>
      <rect y="250" width="300" height="150" fill="#3C3F46" />
      <g className="dashes">{Array.from({ length: 16 }, (_, i) => <rect key={i} x={i * 40} y="322" width="22" height="5" rx="2" fill="#F5D76E" />)}</g>
      <rect y="250" width="300" height="8" fill="#9CA3AF" />
    </svg>
  );
}

export function Car({ ride, children }) {
  const c = ride?.color || "#34D399";
  return (
    <div className="car">
      <svg viewBox="0 0 220 110" width="100%">
        <path d="M18 70 Q22 40 60 36 L84 16 Q96 8 116 8 L150 8 Q168 8 180 24 L196 40 Q214 44 214 68 L214 80 L10 80 L10 72 Z" fill={c} />
        <path d="M88 20 Q98 14 114 14 L134 14 L134 40 L70 40 Z" fill="#CFE8FF" opacity=".85" />
        <path d="M140 14 L150 14 Q164 14 174 26 L186 40 L140 40 Z" fill="#CFE8FF" opacity=".85" />
        <rect x="16" y="62" width="200" height="6" fill="#fff" opacity=".25" />
        <circle cx="56" cy="82" r="17" fill="#1F2937" /><circle cx="56" cy="82" r="7" fill="#9CA3AF" className="wheel" />
        <circle cx="172" cy="82" r="17" fill="#1F2937" /><circle cx="172" cy="82" r="7" fill="#9CA3AF" className="wheel" />
        <rect x="200" y="54" width="12" height="6" rx="2" fill="#FDE68A" />
      </svg>
      <div className="car-heads">{children}</div>
    </div>
  );
}

export function VenueBG({ venue, movie }) {
  if (venue === "cinema") return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <rect width="300" height="400" fill="#0B0B14" />
      <defs><linearGradient id="mv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={movie?.bg?.[0] || "#F0506E"} /><stop offset="1" stopColor={movie?.bg?.[1] || "#7C3AED"} /></linearGradient></defs>
      <rect x="20" y="30" width="260" height="130" rx="4" fill="url(#mv)" className="movie-screen" />
      <text x="150" y="100" textAnchor="middle" fontSize="16" fill="#fff" fontFamily="Poppins" fontWeight="700" className="movie-title">{movie?.n || "Pick a movie"}</text>
      <path d="M20 160 L0 200 L300 200 L280 160 Z" fill="#fff" opacity=".05" />
      {[0, 1, 2, 3].map((r) => <g key={r}>{Array.from({ length: 8 }, (_, i) => <rect key={i} x={14 + i * 36} y={230 + r * 44} width="30" height="30" rx="8" fill="#7F1D1D" opacity={1 - r * 0.15} />)}</g>)}
    </svg>
  );
  if (venue === "restaurant") return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <rect width="300" height="400" fill="#2A1A14" />
      <rect x="20" y="30" width="260" height="140" rx="6" fill="#0F172A" />
      {Array.from({ length: 30 }, (_, i) => <circle key={i} cx={30 + (i * 53) % 250} cy={60 + (i * 31) % 100} r="1.6" fill="#FDE68A" opacity=".8" />)}
      <path d="M0 230 L300 230 L300 400 L0 400 Z" fill="#3B2418" />
      <ellipse cx="150" cy="300" rx="110" ry="34" fill="#F5F1E8" /><ellipse cx="150" cy="296" rx="110" ry="34" fill="#FFFDF8" />
      <rect x="146" y="262" width="8" height="24" fill="#FDE68A" /><ellipse cx="150" cy="258" rx="5" ry="9" fill="#FB923C" className="flame" />
      <circle cx="150" cy="260" r="40" fill="#FDBA74" opacity=".12" />
    </svg>
  );
  if (venue === "cafe") return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <rect width="300" height="230" fill="#B5674D" />
      {Array.from({ length: 40 }, (_, i) => <rect key={i} x={(i % 8) * 38 + (Math.floor(i / 8) % 2) * 19 - 10} y={Math.floor(i / 8) * 22 + 10} width="36" height="20" fill="#A0573F" stroke="#8E4A35" />)}
      <rect x="40" y="40" width="110" height="80" rx="4" fill="#1F2937" stroke="#8B5E3C" strokeWidth="5" />
      <text x="95" y="66" textAnchor="middle" fontSize="11" fill="#fff" fontFamily="Caveat">Today's menu</text>
      <text x="95" y="86" textAnchor="middle" fontSize="9" fill="#fff" fontFamily="Caveat">latte · matcha · cake</text>
      <path d="M0 230 L300 230 L300 400 L0 400 Z" fill="#6B4A35" />
      <ellipse cx="150" cy="300" rx="70" ry="24" fill="#E7D3B5" />
    </svg>
  );
  if (venue === "park") return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <defs><linearGradient id="ps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FDBA74" /><stop offset="1" stopColor="#FDE68A" /></linearGradient></defs>
      <rect width="300" height="400" fill="url(#ps)" />
      <circle cx="220" cy="120" r="28" fill="#FFF7D6" />
      {[[40, 170, 40], [100, 160, 30], [260, 175, 36]].map(([x, y, r], i) => <g key={i}><rect x={x - 4} y={y} width="8" height="50" fill="#7C4A2D" /><circle cx={x} cy={y} r={r} fill="#4D7C3A" /></g>)}
      <path d="M0 220 Q150 190 300 220 L300 400 L0 400 Z" fill="#7FB069" />
      <path d="M60 290 L240 290 L270 350 L30 350 Z" fill="#E94F64" /><path d="M60 290 L240 290 L270 350 L30 350 Z" fill="url(#chk)" opacity=".35" />
      <defs><pattern id="chk" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#fff" /><rect x="10" y="10" width="10" height="10" fill="#fff" /></pattern></defs>
      <text x="230" y="300" fontSize="26">🧺</text>
    </svg>
  );
  // beach
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="scene-bg">
      <defs><linearGradient id="bs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7C3AED" /><stop offset=".5" stopColor="#F472B6" /><stop offset="1" stopColor="#FDBA74" /></linearGradient></defs>
      <rect width="300" height="400" fill="url(#bs)" />
      <circle cx="150" cy="190" r="34" fill="#FFE29A" />
      <rect y="190" width="300" height="70" fill="#3B82C4" />
      <g className="waves">{Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${-20 + i * 70} ${215 + (i % 2) * 18} q15 -6 30 0 t30 0`} stroke="#fff" strokeWidth="2" fill="none" opacity=".6" />)}</g>
      <path d="M0 250 Q150 235 300 252 L300 400 L0 400 Z" fill="#F1D7A6" />
      <text x="30" y="300" fontSize="40">🌴</text>
    </svg>
  );
}
