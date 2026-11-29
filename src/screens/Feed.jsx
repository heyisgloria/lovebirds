import React, { useMemo, useState } from "react";
import { store, useMe, useList, todayKey, timeAgo } from "../lib/store";
import { Icon, Sheet, Empty } from "../ui";

export function useFeed() {
  const { me, my } = useMe();
  const all = useList("feed", (f) => f.for === me || f.for === "both" || (f.by === "baby" && f.for !== me && f.for == null));
  const items = useMemo(() => [...all].sort((a, b) => b.ts - a.ts).slice(0, 150), [all]);
  const unread = items.filter((f) => f.by !== me && f.ts > (my.feedReadAt || 0)).length;
  return { items, unread };
}

export function BellButton() {
  const { unread } = useFeed();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="mini-pill bell" onClick={() => setOpen(true)} aria-label={`Notifications${unread ? `, ${unread} new` : ""}`}>
        <Icon name="bell" size={16} />
        {unread > 0 && <span className="badge">{unread > 99 ? "99+" : unread}</span>}
      </button>
      <FeedSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

const emojiOf = (t = "") => (t.match(/\p{Extended_Pictographic}/u) || ["🐦"])[0];
const strip = (t = "") => t.replace(/^\s*(\p{Extended_Pictographic}|️|‍)+\s*/u, "");

function FeedSheet({ open, onClose }) {
  const { me, my } = useMe();
  const { items } = useFeed();
  const [readAt] = useState(() => my.feedReadAt || 0);
  React.useEffect(() => { if (open) store.put("profiles", me, { feedReadAt: Date.now() }, { merge: true }); }, [open]);
  const groups = useMemo(() => {
    const g = [];
    let k = null;
    items.forEach((f) => {
      const d = todayKey(new Date(f.ts));
      const label = d === todayKey() ? "Today" : d === todayKey(new Date(Date.now() - 86400e3)) ? "Yesterday" : new Date(f.ts).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
      if (label !== k) { g.push({ label, list: [] }); k = label; }
      g[g.length - 1].list.push(f);
    });
    return g;
  }, [items]);
  const go = (url) => { onClose(); const h = (url || "").split("#")[1]; if (h) setTimeout(() => (location.hash = h), 300); };
  return (
    <Sheet open={open} onClose={onClose} full title="Notifications">
      {items.length === 0 && <Empty emoji="🔔" title="Nothing yet" text="Everything that happens between you two shows up here." />}
      {groups.map((g) => (
        <div key={g.label} style={{ marginBottom: 14 }}>
          <div className="eyebrow" style={{ margin: "4px 4px 8px" }}>{g.label}</div>
          <div className="list">
            {g.list.map((f) => (
              <button key={f.id} className={"li feed-li" + (f.by !== me && f.ts > readAt ? " unread" : "")} onClick={() => go(f.url)}>
                <span className="feed-ic">{emojiOf(f.title)}</span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b>{strip(f.title)}</b>
                  {f.body && <span className="feed-body">{f.body}</span>}
                </span>
                <span className="val tiny">{timeAgo(f.ts)}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </Sheet>
  );
}
