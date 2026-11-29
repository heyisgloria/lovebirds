-- Lovebirds database (Supabase free tier). Everything goes through the lb_* functions below;
-- tables have row level security on with no policies, so nothing is readable directly.
create extension if not exists pg_net;
create extension if not exists pg_cron;
create extension if not exists pgcrypto with schema extensions;

create table if not exists lb_couples (cid text primary key, code text unique not null, users text[] not null default '{}', tz text, created_at timestamptz default now());
create table if not exists lb_tokens  (token text primary key, uid text not null, cid text not null);
create table if not exists lb_docs    (cid text not null, col text not null, id text not null, doc jsonb not null, updated_at bigint not null, primary key (cid, col, id));
create index if not exists lb_docs_upd on lb_docs (cid, updated_at);
create table if not exists lb_seen    (cid text not null, uid text not null, t bigint not null, primary key (cid, uid));
create table if not exists lb_subs    (endpoint text primary key, cid text not null, uid text not null, sub jsonb not null);
create table if not exists lb_nudge   (cid text not null, uid text not null, st jsonb not null default '{}', primary key (cid, uid));
create table if not exists lb_config  (k text primary key, v text);

alter table lb_couples enable row level security;
alter table lb_tokens  enable row level security;
alter table lb_docs    enable row level security;
alter table lb_seen    enable row level security;
alter table lb_subs    enable row level security;
alter table lb_nudge   enable row level security;
alter table lb_config  enable row level security;

-- ---------- helpers (not callable from the app) ----------
create or replace function lb_now() returns bigint language sql volatile as $$ select (extract(epoch from clock_timestamp()) * 1000)::bigint $$;

create or replace function lb_rid(n int) returns text language sql volatile set search_path = public, extensions as $$
  select string_agg(substr('abcdefghijkmnopqrstuvwxyz23456789', (get_byte(b, i) % 33) + 1, 1), '')
  from (select extensions.gen_random_bytes(n) as b) x, generate_series(0, n - 1) i
$$;

create or replace function lb_merge(a jsonb, b jsonb) returns jsonb language plpgsql immutable as $$
declare k text; v jsonb; r jsonb;
begin
  if a is null or b is null or jsonb_typeof(a) <> 'object' or jsonb_typeof(b) <> 'object' then return b; end if;
  r := a;
  for k, v in select * from jsonb_each(b) loop
    if r ? k then r := jsonb_set(r, array[k], lb_merge(r -> k, v)); else r := r || jsonb_build_object(k, v); end if;
  end loop;
  return r;
end $$;

create or replace function lb_auth(p_token text, out uid text, out cid text) language plpgsql security definer set search_path = public as $$
begin
  select t.uid, t.cid into uid, cid from lb_tokens t where t.token = p_token;
  if uid is null then raise exception 'unauthorized' using errcode = '28000'; end if;
end $$;

create or replace function lb_write(p_cid text, p_col text, p_id text, p_doc jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare t bigint := lb_now(); d jsonb;
begin
  d := p_doc || jsonb_build_object('id', p_id, 'col', p_col, 'updatedAt', t);
  insert into lb_docs (cid, col, id, doc, updated_at) values (p_cid, p_col, p_id, d, t)
  on conflict (cid, col, id) do update set doc = excluded.doc, updated_at = excluded.updated_at;
  return d;
end $$;

create or replace function lb_push(p_cid text, p_uid text, p_payload jsonb) returns void language plpgsql security definer set search_path = public as $$
declare u text := (select v from lb_config where k = 'push_url'); s text := (select v from lb_config where k = 'secret');
begin
  if u is null or p_uid is null or not exists (select 1 from lb_subs where cid = p_cid and uid = p_uid) then return; end if;
  perform net.http_post(url := u, headers := jsonb_build_object('content-type', 'application/json', 'x-lb-secret', s),
    body := jsonb_build_object('cid', p_cid, 'uid', p_uid, 'payload', p_payload));
end $$;

-- Realtime: every saved doc is broadcast to the couple's private channel name.
create or replace function lb_broadcast() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform realtime.send(jsonb_build_object('doc', new.doc), 'doc', 'lb:' || new.cid, false);
  return new;
end $$;
drop trigger if exists lb_docs_broadcast on lb_docs;
create trigger lb_docs_broadcast after insert or update on lb_docs for each row execute function lb_broadcast();

-- ---------- app API ----------
create or replace function lb_create(p_profile jsonb, p_tz text) returns jsonb language plpgsql security definer set search_path = public as $$
declare c text := lb_rid(10); u text := lb_rid(10); tok text := lb_rid(32); v_code text;
begin
  loop v_code := upper(lb_rid(6)); exit when not exists (select 1 from lb_couples where lb_couples.code = v_code); end loop;
  insert into lb_couples (cid, code, users, tz) values (c, v_code, array[u], p_tz);
  insert into lb_tokens values (tok, u, c);
  perform lb_write(c, 'profiles', u, p_profile || jsonb_build_object('uid', u, 'joinedAt', lb_now()));
  return jsonb_build_object('token', tok, 'uid', u, 'cid', c, 'code', v_code, 'users', jsonb_build_array(u));
end $$;

create or replace function lb_join(p_code text, p_profile jsonb, p_as text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare cp lb_couples; u text := lb_rid(10); tok text := lb_rid(32); other text; mem jsonb;
begin
  select * into cp from lb_couples where code = upper(trim(p_code)) for update;
  if cp.cid is null then return jsonb_build_object('error', 'That code doesn''t exist. Double-check it?'); end if;
  -- Coming back on a new phone or browser: reconnect as an existing member.
  if p_as is not null then
    if not (p_as = any(cp.users)) then return jsonb_build_object('error', 'Could not find you in this nest'); end if;
    insert into lb_tokens values (tok, p_as, cp.cid);
    return jsonb_build_object('token', tok, 'uid', p_as, 'cid', cp.cid, 'code', cp.code, 'users', to_jsonb(cp.users));
  end if;
  if coalesce(array_length(cp.users, 1), 0) >= 2 then
    select jsonb_agg(jsonb_build_object('uid', d.id, 'name', d.doc ->> 'name', 'emoji', d.doc ->> 'emoji', 'color', d.doc ->> 'color'))
      into mem from lb_docs d where d.cid = cp.cid and d.col = 'profiles' and d.id = any(cp.users);
    return jsonb_build_object('error', 'full', 'members', coalesce(mem, '[]'));
  end if;
  other := cp.users[1];
  update lb_couples set users = array_append(users, u) where cid = cp.cid;
  insert into lb_tokens values (tok, u, cp.cid);
  perform lb_write(cp.cid, 'profiles', u, p_profile || jsonb_build_object('uid', u, 'joinedAt', lb_now()));
  perform lb_push(cp.cid, other, jsonb_build_object('title', 'Lovebirds 🐦', 'body', coalesce(p_profile ->> 'name', 'Your love') || ' just joined your nest! 💞', 'url', '/'));
  return jsonb_build_object('token', tok, 'uid', u, 'cid', cp.cid, 'code', cp.code, 'users', to_jsonb(array_append(cp.users, u)));
end $$;
grant execute on function lb_join(text, jsonb, text) to anon;

create or replace function lb_peek(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare cp lb_couples; mem jsonb;
begin
  select * into cp from lb_couples where code = upper(trim(p_code));
  if cp.cid is null then return jsonb_build_object('error', 'That code doesn''t exist. Double-check it?'); end if;
  if coalesce(array_length(cp.users, 1), 0) < 2 then return jsonb_build_object('full', false); end if;
  select jsonb_agg(jsonb_build_object('uid', d.id, 'name', d.doc ->> 'name', 'emoji', d.doc ->> 'emoji', 'color', d.doc ->> 'color'))
    into mem from lb_docs d where d.cid = cp.cid and d.col = 'profiles' and d.id = any(cp.users);
  return jsonb_build_object('full', true, 'members', coalesce(mem, '[]'));
end $$;
grant execute on function lb_peek(text) to anon;

create or replace function lb_sync(p_token text, p_since bigint, p_seen boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; v_t bigint := lb_now(); docs jsonb; seen jsonb; us text[];
begin
  select * into a from lb_auth(p_token);
  if p_seen then insert into lb_seen as ls values (a.cid, a.uid, v_t) on conflict (cid, uid) do update set t = excluded.t; end if;
  select coalesce(jsonb_agg(d.doc), '[]') into docs from lb_docs d where d.cid = a.cid and (p_since = 0 or d.updated_at >= p_since);
  select coalesce(jsonb_object_agg(ls.uid, ls.t), '{}') into seen from lb_seen ls where ls.cid = a.cid;
  select c.users into us from lb_couples c where c.cid = a.cid;
  return jsonb_build_object('docs', docs, 'now', v_t, 'seen', seen, 'users', to_jsonb(us));
end $$;

create or replace function lb_put(p_token text, p_col text, p_id text, p_doc jsonb, p_merge boolean, p_if_version int, p_notify jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; cur jsonb; d jsonb := p_doc; saved jsonb; other text;
begin
  select * into a from lb_auth(p_token);
  if p_merge or p_if_version is not null then
    select doc into cur from lb_docs where cid = a.cid and col = p_col and id = p_id for update;
    if p_if_version is not null and coalesce((cur ->> 'v')::int, 0) <> p_if_version then
      return jsonb_build_object('error', 'conflict', 'doc', cur);
    end if;
    if p_merge and cur is not null then d := lb_merge(cur, p_doc); end if;
  end if;
  if p_if_version is not null then d := d || jsonb_build_object('v', p_if_version + 1); end if;
  saved := lb_write(a.cid, p_col, p_id, d);
  if p_notify is not null then
    select x into other from lb_couples c, unnest(c.users) x where c.cid = a.cid and x <> a.uid limit 1;
    perform lb_push(a.cid, other, p_notify);
  end if;
  return jsonb_build_object('doc', saved);
end $$;

create or replace function lb_notify(p_token text, p_payload jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; target text;
begin
  select * into a from lb_auth(p_token);
  if (p_payload ->> 'self')::boolean then target := a.uid;
  else select x into target from lb_couples c, unnest(c.users) x where c.cid = a.cid and x <> a.uid limit 1; end if;
  perform lb_push(a.cid, target, p_payload - 'self');
  return '{"ok":true}';
end $$;

create or replace function lb_subscribe(p_token text, p_sub jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select * into a from lb_auth(p_token);
  insert into lb_subs values (p_sub ->> 'endpoint', a.cid, a.uid, p_sub)
  on conflict (endpoint) do update set cid = excluded.cid, uid = excluded.uid, sub = excluded.sub;
  return '{"ok":true}';
end $$;

-- Only the app API is callable with the public key.
revoke all on function lb_now(), lb_rid(int), lb_merge(jsonb, jsonb), lb_auth(text), lb_write(text, text, text, jsonb), lb_push(text, text, jsonb), lb_broadcast() from public, anon, authenticated;
grant execute on function lb_create(jsonb, text), lb_join(text, jsonb, text), lb_peek(text), lb_sync(text, bigint, boolean), lb_put(text, text, text, jsonb, boolean, int, jsonb), lb_notify(text, jsonb), lb_subscribe(text, jsonb) to anon;

-- ---------- photo / voice storage ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 15728640) on conflict (id) do nothing;
drop policy if exists "lovebirds upload" on storage.objects;
create policy "lovebirds upload" on storage.objects for insert to anon with check (bucket_id = 'media');
-- Activity feed: every notification is also saved as a 'feed' doc for the notifications tab.
create or replace function lb_feed(p_cid text, p_by text, p_for text, p_payload jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_payload is null or coalesce((p_payload ->> 'feed')::boolean, true) = false then return; end if;
  perform lb_write(p_cid, 'feed', lb_rid(12), (p_payload - 'feed' - 'self' - 'both' - 'vibrate') || jsonb_build_object('by', p_by, 'for', p_for, 'ts', lb_now()));
end $$;

-- Push to one or both partners. p_uids null => nobody.
create or replace function lb_push_many(p_cid text, p_uids text[], p_payload jsonb) returns void language plpgsql security definer set search_path = public as $$
declare u text := (select v from lb_config where k = 'push_url'); s text := (select v from lb_config where k = 'secret');
begin
  if u is null or p_uids is null or not exists (select 1 from lb_subs where cid = p_cid and uid = any(p_uids)) then return; end if;
  perform net.http_post(url := u, headers := jsonb_build_object('content-type', 'application/json', 'x-lb-secret', s),
    body := jsonb_build_object('cid', p_cid, 'uids', to_jsonb(p_uids), 'payload', p_payload - 'feed'));
end $$;

create or replace function lb_put(p_token text, p_col text, p_id text, p_doc jsonb, p_merge boolean, p_if_version int, p_notify jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; cur jsonb; d jsonb := p_doc; saved jsonb; other text;
begin
  select * into a from lb_auth(p_token);
  if p_merge or p_if_version is not null then
    select doc into cur from lb_docs where cid = a.cid and col = p_col and id = p_id for update;
    if p_if_version is not null and coalesce((cur ->> 'v')::int, 0) <> p_if_version then
      return jsonb_build_object('error', 'conflict', 'doc', cur);
    end if;
    if p_merge and cur is not null then d := lb_merge(cur, p_doc); end if;
  end if;
  if p_if_version is not null then d := d || jsonb_build_object('v', p_if_version + 1); end if;
  saved := lb_write(a.cid, p_col, p_id, d);
  if p_notify is not null then
    select x into other from lb_couples c, unnest(c.users) x where c.cid = a.cid and x <> a.uid limit 1;
    perform lb_push_many(a.cid, array[other], p_notify);
    perform lb_feed(a.cid, a.uid, other, p_notify);
  end if;
  return jsonb_build_object('doc', saved);
end $$;

create or replace function lb_notify(p_token text, p_payload jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare a record; other text; targets text[];
begin
  select * into a from lb_auth(p_token);
  select x into other from lb_couples c, unnest(c.users) x where c.cid = a.cid and x <> a.uid limit 1;
  if (p_payload ->> 'self')::boolean then targets := array[a.uid];
  elsif (p_payload ->> 'both')::boolean then targets := array[a.uid, other];
  else targets := array[other]; end if;
  perform lb_push_many(a.cid, targets, p_payload - 'self' - 'both');
  if not coalesce((p_payload ->> 'self')::boolean, false) then perform lb_feed(a.cid, a.uid, case when (p_payload ->> 'both')::boolean then 'both' else other end, p_payload); end if;
  return '{"ok":true}';
end $$;

revoke all on function lb_feed(text, text, text, jsonb), lb_push_many(text, text[], jsonb) from public, anon, authenticated;
grant execute on function lb_write(text, text, text, jsonb), lb_feed(text, text, text, jsonb) to service_role;
notify pgrst, 'reload schema';
