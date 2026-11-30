import { memoryStorage, type Platform, type PushPermission } from '@nickii/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ParticipantApp } from './app';
import { demoBackend, type DemoHandle } from './demo_backend';

interface FakeDevice {
  installed: boolean;
  inApp: boolean;
  device: 'ios' | 'android' | 'desktop';
  permission: PushPermission;
  subscribed: boolean;
  grantOnRequest: PushPermission;
}

function fakePlatform(d: FakeDevice): Platform {
  return {
    name: 'web',
    isInstalled: () => d.installed,
    device: () => d.device,
    isInAppBrowser: () => d.inApp,
    pushPermission: () => d.permission,
    async requestPushAndSubscribe() {
      d.permission = d.grantOnRequest;
      if (d.permission !== 'granted') return null;
      d.subscribed = true;
      return { kind: 'webpush', endpoint: 'https://push.example/1', keys: { p256dh: 'k', auth: 'a' } };
    },
    async currentPushSubscription() {
      return d.subscribed ? { kind: 'webpush', endpoint: 'https://push.example/1', keys: { p256dh: 'k', auth: 'a' } } : null;
    },
    setBadge: vi.fn(),
    storage: memoryStorage(),
    start: async () => {},
    installPromptAvailable: () => false,
    onInstallPromptAvailable: () => {},
    promptInstall: async () => 'unavailable',
    takeLaunchFromNotification: () => null,
    onNotificationOpened: () => () => {},
  };
}

const ready: FakeDevice = {
  installed: true, inApp: false, device: 'ios', permission: 'granted', subscribed: true, grantOnRequest: 'granted',
};

let root: HTMLElement;
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };
const text = () => root.textContent ?? '';
const button = (label: RegExp) => [...root.querySelectorAll('button')].find((b) => label.test(b.textContent ?? ''))!;
const checkbox = (name: string) => root.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
const word = () => root.querySelector('[data-testid="status-word"]')?.textContent;

async function launch(device: Partial<FakeDevice>, demo: DemoHandle | null = demoBackend({ agreed: true })) {
  root = document.createElement('main');
  document.body.replaceChildren(root);
  const app = new ParticipantApp({
    root,
    platform: fakePlatform({ ...ready, ...device }),
    backend: demo?.backend ?? null,
    vapidPublicKey: 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U',
    lang: 'en',
    streamOptions: { baseMs: 1, jitter: 0 },
    linePollMs: 1_000_000,
    headStyle: 'svg',
    maskTimeoutMs: 200,
  });
  await app.start();
  await settle();
  return app;
}

beforeEach(() => {
  history.replaceState(null, '', '/');
});

describe('install gate', () => {
  it('in a Safari tab on iPhone: step-by-step install guide, no account created', async () => {
    const demo = demoBackend();
    const signIn = vi.spyOn(demo.backend, 'signIn');
    const app = await launch({ installed: false }, demo);
    expect(app.step).toBe('install');
    expect(text()).toContain('1 · Open the Share menu');
    button(/Next/).click();
    expect(text()).toContain('2 · Add to Home Screen');
    expect(signIn).not.toHaveBeenCalled();
  });

  it('inside Instagram: open in Safari/Chrome', async () => {
    const app = await launch({ installed: false, inApp: true });
    expect(app.step).toBe('open_in_browser');
    expect(text()).toContain('Open in Safari or Chrome');
  });

  it('Android without the install prompt: manual steps', async () => {
    const app = await launch({ installed: false, device: 'android' });
    expect(app.step).toBe('install');
    expect(text()).toContain('Add to Home screen');
  });

  it('installed first time: agreement → Activate → chat, logging consent and push', async () => {
    const demo = demoBackend({ agreed: false });
    const app = await launch({ permission: 'default', subscribed: false }, demo);
    expect(app.step).toBe('agreement');
    expect(text()).toContain('recorded for an artistic dataset');
    expect(demo.state.events).toHaveLength(0); // nothing recorded before consent

    // The button does nothing until both required boxes are ticked.
    button(/I agree/).click();
    await settle();
    expect(app.step).toBe('agreement');
    expect(demo.state.agreed).toBe(false);
    checkbox('agree').click();
    checkbox('age').click();
    checkbox('archive').click();
    button(/I agree/).click();
    await settle();
    expect(app.step).toBe('activate');
    expect(demo.state.agreed).toBe(true);
    expect(demo.state.archiveQuotesOk).toBe(true);

    button(/Activate/).click();
    await settle();
    expect(app.step).toBe('ready');
    expect(demo.state.pushSubscriptions).toBeGreaterThan(0);
    expect(demo.state.events.map((e) => e.name)).toEqual(
      expect.arrayContaining(['agreement_accepted', 'push_enabled', 'app_open']));
  });

  it('notifications denied: guide to remove and re-add the icon', async () => {
    const demo = demoBackend({ agreed: true });
    const app = await launch({ permission: 'default', subscribed: false, grantOnRequest: 'denied' }, demo);
    expect(app.step).toBe('activate');
    button(/Activate/).click();
    await settle();
    expect(app.step).toBe('push_denied');
    expect(text()).toContain('Remove the Nickii AI icon');
    expect(demo.state.events.map((e) => e.name)).toContain('push_denied');
  });

  it('subscription lost since last time: back to Activate', async () => {
    const app = await launch({ subscribed: false });
    expect(app.step).toBe('activate');
  });

  it('old phone without push', async () => {
    const app = await launch({ permission: 'unsupported', subscribed: false });
    expect(app.step).toBe('push_unsupported');
  });

  it('no server configured: plain message', async () => {
    const app = await launch({}, null);
    expect(app.step).toBe('not_configured');
  });
});

describe('chat', () => {
  it('shows CHAT · LINE · LIVE with only CHAT open, and never a name or typing indicator', async () => {
    await launch({});
    const tabs = [...root.querySelectorAll<HTMLButtonElement>('.mode')];
    expect(tabs.map((t) => t.textContent)).toEqual(['CHAT', 'LINE', 'LIVE']);
    expect(tabs.map((t) => t.disabled)).toEqual([false, true, true]);
    expect(word()).toBe('LISTENING');
    expect(text()).not.toMatch(/typing|Nickii Schamborski|seen/i);
  });

  it('send → THINKING; reply streams in → LISTENING', async () => {
    const demo = demoBackend({ agreed: true });
    await launch({}, demo);
    const input = root.querySelector('textarea')!;
    input.value = 'Who are you?';
    input.dispatchEvent(new Event('input'));
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    expect(demo.state.messages.map((m) => m.body)).toEqual(['Who are you?']);
    expect(word()).toBe('THINKING');
    expect(input.value).toBe('');

    demo.act.reply('I am listening to you.');
    await vi.waitFor(() => expect(root.querySelector('.msg.in')!.textContent).toBe('I am listening to you.'));
    expect(word()).toBe('LISTENING');
    expect(demo.state.events.map((e) => e.name)).toEqual(expect.arrayContaining(['compose_start', 'message_sent']));
  });

  it('history appears at once in order', async () => {
    const demo = demoBackend({ agreed: true });
    await demo.backend.sendMessage('first', 'typed');
    demo.act.reply('second');
    await launch({}, demo);
    expect([...root.querySelectorAll('.msg')].map((m) => m.textContent)).toEqual(['first', 'second']);
  });

  it('offline: status says so and the text stays in the field', async () => {
    const demo = demoBackend({ agreed: true });
    await launch({}, demo);
    vi.spyOn(demo.backend, 'sendMessage').mockRejectedValue(new Error('offline'));
    const input = root.querySelector('textarea')!;
    input.value = 'hello?';
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    expect(word()).toBe('OFFLINE');
    expect(input.value).toBe('hello?');
  });
});

describe('head scan', () => {
  it('shows the published head, switches when a new one is published, back to placeholder on null', async () => {
    const demo = demoBackend({ agreed: true });
    const dots = [{ x: 0, y: 0, z: 0.1, a: 1 }];
    demo.act.setHead('scan_1', dots);
    const app = await launch({}, demo);
    expect(app.shownHead).toBe('scan_1');
    demo.act.setHead('scan_2', [...dots, ...dots]);
    await settle();
    expect(app.shownHead).toBe('scan_2');
    demo.act.setHead(null);
    await settle();
    expect(app.shownHead).toBeNull();
  });

  it('keeps the current head when the new file cannot be loaded', async () => {
    const demo = demoBackend({ agreed: true });
    demo.act.setHead('scan_1', [{ x: 0, y: 0, z: 0, a: 1 }]);
    const app = await launch({}, demo);
    demo.act.setStatus({ head_version: 'missing' });
    await settle();
    expect(app.shownHead).toBe('scan_1');
  });
});

describe('live mask', () => {
  it('in LIVE, Nickii\'s face frames show as dots; without frames it goes back to the head', async () => {
    const { encodeFace } = await import('@nickii/shared');
    const lm = Array.from({ length: 478 }, (_, i) => ({ x: 0.5 + 0.1 * Math.cos(i), y: 0.5 + 0.15 * Math.sin(i * 1.3), z: -0.03 }));
    const demo = demoBackend({ agreed: true });
    const app = await launch({}, demo);
    demo.act.sendMask(encodeFace(lm, 4 / 3)); // not in LIVE yet: ignored
    expect(app.showingLiveFace).toBe(false);
    demo.act.setLine('live');
    await settle();
    demo.act.sendMask(encodeFace(lm, 4 / 3));
    expect(app.showingLiveFace).toBe(true);
    await vi.waitFor(() => expect(app.showingLiveFace).toBe(false), { timeout: 2000 });
    demo.act.sendMask(encodeFace(lm, 4 / 3));
    demo.act.setLine('done');
    await settle();
    expect(app.showingLiveFace).toBe(false);
  });
});

describe('presence', () => {
  it('reports "I am here" when the chat opens and when the app goes to the background', async () => {
    const demo = demoBackend({ agreed: true });
    await launch({}, demo);
    expect(demo.state.presence).toEqual([{ visible: true, mode: 'chat' }]);
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    expect(demo.state.presence.at(-1)).toEqual({ visible: false, mode: 'chat' });
  });

  it('is not reported before the install gate is passed', async () => {
    const demo = demoBackend({ agreed: true });
    await launch({ subscribed: false }, demo);
    expect(demo.state.presence).toEqual([]);
  });
});

describe('holding line and direct transmission', () => {
  it('invitation → LINE with position; transmission → LIVE; end → CHAT', async () => {
    const demo = demoBackend({ agreed: true });
    const app = await launch({}, demo);

    demo.act.setLine('invited', 3);
    await settle();
    expect(app.mode).toBe('line');
    expect(word()).toBe('WAITING');
    expect(root.querySelector('[data-testid="line-position"]')!.textContent).toBe('3');
    expect(demo.state.line?.status).toBe('waiting'); // arrived

    demo.act.setLine('live');
    await settle();
    expect(app.mode).toBe('live');
    expect(word()).toBe('DIRECT TRANSMISSION');
    expect(demo.state.signals.map((m) => m.type)).toEqual(['hello']); // asks the console for video

    demo.act.setLine('done');
    await settle();
    expect(app.mode).toBe('chat');
    expect(demo.state.events.map((e) => e.name)).toEqual(
      expect.arrayContaining(['mode_changed', 'line_joined', 'transmission_seen']));
  });

  it('opening from the invitation lands in LINE', async () => {
    const demo = demoBackend({ agreed: true });
    demo.act.setLine('invited', 1);
    history.replaceState(null, '', '/?mode=line');
    const app = await launch({}, demo);
    expect(app.mode).toBe('line');
    expect(text()).toContain('You are next.');
  });

  it('leaving the line goes back to CHAT', async () => {
    const demo = demoBackend({ agreed: true });
    demo.act.setLine('waiting', 2);
    const app = await launch({}, demo);
    button(/Leave/).click();
    await settle();
    expect(app.mode).toBe('chat');
    expect(demo.state.line).toBeNull();
    expect(demo.state.events.map((e) => e.name)).toContain('line_left');
  });
});

describe('info', () => {
  it('shows the code and archive choice; report and delete go to the backend', async () => {
    const demo = demoBackend({ agreed: true });
    await launch({}, demo);
    button(/^i$/).click();
    await settle();
    expect(text()).toContain('p_demo1234');
    expect(text()).toContain('Delete my data');
    expect(text()).not.toContain('Nickii Schamborski is live'); // no human status leaks here either

    checkbox('archive').click();
    await settle();
    expect(demo.state.archiveQuotesOk).toBe(true);

    root.querySelector<HTMLTextAreaElement>('textarea[name="report"]')!.value = 'something felt wrong';
    button(/Send report/).click();
    await settle();
    expect(demo.state.reports).toEqual(['something felt wrong']);
    expect(text()).toContain('Sent. Thank you.');

    // Delete needs a second tap.
    button(/^Delete my data$/).click();
    expect(demo.state.deleted).toBe(false);
    button(/Yes, delete everything/).click();
    await settle();
    expect(demo.state.deleted).toBe(true);
    expect(demo.state.messages).toHaveLength(0);
  });

  it('invite mode: a wrong or missing code shows the invite message and keeps the screen', async () => {
    const demo = demoBackend();
    demo.state.inviteRequired = true;
    const app = await launch({}, demo);
    checkbox('agree').click();
    checkbox('age').click();
    button(/I agree/).click();
    await settle();
    expect(app.step).toBe('agreement');
    expect(text()).toContain('needs an invitation code');
    root.querySelector<HTMLInputElement>('input[name="invite"]')!.value = 'demo123';
    button(/I agree/).click();
    await settle();
    expect(app.step).not.toBe('agreement');
    expect(demo.state.agreed).toBe(true);
  });

  it('close returns to the chat', async () => {
    await launch({}, demoBackend({ agreed: true }));
    button(/^i$/).click();
    await settle();
    button(/Close/).click();
    expect(root.querySelector('.info')).toBeNull();
    expect(text()).toContain('CHAT');
  });
});
