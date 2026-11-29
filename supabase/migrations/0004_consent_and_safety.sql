-- Consent record, deletion, blocking, reports and a word filter.
--
-- Why (docs/legal.md):
-- - GDPR Art. 7 and Illinois BIPA want a provable record of what each person agreed to and when.
--   accept_agreement() only kept the latest time; consent_log keeps every acceptance and withdrawal.
-- - GDPR Art. 17: a participant can delete their own data from inside the app (delete_my_data()).
--   App Store Guideline 5.1.1(v) asks for the same for apps with accounts.
-- - App Store Guideline 1.2 (user-generated content): a filter, a way to report, a way to block,
--   and published contact details. Messages here go only to Nickii, but the same mechanisms exist:
--   blocked_terms + messages.flagged (filter), reports (report), block_participant (block).

-- ---------------------------------------------------------------- consent

alter table public.participants
  add column if not exists age_confirmed_at timestamptz,           -- "I am 18 or older"
  add column if not exists archive_quotes_ok boolean not null default false, -- optional: quotes in the public archive
  add column if not exists blocked_at timestamptz,
  add column if not exists blocked_reason text;

-- Every consent action, never updated or deleted. Pseudonym is copied so the proof survives deletion
-- of the participant (the proof holds no name, email or device address).
create table public.consent_log (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid,                       -- null after the participant deleted their data
  pseudonym text not null,
  action text not null check (action in ('accepted', 'archive_quotes_on', 'archive_quotes_off', 'deleted')),
  agreement_version text,
  platform text,
  age_confirmed boolean,
  archive_quotes_ok boolean,
  at timestamptz not null default now()
);

create index consent_log_participant on public.consent_log (participant_id);

-- The agreement screen calls this (replaces accept_agreement for new clients; the old function stays
-- so an older installed app keeps working). Refuses without the 18+ confirmation.
create or replace function public.record_consent(
  p_agreement_version text,
  p_platform text,
  p_age_confirmed boolean,
  p_archive_quotes_ok boolean
)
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
  if coalesce(p_age_confirmed, false) is not true then
    raise exception 'age confirmation required';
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

revoke execute on function public.record_consent(text, text, boolean, boolean) from public, anon;
grant execute on function public.record_consent(text, text, boolean, boolean) to authenticated;

-- The optional archive consent can be switched at any time from the app's settings.
create or replace function public.set_archive_quotes(p_ok boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  row public.participants;
begin
  update public.participants set archive_quotes_ok = coalesce(p_ok, false)
   where id = auth.uid() and agreed_at is not null
  returning * into row;
  if row.id is null then
    raise exception 'not a participant';
  end if;
  insert into public.consent_log (participant_id, pseudonym, action, archive_quotes_ok)
  values (row.id, row.pseudonym, case when row.archive_quotes_ok then 'archive_quotes_on' else 'archive_quotes_off' end, row.archive_quotes_ok);
end $$;

revoke execute on function public.set_archive_quotes(boolean) from public, anon;
grant execute on function public.set_archive_quotes(boolean) to authenticated;

-- ---------------------------------------------------------------- deletion

-- Pseudonyms whose data must also be dropped from any dataset copy made before the deletion
-- (dataset/export_dataset.py reads this; docs/dataset.md).
create table public.deletion_log (
  pseudonym text primary key,
  deleted_at timestamptz not null default now()
);

-- "Delete my data" in the app. Removes the account and, by cascade, messages, events, line entries,
-- push subscriptions and presence. The consent_log row stays (without the account id) as proof of
-- the consent and of the deletion. Deleting auth.users cascades into public.participants
-- (verified in the PGlite test; confirm once on the real project, docs/setup.md).
create or replace function public.delete_my_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  pseud text;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select pseudonym into pseud from public.participants where id = me;
  if pseud is not null then
    insert into public.deletion_log (pseudonym) values (pseud) on conflict (pseudonym) do nothing;
    insert into public.consent_log (participant_id, pseudonym, action) values (null, pseud, 'deleted');
    update public.consent_log set participant_id = null where participant_id = me;
  end if;
  delete from public.participants where id = me;
  delete from auth.users where id = me;
end $$;

revoke execute on function public.delete_my_data() from public, anon;
grant execute on function public.delete_my_data() to authenticated;

-- ---------------------------------------------------------------- blocking

-- Nickii blocks a participant (console). A blocked participant can still open the app and read,
-- but cannot write, join the line or report; is_participant() returns false for them.
create or replace function public.block_participant(p_participant uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'operators only';
  end if;
  update public.participants set blocked_at = now(), blocked_reason = p_reason where id = p_participant;
  delete from public.line_entries where participant_id = p_participant and status in ('invited', 'waiting');
end $$;

create or replace function public.unblock_participant(p_participant uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_operator() then
    raise exception 'operators only';
  end if;
  update public.participants set blocked_at = null, blocked_reason = null where id = p_participant;
end $$;

revoke execute on function public.block_participant(uuid, text), public.unblock_participant(uuid) from public, anon;
grant execute on function public.block_participant(uuid, text), public.unblock_participant(uuid) to authenticated;

create or replace function public.is_participant()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.participants
     where id = auth.uid() and agreed_at is not null and blocked_at is null
  )
$$;

-- ---------------------------------------------------------------- reports

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.participants (id) on delete cascade,
  message_id uuid references public.messages (id) on delete set null,
  reason text not null check (char_length(reason) between 1 and 2000),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_note text
);

create index reports_open on public.reports (created_at) where handled_at is null;

alter table public.reports enable row level security;
grant select, insert on public.reports to authenticated;
grant update on public.reports to authenticated;

create policy "participant files own report" on public.reports
  for insert to authenticated
  with check (participant_id = auth.uid() and public.is_participant());
create policy "participant sees own reports; operator sees all" on public.reports
  for select to authenticated using (participant_id = auth.uid() or public.is_operator());
create policy "operator handles reports" on public.reports
  for update to authenticated using (public.is_operator()) with check (public.is_operator());

-- ---------------------------------------------------------------- word filter

-- Terms Nickii maintains in the console. A participant message that contains one is stored but
-- flagged, so it stands out in the inbox and can be reviewed before she answers. Nothing is
-- refused silently: refusing would tell the sender what the filter looks for.
create table public.blocked_terms (
  term text primary key check (char_length(term) between 2 and 100),
  added_at timestamptz not null default now()
);

alter table public.blocked_terms enable row level security;
grant select, insert, delete on public.blocked_terms to authenticated;
create policy "operator manages blocked terms" on public.blocked_terms
  for all to authenticated using (public.is_operator()) with check (public.is_operator());

alter table public.messages add column if not exists flagged boolean not null default false;

create or replace function public.flag_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sender = 'participant' and exists (
    select 1 from public.blocked_terms b where new.body ilike '%' || b.term || '%'
  ) then
    new.flagged := true;
  else
    new.flagged := false;
  end if;
  return new;
end $$;

create trigger messages_flag before insert on public.messages
  for each row execute function public.flag_message();

-- Operator-only views of the proof tables.
alter table public.consent_log enable row level security;
alter table public.deletion_log enable row level security;
grant select on public.consent_log, public.deletion_log to authenticated;
create policy "operator reads consent log" on public.consent_log
  for select to authenticated using (public.is_operator());
create policy "operator reads deletion log" on public.deletion_log
  for select to authenticated using (public.is_operator());
