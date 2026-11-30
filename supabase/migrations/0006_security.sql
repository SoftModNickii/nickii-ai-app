-- Security hardening (review of 29 Nov 2026, docs/security.md).
--
-- 1. Realtime broadcast topics were public: any signed-in participant could join `live:<other id>`
--    or `mask:<other id>` and watch another person's transmission or inject WebRTC signalling.
--    Now those topics are private channels, authorized by RLS on realtime.messages.
-- 2. Push endpoints were any string: a participant could point the push function at an arbitrary
--    URL (server-side request forgery). Now only https URLs of the known push services are accepted.
-- 3. No rate limits: one participant could flood messages or events. Now capped per minute/hour.
-- 4. Open sign-up: anyone with the URL could become a participant. Now an "invite" access mode can
--    require a code (operator_status.access_mode); "open" stays the default for the public app.
-- 5. Filter terms containing % or _ matched too much; they are escaped now.

-- ---------------------------------------------------------------- 1. private realtime channels

-- Supabase: https://supabase.com/docs/guides/realtime/authorization
-- Topics: live:<participant id>, mask:<participant id>. The participant and the operator may read
-- and write; nobody else can even join.
create policy "live and mask topics: own participant or operator" on realtime.messages
  for select to authenticated
  using (
    realtime.topic() in ('live:' || auth.uid()::text, 'mask:' || auth.uid()::text)
    or public.is_operator()
  );
create policy "live and mask topics: own participant or operator (send)" on realtime.messages
  for insert to authenticated
  with check (
    realtime.topic() in ('live:' || auth.uid()::text, 'mask:' || auth.uid()::text)
    or public.is_operator()
  );

-- ---------------------------------------------------------------- 2. push endpoint allow-list

alter table public.push_subscriptions
  add constraint push_endpoint_is_known_service check (
    endpoint ~ '^https://'
    and (
      endpoint ~ '^https://([a-z0-9-]+\.)*push\.apple\.com/'
      or endpoint ~ '^https://fcm\.googleapis\.com/'
      or endpoint ~ '^https://([a-z0-9-]+\.)*push\.services\.mozilla\.com/'
      or endpoint ~ '^https://([a-z0-9-]+\.)*notify\.windows\.com/'
      or endpoint ~ '^https://([a-z0-9-]+\.)*push\.samsung\.com/'  -- Samsung Internet
    )
    and char_length(endpoint) <= 2048
  );

-- ---------------------------------------------------------------- 3. rate limits

-- Participant messages: at most 20 per minute and 300 per hour. Nickii's own inserts are not limited.
create or replace function public.limit_participant_messages()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  per_minute int;
  per_hour int;
  now_ms bigint := public.server_time_ms();
begin
  if new.sender <> 'participant' then
    return new;
  end if;
  select count(*) into per_minute from public.messages
   where participant_id = new.participant_id and sender = 'participant' and t_ms > now_ms - 60000;
  if per_minute >= 20 then
    raise exception 'too many messages, wait a minute' using errcode = 'P0001';
  end if;
  select count(*) into per_hour from public.messages
   where participant_id = new.participant_id and sender = 'participant' and t_ms > now_ms - 3600000;
  if per_hour >= 300 then
    raise exception 'too many messages this hour' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger messages_rate_limit before insert on public.messages
  for each row execute function public.limit_participant_messages();

-- Participant events: at most 120 per minute (the app writes a handful per minute at most).
create or replace function public.limit_participant_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  per_minute int;
begin
  select count(*) into per_minute from public.participant_events
   where participant_id = new.participant_id and t_ms > public.server_time_ms() - 60000;
  if per_minute >= 120 then
    raise exception 'too many events' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger participant_events_rate_limit before insert on public.participant_events
  for each row execute function public.limit_participant_events();

-- Reports: at most 5 per hour per participant.
create or replace function public.limit_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  per_hour int;
begin
  select count(*) into per_hour from public.reports
   where participant_id = new.participant_id and created_at > now() - interval '1 hour';
  if per_hour >= 5 then
    raise exception 'too many reports' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger reports_rate_limit before insert on public.reports
  for each row execute function public.limit_reports();

-- ---------------------------------------------------------------- 4. invite mode

alter table public.operator_status
  add column access_mode text not null default 'open' check (access_mode in ('open', 'invite'));

create table public.invites (
  code text primary key check (code ~ '^[A-Za-z0-9]{6,32}$'),
  uses_left int not null default 1 check (uses_left >= 0),
  note text,
  created_at timestamptz not null default now()
);

alter table public.invites enable row level security;
grant select, insert, update, delete on public.invites to authenticated;
create policy "operator manages invites" on public.invites
  for all to authenticated using (public.is_operator()) with check (public.is_operator());

-- record_consent with an optional invite code. In 'invite' mode a new participant needs a code with
-- uses left; someone who already agreed (returning after an update) does not. Codes are compared
-- case-insensitively. Old 4-argument clients keep working in 'open' mode.
create or replace function public.record_consent(
  p_agreement_version text,
  p_platform text,
  p_age_confirmed boolean,
  p_archive_quotes_ok boolean,
  p_invite_code text default null
)
returns public.participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  row public.participants;
  mode text;
  already boolean;
  taken int;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if coalesce(p_age_confirmed, false) is not true then
    raise exception 'age confirmation required';
  end if;
  select access_mode into mode from public.operator_status where id = 1;
  select exists (select 1 from public.participants where id = auth.uid() and agreed_at is not null) into already;
  if mode = 'invite' and not already then
    update public.invites set uses_left = uses_left - 1
     where upper(code) = upper(coalesce(p_invite_code, '')) and uses_left > 0;
    get diagnostics taken = row_count;
    if taken = 0 then
      raise exception 'invite code required' using errcode = 'P0002';
    end if;
  end if;
  insert into public.participants (id, agreed_at, agreement_version, platform, age_confirmed_at, archive_quotes_ok)
  values (auth.uid(), now(), p_agreement_version, p_platform, now(), coalesce(p_archive_quotes_ok, false))
  on conflict (id) do update
    set agreed_at = now(),
        agreement_version = excluded.agreement_version,
        platform = excluded.platform,
        age_confirmed_at = now(),
        archive_quotes_ok = excluded.archive_quotes_ok
  returning * into row;
  insert into public.consent_log (participant_id, pseudonym, action, agreement_version, platform, age_confirmed, archive_quotes_ok)
  values (row.id, row.pseudonym, 'accepted', p_agreement_version, p_platform, true, row.archive_quotes_ok);
  return row;
end $$;

drop function if exists public.record_consent(text, text, boolean, boolean);
revoke execute on function public.record_consent(text, text, boolean, boolean, text) from public, anon;
grant execute on function public.record_consent(text, text, boolean, boolean, text) to authenticated;

-- The old accept_agreement() (pre-0004 clients) must honour invite mode too: it can no longer create
-- a new participant, only refresh an existing one.
create or replace function public.accept_agreement(p_agreement_version text, p_platform text)
returns public.participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  row public.participants;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  update public.participants
     set agreed_at = now(), agreement_version = p_agreement_version, platform = p_platform
   where id = auth.uid()
  returning * into row;
  if row.id is null then
    raise exception 'please update the app' using errcode = 'P0003';
  end if;
  return row;
end $$;

-- ---------------------------------------------------------------- 5. filter terms: escape wildcards

create or replace function public.flag_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sender = 'participant' and exists (
    select 1 from public.blocked_terms b
     where new.body ilike '%' || replace(replace(replace(b.term, '\', '\\'), '%', '\%'), '_', '\_') || '%'
  ) then
    new.flagged := true;
  else
    new.flagged := false;
  end if;
  return new;
end $$;
