# Nickii AI

App for Nickii Schamborski's 7-day durational performance "Nickii AI".

- `CLAUDE.md` — project instructions (read first)
- `docs/handoff.md` — where the work stands
- `docs/setup.md` — from an empty Supabase project to the app on a phone
- `docs/architecture.md` — how the pieces fit
- `docs/runbook.md` — what can fail during the 7 days and how to recover
- `docs/decisions.md` — what was decided and why; open decisions; App Store path
- `docs/build_brief.md` — what to build, in order
- `docs/dataset.md` — how the 7 days are recorded as a dataset
- `docs/head_scan.md` — scan your head on iPhone/iPad and make it the 3D dots
- `docs/plan.md` — the whole plan: phases, who does what, decisions taken
- `docs/emails.md` — the mails Nickii sends in Phase 0
- `docs/security.md` — security review: what is checked, what was fixed, the dashboard switches only Nickii can set
- `docs/modules.md` — one app, many rooms: portfolio, newsletter, archive, calendar; how features are added
- `docs/legal.md` — consent, deletion, reports, blocking; what Nickii and a lawyer still check
- `docs/app_store.md` — the App Store app after the performance: native features for review, donations
- `docs/package.md` — how app, website, archive and social media link together
- `docs/costs.md` — 5-year costs, two scenarios, services that can charge silently

| Folder | What |
| --- | --- |
| `apps/participant` | Home-screen web app for participants |
| `apps/console` | Nickii's control room (Mac + phone) |
| `apps/face-capture` | Webcam face tracking and recording (Mac, Chrome) |
| `packages/shared` | Shared code; `platform.ts` holds everything device-specific |
| `supabase/` | Database schema and the push function |
| `apps/participant/public/legal/` | Privacy policy, rules, support (EN/DE), served at `/legal/` |
| `dataset/` | Export tools |

## Run locally
```
npm install
npm run demo:participant   # design preview, no server, nothing answers
npm run dev:participant    # needs .env (docs/setup.md)
npm run dev:console
npm run dev:face
npm run check              # typecheck, all tests, build
```
