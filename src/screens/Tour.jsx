import React, { useRef, useState } from "react";
import { Logo, Icon } from "../ui";
import { BabySVG, SKINS, HAIRS } from "../Baby";

const SLIDES = [
  {
    k: "welcome",
    title: <>Welcome to <span className="acc">Lovebirds</span></>,
    text: "A private little world for just the two of you. Built for long distance, so every single day has something to look forward to.",
    art: () => <div className="tour-logo"><Logo size={120} animated /></div>,
  },
  {
    k: "stories",
    eyebrow: "Home · Your days",
    title: "Share your day as it happens",
    text: "Snap quick POV photos of your day. They sit at the top for 24 hours, then live forever in Memories. React, reply, save to your phone or file them into folders.",
    art: () => (
      <div className="mock">
        <div className="mock-rail">
          {["#6E7FD1", "#F1A5A0", "#FFB677", "#7FB069"].map((c, i) => (
            <div key={i} className={"mock-ring" + (i === 0 ? " add" : "")}><div style={{ background: i ? `linear-gradient(160deg, ${c}, #2B2B33)` : "var(--bg2)" }}>{i === 0 && <Icon name="camera" size={20} style={{ color: "var(--accent)" }} />}</div></div>
          ))}
        </div>
        <div className="mock-photo"><span>Lunch break view 🌆</span><div className="mock-react">😍</div></div>
      </div>
    ),
  },
  {
    k: "question",
    eyebrow: "Home · Daily question",
    title: "One question a day, answered together",
    text: "You both get the same question every day. Your partner's answer stays locked until you answer too, so nobody copies. Some are sweet, some are deep, some are spicy.",
    art: () => (
      <div className="mock mock-q">
        <div className="mock-eyebrow">Today's question · Flirty</div>
        <p>What would you whisper to me right now if I were next to you?</p>
        <div className="mock-ans"><b>You</b>Something I can't type here 🙈</div>
        <div className="mock-ans locked"><Icon name="lock" size={16} /> Answer to unlock theirs</div>
      </div>
    ),
  },
  {
    k: "chat",
    eyebrow: "Chat",
    title: "Your own private chat",
    text: "Texts, photos, voice notes and stickers, only for you two. Double-tap a message to heart it, or press and hold to react, reply or save.",
    art: () => (
      <div className="mock mock-chat">
        <div className="mb them">Good morning beautiful ☀️</div>
        <div className="mb me">Dreamt about you 🙈</div>
        <div className="mb them voice"><Icon name="playtri" size={14} fill="currentColor" stroke={0} /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /> 0:12</div>
        <div className="mb me word">MISS YOU</div>
      </div>
    ),
  },
  {
    k: "games",
    eyebrow: "Play",
    title: "Game night, every night",
    text: "11 games, all scored by the app: trivia with limited clues, Would You Rather, Draw & Guess, Truth or Dare and more. Take turns, and the winner gets crowned King or Queen.",
    art: () => (
      <div className="mock">
        <div className="mock-score"><div><b>4</b><span>You</span></div><span className="vs">👑</span><div><b>3</b><span>Them</span></div></div>
        <div className="mock-tiles">
          {[["🎤", "Quiz Master"], ["🧠", "Trivia Duel"], ["🎨", "Draw & Guess"], ["😈", "Truth or Dare"]].map(([e, n]) => <div key={n}><span>{e}</span>{n}</div>)}
        </div>
      </div>
    ),
  },
  {
    k: "baby",
    eyebrow: "Baby",
    title: "Raise a baby together",
    text: "Choose your baby, then take turns feeding and bathing, play together, dress them up and watch them grow. Everything you do in the app earns coins for your baby.",
    art: () => (
      <div className="mock mock-baby">
        <BabySVG baby={{ skin: SKINS[2], hair: HAIRS[0], hairStyle: "curls", gender: "girl", stage: 1, hat: "bow" }} mood="happy" size={150} />
        <div className="mock-chips"><span>🍼 Your turn to feed</span><span>🪙 245</span></div>
      </div>
    ),
  },
  {
    k: "letters",
    eyebrow: "Us",
    title: "Keep your love written down",
    text: "Every Sunday you each write one long letter that opens on Sunday. Leave 'Open when…' letters for hard days, and time capsules for your future selves.",
    art: () => (
      <div className="mock mock-letter">
        <div className="mock-eyebrow">Sunday letter</div>
        <p>My love,<br />Another week down, one week closer. I looked at every photo you posted more times than I'll admit…</p>
        <div className="mock-chips"><span>💌 Opens Sunday</span><span>📮 Open when you miss me</span></div>
      </div>
    ),
  },
  {
    k: "notify",
    eyebrow: "Notifications",
    title: "Never miss each other",
    text: "Get a notification when they post, answer, play or need you, on iPhone and Android, plus gentle nudges when you've been quiet too long.",
    art: () => (
      <div className="mock mock-notifs">
        {[["📸", "Baby just posted", "Tap to see what they're up to 👀"], ["🥺", "Hey you", "Have you checked on Baby today?"], ["🎯", "Your turn in Quiz Master", "They just played. Your move!"]].map(([e, t, b], i) => (
          <div key={i} className="notif" style={{ animationDelay: i * 0.12 + "s" }}><div className="ni">{e}</div><div><b>{t}</b><span>{b}</span></div><em>now</em></div>
        ))}
      </div>
    ),
  },
];

export default function Tour({ onCreate, onJoin }) {
  const [i, setI] = useState(0);
  const x0 = useRef(null);
  const last = SLIDES.length; // final "what's next" page index
  const go = (n) => setI(Math.max(0, Math.min(last, n)));
  const swipe = {
    onPointerDown: (e) => (x0.current = e.clientX),
    onPointerUp: (e) => { if (x0.current == null) return; const dx = e.clientX - x0.current; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); x0.current = null; },
  };
  const s = SLIDES[i];
  return (
    <div className="ob tour">
      <div className="tour-top">
        <div className="tour-dots">{[...SLIDES, 0].map((_, j) => <button key={j} className={j === i ? "on" : ""} onClick={() => go(j)} aria-label={`Step ${j + 1}`} />)}</div>
        {i < last && <button className="tour-skip" onClick={() => go(last)}>Skip</button>}
      </div>
      {i < last ? (
        <div className="tour-slide" key={s.k} {...swipe}>
          <div className="tour-art">{s.art()}</div>
          <div className="tour-copy">
            {s.eyebrow && <div className="eyebrow">{s.eyebrow}</div>}
            <h2>{s.title}</h2>
            <p className="sub">{s.text}</p>
          </div>
        </div>
      ) : (
        <div className="tour-slide" key="next" {...swipe}>
          <div className="tour-copy" style={{ marginTop: 8 }}>
            <div className="eyebrow">What happens next</div>
            <h2>Set up takes about 2 minutes</h2>
          </div>
          <ol className="next-steps">
            <li><b>Create your profile</b><span>Your name, what you call your partner, your colour and winner title.</span></li>
            <li><b>Invite your partner</b><span>You'll get a 6-letter code. Send it to them on WhatsApp and they tap "I have an invite code".</span></li>
            <li><b>Add Lovebirds to your home screen</b><span>iPhone: open the link in the Safari app (not inside WhatsApp) → Share → scroll down → Add to Home Screen. Android: tap "Install" or Add to Home screen in the browser menu.</span></li>
            <li><b>Turn on notifications</b><span>Open Lovebirds from the home screen icon and tap "Turn on" so you never miss them.</span></li>
          </ol>
        </div>
      )}
      <div className="ob-foot">
        {i < last ? (
          <div className="row">
            {i > 0 && <button className="btn plain" style={{ width: 110 }} onClick={() => go(i - 1)}>Back</button>}
            <button className="btn grow" onClick={() => go(i + 1)}>{i === 0 ? "Show me around" : "Next"}</button>
          </div>
        ) : (<>
          <button className="btn" onClick={onCreate}>Start our nest</button>
          <button className="btn plain" onClick={onJoin}>I have an invite code</button>
        </>)}
      </div>
    </div>
  );
}
