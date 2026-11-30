// Participant agreement (consent screen). The legal background and what each line is for is in
// docs/legal.md; the long versions are the pages in apps/participant/public/legal/.
// Change AGREEMENT_VERSION whenever any word here changes: the version each participant agreed to
// is stored with their consent record (migration 0004, consent_log).

import type { Lang } from './copy';

export const AGREEMENT_VERSION = '2026-11-28';

export const CONTACT_EMAIL = 'studio@schamborski.com';

export interface AgreementText {
  title: string;
  paragraphs: string[];
  /** Required: take part, texts are recorded. */
  agreeLabel: string;
  /** Required: 18 or older. */
  ageLabel: string;
  /** Optional: short quotes may appear in the public archive. */
  archiveLabel: string;
  privacyLink: string;
  termsLink: string;
  inviteLabel: string;
  inviteRequired: string;
  failed: string;
}

export const AGREEMENT: Record<Lang, AgreementText> = {
  en: {
    title: 'Before you start',
    paragraphs: [
      'Nickii AI is an artwork by Nickii Schamborski. The app stays on your phone; Nickii is live in sessions of up to 7 days, and the app tells you when.',
      'What you write here is recorded for an artistic dataset. It is stored under a random code, never with your name, email, phone number or address. We never ask for any of those.',
      'Only text is sent. If you dictate, your phone turns your voice into text; no audio is uploaded or stored.',
      'The texts stay in the dataset under that code. Your notification address is kept only while the app is installed and is deleted after 12 months without a visit.',
      'You can delete everything you wrote at any time: in the app under Info, or by writing to ' + CONTACT_EMAIL + '.',
      'Nickii AI sends you notifications. Remove the app from your home screen to stop.',
    ],
    agreeLabel: 'I take part and agree that my texts are recorded as described.',
    ageLabel: 'I am 18 or older.',
    archiveLabel: 'Short quotes from my texts may appear in the public archive of the work (optional, can be switched off later).',
    privacyLink: 'Privacy policy',
    termsLink: 'Rules',
    inviteLabel: 'Invitation code (if you have one)',
    inviteRequired: 'This needs an invitation code. Check the link or message you were given.',
    failed: 'That did not work. Please try again.',
  },
  de: {
    title: 'Bevor du beginnst',
    paragraphs: [
      'Nickii AI ist ein Kunstwerk von Nickii Schamborski. Die App bleibt auf deinem Handy; Nickii ist in Sessions von bis zu 7 Tagen live, und die App sagt dir, wann.',
      'Was du hier schreibst, wird für einen künstlerischen Datensatz aufgezeichnet. Es wird unter einem zufälligen Code gespeichert, nie mit deinem Namen, deiner E-Mail, Telefonnummer oder Adresse. Danach fragen wir nie.',
      'Es wird nur Text gesendet. Wenn du diktierst, macht dein Handy aus deiner Stimme Text; es wird kein Ton hochgeladen oder gespeichert.',
      'Die Texte bleiben unter diesem Code im Datensatz. Deine Mitteilungsadresse wird nur behalten, solange die App installiert ist, und nach 12 Monaten ohne Besuch gelöscht.',
      'Du kannst alles, was du geschrieben hast, jederzeit löschen: in der App unter Info oder per E-Mail an ' + CONTACT_EMAIL + '.',
      'Nickii AI schickt dir Mitteilungen. Entferne die App vom Home-Bildschirm, um aufzuhören.',
    ],
    agreeLabel: 'Ich nehme teil und bin einverstanden, dass meine Texte wie beschrieben aufgezeichnet werden.',
    ageLabel: 'Ich bin 18 Jahre oder älter.',
    archiveLabel: 'Kurze Zitate aus meinen Texten dürfen im öffentlichen Archiv des Werks erscheinen (freiwillig, später abschaltbar).',
    privacyLink: 'Datenschutz',
    termsLink: 'Regeln',
    inviteLabel: 'Einladungscode (falls du einen hast)',
    inviteRequired: 'Dafür brauchst du einen Einladungscode. Schau in den Link oder die Nachricht, die du bekommen hast.',
    failed: 'Das hat nicht geklappt. Bitte versuch es noch einmal.',
  },
};

export interface Consent {
  ageConfirmed: boolean;
  archiveQuotesOk: boolean;
  /** From the invitation link (?i=CODE or /i/CODE) or typed in. */
  inviteCode?: string;
}

/** Reads an invitation code from the current URL: `?i=CODE` or a path ending in `/i/CODE`. */
 export function inviteCodeFromUrl(href: string): string | null {
  try {
    const u = new URL(href);
    const q = u.searchParams.get('i');
    if (q && /^[A-Za-z0-9]{6,32}$/.test(q)) return q;
    const m = u.pathname.match(/\/i\/([A-Za-z0-9]{6,32})\/?$/);
    return m ? m[1]! : null;
  } catch { return null; }
}
