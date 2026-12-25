import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loginAdmin, registerUser, startApp, type TestApp } from '../support/app.js';

// Clock: 2026-12-08 09:00Z = 12:00 in Europe/Minsk (Tuesday).
let t: TestApp;
let u: Awaited<ReturnType<typeof registerUser>>;
beforeAll(async () => {
  t = await startApp();
  u = await registerUser(t);
});
afterAll(async () => {
  await t.close();
});

const api = () => ({
  get: (p: string) => t.http.get('/api' + p).set(u.auth),
  post: (p: string, b?: object) => t.http.post('/api' + p).set(u.auth).send(b ?? {}),
  put: (p: string, b: object) => t.http.put('/api' + p).set(u.auth).send(b),
  patch: (p: string, b: object) => t.http.patch('/api' + p).set(u.auth).send(b),
  del: (p: string) => t.http.delete('/api' + p).set(u.auth),
});

async function newClient(name = 'Мария Иванова') {
  const res = await api().post('/clients', { name, contact: '+375 29 000-00-00', request: 'тревога, бессонница' }).expect(201);
  return res.body as { id: string; name: string };
}

describe('clients', () => {
  it('creates, updates, searches and stores sensitive fields encrypted', async () => {
    const c = await newClient('Секретная Клиентка');
    await api().patch(`/clients/${c.id}`, { request: 'панические атаки в метро', mode: 'offline' }).expect(200);
    const detail = await api().get(`/clients/${c.id}`).expect(200);
    expect(detail.body).toMatchObject({ name: 'Секретная Клиентка', mode: 'offline', request: 'панические атаки в метро' });

    const raw = await t.db.root.execute(sql`select name_enc, request_enc from clients where id = ${c.id}`);
    const row = raw.rows[0] as { name_enc: Buffer; request_enc: Buffer };
    expect(row.name_enc.toString('utf8')).not.toContain('Секретная');
    expect(row.request_enc.toString('utf8')).not.toContain('панические');

    const byName = await api().get('/clients?q=секретная').expect(200);
    expect(byName.body.map((x: { id: string }) => x.id)).toContain(c.id);
    const byText = await api().get(`/clients?q=${encodeURIComponent('метро')}&searchNotes=true`).expect(200);
    expect(byText.body.find((x: { id: string }) => x.id === c.id).match).toContain('метро');
  });

  it('keeps the client time zone and exposes it on sessions', async () => {
    const c = await api().post('/clients', { name: 'Москвичка', timezone: 'Europe/Moscow' }).expect(201);
    expect(c.body.timezone).toBe('Europe/Moscow');
    await api().post('/clients', { name: 'Марсианка', timezone: 'Mars/Olympus' }).expect(422);
    const s = await api().post('/sessions', { clientId: c.body.id, date: '2026-12-21', time: '12:00', priceMinor: 1 }).expect(201);
    expect(s.body.clientTimezone).toBe('Europe/Moscow');
    const upd = await api().patch(`/clients/${c.body.id}`, { timezone: null }).expect(200);
    expect(upd.body.timezone).toBeNull();
  });

  it('manages goals, notes and scales', async () => {
    const c = await newClient();
    const g = await api().post(`/clients/${c.id}/goals`, { text: 'Спать 7 часов' }).expect(201);
    await api().patch(`/clients/${c.id}/goals/${g.body.id}`, { text: 'Спать 8 часов' }).expect(200);
    const n = await api().post(`/clients/${c.id}/notes`, { date: '2026-12-08', text: 'Первая встреча, контакт хороший' }).expect(201);
    await api().patch(`/client-notes/${n.body.id}`, { date: '2026-12-08', text: 'Исправлено' }).expect(200);
    const notes = await api().get(`/clients/${c.id}/notes`).expect(200);
    expect(notes.body).toEqual([expect.objectContaining({ text: 'Исправлено' })]);

    await api().post(`/clients/${c.id}/scales`, { type: 'wb', date: '2026-12-08', score: 4 }).expect(201);
    await api().post(`/clients/${c.id}/scales`, { type: 'wb', date: '2026-12-08', score: 6 }).expect(201);
    const phq = await api()
      .post(`/clients/${c.id}/scales`, { type: 'phq9', date: '2026-12-08', answers: [1, 1, 2, 2, 1, 1, 1, 0, 1] })
      .expect(201);
    expect(phq.body).toMatchObject({ score: 10, level: 'умеренная депрессия', item9: 1 });
    const scales = await api().get(`/clients/${c.id}/scales`).expect(200);
    expect(scales.body.filter((s: { type: string }) => s.type === 'wb')).toHaveLength(1);
    await api().del(`/scales/${phq.body.id}`).expect(200);
    await api().del(`/client-notes/${n.body.id}`).expect(200);
    await api().del(`/clients/${c.id}/goals/${g.body.id}`).expect(200);
    const detail = await api().get(`/clients/${c.id}`).expect(200);
    expect(detail.body.goals).toEqual([]);
  });
});

describe('client documentation (Polish act of 2026, Art. 28)', () => {
  it('stores the identity encrypted and gathers held sessions with their notes', async () => {
    const c = await newClient('К-17');
    const identity = {
      fullName: 'Anna Kowalska',
      birthDate: '1990-04-02',
      address: 'ul. Długa 1, Warszawa',
      pesel: '90040212345',
      idDocument: '',
      representatives: '',
    };
    const upd = await api().patch(`/clients/${c.id}`, { identity }).expect(200);
    expect(upd.body.identity).toEqual(identity);
    expect(upd.body.name).toBe('К-17');

    const raw = await t.db.root.execute(sql`select identity_enc from clients where id = ${c.id}`);
    expect((raw.rows[0] as { identity_enc: Buffer }).identity_enc.toString('utf8')).not.toContain('Kowalska');

    // An identity with nothing filled in is none.
    const blank = await api().patch(`/clients/${c.id}`, { identity: { ...identity, fullName: ' ', birthDate: null, address: '', pesel: '' } });
    expect(blank.body.identity).toBeNull();

    const held = await api().post('/sessions', { clientId: c.id, date: '2026-12-08', time: '18:00', priceMinor: 8000 }).expect(201);
    await api().put(`/sessions/${held.body.id}/note`, { did: 'Wywiad wstępny', obs: 'Napięcie', hw: 'Dziennik snu', plan: 'Psychoedukacja' }).expect(200);
    const later = await api().post('/sessions', { clientId: c.id, date: '2026-12-16', time: '18:00', priceMinor: 8000 }).expect(201);
    const cancelled = await api().post('/sessions', { clientId: c.id, date: '2026-12-08', time: '19:30', priceMinor: 8000 }).expect(201);
    await api().post(`/sessions/${cancelled.body.id}/cancel`, {}).expect(200);
    await api().post(`/clients/${c.id}/notes`, { date: '2026-12-08', text: 'Prosi o fakturę' }).expect(201);

    t.clock.set('2026-12-09T09:00:00Z');
    try {
      const doc = await api().get(`/clients/${c.id}/documentation`).expect(200);
      expect(doc.body.sessions.map((s: { id: string }) => s.id)).toEqual([held.body.id]);
      expect(doc.body.sessions[0]).toMatchObject({
        date: '2026-12-08',
        time: '18:00',
        durationMin: 50,
        note: { did: 'Wywiad wstępny', obs: 'Napięcie', hw: 'Dziennik snu', plan: 'Psychoedukacja' },
      });
      expect(doc.body.sessions.some((s: { id: string }) => s.id === later.body.id)).toBe(false);
      expect(doc.body.notes).toEqual([expect.objectContaining({ date: '2026-12-08', text: 'Prosi o fakturę' })]);
    } finally {
      t.clock.set('2026-12-08T09:00:00Z');
    }
  });

  it('keeps the psychologist details in the settings', async () => {
    const docProfile = { fullName: 'Olena Nowak', registerNumber: 'PL-123', practiceName: 'Gabinet', practiceAddress: 'Kraków' };
    const res = await api().patch('/me/settings', { docProfile }).expect(200);
    expect(res.body.docProfile).toEqual(docProfile);
    expect((await api().get('/me/settings').expect(200)).body.docProfile).toEqual(docProfile);
  });
});

describe('booking', () => {
  it('books, rejects conflicts and past times, and remembers services', async () => {
    const c = await newClient('Олег');
    const s = await api()
      .post('/sessions', { clientId: c.id, date: '2026-12-09', time: '10:00', priceMinor: 8000, serviceName: 'Консультация' })
      .expect(201);
    expect(s.body).toMatchObject({ date: '2026-12-09', time: '10:00', durationMin: 50, timing: 'later', clientName: 'Олег' });
    const conflict = await api().post('/sessions', { clientId: c.id, date: '2026-12-09', time: '10:30', priceMinor: 8000 }).expect(409);
    expect(conflict.body.error.code).toBe('SLOT_TAKEN');
    await api().post('/sessions', { clientId: c.id, date: '2026-12-08', time: '11:30', priceMinor: 8000 }).expect(422);
    await api().post('/sessions', { clientId: c.id, date: '2026-12-08', time: '14:00', priceMinor: 8000 }).expect(201);

    const services = await api().get('/services').expect(200);
    expect(services.body).toEqual([expect.objectContaining({ name: 'Консультация', priceMinor: 8000 })]);

    const avail = await api().get('/schedule/availability?date=2026-12-09').expect(200);
    expect(avail.body.slots.find((x: { time: string }) => x.time === '10:00').taken).toBe(true);
    expect(avail.body.slots.find((x: { time: string }) => x.time === '11:30').taken).toBe(false);
  });

  it('creates a client by name when booking', async () => {
    const s = await api()
      .post('/sessions', { newClientName: 'Новенькая', date: '2026-12-10', time: '17:00', priceMinor: 7000, mode: 'offline' })
      .expect(201);
    const c = await api().get(`/clients/${s.body.clientId}`).expect(200);
    expect(c.body).toMatchObject({ name: 'Новенькая', mode: 'offline' });
  });
});

describe('weekly series, vacations and archive', () => {
  it('materializes the series to the horizon and cancels vacation occurrences', async () => {
    await api().post('/vacations', { from: '2026-12-28', to: '2027-01-04' }).expect(201);
    const c = await newClient('Серийный Клиент');
    const s = await api()
      .post('/sessions', { clientId: c.id, date: '2026-12-11', time: '18:30', priceMinor: 9000, repeatWeekly: true })
      .expect(201);
    expect(s.body.recurring).toBe(true);
    const all = await api().get(`/sessions?from=2026-12-01&to=2027-03-01&clientId=${c.id}&includeCancelled=true`).expect(200);
    const dates = all.body.map((x: { date: string; status: string }) => `${x.date}:${x.status}`);
    expect(dates[0]).toBe('2026-12-11:scheduled');
    expect(dates).toContain('2027-01-01:cancelled');
    expect(all.body.at(-1).date).toBe('2027-02-05');
    expect(all.body).toHaveLength(9);

    // Calendar marks the vacation and the cancelled occurrence.
    const cal = await api().get('/calendar?month=2027-01').expect(200);
    const jan1 = cal.body.days.find((d: { date: string }) => d.date === '2027-01-01');
    expect(jan1).toMatchObject({ sessions: 0, cancelled: 1 });
    expect(jan1.dayOff).toMatch(/^Отпуск до 4 января/);

    // Archiving stops the series: future occurrences are cancelled.
    await api().post(`/clients/${c.id}/archive`, { date: '2026-12-20', reason: 'goal_reached', summary: 'итоги' }).expect(200);
    const after = await api().get(`/sessions?from=2026-12-21&to=2027-03-01&clientId=${c.id}`).expect(200);
    expect(after.body).toEqual([]);
    const archived = await api().get('/clients?status=archived').expect(200);
    expect(archived.body.map((x: { id: string }) => x.id)).toContain(c.id);
    await api().post('/sessions', { clientId: c.id, date: '2026-12-30', time: '10:00', priceMinor: 1 }).expect(422);
    await api().post(`/clients/${c.id}/unarchive`).expect(200);
  });

  it('reschedules one occurrence or the following ones', async () => {
    const c = await newClient('Перенос');
    const first = await api()
      .post('/sessions', { clientId: c.id, date: '2026-12-14', time: '15:30', priceMinor: 8000, repeatWeekly: true })
      .expect(201);
    const list = await api().get(`/sessions?from=2026-12-14&to=2027-03-01&clientId=${c.id}`).expect(200);
    const second = list.body[1];
    // Move only this occurrence.
    await api().patch(`/sessions/${second.id}`, { date: '2026-12-22', time: '15:30' }).expect(200);
    const l2 = await api().get(`/sessions?from=2026-12-14&to=2026-12-31&clientId=${c.id}`).expect(200);
    // 2026-12-28 falls into the vacation added above, so it is cancelled and hidden.
    expect(l2.body.map((x: { date: string }) => x.date)).toEqual(['2026-12-14', '2026-12-22']);

    // Move the series from the first occurrence on to Wednesdays.
    await api().patch(`/sessions/${first.body.id}`, { date: '2026-12-16', time: '11:30', scope: 'following' }).expect(200);
    const l3 = await api().get(`/sessions?from=2026-12-14&to=2027-01-10&clientId=${c.id}`).expect(200);
    expect(l3.body.map((x: { date: string; time: string }) => `${x.date} ${x.time}`)).toEqual([
      '2026-12-16 11:30',
      '2026-12-23 11:30',
      '2027-01-06 11:30',
    ]);

    // Turning "repeat" off stops the series.
    await api().patch(`/sessions/${l3.body[1].id}`, { date: '2026-12-23', time: '11:30', repeatWeekly: false }).expect(200);
    const l4 = await api().get(`/sessions?from=2026-12-24&to=2027-03-01&clientId=${c.id}`).expect(200);
    expect(l4.body).toEqual([]);
  });
});

describe('day flow: today, payments, packages', () => {
  it('shows today, unpaid sessions, and charges packages', async () => {
    const c = await newClient('Пакетная');
    const a = await api().post('/sessions', { clientId: c.id, date: '2026-12-08', time: '17:00', priceMinor: 8000 }).expect(201);
    const b = await api().post('/sessions', { clientId: c.id, date: '2026-12-09', time: '14:00', priceMinor: 8000 }).expect(201);

    const today = await api().get('/today').expect(200);
    expect(today.body.date).toBe('2026-12-08');
    expect(today.body.now).toBe('12:00');
    expect(today.body.sessions.map((s: { id: string }) => s.id)).toContain(a.body.id);
    expect(today.body.freeSlots).not.toContain('17:00');
    expect(today.body.week).toHaveLength(7);

    // Next day 12:00: session A is done and unpaid.
    t.clock.set('2026-12-09T09:00:00Z');
    const t2 = await api().get('/today').expect(200);
    expect(t2.body.unpaid.map((s: { id: string }) => s.id)).toContain(a.body.id);
    const d1 = await api().get(`/clients/${c.id}`).expect(200);
    expect(d1.body.stats).toMatchObject({ sessionsDone: 1, debtMinor: 8000 });

    // A package bought yesterday covers the finished unpaid session.
    await api().post(`/clients/${c.id}/packages`, { sessionsCount: 4, priceMinor: 28000, purchasedOn: '2026-12-08' }).expect(201);
    const sa = await api().get(`/sessions/${a.body.id}`).expect(200);
    expect(sa.body).toMatchObject({ paid: true });
    expect(sa.body.packageId).toBeTruthy();
    const d2 = await api().get(`/clients/${c.id}`).expect(200);
    expect(d2.body.packages[0]).toMatchObject({ used: 1, sessionsCount: 4 });
    expect(d2.body.stats.debtMinor).toBe(0);

    // Exclude from the package, then pay in cash.
    await api().put(`/sessions/${a.body.id}/package`, { noPackage: true }).expect(200);
    const paid = await api().put(`/sessions/${a.body.id}/payment`, { paid: true, paymentMethod: 'card' }).expect(200);
    expect(paid.body).toMatchObject({ paid: true, packageId: null, paymentMethod: 'card' });

    // Notes, techniques, goal marks, load.
    const goal = await api().post(`/clients/${c.id}/goals`, { text: 'Меньше тревоги' }).expect(201);
    await api().put(`/sessions/${a.body.id}/note`, { did: 'дыхание', obs: '', hw: 'дневник тревоги', plan: 'КПТ' }).expect(200);
    await api()
      .put(`/sessions/${a.body.id}/techniques`, { techniques: [{ slug: 'grounding-54321', title: 'Заземление', rating: 2 }] })
      .expect(200);
    await api().put(`/sessions/${a.body.id}/goal-marks`, { marks: { [goal.body.id]: 1 } }).expect(200);
    await api().put(`/sessions/${a.body.id}/goal-marks`, { marks: { '0190a5b8-7c1e-7000-8000-000000000000': 1 } }).expect(404);
    await api().put(`/sessions/${a.body.id}/load`, { load: 4 }).expect(200);
    const detailB = await api().get(`/sessions/${b.body.id}`).expect(200);
    expect(detailB.body.previousNote).toMatchObject({ sessionId: a.body.id, hw: 'дневник тревоги', plan: 'КПТ' });

    const raw = await t.db.root.execute(sql`select note_enc from sessions where id = ${a.body.id}`);
    expect((raw.rows[0] as { note_enc: Buffer }).note_enc.toString('utf8')).not.toContain('дневник');

    const progress = await api().get(`/clients/${c.id}/progress`).expect(200);
    expect(progress.body.goals[0]).toMatchObject({ closer: 1 });
    expect(progress.body.load).toEqual([{ date: '2026-12-08', load: 4 }]);
    const techs = await api().get(`/clients/${c.id}/techniques`).expect(200);
    expect(techs.body[0]).toMatchObject({ slug: 'grounding-54321', times: 1, worked: 1 });
    const history = await api().get(`/clients/${c.id}/history`).expect(200);
    expect(history.body[0].id).toBe(b.body.id);

    // Cancel / no-show / restore.
    await api().post(`/sessions/${a.body.id}/cancel`).expect(422); // paid
    await api().post(`/sessions/${b.body.id}/no-show`).expect(200);
    await api().post(`/sessions/${b.body.id}/restore`).expect(200);
    await api().post(`/sessions/${b.body.id}/cancel`).expect(200);
    const cancelled = await api().get(`/sessions/${b.body.id}`).expect(200);
    expect(cancelled.body.status).toBe('cancelled');
    await api().del(`/sessions/${b.body.id}`).expect(200);
    await api().get(`/sessions/${b.body.id}`).expect(404);
    t.clock.set('2026-12-08T09:00:00Z');
  });
});

describe('settings', () => {
  it('updates work settings and services', async () => {
    const w = await api().put('/settings/work', { workDays: [1, 2, 3, 4, 5], defaultDurationMin: 60, slots: ['18:00', '09:00'] }).expect(200);
    expect(w.body).toEqual({ workDays: [1, 2, 3, 4, 5], defaultDurationMin: 60, slots: ['09:00', '18:00'] });
    const avail = await api().get('/schedule/availability?date=2026-12-13').expect(200);
    expect(avail.body.dayOff).toBe('Выходной день');
    const svc = await api().post('/services', { name: 'Пара', priceMinor: 12000 }).expect(201);
    await api().post('/services', { name: 'пара', priceMinor: 1 }).expect(409);
    const archivedSvc = await api().patch(`/services/${svc.body.id}`, { archived: true }).expect(200);
    expect(archivedSvc.body).toMatchObject({ archived: true, priceMinor: 12000, name: 'Пара' });
    await api().del(`/services/${svc.body.id}`).expect(200);
    const vac = await api().get('/vacations').expect(200);
    await api().del(`/vacations/${vac.body[0].id}`).expect(200);
    await api().put('/settings/work', { workDays: [0, 1, 2, 3, 4, 5, 6], defaultDurationMin: 50, slots: ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'] }).expect(200);
  });
});

describe('tenant isolation and subscription', () => {
  it('hides other owners data behind 404', async () => {
    const c = await newClient('Чужой');
    const s = await api().post('/sessions', { clientId: c.id, date: '2026-12-15', time: '10:00', priceMinor: 1000 }).expect(201);
    const other = await registerUser(t, 'Другой Психолог');
    await t.http.get(`/api/clients/${c.id}`).set(other.auth).expect(404);
    await t.http.get(`/api/sessions/${s.body.id}`).set(other.auth).expect(404);
    await t.http.patch(`/api/clients/${c.id}`).set(other.auth).send({ name: 'x' }).expect(404);
    await t.http.put(`/api/sessions/${s.body.id}/payment`).set(other.auth).send({ paid: true }).expect(404);
    await t.http
      .post('/api/sessions')
      .set(other.auth)
      .send({ clientId: c.id, date: '2026-12-16', time: '10:00', priceMinor: 1 })
      .expect(404);
    const list = await t.http.get('/api/clients').set(other.auth).expect(200);
    expect(list.body).toEqual([]);
  });

  it('turns the app read-only when the subscription expires', async () => {
    const admin = await loginAdmin(t);
    const v = await registerUser(t);
    await t.http
      .put(`/api/admin/users/${v.id}/subscription`)
      .set(admin.auth)
      .send({ kind: 'trial', expiresAt: '2026-12-01' })
      .expect(200);
    const res = await t.http.post('/api/clients').set(v.auth).send({ name: 'Нельзя' }).expect(402);
    expect(res.body.error.code).toBe('SUBSCRIPTION_EXPIRED');
    await t.http.get('/api/clients').set(v.auth).expect(200);
    await t.http.patch('/api/me/settings').set(v.auth).send({ theme: 'dark' }).expect(200);
  });
});
