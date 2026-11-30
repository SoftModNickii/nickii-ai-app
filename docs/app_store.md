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

## 4. Donations and the donor account (decided 28 Nov 2026: fiscal sponsor, nothing in the app)

Why not in the app: money given inside the app that is connected to the app or to "supporting the
artist" must go through in-app purchase (Guideline 3.1.1; Apple forum thread 791096 shows "Donate" /
"Support the developer" links being rejected). Apple keeps 15 %, and the revenue would be personal
income — which Nickii must not take while on a student visa (docs/legal.md §3.5). External payment
links on the US storefront exist since 2025 but Apple may charge for them and limit their prominence
(Dec 2025 appeals ruling); not a 5-year base.

What is done instead:
- A US fiscal sponsor (Fractured Atlas or NYFA) receives tax-deductible donations for the project on
  its own donation page. `schamborski.com/support` links there. The sponsored fund pays project costs.
- The app contains no payment and no payment link. The store listing says the app is free.
- Donor recognition (names on a credits wall, donor mark) lives on the website. A code from the
  sponsor's thank-you mail that unlocks recognition in the app is only built if Apple's rules allow it
  — a gift "connected to receiving digital content" falls under 3.1.1, so assume no until checked.
- Later in Germany: direct donations in Nickii's own name for EU donors; same rule, never inside the app.

## 5. Build plan (after the premiere session)

1. `packages/shared/src/platform.ts`: `nativePlatform` (install state, push, storage, badge) as
   described in decisions.md §"App store path".
2. Capacitor project in `apps/participant` (`npx cap add ios`), web assets bundled; `appId`
   `com.schamborski.nickiiai` (Nickii decides).
3. Swift plugin `NickiiNative`: dictation with on-device recognition.
4. Widget extension: Live Activity + home widget; APNs updates from `send_push`.
5. Offline holding line: bundle head + clips, cache chapters.
6. Demo mode for review (scripted replies, clearly a demo in the review notes only).
7. Info screen (docs/legal.md §2), store listing, screenshots. No IAP.
8. TestFlight with 10–20 participants from the performance, then submit. Plan 2–6 weeks for review
   rounds.

Yearly after launch: one maintenance window in February/March (Xcode, Capacitor, Node, dependencies),
one update submitted, Apple membership renewed. An app not updated for 3 years with few downloads can be
removed by Apple's "App Store Improvements".
