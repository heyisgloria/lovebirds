// Round-by-round history of a finished game: every question, both answers, who got it right.
import React from "react";
import { TRIVIA, KNOW_ME, SECRET_MATCH } from "../data/content";
import { winLine } from "./classic";

const Row = ({ ok, title, children, tag }) => (
  <div className={"rp-row" + (ok === true ? " ok" : ok === false ? " no" : "")}>
    <div className="rp-head"><span className="rp-mark">{ok === true ? "✅" : ok === false ? "❌" : "•"}</span><b>{title}</b>{tag && <span className="rp-tag">{tag}</span>}</div>
    <div className="rp-body">{children}</div>
  </div>
);
const Line = ({ who, children }) => <div className="rp-line"><span>{who}</span>{children}</div>;

export default function Replay({ s, me, them, P }) {
  const d = s.data || {};
  const nm = (u) => (u === me ? "You" : P[them]?.name || "Them");
  const pos = (u) => (u === me ? "Your" : `${P[them]?.name || "Their"}'s`);
  const legacy = !d.rounds && d.last && typeof d.last === "object" && !Array.isArray(d.last) && ["trivia", "knowme", "emoji", "never"].includes(s.type);
  const rounds = d.rounds || (legacy ? [d.last] : []);
  let body = null;
  switch (s.type) {
    case "quiz":
      body = (d.log || []).map((l, i) => (
        <Row key={i} ok={l.ok} title={l.q} tag={`${nm(l.who)} answered`}>
          <Line who={nm(l.who)}>{l.g || "Passed 🙈"}</Line>
          <Line who="Answer">{l.a}</Line>
        </Row>));
      break;
    case "trivia":
      body = rounds.map((r, i) => (
        <Row key={i} ok={r.ok} title={r.q} tag={`${pos(r.who)} question`}>
          <Line who={nm(r.who)}>{r.pick}</Line>
          {!r.ok && <Line who="Answer">{r.a}</Line>}
        </Row>));
      break;
    case "knowme":
      body = rounds.map((r, i) => (
        <Row key={i} ok={r.ok} title={r.q.replace(/^My /, `${pos(r.subject)} `)} tag={`About ${nm(r.subject)}`}>
          <Line who={`${nm(r.subject)} said`}>{r.a}</Line>
          <Line who={`${nm(r.guesser)} guessed`}>{r.g}</Line>
        </Row>));
      break;
    case "emoji":
      body = rounds.map((r, i) => (
        <Row key={i} ok={r.ok} title={<span style={{ fontSize: 22 }}>{r.e}</span>} tag={`${pos(r.who)} turn`}>
          <Line who={nm(r.who)}>{r.g}</Line>
          <Line who="Answer">{r.a}</Line>
        </Row>));
      break;
    case "never":
      body = rounds.map((r, i) => (
        <Row key={i} ok={r.ok} title={r.st} tag={`${nm(r.answerer)} confessed`}>
          <Line who={nm(r.answerer)}>{r.ans ? "I have 🙋" : "I never 😇"}</Line>
          <Line who={`${nm(r.guesser)} guessed`}>{r.ok ? (r.ans ? "Has" : "Never") : r.ans ? "Never" : "Has"}</Line>
        </Row>));
      break;
    case "ttl":
      body = (d.log || []).map((l, i) => (
        <Row key={i} ok={l.ok} title={`${pos(l.w)} two truths & a lie`} tag={`${nm(l.g)} guessed`}>
          {(l.st || []).map((x, k) => <Line key={k} who={x === l.lie ? "🤥 Lie" : "✓ True"}>{x}</Line>)}
          {l.pick && <Line who={`${nm(l.g)} picked`}>{l.pick}</Line>}
          {!l.st && <Line who="The lie">{l.lie}</Line>}
        </Row>));
      break;
    case "draw":
      body = (d.log || []).map((l, i) => (
        <Row key={i} ok={l.ok} title={`"${l.w}"`} tag={l.drawer ? `${nm(l.drawer)} drew` : ""}>
          {l.img && <img src={l.img} alt="" className="rp-img" />}
          <Line who={nm(l.g)}>{l.ok ? `Guessed it${l.tries ? ` in ${l.tries} ${l.tries === 1 ? "try" : "tries"}` : ""}` : "Didn't get it"}</Line>
        </Row>));
      break;
    case "hangman":
      body = (d.log || []).map((l, i) => (
        <Row key={i} ok={l.ok} title={l.word.toUpperCase()} tag={l.hint || ""}>
          {l.setter && <Line who="Set by">{nm(l.setter)}</Line>}
          {l.guesser && <Line who={nm(l.guesser)}>{l.ok ? `Solved it with ${l.wrong ?? 0} wrong` : "Ran out of lives 💀"}</Line>}
          {l.guessed && <Line who="Letters">{l.guessed.join(" ").toUpperCase()}</Line>}
        </Row>));
      break;
    case "tod":
      body = (d.log || []).map((l, i) => (
        <Row key={i} ok={l.chicken ? false : true} title={l.card} tag={`${nm(l.who)} · ${l.kind || ""}`}>
          {l.chicken ? <Line who={nm(l.who)}>Chickened out 🐔</Line> : <><Line who={nm(l.who)}>{l.resp}</Line><Line who="Rating">{"❤️".repeat(l.hearts || 0)}</Line></>}
        </Row>));
      break;
    case "rps": {
      const E = ["🪨", "📄", "✂️"];
      body = rounds.map((r, i) => (
        <Row key={i} ok={r.win == null ? null : r.win === me} title={`Round ${i + 1}`} tag={r.win == null ? "Tie" : `${nm(r.win)} won`}>
          <Line who="You">{E[r[me]]}</Line><Line who={nm(them)}>{E[r[them]]}</Line>
        </Row>));
      break;
    }
    case "match": {
      const yes = (d.qs || []).map((q, i) => ({ t: SECRET_MATCH[q], v: d.votes?.[i] })).filter((x) => x.v?.[me] && x.v?.[them]);
      body = (<><p className="tiny muted" style={{ marginBottom: 8 }}>Only things you BOTH said yes to are shown. Nobody's "no" is ever revealed 🤫</p>{yes.length ? yes.map((x, i) => <Row key={i} ok title={x.t} tag="Both said yes 😍" />) : <p className="muted">No mutual yeses this time.</p>}</>);
      break;
    }
    case "row": {
      const win = winLine(d.board || []);
      body = <div className="board small">{(d.board || []).map((v, i) => <div key={i} className={"cell" + (v ? (v === s.starter ? " p0" : " p1") : "") + (win?.includes(i) ? " win" : "")}>{v ? (v === s.starter ? "❤️" : "💛") : ""}</div>)}</div>;
      break;
    }
    case "sea": {
      const hits = (u) => (d.shots?.[u] || []).filter((c) => d.fleet?.[u === me ? them : me]?.includes(c)).length;
      body = (<>
        <Line who="Your shots">{(d.shots?.[me] || []).length} fired · {hits(me)} hits</Line>
        <Line who={`${pos(them)} shots`}>{(d.shots?.[them] || []).length} fired · {hits(them)} hits</Line>
      </>);
      break;
    }
    case "memory": {
      const pairs = (u) => [...new Set(Object.entries(d.matched || {}).filter(([, o]) => o === u).map(([i]) => d.cards[i]))];
      body = (<><Line who="You found">{pairs(me).join(" ") || "—"}</Line><Line who={`${nm(them)} found`}>{pairs(them).join(" ") || "—"}</Line></>);
      break;
    }
    case "dots": {
      const n = (u) => (d.box || []).flat().filter((x) => x === u).length;
      body = (<><Line who="Your boxes">{n(me)} 💗</Line><Line who={`${pos(them)} boxes`}>{n(them)} 💛</Line></>);
      break;
    }
    default: body = null;
  }
  const empty = !body || (Array.isArray(body) && body.length === 0);
  return (
    <div className="replay">
      <div className="eyebrow" style={{ margin: "18px 0 10px" }}>Round by round</div>
      {legacy && <p className="tiny muted" style={{ marginBottom: 8 }}>This game was played before full history existed, so only the last round was saved. New games keep every answer.</p>}
      {empty ? <p className="tiny muted">This game was played before round-by-round history existed, so only the final score was saved. New games keep every answer.</p> : body}
    </div>
  );
}
