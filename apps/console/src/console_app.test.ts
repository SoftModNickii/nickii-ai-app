import type { ConsoleStats, InboxRow, LineEntry, Message, OperatorStatus, Report, SignalMessage } from '@nickii/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConsoleApp } from './console_app';
import type { ConsoleBackend, OperatorEventInput } from './console_backend';
import type { HeartbeatData } from './face_health';

/** In-memory stand-in for Supabase, enough to drive the console. */
function fakeBackend() {
  const state = {
    loggedIn: false,
    messages: [] as Message[],
    participants: [{ id: 'a', pseudonym: 'p_aaaa' }, { id: 'b', pseudonym: 'p_bbbb' }],
    status: { state: 'away', status_word: 'LISTENING', updated_t_ms: 0 } as OperatorStatus,
    line: [] as LineEntry[],
    events: [] as OperatorEventInput[],
    pushes: [] as Array<{ to: string[] | 'all'; kind: string; body: string }>,
    clockSyncs: 0,
    heartbeat: null as { t_ms: number; data: HeartbeatData } | null,
    online: new Set<string>(),
    signals: [] as SignalMessage[],
    uploads: [] as Array<{ version: string; bytes: number }>,
    blocked: new Map<string, string>(),
    reports: [] as Report[],
    terms: [] as string[],
  };
  let n = 0;
  const msgCbs: Array<(m: Message) => void> = [];
  const add = (participant_id: string, sender: Message['sender'], body: string, t_ms: number) => {
    const flagged = sender === 'participant' && state.terms.some((t) => body.toLowerCase().includes(t.toLowerCase()));
    const m: Message = { id: `m${++n}`, participant_id, sender, body, input_method: null, t_ms, created_at: '', flagged };
    state.messages.push(m);
    msgCbs.forEach((cb) => cb(m));
    return m;
  };
  const inbox = (): InboxRow[] => state.participants.map((p) => {
    const mine = state.messages.filter((m) => m.participant_id === p.id);
    const ins = mine.filter((m) => m.sender === 'participant');
    const outs = mine.filter((m) => m.sender === 'nickii');
    const lastOut = outs.at(-1)?.t_ms ?? null;
    const waiting = ins.filter((m) => m.t_ms > (lastOut ?? 0));
    return {
      participant_id: p.id, pseudonym: p.pseudonym, last_in_t_ms: ins.at(-1)?.t_ms ?? null, last_in_body: ins.at(-1)?.body ?? null,
      last_out_t_ms: lastOut, waiting_since_t_ms: waiting[0]?.t_ms ?? null,
      blocked_at: state.blocked.has(p.id) ? '2026-01-01T00:00:00Z' : null,
      has_flagged: waiting.some((m) => m.flagged),
    };
  });
  const backend: ConsoleBackend = {
    restore: async () => state.loggedIn,
    login: async (email, pw) => {
      if (pw !== 'right') return 'wrong';
      if (email !== 'nickii@example.com') return 'not_operator';
      state.loggedIn = true;
      return 'ok';
    },
    logout: async () => { state.loggedIn = false; },
    measureClockOffset: async () => ({ offsetMs: 0, roundTripMs: 20 }),
    saveClockSync: async () => { state.clockSyncs++; },
    loadInbox: async () => inbox(),
    loadStats: async (): Promise<ConsoleStats> => ({
      installed: state.participants.length, with_push: 1, online_now: state.online.size, open_now: state.online.size,
      waiting: inbox().filter((r) => r.waiting_since_t_ms !== null).length,
      in_line: state.line.filter((e) => e.status === 'invited' || e.status === 'waiting').length,
      live_now: state.line.filter((e) => e.status === 'live').length,
      installed_today: 1, messages_in_today: state.messages.filter((m) => m.sender === 'participant').length,
      messages_out_today: state.messages.filter((m) => m.sender === 'nickii').length, pushes_today: state.pushes.length, t_ms: Date.now(),
    }),
    loadOnline: async () => new Set(state.online),
    loadThread: async (id) => state.messages.filter((m) => m.participant_id === id),
    onMessage: (cb) => { msgCbs.push(cb); return () => {}; },
    reply: async (id, body) => add(id, 'nickii', body, Date.now() + n),
    broadcast: async (ids, body) => { ids.forEach((id) => add(id, 'nickii', body, Date.now() + n)); },
    push: async (to, kind, body) => { state.pushes.push({ to, kind, body }); return { sent: 1, removed: 0, failed: 0 }; },
    loadStatus: async () => state.status,
    setStatus: async (s) => { state.status = { ...state.status, ...s }; },
    loadLine: async () => state.line.filter((e) => ['invited', 'waiting', 'live'].includes(e.status)),
    onLineChange: () => () => {},
    invite: async (id) => {
      state.line.push({ id: `l${state.line.length}`, participant_id: id, status: 'invited', invited_t_ms: 0, arrived_t_ms: null, started_t_ms: null, ended_t_ms: null });
    },
    updateLine: async (id, change) => { Object.assign(state.line.find((e) => e.id === id)!, change); },
    uploadHead: async (version: string, data: ArrayBuffer) => { state.uploads.push({ version, bytes: data.byteLength }); },
    liveSignal: () => ({ async send(m) { state.signals.push(m); }, onMessage: () => () => {}, close: async () => {} }),
    logEvent: async (e) => { state.events.push(e); },
    lastHeartbeat: async () => state.heartbeat,
    onHeartbeat: () => () => {},
    listInvites: async () => [],
    createInvites: async (n, uses, note) => Array.from({ length: n }, (_, i) => ({ code: `CODE${i}XYZ`, uses_left: uses, note, created_at: '' })),
    deleteInvite: async () => {},
    block: async (id, reason) => { state.blocked.set(id, reason); },
    unblock: async (id) => { state.blocked.delete(id); },
    loadReports: async () => state.reports.filter((r) => !r.handled_at),
    handleReport: async (id, note) => { Object.assign(state.reports.find((r) => r.id === id)!, { handled_at: 'now', handled_note: note }); },
    loadBlockedTerms: async () => [...state.terms],
    addBlockedTerm: async (t) => { state.terms.push(t); },
    removeBlockedTerm: async (t) => { state.terms = state.terms.filter((x) => x !== t); },
  };
  return { backend, state, participantWrites: (id: string, body: string, t: number) => add(id, 'participant', body, t) };
}

let root: HTMLElement;
const settle = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 0)); };
const btn = (label: string) => [...root.querySelectorAll('button')].find((b) => b.textContent === label)!;
const names = (s: ReturnType<typeof fakeBackend>['state']) => s.events.map((e) => e.name);

const fakeCamera = async () => ({
  getTracks: () => [{ kind: 'video', stop() {} } as unknown as MediaStreamTrack],
}) as unknown as MediaStream;

async function start(fake = fakeBackend(), loggedIn = true) {
  fake.state.loggedIn = loggedIn;
  root = document.createElement('main');
  document.body.replaceChildren(root);
  const app = new ConsoleApp({
    root, backend: fake.backend, getCamera: fakeCamera,
    makeHeadPreview: async () => ({ el: document.createElement('canvas'), setPoints() {}, setTurn() {}, dispose() {} }),
  });
  await app.start();
  await settle();
  return app;
}

beforeEach(() => { vi.stubGlobal('confirm', () => true); });

describe('login', () => {
  it('rejects wrong passwords and non-operators, then lets Nickii in', async () => {
    const fake = fakeBackend();
    const app = await start(fake, false);
    expect(app.screen).toBe('login');
    const [email, pw] = [...root.querySelectorAll('input')];
    const submit = () => root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    email!.value = 'nickii@example.com'; pw!.value = 'nope'; submit(); await settle();
    expect(root.textContent).toContain('Wrong email or password');
    email!.value = 'someone@example.com'; pw!.value = 'right'; submit(); await settle();
    expect(root.textContent).toContain('not an operator');
    email!.value = 'nickii@example.com'; pw!.value = 'right'; submit(); await settle();
    expect(app.screen).toBe('main');
    expect(fake.state.clockSyncs).toBe(1);
    app.stop();
  });

  it('without a server: says so', async () => {
    root = document.createElement('main');
    const app = new ConsoleApp({ root, backend: null });
    await app.start();
    expect(app.screen).toBe('not_configured');
  });
});

describe('inbox and reply', () => {
  it('longest waiting first; reply sends push and compose timing; inbox updates', async () => {
    const fake = fakeBackend();
    const t0 = Date.now();
    fake.participantWrites('b', 'first question', t0 - 60_000);
    fake.participantWrites('a', 'later question', t0 - 5_000);
    const app = await start(fake);

    const items = [...root.querySelectorAll('.inbox li')];
    expect(items.map((li) => li.querySelector('.who')!.textContent)).toEqual(['p_bbbb', 'p_aaaa']);
    expect(items[0]!.querySelector('.when')!.textContent).toBe('1 min');
    expect(root.textContent).toContain('2 waiting');

    (items[0] as HTMLElement).click();
    await settle();
    expect(app.selected).toBe('b');
    const box = root.querySelector<HTMLTextAreaElement>('.composer textarea')!;
    box.value = 'H';
    box.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    box.value = 'Hello';
    box.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    btn('Send').click();
    await settle();

    expect(fake.state.messages.at(-1)).toMatchObject({ participant_id: 'b', sender: 'nickii', body: 'Hello' });
    expect(fake.state.pushes).toEqual([{ to: ['b'], kind: 'reply', body: 'Hello' }]);
    expect(names(fake.state)).toEqual(['thread_opened', 'compose_start', 'compose_send']);
    expect(fake.state.events.every((e) => e.participant_id === 'b')).toBe(true);
    expect(root.querySelector('.inbox li .who')!.textContent).toBe('p_aaaa'); // b answered, a still waits
    expect(box.value).toBe('');
    app.stop();
  });

  it('new participant message appears in the open thread', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    (root.querySelector('.inbox li') as HTMLElement).click();
    await settle();
    fake.participantWrites(app.selected!, 'are you there', Date.now());
    await settle();
    expect(root.querySelector('.messages')!.textContent).toContain('are you there');
    app.stop();
  });

  it('switching threads logs thread_closed', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    const items = [...root.querySelectorAll<HTMLElement>('.inbox li')];
    items[0]!.click(); await settle();
    items[1]!.click(); await settle();
    expect(names(fake.state)).toEqual(['thread_opened', 'thread_closed', 'thread_opened']);
    app.stop();
  });
});

describe('numbers', () => {
  it('shows installed, online, waiting and today, and marks who is online', async () => {
    const fake = fakeBackend();
    fake.participantWrites('a', 'hello', Date.now() - 1000);
    fake.state.online.add('a');
    const app = await start(fake);
    const stats = Object.fromEntries([...root.querySelectorAll('.stat')].map((s) =>
      [s.querySelector('.stat-label')!.textContent, s.querySelector('.stat-value')!.textContent]));
    expect(stats).toMatchObject({ 'installed': '2', 'online now': '1', 'waiting': '1', 'in today': '1', 'out today': '0' });
    const items = [...root.querySelectorAll('.inbox li')];
    expect(items[0]!.classList.contains('online')).toBe(true);
    expect(items[0]!.querySelector('.online-dot')).not.toBeNull();
    expect(items[1]!.querySelector('.online-dot')).toBeNull();
    app.stop();
  });

  it('keeps the last numbers when the server cannot be reached', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    fake.backend.loadStats = async () => { throw new Error('offline'); };
    await settle();
    expect(root.querySelector('.stat-value')!.textContent).toBe('2');
    app.stop();
  });
});

describe('controls', () => {
  it('Live/Away switch updates status and logs it', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    const sw = root.querySelector<HTMLButtonElement>('.switch')!;
    expect(sw.textContent).toContain('AWAY');
    sw.click(); await settle();
    expect(fake.state.status.state).toBe('live');
    expect(sw.textContent).toContain('LIVE');
    sw.click(); await settle();
    expect(names(fake.state)).toEqual(['state_live', 'state_away']);
    app.stop();
  });

  it('push to all writes into every thread and sends one broadcast push', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    const box = root.querySelector<HTMLTextAreaElement>('.col-control textarea')!;
    box.value = 'Good night, everyone.';
    btn('Send to all').click(); await settle();
    expect(fake.state.messages.filter((m) => m.body === 'Good night, everyone.')).toHaveLength(2);
    expect(fake.state.pushes).toEqual([{ to: 'all', kind: 'broadcast', body: 'Good night, everyone.' }]);
    app.stop();
  });

  it('invite → start → end a direct transmission', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    (root.querySelector('.inbox li') as HTMLElement).click(); await settle();
    btn('Invite to line').click(); await settle();
    expect(fake.state.line).toHaveLength(1);
    expect(fake.state.pushes.at(-1)!.kind).toBe('line_invite');
    btn('Start').click(); await settle();
    expect(fake.state.line[0]!.status).toBe('live');
    btn('End').click(); await settle();
    expect(fake.state.line[0]!.status).toBe('done');
    expect(names(fake.state)).toEqual(expect.arrayContaining(['line_invite', 'transmission_start', 'transmission_end']));
    app.stop();
  });

  it('camera on during a transmission sends the hello, camera off / End send bye', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    (root.querySelector('.inbox li') as HTMLElement).click(); await settle();
    btn('Invite to line').click(); await settle();
    btn('Start').click(); await settle();
    expect(btn('Camera on')).toBeDefined();
    btn('Camera on').click(); await settle();
    expect(fake.state.signals.map((m) => m.type)).toEqual(['hello']);
    expect(root.querySelector<HTMLVideoElement>('.cam-preview')!.hidden).toBe(false);
    expect(btn('Camera off')).toBeDefined();
    btn('End').click(); await settle();
    expect(fake.state.signals.map((m) => m.type)).toEqual(['hello', 'bye']);
    expect(root.querySelector<HTMLVideoElement>('.cam-preview')!.hidden).toBe(true);
    expect(fake.state.line[0]!.status).toBe('done');
    expect(names(fake.state).filter((n) => n === 'mask_clip')).toHaveLength(2);
    app.stop();
  });

  it('head scan: load a PLY, adjust, publish → participants get the new version', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    expect(root.textContent).toContain('Participants see: the placeholder head.');
    // A small ASCII PLY: a 20×20×20 grid of points (a "head" in a box).
    const lines = [];
    for (let x = 0; x < 20; x++) for (let y = 0; y < 20; y++) for (let z = 0; z < 20; z++) lines.push(`${x / 20} ${y / 20} ${z / 20}`);
    const ply = `ply\nformat ascii 1.0\nelement vertex ${lines.length}\nproperty float x\nproperty float y\nproperty float z\nend_header\n${lines.join('\n')}\n`;
    const file = Object.assign(new Blob([ply]), { name: 'nickii.ply' });
    await app.head!.load(file);
    expect(root.textContent).toContain('nickii.ply: 8,000 points');
    expect(app.head!.result.length).toBeGreaterThan(1000);
    await app.head!.publish();
    await settle();
    expect(fake.state.uploads).toHaveLength(1);
    expect(fake.state.uploads[0]!.version).toMatch(/^scan_\d{8}_\d{6}$/);
    expect(fake.state.status.head_version).toBe(fake.state.uploads[0]!.version);
    expect(root.textContent).toContain('Participants see: your scan');
    btn('Use placeholder head').click(); await settle();
    expect(fake.state.status.head_version).toBeNull();
    app.stop();
  });

  it('head scan: a wrong file explains itself and publishes nothing', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    await app.head!.load(Object.assign(new Blob(['not a scan']), { name: 'face.usdz' }));
    expect(root.textContent).toContain('Please export the scan as PLY or OBJ.');
    expect(fake.state.uploads).toHaveLength(0);
    app.stop();
  });

  it('face capture: red when there is no heartbeat, green when fresh', async () => {
    const fake = fakeBackend();
    let app = await start(fake);
    expect(root.querySelector('.pill.health-never')).not.toBeNull();
    app.stop();
    fake.state.heartbeat = { t_ms: Date.now(), data: { fps: 30, face_present: true, frames_today: 1200, pending_chunks: 0 } };
    app = await start(fake);
    expect(root.querySelector('.pill.health-ok')!.textContent).toBe('FACE OK');
    expect(root.textContent).toContain('Frames today: 1200');
    app.stop();
  });

  it('keeps operator events that failed to save and sends them later', async () => {
    const fake = fakeBackend();
    const app = await start(fake);
    const real = fake.backend.logEvent;
    fake.backend.logEvent = async () => { throw new Error('offline'); };
    root.querySelector<HTMLButtonElement>('.switch')!.click(); await settle();
    expect(app.pendingEvents).toBe(1);
    fake.backend.logEvent = real;
    root.querySelector<HTMLButtonElement>('.switch')!.click(); await settle();
    expect(app.pendingEvents).toBe(0);
    expect(names(fake.state)).toEqual(['state_live', 'state_away']);
    app.stop();
  });
});

describe('safety', () => {
  it('filter terms mark messages; reports are listed and handled; block and unblock', async () => {
    const fake = fakeBackend();
    fake.state.terms = ['badword'];
    fake.state.reports = [{ id: 'r1', participant_id: 'a', message_id: null, reason: 'something felt wrong', created_at: '', handled_at: null, handled_note: null }];
    const app = await start(fake);
    fake.participantWrites('a', 'this has BADWORD', 1000);
    fake.participantWrites('b', 'hello', 1001);
    await settle();

    // Inbox marks the flagged thread; the report shows with the pseudonym.
    const rows = [...root.querySelectorAll('.inbox li')].map((li) => li.textContent);
    expect(rows.find((t) => t!.includes('p_aaaa'))).toContain('⚑');
    expect(rows.find((t) => t!.includes('p_bbbb'))).not.toContain('⚑');
    expect(root.querySelector('.reports')!.textContent).toContain('something felt wrong');
    expect(root.querySelector('.reports')!.textContent).toContain('p_aaaa');

    // Open the thread: the flagged bubble is marked; Block asks for a reason.
    (root.querySelector('.inbox li') as HTMLElement).click();
    await settle();
    expect(root.querySelector('.msg.flagged')!.textContent).toContain('BADWORD');
    vi.spyOn(window, 'prompt').mockReturnValue('abusive');
    btn('Block').click();
    await settle();
    expect(fake.state.blocked.get('a')).toBe('abusive');
    expect(root.querySelector('.thread-head')!.textContent).toContain('blocked');
    expect(fake.state.events.map((e) => e.name)).toContain('block');
    btn('Unblock').click();
    await settle();
    expect(fake.state.blocked.has('a')).toBe(false);

    // Handle the report; add and remove a term.
    btn('Handled').click();
    await settle();
    expect(fake.state.reports[0]!.handled_at).toBeTruthy();
    expect(root.querySelector('.reports')!.textContent).toContain('No open reports');
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter term"]')!;
    input.value = 'other';
    btn('Add term').click();
    await settle();
    expect(fake.state.terms).toEqual(['badword', 'other']);
    app.stop();
  });
});
