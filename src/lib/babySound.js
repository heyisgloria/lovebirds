// Baby voice: real recordings (public domain, see assets/sounds/CREDITS.txt) for giggles, coos,
// play noises and cries, plus a high, soft synthesized voice for words like "Mama", "Dada" and "yum yum".
const files = import.meta.glob("../assets/sounds/*.m4a", { eager: true, query: "?url", import: "default" });
const byKind = {};
for (const [path, url] of Object.entries(files)) {
  const name = path.split("/").pop().replace(".m4a", "");
  const kind = name.replace(/\d+$/, "");
  (byKind[kind] = byKind[kind] || []).push(url);
}
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const isMuted = () => { try { return localStorage.getItem("lb_baby_mute") === "1"; } catch { return false; } };
export const setMuted = (m) => { try { localStorage.setItem("lb_baby_mute", m ? "1" : "0"); } catch {} };

let current = null;
export function playSound(kind, { volume = 1 } = {}) {
  if (isMuted() || !byKind[kind]) return Promise.resolve();
  try { current?.pause(); } catch {}
  const a = new Audio(pick(byKind[kind]));
  a.volume = volume;
  current = a;
  return a.play().then(() => new Promise((res) => { a.onended = res; setTimeout(res, 6000); })).catch(() => {});
}
export function stopSound() { try { current?.pause(); } catch {} try { speechSynthesis.cancel(); } catch {} }

let voice = null;
function babyVoice() {
  if (voice) return voice;
  const vs = (window.speechSynthesis?.getVoices?.() || []).filter((v) => /^en/i.test(v.lang));
  voice = vs.find((v) => /samantha|karen|moira|tessa|female|google us english|zira/i.test(v.name)) || vs[0] || null;
  return voice;
}
try { speechSynthesis.onvoiceschanged = () => { voice = null; babyVoice(); }; } catch {}

/** Say a word in a baby-ish voice (very high pitch, slow). */
export function say(text, { pitch = 2, rate = 0.82 } = {}) {
  if (isMuted() || !window.speechSynthesis) return Promise.resolve();
  return new Promise((res) => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      const v = babyVoice(); if (v) u.voice = v;
      u.pitch = pitch; u.rate = rate; u.volume = 1;
      u.onend = res; u.onerror = res;
      speechSynthesis.speak(u);
      setTimeout(res, 4000);
    } catch { res(); }
  });
}

/** What the baby calls a parent: their chosen word, or Mama/Dada from their winner title. */
export function parentWord(p, fallbackIndex = 0) {
  if (p?.parentName) return p.parentName;
  if (p?.crown === "King") return "Dada";
  if (p?.crown === "Queen") return "Mama";
  return fallbackIndex ? "Dada" : "Mama";
}
export const repeatWord = (w) => Array(1 + Math.floor(Math.random() * 3)).fill(w).join("! ") + "!";

export const babySounds = {
  giggle: () => playSound("giggle"),
  coo: () => playSound("coo", { volume: 0.9 }),
  play: async () => { await playSound("play"); await playSound("giggle"); },
  cry: () => playSound("cry", { volume: 0.85 }),
  eat: async (parent) => { await say("mmm… yum yum yum!", { pitch: 2, rate: 0.95 }); await playSound("giggle"); if (parent) await say(parent + "!", { pitch: 2, rate: 0.8 }); },
  bath: async () => { await playSound("giggle"); await say("bubbles!", { pitch: 2, rate: 0.9 }); },
  call: (parent) => say(repeatWord(parent), { pitch: 2, rate: 0.8 }),
  sleep: () => say("night night…", { pitch: 1.8, rate: 0.6 }),
};
