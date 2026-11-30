// @vitest-environment node
// Migration 0004: consent record, deletion, blocking, reports, word filter. Runs in PGlite like schema.test.ts.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

const here = import.meta.dirname;
const NICKII = '00000000-0000-0000-0000-00000000000a';
const ALICE = '00000000-0000-0000-0000-0000000000a1';
const BOB = '00000000-0000-0000-0000-0000000000b0';
const CARL = '00000000-0000-0000-0000-0000000000c0'; // will delete his data

let db: PGlite;

async function as<T>(user: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(user
    ? `set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`
    : `set role anon; select set_config('request.jwt.claim.sub', '', false);`);
  try {
    return await fn();
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`);
  }
}

const rows = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;

async function fails(sql: string, params: unknown[] = []) {
  await expect(db.query(sql, params)).rejects.toThrow();
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(join(here, 'supabase_stub.sql'), 'utf8'));
  const dir = join(here, '..', 'migrations');
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(dir, f), 'utf8'));
  }
  await db.exec(`
    insert into auth.users (id) values ('${NICKII}'), ('${ALICE}'), ('${BOB}'), ('${CARL}');
    insert into public.operators (user_id) values ('${NICKII}');
  `);
}, 60_000);

describe('consent record', () => {
  it('refuses without the 18+ confirmation', async () => {
    await as(ALICE, () => fails(`select public.record_consent('v2', 'ios', false, true)`));
    await as(ALICE, () => fails(`select public.record_consent('v2', 'ios', null, true)`));
    const r = await as(ALICE, () => rows('select * from public.participants'));
    expect(r).toHaveLength(0);
  });

  it('records version, age confirmation and the optional archive choice, and logs it', async () => {
    await as(ALICE, () => db.query(`select public.record_consent('v2', 'ios', true, true)`));
    await as(BOB, () => db.query(`select public.record_consent('v2', 'android', true, false)`));
    await as(CARL, () => db.query(`select public.record_consent('v2', 'ios', true, true)`));
    const [a] = await as(ALICE, () => rows<{ age_confirmed_at: string; archive_quotes_ok: boolean; agreement_version: string }>(
      'select age_confirmed_at, archive_quotes_ok, agreement_version from public.participants'));
    expect(a!.age_confirmed_at).toBeTruthy();
    expect(a!.archive_quotes_ok).toBe(true);
    expect(a!.agreement_version).toBe('v2');
    const log = await as(NICKII, () => rows<{ action: string; pseudonym: string }>(
      'select action, pseudonym from public.consent_log where participant_id = $1', [ALICE]));
    expect(log.map((l) => l.action)).toEqual(['accepted']);
    expect(log[0]!.pseudonym).toMatch(/^p_/);
  });

  it('the archive choice can be withdrawn and the withdrawal is logged', async () => {
    await as(ALICE, () => db.query(`select public.set_archive_quotes(false)`));
    const [a] = await as(ALICE, () => rows<{ archive_quotes_ok: boolean }>('select archive_quotes_ok from public.participants'));
    expect(a!.archive_quotes_ok).toBe(false);
    const log = await as(NICKII, () => rows<{ action: string }>(
      'select action from public.consent_log where participant_id = $1 order by at', [ALICE]));
    expect(log.map((l) => l.action)).toEqual(['accepted', 'archive_quotes_off']);
  });

  it('participants cannot read the consent log; Nickii can', async () => {
    const mine = await as(ALICE, () => rows('select * from public.consent_log'));
    expect(mine).toHaveLength(0);
    const all = await as(NICKII, () => rows('select * from public.consent_log'));
    expect(all.length).toBeGreaterThanOrEqual(4);
  });
});

describe('word filter', () => {
  it('only Nickii edits the term list', async () => {
    await as(ALICE, () => fails(`insert into public.blocked_terms (term) values ('xyz')`));
    await as(NICKII, () => db.query(`insert into public.blocked_terms (term) values ('badword')`));
  });

  it('flags a participant message containing a term, case-insensitively; others stay unflagged', async () => {
    await as(ALICE, () => db.query(
      `insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'this has BadWord in it')`, [ALICE]));
    await as(ALICE, () => db.query(
      `insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'hello')`, [ALICE]));
    const m = await as(NICKII, () => rows<{ body: string; flagged: boolean }>(
      'select body, flagged from public.messages where participant_id = $1 order by t_ms', [ALICE]));
    expect(m.map((x) => x.flagged)).toEqual([true, false]);
  });
});

describe('reports', () => {
  it('a participant files a report about their own thread only', async () => {
    await as(ALICE, () => db.query(`insert into public.reports (participant_id, reason) values ($1, 'something felt wrong')`, [ALICE]));
    await as(ALICE, () => fails(`insert into public.reports (participant_id, reason) values ($1, 'x')`, [BOB]));
    const mine = await as(ALICE, () => rows('select * from public.reports'));
    expect(mine).toHaveLength(1);
    const bobs = await as(BOB, () => rows('select * from public.reports'));
    expect(bobs).toHaveLength(0);
  });

  it('Nickii sees and handles reports; participants cannot mark them handled', async () => {
    const all = await as(NICKII, () => rows<{ id: string }>('select id from public.reports'));
    expect(all).toHaveLength(1);
    await as(ALICE, () => db.query(`update public.reports set handled_at = now()`));
    const [still] = await as(NICKII, () => rows<{ handled_at: string | null }>('select handled_at from public.reports'));
    expect(still!.handled_at).toBeNull(); // the update matched no rows for Alice
    await as(NICKII, () => db.query(`update public.reports set handled_at = now(), handled_note = 'answered'`));
    const [done] = await as(NICKII, () => rows<{ handled_at: string | null }>('select handled_at from public.reports'));
    expect(done!.handled_at).toBeTruthy();
  });
});

describe('blocking', () => {
  it('only Nickii can block', async () => {
    await as(ALICE, () => fails(`select public.block_participant($1, 'x')`, [BOB]));
  });

  it('a blocked participant can read but not write, join the line or report; unblock restores', async () => {
    await as(BOB, () => db.query(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'before')`, [BOB]));
    await as(NICKII, () => db.query(`insert into public.line_entries (participant_id) values ($1)`, [BOB]));
    await as(NICKII, () => db.query(`select public.block_participant($1, 'abusive')`, [BOB]));
    const read = await as(BOB, () => rows('select * from public.messages'));
    expect(read).toHaveLength(1);
    await as(BOB, () => fails(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'after')`, [BOB]));
    expect(await rows('select 1 from public.line_entries where participant_id = $1', [BOB])).toHaveLength(0); // invitation withdrawn
    await as(BOB, () => fails(`insert into public.reports (participant_id, reason) values ($1, 'x')`, [BOB]));
    const [row] = await as(NICKII, () => rows<{ blocked_reason: string }>('select blocked_reason from public.participants where id = $1', [BOB]));
    expect(row!.blocked_reason).toBe('abusive');
    await as(NICKII, () => db.query(`select public.unblock_participant($1)`, [BOB]));
    await as(BOB, () => db.query(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'again')`, [BOB]));
  });
});

describe('delete my data', () => {
  it('removes the account and everything attached, keeps a pseudonymous proof', async () => {
    await as(CARL, () => db.query(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'secret')`, [CARL]));
    await as(CARL, () => db.query(
      `insert into public.push_subscriptions (participant_id, kind, endpoint, p256dh, auth) values ($1, 'webpush', 'https://web.push.apple.com/carl', 'k', 'a')`, [CARL]));
    const [before] = await as(NICKII, () => rows<{ pseudonym: string }>('select pseudonym from public.participants where id = $1', [CARL]));
    const pseud = before!.pseudonym;

    await as(CARL, () => db.query(`select public.delete_my_data()`));

    expect(await rows('select 1 from public.participants where id = $1', [CARL])).toHaveLength(0);
    expect(await rows('select 1 from public.messages where participant_id = $1', [CARL])).toHaveLength(0);
    expect(await rows('select 1 from public.push_subscriptions where participant_id = $1', [CARL])).toHaveLength(0);
    expect(await rows('select 1 from auth.users where id = $1', [CARL])).toHaveLength(0);
    const del = await as(NICKII, () => rows<{ pseudonym: string }>('select pseudonym from public.deletion_log'));
    expect(del.map((d) => d.pseudonym)).toEqual([pseud]);
    const log = await as(NICKII, () => rows<{ action: string; participant_id: string | null }>(
      'select action, participant_id from public.consent_log where pseudonym = $1 order by at', [pseud]));
    expect(log.map((l) => l.action)).toEqual(['accepted', 'deleted']);
    expect(log.every((l) => l.participant_id === null)).toBe(true);
  });

  it('other participants are untouched', async () => {
    const alice = await as(ALICE, () => rows('select * from public.messages'));
    expect(alice.length).toBeGreaterThan(0);
  });
});

describe('security (migration 0006)', () => {
  const DAVE = '00000000-0000-0000-0000-0000000000d0';
  const EVE = '00000000-0000-0000-0000-0000000000e0';

  it('push endpoints must be known push services over https', async () => {
    for (const bad of ['http://web.push.apple.com/x', 'https://evil.example/x', 'https://169.254.169.254/latest', 'https://web.push.apple.com.evil.example/x']) {
      await as(ALICE, () => fails(`insert into public.push_subscriptions (participant_id, kind, endpoint, p256dh, auth) values ($1, 'webpush', $2, 'k', 'a')`, [ALICE, bad]));
    }
    for (const ok of ['https://web.push.apple.com/QAbc', 'https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/x']) {
      await as(ALICE, () => db.query(`insert into public.push_subscriptions (participant_id, kind, endpoint, p256dh, auth) values ($1, 'webpush', $2, 'k', 'a')`, [ALICE, ok]));
    }
  });

  it('a participant cannot send more than 20 messages a minute', async () => {
    await db.exec(`insert into auth.users (id) values ('${DAVE}')`);
    await as(DAVE, () => db.query(`select public.record_consent('v2', 'ios', true, false)`));
    for (let i = 0; i < 20; i++) {
      await as(DAVE, () => db.query(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', $2)`, [DAVE, `m${i}`]));
    }
    await as(DAVE, () => fails(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'one too many')`, [DAVE]));
    // Nickii is not limited.
    await as(NICKII, () => db.query(`insert into public.messages (participant_id, sender, body) values ($1, 'nickii', 'reply')`, [DAVE]));
  });

  it('a filter term with % matches literally, not everything', async () => {
    await as(NICKII, () => db.query(`insert into public.blocked_terms (term) values ('100%')`));
    await as(ALICE, () => db.query(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'totally fine text')`, [ALICE]));
    await as(ALICE, () => db.query(`insert into public.messages (participant_id, sender, body) values ($1, 'participant', 'I am 100% sure')`, [ALICE]));
    const m = await as(NICKII, () => rows<{ body: string; flagged: boolean }>(
      `select body, flagged from public.messages where participant_id = $1 and body in ('totally fine text', 'I am 100% sure') order by t_ms`, [ALICE]));
    expect(m.map((x) => x.flagged)).toEqual([false, true]);
  });

  it('realtime live/mask topics are private: own topic or operator only', async () => {
    const topic = async <T,>(user: string | null, t: string, fn: () => Promise<T>): Promise<T> => {
      await db.exec(`select set_config('realtime.topic', '${t}', false)`);
      try { return await as(user, fn); } finally { await db.exec(`select set_config('realtime.topic', '', false)`); }
    };
    await topic(ALICE, `live:${ALICE}`, () => db.query(`insert into realtime.messages (topic, payload) values ($1, '{}')`, [`live:${ALICE}`]));
    await topic(ALICE, `live:${BOB}`, () => fails(`insert into realtime.messages (topic, payload) values ($1, '{}')`, [`live:${BOB}`]));
    await topic(ALICE, `mask:${BOB}`, () => fails(`insert into realtime.messages (topic, payload) values ($1, '{}')`, [`mask:${BOB}`]));
    await topic(NICKII, `live:${BOB}`, () => db.query(`insert into realtime.messages (topic, payload) values ($1, '{}')`, [`live:${BOB}`]));
    const seen = await topic(ALICE, `live:${BOB}`, () => rows('select * from realtime.messages'));
    expect(seen).toHaveLength(0);
    const own = await topic(ALICE, `live:${ALICE}`, () => rows('select * from realtime.messages'));
    expect(own.length).toBeGreaterThanOrEqual(1);
  });

  it('invite mode: new participants need a code with uses left; returning ones do not', async () => {
    await db.exec(`insert into auth.users (id) values ('${EVE}')`);
    await as(NICKII, () => db.query(`update public.operator_status set access_mode = 'invite'`));
    await as(NICKII, () => db.query(`insert into public.invites (code, uses_left, note) values ('ABC123', 1, 'test')`));
    await as(EVE, () => fails(`select public.record_consent('v2', 'ios', true, false)`));
    await as(EVE, () => fails(`select public.record_consent('v2', 'ios', true, false, 'WRONG1')`));
    await as(EVE, () => db.query(`select public.record_consent('v2', 'ios', true, false, 'abc123')`)); // case-insensitive
    const [inv] = await as(NICKII, () => rows<{ uses_left: number }>(`select uses_left from public.invites where code = 'ABC123'`));
    expect(inv!.uses_left).toBe(0);
    // Used up: nobody else can take it. Eve, already a participant, can re-accept without a code.
    const FRANK = '00000000-0000-0000-0000-0000000000f0';
    await db.exec(`insert into auth.users (id) values ('${FRANK}')`);
    await as(FRANK, () => fails(`select public.record_consent('v2', 'ios', true, false, 'ABC123')`));
    await as(EVE, () => db.query(`select public.record_consent('v3', 'ios', true, true)`));
    // Participants cannot read or edit invites; the old client function cannot create accounts.
    expect(await as(EVE, () => rows('select * from public.invites'))).toHaveLength(0);
    await as(FRANK, () => fails(`select public.accept_agreement('v1', 'ios')`));
    await as(NICKII, () => db.query(`update public.operator_status set access_mode = 'open'`));
  });
});
