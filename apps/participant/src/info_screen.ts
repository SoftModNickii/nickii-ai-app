// Info: the participant's code, the archive choice, Report, Delete my data, and the legal pages.
// Opens from the small "i" in the top bar. Everything here is promised in legal/privacy.html and
// legal/terms.html, so the wording and the actions must stay in step with those pages.

import { h } from '@nickii/shared';
import { CONTACT_EMAIL } from './agreement';
import type { Lang } from './copy';

export interface InfoHandlers {
  loadInfo(): Promise<{ code: string; archiveQuotesOk: boolean }>;
  setArchiveQuotes(ok: boolean): Promise<void>;
  report(reason: string): Promise<void>;
  deleteMyData(): Promise<void>;
  onClose(): void;
}

const T = {
  en: {
    title: 'Info',
    close: 'Close',
    code: 'Your code',
    codeHint: 'Use it when you write to us about your data.',
    archive: 'Short quotes from my texts may appear in the public archive of the work.',
    report: 'Report',
    reportHint: 'Something wrong, offensive or worrying? Tell us. Answered within 24 hours.',
    reportSend: 'Send report',
    reportDone: 'Sent. Thank you.',
    deleteTitle: 'Delete my data',
    deleteHint: 'Removes your account, your texts and your notification address at once. Cannot be undone.',
    delete: 'Delete my data',
    deleteConfirm: 'Yes, delete everything',
    deleteCancel: 'Keep',
    pages: 'Privacy policy · Rules · Support',
    about: 'About the work',
    contact: 'Contact',
    work: 'Nickii AI is an artwork by Nickii Schamborski.',
  },
  de: {
    title: 'Info',
    close: 'Schließen',
    code: 'Dein Code',
    codeHint: 'Nenne ihn, wenn du uns wegen deiner Daten schreibst.',
    archive: 'Kurze Zitate aus meinen Texten dürfen im öffentlichen Archiv des Werks erscheinen.',
    report: 'Melden',
    reportHint: 'Etwas falsch, verletzend oder beunruhigend? Sag es uns. Antwort innerhalb von 24 Stunden.',
    reportSend: 'Meldung senden',
    reportDone: 'Gesendet. Danke.',
    deleteTitle: 'Meine Daten löschen',
    deleteHint: 'Entfernt dein Konto, deine Texte und deine Mitteilungsadresse sofort. Nicht rückgängig zu machen.',
    delete: 'Meine Daten löschen',
    deleteConfirm: 'Ja, alles löschen',
    deleteCancel: 'Behalten',
    pages: 'Datenschutz · Regeln · Support',
    about: 'Über das Werk',
    contact: 'Kontakt',
    work: 'Nickii AI ist ein Kunstwerk von Nickii Schamborski.',
  },
} as const;

export const WORK_PAGE = 'https://schamborski.com/nickii-ai';

export function infoScreen(lang: Lang, handlers: InfoHandlers): HTMLElement {
  const t = T[lang];
  const legal = (file: string) => new URL(`legal/${file}`, new URL(import.meta.env.BASE_URL, location.href)).href;
  const link = (href: string, text: string) => h('a', { href, target: '_blank', rel: 'noopener' }, text);

  const code = h('code', { class: 'code' }, '…');
  const archive = h('input', { type: 'checkbox', attrs: { name: 'archive' } });
  archive.disabled = true;
  archive.onchange = async () => {
    archive.disabled = true;
    try { await handlers.setArchiveQuotes(archive.checked); } catch { archive.checked = !archive.checked; } finally { archive.disabled = false; }
  };

  const reportText = h('textarea', { class: 'report-text', attrs: { rows: '3', name: 'report' } });
  const reportBtn = h('button', { type: 'button', class: 'btn secondary' }, t.reportSend);
  const reportNote = h('p', { class: 'quiet', hidden: true }, t.reportDone);
  reportBtn.onclick = async () => {
    const reason = reportText.value.trim();
    if (!reason) return;
    reportBtn.disabled = true;
    try {
      await handlers.report(reason);
      reportText.value = '';
      reportNote.hidden = false;
    } finally { reportBtn.disabled = false; }
  };

  const deleteBtn = h('button', { type: 'button', class: 'btn secondary danger' }, t.delete);
  const confirmBtn = h('button', { type: 'button', class: 'btn danger', attrs: { name: 'confirm-delete' } }, t.deleteConfirm);
  const cancelBtn = h('button', { type: 'button', class: 'btn secondary' }, t.deleteCancel);
  const confirmRow = h('div', { class: 'row', hidden: true }, confirmBtn, cancelBtn);
  deleteBtn.onclick = () => { deleteBtn.hidden = true; confirmRow.hidden = false; };
  cancelBtn.onclick = () => { deleteBtn.hidden = false; confirmRow.hidden = true; };
  confirmBtn.onclick = async () => {
    confirmBtn.disabled = true;
    cancelBtn.disabled = true;
    await handlers.deleteMyData();
  };

  const closeBtn = h('button', { type: 'button', class: 'btn secondary', attrs: { 'aria-label': t.close } }, t.close);
  closeBtn.onclick = () => handlers.onClose();

  const el = h('section', { class: 'info', attrs: { role: 'dialog', 'aria-label': t.title } },
    h('header', { class: 'info-top' }, h('h1', {}, t.title), closeBtn),
    h('div', { class: 'info-body' },
      h('p', { class: 'quiet' }, t.work),
      h('h2', {}, t.code),
      h('p', {}, code),
      h('p', { class: 'quiet' }, t.codeHint),
      h('label', { class: 'check' }, archive, h('span', {}, t.archive)),
      h('h2', {}, t.report),
      h('p', { class: 'quiet' }, t.reportHint),
      reportText, reportBtn, reportNote,
      h('h2', {}, t.deleteTitle),
      h('p', { class: 'quiet' }, t.deleteHint),
      deleteBtn, confirmRow,
      h('h2', {}, t.about),
      h('p', { class: 'links' },
        link(legal('privacy.html'), lang === 'de' ? 'Datenschutz' : 'Privacy policy'), ' · ',
        link(legal('terms.html'), lang === 'de' ? 'Regeln' : 'Rules'), ' · ',
        link(legal('support.html'), 'Support'), ' · ',
        link(WORK_PAGE, t.about)),
      h('p', { class: 'links' }, t.contact + ': ', h('a', { href: `mailto:${CONTACT_EMAIL}` }, CONTACT_EMAIL)),
    ),
  );

  void handlers.loadInfo().then((info) => {
    code.textContent = info.code;
    archive.checked = info.archiveQuotesOk;
    archive.disabled = false;
  }).catch(() => { code.textContent = '—'; });

  return el;
}
