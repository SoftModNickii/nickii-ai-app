# Costs over 5 years (2027–2032), budget cap USD 1,500

From a research pass on 28 Nov 2026 (prices as of Oct/Nov 2026; they change — Hetzner raised prices
twice in 2026). The app is permanent; live sessions of up to 7 days recur. LIVE is one-to-one WebRTC from the Mac to one phone, not a
stream to 200 viewers, so no media server is needed. Rule from CLAUDE.md: no pay-per-use service that
can charge a card silently; ask Nickii before any paid service.

## Fixed facts

| Item | Price | Note |
| --- | --- | --- |
| Apple Developer Program | USD 99 / year | Required for the App Store; app disappears when the membership lapses. Fee waiver only for organizations, not individuals |
| Google Play developer account | USD 25 once | New personal accounts: closed test with 12 testers for 14 days before production |
| Supabase Free | 0 | Project pauses after 7 days without activity (restore by hand); fine between performances if a weekly ping keeps it awake (GitHub Actions cron hitting `server_time_ms()`) — **unverified that a ping counts as activity; check Supabase's current rule** |
| Supabase Pro | USD 25 / month | Only in session months: no pausing, daily backups, higher limits. Budget assumes ~1 session/year → 1 Pro month/year ≈ USD 125 over 5 years |
| Hosting of static files | 0 | GitHub Pages / Netlify free tier (Netlify: 100 GB bandwidth/month on free; the app is small) |
| Web Push, APNs | 0 | Direct, no service in between |
| TURN relay for LIVE (needed for ~1 in 10 mobile networks) | ~EUR 6 for the performance weeks | Coturn on a small Hetzner Cloud server by the hour (CX23 ≈ EUR 5.49/month net); delete it afterwards. Alternative: Cloudflare TURN free tier (1,000 GB/month) — usage-based beyond that, so prefer the fixed-price server |
| Domain | 0 extra | Subdomain of schamborski.com |
| Archive of the dataset (0.2–0.4 TB if her face video is recorded) | 0 | Her 20 TB drive + Google Drive copy. Backblaze B2 would be ≈ USD 2.80/month for 0.4 TB if she wants a third copy (usage-based: set the cap in the console) |

## Scenario A — minimum (≈ USD 650)

| Item | 5 years |
| --- | --- |
| Apple 5 × 99 | 495 |
| Supabase Pro, 1 month per session, ~5 sessions | 125 |
| TURN server by the hour, 2 weeks | ~10 |
| Buffer (price rises, test devices) | 120 |
| **Total** | **≈ 750** |

Weak point: between performances the backend sits on a free tier that can pause; the app's offline
holding line still works, chat does not until the project is resumed.

## Scenario B — robust (≈ USD 1,350)

| Item | 5 years |
| --- | --- |
| Apple 5 × 99 | 495 |
| Google Play | 25 |
| Supabase Pro, 2 months per session, ~5 sessions | 250 |
| Small Hetzner server kept all year for TURN + a status page (≈ EUR 7/month gross) | ~500 |
| Backblaze B2 third copy of the dataset | ~170 |
| Buffer | 85 |
| **Total** | **≈ 1,525** — over the cap; drop Backblaze (archive on the 20 TB drive + Google Drive) → ≈ 1,355 |

A sixth Apple year (store presence through the end of 2032) adds USD 99 to either scenario.

## Services that can charge silently, and how to cap them

- Usage-based: Cloudflare Realtime/TURN beyond free tier, Backblaze B2, Netlify beyond free bandwidth
  (only with a card on file), Supabase Pro overages (set the spend cap: Project → Billing → Spend cap ON).
- Hard-capped or fixed: Apple, Google Play, Hetzner (monthly cap per server), Supabase Free (pauses
  instead of billing), Expo/EAS free (no overage possible) if ever used.
- Practice: pay everything with one virtual card with a low limit; calendar reminder 30 days before
  each Apple renewal; never store a card at a usage-based provider without a cap.

## Yearly maintenance (estimate, not a promise)

15–30 hours in a normal year (Xcode/SDK update in spring, Capacitor and dependency updates, one app
update, store texts), 30–50 in a year with a major break. With a coding agent, nearer the low end;
device testing and App Review correspondence stay manual.
