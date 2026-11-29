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
