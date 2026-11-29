-- Console inbox shows blocked participants and messages caught by the word filter (migration 0004).

create or replace view public.inbox with (security_invoker = true) as
select p.id as participant_id,
       p.pseudonym,
       last_in.t_ms as last_in_t_ms,
       last_in.body as last_in_body,
       last_out.t_ms as last_out_t_ms,
       (select min(m.t_ms) from public.messages m
         where m.participant_id = p.id and m.sender = 'participant'
           and m.t_ms > coalesce(last_out.t_ms, 0)) as waiting_since_t_ms,
       p.blocked_at,
       exists (select 1 from public.messages m
                where m.participant_id = p.id and m.flagged
                  and m.t_ms > coalesce(last_out.t_ms, 0)) as has_flagged
  from public.participants p
  left join lateral (
    select t_ms, body from public.messages
     where participant_id = p.id and sender = 'participant' order by t_ms desc limit 1
  ) last_in on true
  left join lateral (
    select t_ms from public.messages
     where participant_id = p.id and sender = 'nickii' order by t_ms desc limit 1
  ) last_out on true;

-- Block/unblock are operator events too (they matter for the dataset's timeline).
alter table public.operator_events drop constraint if exists operator_events_name_check;
alter table public.operator_events add constraint operator_events_name_check check (name in (
  'state_live', 'state_away', 'thread_opened', 'thread_closed',
  'compose_start', 'compose_pause', 'compose_delete', 'compose_send',
  'push_sent', 'push_broadcast', 'line_invite', 'transmission_start', 'transmission_end',
  'loop_started', 'mask_clip', 'face_capture_heartbeat', 'block', 'unblock'
));
