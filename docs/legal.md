# Legal: what is built, what Nickii must do, what a lawyer should check

Plain summary of the legal side of Nickii AI, written by Claude (not a lawyer) on 28 Nov 2026 from the
sources linked below. Items marked **[Nickii]** need her action; **[lawyer]** should get a short
professional check (SAIC's legal resources, an artists' legal clinic such as Lawyers for the Creative
Arts in Chicago, or a Künstlerberatung in Germany; usually free or cheap).

## 1. What the code now does (migration 0004, agreement screen, legal pages)

| Requirement | Source | Where it is |
| --- | --- | --- |
| Provable consent: what was agreed, which version, when | GDPR Art. 7(1); BIPA 740 ILCS 14/15(b) wants written consent (electronic signature allowed since the 2024 amendment, Public Act 103-0769) | `consent_log` table; `record_consent()`; `AGREEMENT_VERSION` in `agreement.ts` |
| Consent is specific and separate per purpose | GDPR Art. 7(2), Recital 32 | Three boxes on the agreement screen: take part (required), 18+ (required), archive quotes (optional) |
| Withdraw the optional consent at any time | GDPR Art. 7(3) | `set_archive_quotes()` |
| Right to erasure, self-service | GDPR Art. 17; App Store Guideline 5.1.1(v) (in-app account deletion) | `delete_my_data()`: deletes the auth user, cascades to everything; `deletion_log` keeps the pseudonym so a re-export never resurrects the data |
| Written, public retention and destruction policy | BIPA 740 ILCS 14/15(a) (even though no participant biometrics are collected, the policy says so and gives the schedule) | `legal/privacy.html` §5 and §9 |
| Privacy policy URL, support URL | App Store Connect requires both | `legal/privacy.html`, `legal/support.html` (served next to the app) |
| User-generated content: filter, report, block, contact | App Store Guideline 1.2 | `blocked_terms` + `messages.flagged`; `reports` table; `block_participant()`; contact on every legal page |
| Adults only | Consent to recording and unfiltered contact with a stranger | 18+ box, refused by the database without it; stated in terms §2 |
| Honest description of the method | GDPR Art. 13 (who processes and why); App Store Guideline 2.3 | Privacy policy says the artist answers; store listing will say so too (docs/app_store.md) |

Links: https://gdpr-info.eu/art-7-gdpr/ · https://gdpr-info.eu/art-13-gdpr/ · https://gdpr-info.eu/art-17-gdpr/ ·
https://www.ilga.gov/legislation/ilcs/ilcs3.asp?ActID=3004 (BIPA) · https://developer.apple.com/app-store/review/guidelines/

## 2. Still to do in the app (small)

- **Info screen** in the participant app: show the participant code, the archive toggle, "Delete my
  data", "Report", links to the three legal pages. The backend methods exist (`setArchiveQuotes`,
  `deleteMyData`, `report`); the screen does not yet. Nickii decides where it sits in the design.
- **Console**: show `flagged` messages differently, list open `reports`, block/unblock buttons,
  edit `blocked_terms`. The database side is done and tested.
- **Push subscriptions and presence must be deleted within 30 days after the performance** (the policy
  promises it). One SQL statement; add it to docs/runbook.md "after the performance".

## 3. Nickii's own decisions and actions

1. **[Nickii] Disclosure.** The privacy policy and the rules state that a human answers. GDPR
   transparency (Art. 13) and App Store 2.3 push this way; the participant UI can still keep the
   illusion. If she wants the legal pages to say less, **[lawyer]** first.
2. **[Nickii] Postal address.** A German Impressum (§ 5 DDG, formerly TMG) and GDPR Art. 13(1)(a)
   expect a postal address for the controller. The pages currently say "on request by email", which is
   common for private individuals but not bulletproof. Options: a studio or c/o address, or a
   Postfach. **[lawyer]** if she moves the project to Germany.
3. **[Nickii] Supabase data processing agreement.** Supabase's DPA is accepted in the dashboard
   (Organization → Legal documents). Confirm it is signed for the project and note the date here.
   https://supabase.com/legal/dpa
4. **[Nickii] Retention of her own face data and video.** Her own biometric-like data (blendshapes,
   head pose, optional video) is her decision. Write one sentence in docs/dataset.md on what is kept and
   who may use it later (e.g. model training), so future collaborators have her written permission.
5. **[Nickii] Visa.** Taking money for the project personally can count as unauthorized income on a
   student visa. Decided: donations go to a fiscal sponsor (501(c)(3)) and pay only project costs; no
   payment code in the app at all. Mail 1 in docs/emails.md asks SAIC International Affairs to confirm
   this setup. Nothing is booked in another person's name (misrepresentation).
6. **[Nickii] Tax.** With the sponsor model there is no personal income now. Later in Germany, direct
   donations are taxable artistic income (Finanzamt, Künstlersozialkasse); keep the statements.
7. **[lawyer] Quick review** of `legal/privacy.html`, `legal/terms.html` and the agreement text,
   especially: liability wording (terms §8), the licence to the participants' texts (§6), and the
   BIPA statement (§9). About an hour of a lawyer's time.
8. **[Nickii] EU Digital Services Act trader status.** App Store Connect asks whether she is a
   "trader" for the EU storefront. A free, non-commercial art app by an individual is plausibly
   "not a trader"; once the app takes donations it may become one (name and address then shown on
   the store page). Decide when creating the listing; **[lawyer]** if unsure.
   https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements

## 4. What is deliberately not collected (keep it that way)

- No participant audio, camera, location, contacts, name, email, phone, advertising ID, analytics SDK.
- No biometric identifiers of participants (BIPA, GDPR Art. 9). The "typed/dictated" guess is from
  keyboard events only.
- No third-party AI receives participant texts (App Store 5.1.2(i), updated 13 Nov 2025, requires
  explicit permission before sharing personal data with third-party AI). If Nickii ever adds AI assist
  for drafting, run it locally (Mac Mini) or ask participants first and change `AGREEMENT_VERSION`.

## 5. If something goes wrong during the performance

- Harassment: block in the console (`block_participant`), keep the thread, note the time in the runbook log.
- A participant reports a problem: answer within 24 hours (promised in terms §5 and support page).
- Deletion request by email with a code: run `delete` for that participant from the console or SQL
  (`delete from auth.users where id = ...` cascades), add the pseudonym to `deletion_log`.
- Data breach (e.g. leaked service key): rotate keys in Supabase; GDPR Art. 33 gives 72 hours to
  notify a supervisory authority if people's rights are at risk. Because no names are stored, risk is
  low but the texts are personal data.
