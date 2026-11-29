# App Store track: the public "frontier" app

Plan from 28 Nov 2026 (research summary in docs/costs.md). The performance itself runs as the
home-screen web app that exists today. The App Store app comes afterwards and is the public, lasting
entry point into the Nickii package (docs/package.md). Same code, wrapped with Capacitor, plus a small
native core so that Apple's review accepts it.

## 1. Why not just submit the web app

Apple rejects apps that are mostly a website: Guideline 4.2 (Minimum Functionality),
https://developer.apple.com/app-store/review/guidelines/#minimum-functionality. Documented cases in
Apple's own forum show that push notifications, location, share sheet or clipboard do not count on
their own (threads 812889, 82714, 113837). The core experience must live in the app and work offline.

## 2. What the native app adds (in order of weight for the review)

| Feature | Why it counts | How |
| --- | --- | --- |
| Offline holding line: the 3D head speaks pre-produced chapters with no network | Core function without a website; works in flight mode | Bundle head + clips in the app; Three.js already renders the head |
| Live Activity / Dynamic Island while Nickii is live; home-screen widget (LIVE / AWAY / LINE) | Only possible natively; visible on every screen | Swift widget extension (ActivityKit, WidgetKit), updated by APNs |
| Native dictation with on-device transcription | Real device integration; keeps "no audio leaves the phone" true by construction | Small Swift plugin: AVAudioRecorder + Speech framework with `requiresOnDeviceRecognition = true` |
| Native push (APNs) with time-sensitive interruption level | Needed, not sufficient | `@capacitor/push-notifications`; `send_push` gets an APNs sender (see decisions.md §"App store path") |
| Haptics, native share sheet, native tab bar feel | Supporting | Capacitor plugins |

Not used: CallKit for a fake incoming call (meant for real VoIP; misuse is a known rejection and ban
reason); silent background audio to keep the app awake (Guideline 2.5.4).

## 3. Review checklist

4.2 Minimum functionality
- [ ] Web code bundled in the app, no `server.url` pointing at a website (Capacitor docs call that
      "not intended for production")
- [ ] First screen looks native: no website header, no browser navigation
- [ ] Holding line with the 3D head works in flight mode
- [ ] At least two native-only features visible: Live Activity/widget, on-device dictation
- [ ] Demo mode for reviewers (they test at any hour; Nickii will not be live); review notes explain
      the work and the live times
- [ ] Screenshots show the native features, not the website

5.1 Privacy
- [ ] Privacy policy URL and support URL set (legal/privacy.html, legal/support.html)
- [ ] Purpose strings: `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`
- [ ] Consent screen before any data; consent logged (migration 0004)
- [ ] "Delete my data" in the app (5.1.1(v)); exists in the database, Info screen pending
- [ ] Privacy nutrition labels match the real data flow: User Content (texts) linked to a user ID
      (participant code); Identifiers (device token); no Audio Data, no tracking
- [ ] No third-party AI receives participant data

1.2 User-generated content
- [ ] Terms with zero-tolerance clause accepted before the first message (legal/terms.html)
- [ ] Server-side filter (`blocked_terms`), Report, Block, contact email in the app

Other
- [ ] 2.3: store description says plainly that a human performs as the AI
- [ ] 4.8: no third-party login, so no Sign in with Apple needed (anonymous accounts stay)
- [ ] Age rating questionnaire answered truthfully (contact with strangers, user-generated content → high rating); 18+ box in the app
- [ ] EU DSA trader status answered (docs/legal.md §3.8)
- [ ] Built with the current Xcode/SDK (since 28 Apr 2026: Xcode 26 / iOS 26 SDK; Apple raises this every spring)

## 4. Donations and the donor account

What Apple allows (checked 28 Nov 2026):
- Money given inside the app that is in any way connected to the app's content or to "supporting the
  developer/artist" must go through in-app purchase (Guideline 3.1.1). Apple explicitly allows IAP to
  "tip" the developer. Forum evidence: external "Donate" / "Support the developer" links are rejected
  (thread 791096); the person-to-person gift exception 3.2.1(vii) is not applied to the app's own maker.
- US storefront: external payment links are allowed since May 2025 (Epic ruling), but in December 2025
  an appeals court let Apple charge a commission on them and limit how prominent they are. Unstable,
  US-only, not a base for 5 years.
- Google Play: donations to the developer are also in-app billing; "support the developer" links out
  are treated the same way.

Design that works on both stores and on the web:

| Where | How | Fee | Status |
| --- | --- | --- | --- |
| iOS app | In-app purchases: consumable "tips" at 3 amounts (one-off) and one non-consumable "Donor" | Apple 15 % (Small Business Program, < $1M/yr) | Code later; switched off until docs/legal.md §3.5 and §3.6 are cleared |
| Donor account | The non-consumable purchase *is* the account: StoreKit restores it on all the person's devices via their Apple ID. No login, no password, nothing stored by us. Donor unlocks: name (chosen by them, optional) on the credits wall in the app, a donor mark in the holding line, first invitation to the next live session | – | Same |
| Website schamborski.com/support | Ko-fi, PayPal or Stripe Payment Link. No Apple cut. The app must not link to it as a way to pay | Provider fee ~3 % | Nickii sets up the account (needs her bank details) |
| Android / PWA | Web donations only | – | – |

Requirements before switching IAP on: Apple Paid Applications agreement, bank account and tax forms
in App Store Connect; the visa and tax questions in docs/legal.md. Website donors and app donors are
two separate lists; linking a web donation to in-app perks would make the web payment "connected to
digital content" and fall back under 3.1.1, so do not do that.

## 5. Build plan (after the performance)

1. `packages/shared/src/platform.ts`: `nativePlatform` (install state, push, storage, badge) as
   described in decisions.md §"App store path".
2. Capacitor project in `apps/participant` (`npx cap add ios`), web assets bundled; `appId`
   `com.schamborski.nickiiai` (Nickii decides).
3. Swift plugin `NickiiNative`: dictation with on-device recognition.
4. Widget extension: Live Activity + home widget; APNs updates from `send_push`.
5. Offline holding line: bundle head + clips, cache chapters.
6. Demo mode for review (scripted replies, clearly a demo in the review notes only).
7. Info screen (docs/legal.md §2), IAP (off), store listing, screenshots.
8. TestFlight with 10–20 participants from the performance, then submit. Plan 2–6 weeks for review
   rounds.

Yearly after launch: one maintenance window in February/March (Xcode, Capacitor, Node, dependencies),
one update submitted, Apple membership renewed. An app not updated for 3 years with few downloads can be
removed by Apple's "App Store Improvements".
