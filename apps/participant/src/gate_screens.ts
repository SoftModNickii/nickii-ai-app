// Screens shown before the chat opens: install guide, open-in-browser, agreement, activate, blocked.

import { h, type Platform } from '@nickii/shared';
import { AGREEMENT, inviteCodeFromUrl, type Consent } from './agreement';
import { GATE, IOS_STEPS, LABELS, type Lang, type Text } from './copy';
import { ghostHeadSvg } from './ghost_head';

const t = (text: Text, lang: Lang) => text[lang];

function frame(...children: (Node | null)[]): HTMLElement {
  return h('section', { class: 'gate' },
    h('div', { class: 'wordmark' }, LABELS.wordmark),
    ghostHeadSvg('ghost-small'),
    ...children);
}

export function openInBrowserScreen(lang: Lang): HTMLElement {
  const copyBtn = h('button', { class: 'btn secondary', type: 'button' }, LABELS.copyLink);
  copyBtn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(new URL(import.meta.env.BASE_URL, location.href).href);
      copyBtn.textContent = LABELS.copied;
    } catch { /* clipboard blocked: the address is shown below anyway */ }
  };
  return frame(
    h('h1', {}, t(GATE.openInBrowserTitle, lang)),
    h('p', { class: 'quiet' }, t(GATE.openInBrowserBody, lang)),
    h('p', { class: 'address' }, location.host + (import.meta.env.BASE_URL === '/' ? '' : import.meta.env.BASE_URL)),
    copyBtn,
  );
}

export function installScreen(platform: Platform, lang: Lang): HTMLElement {
  const device = platform.device();
  if (device === 'ios') return iosInstallSteps(lang);
  if (device === 'desktop') {
    return frame(h('h1', {}, t(GATE.installTitle, lang)), h('p', { class: 'quiet' }, t(GATE.installDesktopBody, lang)),
      h('p', { class: 'address' }, location.host));
  }
  // Android: Chrome's own install dialog when it is offered, manual steps otherwise.
  const body = h('p', { class: 'quiet' });
  const button = h('button', { class: 'btn', type: 'button' }, LABELS.install);
  const update = () => {
    const can = platform.installPromptAvailable();
    body.textContent = t(can ? GATE.installAndroidBody : GATE.installAndroidManual, lang);
    button.hidden = !can;
  };
  button.onclick = async () => { await platform.promptInstall(); update(); };
  platform.onInstallPromptAvailable(update);
  update();
  return frame(h('h1', {}, t(GATE.installTitle, lang)), body, button);
}

function iosInstallSteps(lang: Lang): HTMLElement {
  let i = 0;
  const title = h('h1', {});
  const body = h('p', { class: 'quiet' });
  const dots = h('div', { class: 'steps', attrs: { 'aria-hidden': 'true' } });
  const back = h('button', { class: 'btn secondary', type: 'button' }, LABELS.back);
  const next = h('button', { class: 'btn', type: 'button' }, LABELS.next);
  const show = () => {
    const step = IOS_STEPS[i]!;
    title.textContent = t(step.title, lang);
    body.textContent = t(step.body, lang);
    dots.replaceChildren(...IOS_STEPS.map((_, k) => h('span', { class: k === i ? 'on' : '' })));
    back.disabled = i === 0;
    next.disabled = i === IOS_STEPS.length - 1;
  };
  back.onclick = () => { i = Math.max(0, i - 1); show(); };
  next.onclick = () => { i = Math.min(IOS_STEPS.length - 1, i + 1); show(); };
  show();
  return frame(h('p', { class: 'status' }, t(GATE.installTitle, lang)), title, body, dots,
    h('div', { class: 'row' }, back, next));
}

// Two required boxes (take part + 18 or older), one optional (quotes in the public archive).
// The button only works once both required boxes are ticked. Nothing is sent before that.
export function agreementScreen(lang: Lang, onAgree: (consent: Consent) => Promise<void>): HTMLElement {
  const a = AGREEMENT[lang];
  const legal = (file: string) => new URL(`legal/${file}`, new URL(import.meta.env.BASE_URL, location.href)).href;
  const box = (name: string, label: string) => {
    const input = h('input', { type: 'checkbox', attrs: { name } });
    return { input, el: h('label', { class: 'check' }, input, h('span', {}, label)) };
  };
  const agree = box('agree', a.agreeLabel);
  const age = box('age', a.ageLabel);
  const archive = box('archive', a.archiveLabel);
  const invite = h('input', { class: 'invite', attrs: { name: 'invite', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: a.inviteLabel, 'aria-label': a.inviteLabel, maxlength: '32' } });
  invite.value = inviteCodeFromUrl(location.href) ?? '';
  const error = h('p', { class: 'error', attrs: { role: 'alert' }, hidden: true });
  const button = h('button', { class: 'btn', type: 'button', disabled: true }, LABELS.agree);
  const update = () => { button.disabled = !(agree.input.checked && age.input.checked); };
  agree.input.onchange = update;
  age.input.onchange = update;
  button.onclick = async () => {
    if (!(agree.input.checked && age.input.checked)) return;
    button.disabled = true;
    error.hidden = true;
    try {
      await onAgree({ ageConfirmed: true, archiveQuotesOk: archive.input.checked, inviteCode: invite.value.trim() || undefined });
    } catch (err) {
      error.textContent = isInviteError(err) ? a.inviteRequired : a.failed;
      error.hidden = false;
    } finally { update(); }
  };
  return frame(
    h('h1', {}, a.title),
    h('div', { class: 'agreement' },
      ...a.paragraphs.map((p) => h('p', {}, p)),
      h('p', { class: 'links' },
        h('a', { href: legal('privacy.html'), target: '_blank', rel: 'noopener' }, a.privacyLink),
        ' · ',
        h('a', { href: legal('terms.html'), target: '_blank', rel: 'noopener' }, a.termsLink)),
      agree.el, age.el, archive.el, invite, error),
    button,
  );
}

/** Postgres errcode P0002 from record_consent() = invite code required or used up. */
function isInviteError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  return e?.code === 'P0002' || /invite code/i.test(e?.message ?? '');
}

export function activateScreen(lang: Lang, onActivate: () => Promise<boolean>): HTMLElement {
  const error = h('p', { class: 'error', hidden: true }, t(GATE.activateFailed, lang));
  const button = h('button', { class: 'btn', type: 'button' }, LABELS.activate);
  // Notification permission must be requested straight from this tap (iOS requires a user gesture).
  button.onclick = async () => {
    button.disabled = true;
    error.hidden = true;
    const ok = await onActivate().catch(() => false);
    button.disabled = false;
    error.hidden = ok;
  };
  return frame(h('h1', {}, t(GATE.activateTitle, lang)), h('p', { class: 'quiet' }, t(GATE.activateBody, lang)), button, error);
}

export function messageScreen(title: Text | null, body: Text, lang: Lang): HTMLElement {
  return frame(title ? h('h1', {}, t(title, lang)) : null, h('p', { class: 'quiet' }, t(body, lang)));
}
