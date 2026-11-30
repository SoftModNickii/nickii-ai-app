# Security review (29 Nov 2026)

What was checked, what was found, what was fixed, and the few settings only Nickii can switch on
in the Supabase dashboard. Re-run this review before each live session and after every major change.

## Model

- Participants are anonymous Supabase Auth users. Everything they can do is decided by Postgres
  row-level security (RLS) and `security definer` functions with a fixed `search_path`; the app's
  public anon key gives no access on its own.
- Nickii is a row in `operators`; `is_operator()` gates every privileged action.
- The push function is the only server code; it refuses callers who are not operators.
- Secrets never enter the repo (`.env` ignored; `git grep` found no keys).

## Checked and fine

| Area | Result |
| --- | --- |
| RLS on every table | Yes; participants see only their own rows; operator-only writes for status, line, events, invites, terms, reports handling |
| SQL functions | All `security definer` with `set search_path = ''`; `execute` revoked from `anon`/`public` |
| XSS | DOM built with `h()` (text nodes, never HTML). The one `innerHTML` is a bundled static SVG |
| Message size | `char_length(body) between 1 and 4000` |
| Push function | Operator check via the caller's JWT before anything else |
| Dependencies | `npm audit --omit=dev`: 0 vulnerabilities in what ships; dev-only findings tracked below |
| Storage buckets | face data operator-only; `public_assets` read-only for the public |

## Found and fixed (migration 0006 + client changes)

| # | Problem | Fix |
| --- | --- | --- |
| 1 | **Realtime topics were public.** Any signed-in participant could join `live:<other id>` or `mask:<other id>`, watch another person's transmission, or inject WebRTC signalling | Private channels (`private: true`) + RLS on `realtime.messages`: own topic or operator only. Tested |
| 2 | **Push endpoint was any string** → the push function could be made to POST to arbitrary URLs (SSRF) | Check constraint: https and known push hosts only (Apple, Google, Mozilla, Microsoft, Samsung). Tested |
| 3 | **No rate limits** → one participant could flood messages, events or reports | Triggers: 20 messages/min, 300/hour, 120 events/min, 5 reports/hour. Tested |
| 4 | **Open sign-up** → anyone with the URL becomes a participant | `operator_status.access_mode` open/invite; `invites` table; `record_consent()` needs a valid code in invite mode; the console makes codes and copies invitation links; the app reads `?i=CODE` / `/i/CODE`. Old clients can no longer create accounts. Tested |
| 5 | Filter terms with `%`/`_` matched too much | Wildcards escaped |
| 6 | No Content-Security-Policy | Meta CSP in the participant app: scripts from self only, data only to Supabase and schamborski.com |

## Only Nickii can do (Supabase dashboard / accounts)

1. **Turn on Captcha for sign-ups** (Authentication → Attack Protection → Enable Captcha, Cloudflare
   Turnstile is free). Anonymous sign-ins without it can be scripted; Supabase's own docs recommend
   it. The client then needs the Turnstile site key (`VITE_TURNSTILE_SITE_KEY`) — tell Claude when
   it is on and the widget goes into the agreement screen.
   https://supabase.com/docs/guides/auth/auth-captcha
2. **Multi-factor authentication for the operator login** (Authentication → MFA). Her password is
   the keys to everything. Once TOTP is set up, say so and `is_operator()` gets an `aal2` check so a
   stolen password alone is useless.
3. **Rate limits** (Authentication → Rate Limits): keep the defaults (anonymous sign-ins per hour per IP).
4. **Leaked password protection** (Authentication → Password): on.
5. **Keep the service-role key off every laptop except where the push function is deployed**; it is
   never in `.env` of the apps.
6. Invite mode for sessions: Console → Access → "Switch to invite only", make codes, copy links.

## Known gaps, by choice

- The console app has no CSP yet (face capture loads MediaPipe WASM; needs `'wasm-unsafe-eval'`).
  Next pass.
- Dev-dependency audit findings (build tooling only, not shipped): run `npm audit` and update in the
  yearly maintenance window.
- Rate limits are per participant, not per IP; a flood of fresh anonymous accounts is what the
  Captcha (item 1) stops.
- WebRTC media itself is peer-to-peer and encrypted (DTLS-SRTP) by the browser; the TURN server only
  relays encrypted packets.

## How to re-run the review

- `npx vitest run supabase/tests` — the policies, limits and constraints are tested in PGlite.
- `git grep -nE "innerHTML|eval\(|new Function"` — must show only the SVG line.
- `git grep -nE "eyJ[A-Za-z0-9_-]{20,}|sb_secret"` — must show nothing.
- `npm audit --omit=dev` — 0.
- Supabase dashboard → Advisors → Security: should be empty for public schema.
