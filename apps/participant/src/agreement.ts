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
}

export const AGREEMENT: Record<Lang, AgreementText> = {
  en: {
    title: 'Before you start',
    paragraphs: [
      'Nickii AI is an artwork by Nickii Schamborski. It runs for 7 days.',
      'What you write here is recorded for an artistic dataset. It is stored under a random code, never with your name, email, phone number or address. We never ask for any of those.',
      'Only text is sent. If you dictate, your phone turns your voice into text; no audio is uploaded or stored.',
      'After the 7 days the texts stay in the dataset under that code. Notification addresses and device details are deleted within 30 days.',
      'You can delete everything you wrote at any time: in the app under Info, or by writing to ' + CONTACT_EMAIL + '.',
      'Nickii AI sends you notifications. Remove the app from your home screen to stop.',
    ],
    agreeLabel: 'I take part and agree that my texts are recorded as described.',
    ageLabel: 'I am 18 or older.',
    archiveLabel: 'Short quotes from my texts may appear in the public archive of the work (optional, can be switched off later).',
    privacyLink: 'Privacy policy',
    termsLink: 'Rules',
  },
  de: {
    title: 'Bevor du beginnst',
    paragraphs: [
      'Nickii AI ist ein Kunstwerk von Nickii Schamborski. Es läuft 7 Tage.',
      'Was du hier schreibst, wird für einen künstlerischen Datensatz aufgezeichnet. Es wird unter einem zufälligen Code gespeichert, nie mit deinem Namen, deiner E-Mail, Telefonnummer oder Adresse. Danach fragen wir nie.',
      'Es wird nur Text gesendet. Wenn du diktierst, macht dein Handy aus deiner Stimme Text; es wird kein Ton hochgeladen oder gespeichert.',
      'Nach den 7 Tagen bleiben die Texte unter diesem Code im Datensatz. Mitteilungsadressen und Gerätedaten werden innerhalb von 30 Tagen gelöscht.',
      'Du kannst alles, was du geschrieben hast, jederzeit löschen: in der App unter Info oder per E-Mail an ' + CONTACT_EMAIL + '.',
      'Nickii AI schickt dir Mitteilungen. Entferne die App vom Home-Bildschirm, um aufzuhören.',
    ],
    agreeLabel: 'Ich nehme teil und bin einverstanden, dass meine Texte wie beschrieben aufgezeichnet werden.',
    ageLabel: 'Ich bin 18 Jahre oder älter.',
    archiveLabel: 'Kurze Zitate aus meinen Texten dürfen im öffentlichen Archiv des Werks erscheinen (freiwillig, später abschaltbar).',
    privacyLink: 'Datenschutz',
    termsLink: 'Regeln',
  },
};

export interface Consent {
  ageConfirmed: boolean;
  archiveQuotesOk: boolean;
}
