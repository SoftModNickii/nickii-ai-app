# Nickii AI — the whole plan (performance → App Store → 5 years)

Master document, 28 Nov 2026. The app is permanent (2027–2032 at least); Nickii AI live sessions of up to 7 days happen periodically. Everything else in `docs/` is detail; this is the order of events,
who does what, and the decisions already taken. Claude (the coding agent) does the building and the
writing; Nickii does the things only she can do: sign up, pay, decide, send mails, perform.
Budget cap: USD 1,500 over 5 years (docs/costs.md).

## Decisions taken

| # | Decision | Why |
| --- | --- | --- |
| 1 | The 7-day performance runs on the home-screen web app that exists today, not on the App Store | No store review on the critical path; Web Push works on iOS 16.4+ |
| 2 | After the performance, the same app goes to the Apple App Store as the public "frontier" (Capacitor + small native core) | Lasting public entry point; docs/app_store.md |
| 3 | Android: web app only; Google Play optional later | Play's 12-tester/14-day rule and yearly API work are not worth it yet |
| 4 | No payments inside the app at all | Removes Apple's 3.1.1/4.2 payment problems, bank/tax forms and the Paid Apps agreement |
| 5 | Donations through a **fiscal sponsor** (US 501(c)(3)) on a website page; the sponsored fund pays project costs | Nickii is on a student visa: she must not receive income from the project; donors get a tax deduction; docs/legal.md §3.5 |
| 6 | Donor recognition (credits wall, donor mark in the holding line) lives on the website; in the app only if Apple's rules allow a code that unlocks recognition — checked at build time, not assumed | Apple treats gifts tied to digital content as in-app purchase |
| 7 | Nothing booked in anyone else's name | Misrepresentation; risk for both people at visa renewal |
| 8 | Consent, deletion, blocking, reports and a word filter are in the database (migration 0004); legal pages are part of the app | docs/legal.md §1 |
| 9 | Hosting: Supabase Free between performances, Pro only in performance months; static files on GitHub Pages/Netlify; a small fixed-price server by the hour for the TURN relay during live weeks | docs/costs.md; no usage-based media clouds |
| 10 | One maintenance window every February/March, one app update per year, Apple membership renewed by hand | Apple's spring SDK rule; "App Store Improvements" removes stale apps |
| 11 | One app, many rooms: AI, Works, News, Archive, Calendar, Info; rooms and content are switched from the console, new kinds of rooms ship as modules with a store update | docs/modules.md; lets Nickii add things for years without a rebuild |

## Phase 0 — Now (Dec 2026)

Nickii
- [ ] Send mail 1 (SAIC International Affairs, intaff@saic.edu) — draft is in the SAIC Gmail drafts (28 Nov)
- [ ] Fiscal sponsor application (needs her own account; text in docs/emails.md mail 2)
- [ ] LCA online application (mail 3 text) — docs/emails.md
- [ ] Mail 4: immigration attorney, paid consultation — draft without recipient is in the SAIC Gmail drafts; pick the attorney from International Affairs' referral list (asked for in mail 1) or ailalawyer.com
- [ ] If LCA cannot take it within ~3 weeks: mail 5, paid privacy lawyer
- [ ] Supabase dashboard → Organization → Legal documents → accept the DPA; note the date in docs/legal.md
- [ ] Supabase dashboard: Captcha on, MFA for her login, leaked-password protection (docs/security.md "Only Nickii can do")
- [ ] Merge PR #8; run migrations 0004, 0005 and 0006 on the live project (docs/setup.md step 3)
- [ ] Decide the performance dates (everything below is dated from them)

Claude
- [x] Migration 0004, consent screen, legal pages, dataset export honours deletions (PR #8)
- [x] Info screen in the participant app (small "i" top right; Nickii may move it)
- [x] Console: flagged messages, open reports, block/unblock, filter-terms editor (migration 0005)
- [ ] Weekly keep-awake ping for the free Supabase project (GitHub Actions cron) — after checking Supabase's current pause rule

## Phase 0b — Rooms foundation (Dec 2026–Jan 2027)

Claude
- [ ] Migration 0006 (`modules`, `posts`, `events`, `archive_items`), module registry, room switcher around the AI room
- [ ] News room + console editor + news push switch + agreement line (bumps `AGREEMENT_VERSION`)
- [ ] Works room from `schamborski.com/works.json` (small change in the website repo)
- [ ] Calendar room with .ics; "next session" date in the AI room

Nickii
- [ ] Decide the room names and order, and how the two bars look (room row + AI's own Chat · Line · Live)
- [ ] First three posts and the works list text (she writes; Claude only formats)

## Phase 1 — Performance app finished (Jan–Mar 2027)

Claude
- [ ] LIVE mode (one-to-one WebRTC Mac → phone) with the TURN relay; load test
- [ ] Holding-line chapters from Nickii's script and recordings; loops while away
- [ ] Runbook complete: what fails, how she notices, how she recovers
- [ ] Rehearsal build; TestFlight is not needed for the web app

Nickii
- [ ] Head scan → 3D dots (docs/head_scan.md); holding-line script and voice recordings
- [ ] Decide: is her face video recorded, or only the numbers (docs/dataset.md)
- [ ] 10–20 friends test on iPhone and Android, two weeks before
- [ ] Supabase Pro for the performance month (USD 25); TURN server by the hour (≈ EUR 6)
- [ ] Invitations: QR codes with individual links (docs/package.md)

## Phase 2 — Each live session (up to 7 days; the first one is the premiere)

- Nickii performs. Claude is on call for the runbook.
- Reports answered within 24 h (promised in legal/terms.html). Block from the console.
- Daily: dump tables (dataset/export_scripts/dump_tables.sh) as a backup.

## Phase 3 — After each session (within 30 days)

Nickii / Claude
- [ ] Delete presence rows; push addresses stay for the next session (docs/runbook.md "After each live session")
- [ ] Export the dataset; two copies (20 TB drive + Google Drive); third copy only if she wants Backblaze
- [ ] Downgrade Supabase to Free (keep-awake ping on) or keep Pro if a session is less than two months away; delete the TURN server
- [ ] Archive page on schamborski.com with excerpts and quotes only from participants who ticked the box

## Phase 4 — App Store app (≈ 2–3 months after the premiere)

The store app's resting state is the between-sessions state: holding line, archive, "next session" — which is also what App Review sees.

Nickii
- [ ] Apple Developer Program, individual, USD 99/year (sign up only when the build is ready; the year starts at purchase)
- [ ] Xcode signing on the Mac Mini (Claude can be linked to the Mac for the build steps)
- [ ] Store listing texts in her words from Claude's structure; honest description that a human performs
- [ ] EU DSA trader question: "not a trader" (free, non-commercial; no payments in the app)

Claude
- [ ] Capacitor iOS project, web code bundled; native plugin for on-device dictation; widget + Live Activity; APNs sender in `send_push`; offline holding line; demo mode for reviewers (docs/app_store.md §5)
- [ ] Review checklist walked through (docs/app_store.md §3); screenshots generated
- [ ] TestFlight with 10–20 participants, then submission; 2–6 weeks for review rounds
- [ ] Website: Smart App Banner, Universal Links file, "Get the app" on the work page (docs/package.md)

## Phase 5 — Years 2028–2032: the app runs; sessions recur

Each session repeats Phases 1 (rehearsal), 2 and 3. Between sessions the app must never look dead: the head speaks, the archive grows, the "next session" date is set in the console. Participants consent once; a new `AGREEMENT_VERSION` asks again only when the texts change.

Every February/March (15–30 h): Xcode/SDK update, Capacitor and dependency updates, rebuild, test on a
real iPhone, submit one update, renew Apple membership, check that the free Supabase project is awake
and the legal pages still load. Keep a buildable archive (xcarchive, exact Xcode version, `npm pack`
tarball) after each release. End of 2031: decide whether to continue, hand the app to an institution,
or let the store app go while the web version stays on schamborski.com.

## Money (fiscal-sponsor model)

```
donor ──► sponsor's donation page (schamborski.com/support links there) ──► sponsored fund (501(c)(3))
                                                                                   │
                                                   pays: Apple USD 99/yr, Supabase Pro months,
                                                         TURN server, lawyer hour, archive storage
                                                                                   │
                                                          Nickii receives no money personally
```
- Sponsors: Fractured Atlas (8 % of donations, membership required, credit-card processing included)
  or NYFA (USD 100 once + USD 65/year, needs a US taxpayer ID). Nickii picks one.
- The app never shows a payment or a payment link. The website shows the sponsor's page.
- If the sponsor confirms that its thank-you code may unlock recognition inside the app, Claude builds
  the donor wall in the app; otherwise it stays on the website.
- Once Nickii lives in Germany, she can add direct donations in her own name (Ko-fi/PayPal) for
  EU donors; the sponsor stays for US donors. Income then is taxable German artistic income.

## Professionals (paid if needed; outside the USD 1,500 tech budget)

| Who | For what | Expected cost | When |
| --- | --- | --- | --- |
| Immigration attorney (AILA search or SAIC referral) | Confirm the sponsor model is fine with her visa; what else is allowed | USD 150–400 flat consultation (estimate) | Phase 0, before the sponsor application |
| Lawyers for the Creative Arts | Review privacy policy, rules, consent screen (BIPA, GDPR, liability, licence) | USD 25 application; free if eligible, else referral | Phase 0 |
| Paid privacy lawyer (fallback) | Same review | USD 300–1,000 for 1–2 hours (estimate) | Only if LCA cannot |
| Fiscal sponsor's staff | Charitable compliance, donor receipts, fund releases | included in the 8 % / annual fee | Ongoing |
| German lawyer or Künstlerberatung (later) | Impressum, GDPR when she is the controller in Germany, direct donations | EUR 100–300 (estimate) | When she moves |
| Tax: none now | No personal income in the sponsor model | – | Later in Germany |

Claude prepares the documents and questions for each; Nickii books and pays.

## What is still open for Nickii

Performance dates · disclosure timing · holding-line script · face video yes/no · sponsor choice ·
Info-screen placement · donor perks · Apple account timing.
