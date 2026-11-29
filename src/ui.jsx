import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export function Portal({ children }) {
  const host = typeof document !== "undefined" && document.querySelector(".phone");
  return host ? createPortal(children, host) : children;
}

/* ---------------- Logo: two round lovebirds, beaks meeting into a heart ---------------- */
export function Logo({ size = 64, animated = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={animated ? "logo-anim" : ""} aria-label="Lovebirds">
      <defs>
        <linearGradient id="lbA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FF8FA3" /><stop offset="1" stopColor="#F0506E" /></linearGradient>
        <linearGradient id="lbB" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD58A" /><stop offset="1" stopColor="#FFB25B" /></linearGradient>
      </defs>
      <rect width="120" height="120" rx="30" fill="var(--logo-bg, #FFF4EC)" />
      {/* left bird */}
      <g className="bird-l">
        <path d="M22 78c0-17 12-30 27-30 6 0 10 2 13 5l-3 8c-2 14-12 25-26 25-7 0-11-3-11-8z" fill="url(#lbA)" />
        <path d="M26 74c6 4 15 3 20-3" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx="47" cy="60" r="3.6" fill="#2B1E1A" /><circle cx="48.2" cy="58.8" r="1.2" fill="#fff" />
        <ellipse cx="41" cy="68" rx="4" ry="2.4" fill="#fff" fillOpacity=".45" />
        <path d="M58 58l7 3-7 4z" fill="#FFB25B" />
      </g>
      {/* right bird */}
      <g className="bird-r">
        <path d="M98 78c0-17-12-30-27-30-6 0-10 2-13 5l3 8c2 14 12 25 26 25 7 0 11-3 11-8z" fill="url(#lbB)" />
        <path d="M94 74c-6 4-15 3-20-3" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" fill="none" />
        <circle cx="73" cy="60" r="3.6" fill="#2B1E1A" /><circle cx="74.2" cy="58.8" r="1.2" fill="#fff" />
        <ellipse cx="79" cy="68" rx="4" ry="2.4" fill="#fff" fillOpacity=".5" />
        <path d="M62 58l-7 3 7 4z" fill="#F0506E" />
      </g>
      <path className="logo-heart" d="M60 40c-2-4-9-4-9 2 0 4 9 9 9 9s9-5 9-9c0-6-7-6-9-2z" fill="#F0506E" />
    </svg>
  );
}

/* ---------------- Icons ---------------- */
const P = {
  home: <><path d="M3.5 10.5 12 3.8l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z" /></>,
  life: <><path d="M3 20.5h18M5 20.5V9.5l7-5.5 7 5.5v11" /><path d="M12 17s-3-1.8-3-3.9a1.7 1.7 0 0 1 3-1.1 1.7 1.7 0 0 1 3 1.1c0 2.1-3 3.9-3 3.9z" /></>,
  chat: <><path d="M20.5 12c0 4.4-3.8 8-8.5 8-1.3 0-2.6-.3-3.7-.8L4 20.5l1.2-3.6A7.7 7.7 0 0 1 3.5 12c0-4.4 3.8-8 8.5-8s8.5 3.6 8.5 8z" /></>,
  play: <><rect x="2.8" y="7" width="18.4" height="11" rx="5.5" /><path d="M7.5 10.5v4M5.5 12.5h4" /><circle cx="15.5" cy="11.5" r=".6" fill="currentColor" /><circle cx="17.5" cy="13.7" r=".6" fill="currentColor" /></>,
  baby: <><circle cx="12" cy="11.5" r="7.5" /><path d="M9.3 13.8c.7.8 1.6 1.2 2.7 1.2s2-.4 2.7-1.2" /><circle cx="9.3" cy="10.6" r=".7" fill="currentColor" /><circle cx="14.7" cy="10.6" r=".7" fill="currentColor" /><path d="M11 4.2c.2-1 1.5-1.4 2.2-.6" /></>,
  heart: <><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" /></>,
  camera: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="12.8" r="3.4" /></>,
  send: <><path d="M5 12h13M12.5 6l6 6-6 6" /></>,
  mic: <><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  close: <><path d="M6 6l12 12M18 6 6 18" /></>,
  back: <><path d="M14.5 5.5 8 12l6.5 6.5" /></>,
  right: <><path d="M9.5 5.5 16 12l-6.5 6.5" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14.2 3h-4.4l-.4 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2l.4 2.6h4.4l.4-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" /></>,
  bell: <><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  image: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m20.5 16-5-5-8.5 8.5" /></>,
  smile: <><circle cx="12" cy="12" r="8.5" /><path d="M8.5 14c.8 1.2 2 1.8 3.5 1.8s2.7-.6 3.5-1.8" /><circle cx="9" cy="10" r=".8" fill="currentColor" /><circle cx="15" cy="10" r=".8" fill="currentColor" /></>,
  crown: <><path d="M4 18h16l1-10-5 4-4-6-4 6-5-4z" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7.5" /></>,
  download: <><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></>,
  folder: <><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17z" /></>,
  flame: <><path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.8 3.4-6.1 4-10.3 2.6 1.6 4.2 4 4.4 6.4.9-.6 1.6-1.6 1.8-2.8 1.7 1.5 2.8 3.9 2.8 6.4 0 3.8-2.6 6.5-6.5 6.5z" /></>,
  letter: <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m4 7 8 6 8-6" /></>,
  sparkle: <><path d="M12 3.5c.6 4.2 2.3 6 6.5 6.5-4.2.6-6 2.3-6.5 6.5-.6-4.2-2.3-6-6.5-6.5 4.2-.5 6-2.3 6.5-6.5zM18.5 15.5c.3 1.8 1 2.6 2.8 2.8-1.8.3-2.6 1-2.8 2.8-.3-1.8-1-2.6-2.8-2.8 1.8-.2 2.6-1 2.8-2.8z" /></>,
  trash: <><path d="M5 7h14M10 7V5h4v2M6.5 7l1 12.5h9l1-12.5" /></>,
  pin: <><path d="M12 21s6.5-5.8 6.5-11a6.5 6.5 0 0 0-13 0c0 5.2 6.5 11 6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  music: <><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>,
  share: <><path d="M12 3.5v11M8 7.5l4-4 4 4M6 11v8.5h12V11" /></>,
  pause: <><rect x="7" y="5.5" width="3.5" height="13" rx="1" /><rect x="13.5" y="5.5" width="3.5" height="13" rx="1" /></>,
  playtri: <><path d="M8 5.5v13l10.5-6.5z" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  more: <><circle cx="6" cy="12" r="1.2" fill="currentColor" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /><circle cx="18" cy="12" r="1.2" fill="currentColor" /></>,
  reply: <><path d="M9.5 6 4 11.5 9.5 17M4.5 11.5H14a6 6 0 0 1 6 6v1" /></>,
};
export function Icon({ name, size = 22, stroke = 1.8, fill = "none", style, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" style={style} className={className} aria-hidden="true">
      {P[name]}
    </svg>
  );
}

export function Coin({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#FFC23D" />
      <circle cx="12" cy="12" r="7.6" fill="#FFD66B" stroke="#E9A21F" strokeWidth="1" />
      <path d="M12 16.2s-3.6-2.2-3.6-4.8a2 2 0 0 1 3.6-1.2 2 2 0 0 1 3.6 1.2c0 2.6-3.6 4.8-3.6 4.8z" fill="#E9A21F" />
    </svg>
  );
}

/* ---------------- Avatar ---------------- */
export function Avatar({ p, size = 40, ring = false, online }) {
  const initial = (p?.name || "?").trim()[0]?.toUpperCase();
  return (
    <div className={"avatar" + (ring ? " ring" : "")} style={{ width: size, height: size, fontSize: size * 0.42, "--av": p?.color || "#F0506E" }}>
      {p?.photo ? <img src={p.photo} alt="" /> : <span>{p?.emoji || initial}</span>}
      {online !== undefined && <i className={"dot" + (online ? " on" : "")} />}
    </div>
  );
}

/* ---------------- Sheet (iOS bottom sheet) ---------------- */
export function Sheet({ open, onClose, children, title, full = false, dark = false }) {
  const [show, setShow] = useState(open);
  useEffect(() => { if (open) setShow(true); else { const t = setTimeout(() => setShow(false), 320); return () => clearTimeout(t); } }, [open]);
  if (!show) return null;
  return (
    <Portal><div className={"sheet-wrap" + (open ? " in" : "")} onClick={onClose}>
      <div className={"sheet" + (full ? " full" : "") + (dark ? " dark" : "")} onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        {title && (
          <div className="sheet-head">
            <h3>{title}</h3>
            <button className="icon-btn soft" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
          </div>
        )}
        <div className="sheet-body">{children}</div>
      </div>
    </div></Portal>
  );
}

/* ---------------- Toast ---------------- */
let toastFn = () => {};
export const toast = (msg, emoji) => toastFn(msg, emoji);
export function Toaster() {
  const [t, setT] = useState(null);
  useEffect(() => { toastFn = (m, e) => { setT({ m, e, k: Date.now() }); setTimeout(() => setT((x) => (x && Date.now() - x.k > 2400 ? null : x)), 2600); }; }, []);
  if (!t) return null;
  return <div key={t.k} className="toast">{t.e && <span className="toast-e">{t.e}</span>}{t.m}</div>;
}

/* ---------------- Confetti / hearts burst ---------------- */
let burstFn = () => {};
export const burst = (kind = "hearts") => burstFn(kind);
export function Burst() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    burstFn = (kind) => {
      const set = kind === "confetti" ? ["#F0506E", "#FFC23D", "#7FC8A9", "#8FB8FF", "#FF9F7A", "#C9A7FF"] : ["💗", "💕", "💖", "✨", "🫶"];
      const arr = Array.from({ length: kind === "confetti" ? 70 : 22 }, (_, i) => ({
        id: Math.random(), x: 50 + (Math.random() - 0.5) * 30, dx: (Math.random() - 0.5) * 120, dy: -40 - Math.random() * 60,
        r: Math.random() * 720 - 360, d: 1.4 + Math.random() * 1.2, s: kind === "confetti" ? 6 + Math.random() * 6 : 18 + Math.random() * 18,
        v: set[i % set.length], kind,
      }));
      setItems(arr);
      setTimeout(() => setItems([]), 2800);
    };
  }, []);
  return (
    <div className="burst" aria-hidden="true">
      {items.map((p) => (
        <span key={p.id} className={"bp " + p.kind} style={{ left: p.x + "%", "--dx": p.dx + "vw", "--dy": p.dy + "vh", "--r": p.r + "deg", "--d": p.d + "s", fontSize: p.s, width: p.s, height: p.s * 0.45, background: p.kind === "confetti" ? p.v : "none" }}>
          {p.kind !== "confetti" && p.v}
        </span>
      ))}
    </div>
  );
}

/* ---------------- Misc ---------------- */
export function Header({ title, sub, right, left, small }) {
  return (
    <header className={"lg-head" + (small ? " small" : "")}>
      <div className="lg-row">
        {left}
        <div className="lg-titles">
          {sub && <div className="lg-sub">{sub}</div>}
          <h1>{title}</h1>
        </div>
        <div className="lg-right">{right}</div>
      </div>
    </header>
  );
}
export function Segmented({ value, onChange, options }) {
  const idx = options.findIndex((o) => o.v === value);
  return (
    <div className="seg" style={{ "--n": options.length, "--i": idx }}>
      <i className="seg-pill" />
      {options.map((o) => <button key={o.v} className={o.v === value ? "on" : ""} onClick={() => onChange(o.v)}>{o.l}</button>)}
    </div>
  );
}
export function useLongPress(cb, ms = 450) {
  const t = useRef();
  return {
    onPointerDown: () => { t.current = setTimeout(cb, ms); },
    onPointerUp: () => clearTimeout(t.current),
    onPointerLeave: () => clearTimeout(t.current),
  };
}
export function Empty({ emoji, title, text, children }) {
  return (
    <div className="empty">
      <div className="empty-e">{emoji}</div>
      <h4>{title}</h4>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}
export function haptic(ms = 12) { try { navigator.vibrate && navigator.vibrate(ms); } catch {} }

/** Two-tap confirm: first tap asks "End?", second tap does it. */
export function ConfirmButton({ label = "End game", confirm = "Tap again to end", onConfirm, className = "btn xs plain", style }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 3000); return () => clearTimeout(t); }, [armed]);
  return (
    <button className={className + (armed ? " danger" : "")} style={style} onClick={(e) => { e.stopPropagation(); if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>
      {armed ? confirm : label}
    </button>
  );
}
