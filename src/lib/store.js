// Data layer: a tiny synced document store. Remote (Supabase, realtime) or Demo (local + simulated partner).
import { useSyncExternalStore } from "react";

export const DEMO = import.meta.env.MODE === "demo";
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
export const uid = (n = 10) => Math.random().toString(36).slice(2, 2 + n) + Date.now().toString(36).slice(-4);

class Store {
  constructor() {
    this.listeners = new Set();
    this.session = LS.get("lb_session", null);
    this.docs = LS.get("lb_docs", {});
    this.seen = {};
    this.since = LS.get("lb_since", 0);
    this.fast = 0;
    this.version = 0;
    this.snapshot = this.make();
    this.bots = [];
  }
  make() { return { v: this.version, docs: this.docs, session: this.session, seen: this.seen }; }
  emit() { this.version++; this.snapshot = this.make(); this.listeners.forEach((l) => l()); }
  subscribe = (l) => { this.listeners.add(l); return () => this.listeners.delete(l); };
  get = () => this.snapshot;
  persist() {
    LS.set("lb_session", this.session);
    if (!DEMO) { LS.set("lb_docs", this.docs); LS.set("lb_since", this.since); }
    else LS.set("lb_docs", this.docs);
  }
  apply(doc) {
    const col = doc.col;
    this.docs = { ...this.docs, [col]: { ...(this.docs[col] || {}), [doc.id]: doc } };
  }

  // ---- Supabase backend ----
  async sb() {
    if (!this._sb) {
      const { createClient } = await import("@supabase/supabase-js");
      this._sb = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    }
    return this._sb;
  }
  async rpc(fn, args) {
    const sb = await this.sb();
    const { data, error } = await sb.rpc(fn, args);
    if (error) { const e = new Error(error.message || "Something went wrong"); if (/unauthorized/.test(error.message)) e.status = 401; throw e; }
    if (data?.error) { const e = new Error(data.error === "conflict" ? "conflict" : data.error); if (data.error === "conflict") { e.status = 409; e.data = data; } throw e; }
    return data;
  }

  async create(profile) {
    if (DEMO) return this.demoCreate(profile);
    const r = await this.rpc("lb_create", { p_profile: profile, p_tz: profile.tz });
    this.session = r; this.persist(); await this.sync(); this.emit(); return r;
  }
  async join(code, profile) {
    const r = await this.rpc("lb_join", { p_code: code, p_profile: profile });
    this.session = r; this.persist(); await this.sync(); this.emit(); return r;
  }
  async peek(code) { return DEMO ? { full: false } : this.rpc("lb_peek", { p_code: code }); }
  async rejoin(code, asUid) {
    const r = await this.rpc("lb_join", { p_code: code, p_profile: {}, p_as: asUid });
    this.session = r; this.since = 0; this.docs = {}; this.persist(); await this.sync(); this.emit(); return r;
  }
  logout() { this.channel?.unsubscribe(); this.channel = null; this.session = null; this.docs = {}; this.since = 0; LS.del("lb_session"); LS.del("lb_docs"); LS.del("lb_since"); this.emit(); }

  lastSeenPing = 0;
  async sync() {
    if (DEMO || !this.session) return;
    try {
      const ping = Date.now() - this.lastSeenPing > 60000 && document.visibilityState === "visible";
      const r = await this.rpc("lb_sync", { p_token: this.session.token, p_since: this.since ? this.since - 3000 : 0, p_seen: ping });
      if (ping) this.lastSeenPing = Date.now();
      let changed = false;
      for (const d of r.docs) if (this.take(d)) changed = true;
      this.since = r.now;
      if (JSON.stringify(r.users) !== JSON.stringify(this.session.users)) { this.session = { ...this.session, users: r.users }; changed = true; }
      if (JSON.stringify(r.seen) !== JSON.stringify(this.seen)) { this.seen = r.seen; changed = true; }
      if (changed) { this.persist(); this.emit(); }
    } catch (e) {
      if (e.status === 401) this.logout();
    }
  }
  take(d) {
    const cur = this.docs[d.col]?.[d.id];
    if (cur && cur.updatedAt >= d.updatedAt && JSON.stringify(cur) === JSON.stringify(d)) return false;
    if (cur && cur.updatedAt > d.updatedAt) return false;
    this.apply(d); return true;
  }
  async live() {
    if (DEMO || !this.session || this.channel) return;
    const sb = await this.sb();
    this.channel = sb.channel("lb:" + this.session.cid)
      .on("broadcast", { event: "doc" }, ({ payload }) => {
        const d = payload?.doc; if (!d) return;
        if (this.take(d)) { this.persist(); this.emit(); }
        if (d.col === "profiles" && !this.session.users?.includes(d.id)) this.sync();
      })
      .subscribe((status) => { if (status === "SUBSCRIBED") this.sync(); });
  }
  startPolling() {
    if (this.polling) return;
    this.polling = true;
    this.live();
    // Realtime delivers changes instantly; this slow check only refreshes "last seen" and catches anything missed.
    const loop = async () => { if (document.visibilityState === "visible") await this.sync(); setTimeout(loop, 60000); };
    loop();
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { this.sync(); if (this.channel?.state !== "joined") { this.channel?.unsubscribe(); this.channel = null; this.live(); } } });
  }

  async put(col, id, doc, opts = {}) {
    const me = this.session?.uid;
    const optimistic = { ...(opts.merge ? deepMerge(this.docs[col]?.[id] || {}, doc) : doc), id, col, updatedAt: Date.now(), by: doc.by || this.docs[col]?.[id]?.by || me };
    if (opts.ifVersion !== undefined) optimistic.v = opts.ifVersion + 1;
    this.apply(optimistic); this.emit();
    if (DEMO) { this.persist(); this.botReact(col, optimistic, opts); return optimistic; }
    try {
      const r = await this.rpc("lb_put", { p_token: this.session.token, p_col: col, p_id: id, p_doc: { ...doc, by: optimistic.by }, p_merge: !!opts.merge, p_if_version: opts.ifVersion ?? null, p_notify: opts.notify || null });
      this.apply(r.doc); this.persist(); this.emit(); return r.doc;
    } catch (e) {
      if (e.status === 409 && e.data?.doc) { this.apply(e.data.doc); this.emit(); }
      throw e;
    }
  }
  async notify(payload) {
    if (DEMO) return;
    try { await this.rpc("lb_notify", { p_token: this.session.token, p_payload: payload }); } catch {}
  }
  async subscribePush(sub) { return this.rpc("lb_subscribe", { p_token: this.session.token, p_sub: sub }); }
  async upload(blob) {
    if (DEMO) return await blobToDataURL(blob);
    const sb = await this.sb();
    const ext = (blob.type.split("/")[1] || "bin").split(";")[0].replace("jpeg", "jpg");
    const path = `${this.session.cid}/${Date.now()}-${uid(8)}.${ext}`;
    const { error } = await sb.storage.from("media").upload(path, blob, { contentType: blob.type || "application/octet-stream", cacheControl: "31536000" });
    if (error) throw new Error("Upload failed, try again");
    return sb.storage.from("media").getPublicUrl(path).data.publicUrl;
  }

  // ---- Demo backend ----
  demoCreate(profile) {
    const me = "me" + uid(4), them = "bf" + uid(4);
    this.session = { token: "demo", uid: me, cid: "demo", code: "LOVE26", users: [me, them] };
    this.docs = {};
    const t = Date.now();
    this.apply({ col: "profiles", id: me, ...profile, uid: me, updatedAt: t });
    this.persist(); this.emit();
    return this.session;
  }
  demoPartnerJoin(seedFn) {
    const them = this.session.users[1];
    seedFn(this, them, this.session.uid);
    this.persist(); this.emit();
  }
  botPut(col, id, doc) { this.apply({ ...doc, id, col, updatedAt: Date.now() }); this.persist(); this.emit(); }
  registerBot(fn) { this.bots.push(fn); }
  botReact(col, doc, opts) {
    const them = this.session?.users?.[1];
    if (!them) return;
    for (const b of this.bots) b(col, doc, them, this.session.uid, opts);
  }
}

export const store = new Store();
if (typeof window !== "undefined") window.__lb = store;

export function useStore() {
  const s = useSyncExternalStore(store.subscribe, store.get);
  return s;
}
export function useCol(col) {
  const s = useStore();
  return s.docs[col] || {};
}
export function useList(col, filter) {
  const c = useCol(col);
  let arr = Object.values(c).filter((d) => !d.deleted);
  if (filter) arr = arr.filter(filter);
  return arr.sort((a, b) => (a.ts || a.updatedAt) - (b.ts || b.updatedAt));
}
export function useMe() {
  const s = useStore();
  const me = s.session?.uid;
  const users = s.session?.users || [];
  const partnerId = users.find((u) => u !== me);
  const profiles = s.docs.profiles || {};
  const my = profiles[me] || {};
  const pp = profiles[partnerId];
  // On my phone, my partner always shows up as the name *I* chose for them, never their own full name.
  const partner = pp ? { ...pp, realName: pp.name, name: my.calls || pp.name } : null;
  return { me, partnerId, my, partner, session: s.session, seen: s.seen };
}

export function deepMerge(a, b) {
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(b)) return b;
  const o = { ...a };
  for (const k of Object.keys(b)) o[k] = deepMerge(a[k], b[k]);
  return o;
}
export function blobToDataURL(blob) {
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(blob); });
}
export async function compressImage(file, max = 1440, q = 0.82) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return await new Promise((res) => c.toBlob(res, "image/jpeg", q));
}

// ---- dates ----
export const todayKey = (d = new Date()) => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
export const dayNumber = (key = todayKey()) => Math.floor(new Date(key + "T12:00:00Z").getTime() / 86400000);
export function sundayKey(d = new Date()) {
  const x = new Date(d); x.setDate(x.getDate() + ((7 - x.getDay()) % 7)); return todayKey(x);
}
export const isSunday = () => new Date().getDay() === 0;
export function timeAgo(t) {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + "m";
  if (s < 86400) return Math.floor(s / 3600) + "h";
  return Math.floor(s / 86400) + "d";
}
export function clockIn(tz) {
  try { return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", timeZone: tz }); } catch { return new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
}
export function hourIn(tz) {
  try { return Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: tz }).format(new Date())) % 24; } catch { return new Date().getHours(); }
}
