import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerUser, startApp, type TestApp } from '../support/app.js';

let t: TestApp;
let u: Awaited<ReturnType<typeof registerUser>>;
const api = () => ({
  get: (p: string) => t.http.get('/api' + p).set(u.auth),
  post: (p: string, b?: object) => t.http.post('/api' + p).set(u.auth).send(b ?? {}),
  put: (p: string, b: object) => t.http.put('/api' + p).set(u.auth).send(b),
  patch: (p: string, b: object) => t.http.patch('/api' + p).set(u.auth).send(b),
  del: (p: string) => t.http.delete('/api' + p).set(u.auth),
});

beforeAll(async () => {
  // Start on 2026-12-15 (trial until 12-22) to book sessions, then move to 12-20 so they are finished.
  t = await startApp({}, '2026-12-15T06:00:00Z');
  u = await registerUser(t);
  const c = (await api().post('/clients', { name: 'Финансовая' }).expect(201)).body;
  const book = (date: string, price: number) =>
    api().post('/sessions', { clientId: c.id, date, time: '10:00', priceMinor: price }).expect(201);
  const s1 = (await book('2026-12-16', 8000)).body;
  const s2 = (await book('2026-12-17', 8050)).body;
  await book('2026-12-18', 9000); // stays unpaid
  const s4 = (await book('2026-12-19', 7000)).body;
  await api().post('/sessions', { clientId: c.id, date: '2026-11-30', time: '10:00', priceMinor: 1 }).expect(422);
  t.clock.set('2026-12-20T09:00:00Z');
  await api().put(`/sessions/${s1.id}/payment`, { paid: true }).expect(200);
  await api().put(`/sessions/${s2.id}/payment`, { paid: true, paymentMethod: 'card' }).expect(200);
  await api().post(`/sessions/${s4.id}/no-show`).expect(200);
  // Package sale counts as income on its purchase date.
  await api().post(`/clients/${c.id}/packages`, { sessionsCount: 2, priceMinor: 15000, purchasedOn: '2026-12-15' }).expect(201);
});
afterAll(async () => {
  await t.close();
});

describe('finance', () => {
  it('computes the month overview like the legacy app', async () => {
    await api().put('/finance/tax-settings', { rate: 5.5, base: 'profit' }).expect(200);
    await api().post('/finance/expenses', { period: '2026-12', name: 'Аренда', amountMinor: 10000 }).expect(201);
    const e2 = await api().post('/finance/expenses', { period: '2026-12', name: 'Реклама', amountMinor: 999 }).expect(201);
    await api().patch(`/finance/expenses/${e2.body.id}`, { amountMinor: 1000 }).expect(200);

    const o = await api().get('/finance/overview?month=2026-12').expect(200);
    // done: 16.12 (80, paid), 17.12 (80.50, paid), 18.12 (90, unpaid); 19.12 no-show excluded
    expect(o.body).toMatchObject({
      month: '2026-12',
      sessions: 3,
      minutes: 150,
      incomeMinor: 8000 + 8050 + 15000,
      // the package bought on 15.12 covers the unpaid 18.12 session (legacy write-off)
      waitingMinor: 0,
      expensesMinor: 11000,
    });
    // profit base: (310.50 − 110) × 5.5% = 11.0275 → 11.03 BYN
    expect(o.body.taxMinor).toBe(1103);
    expect(o.body.netMinor).toBe(31050 - 11000 - 1103);
    expect(o.body.hours).toBe(2.5);
    expect(o.body.perHourMinor).toBe(Math.round((31050 - 11000 - 1103) / 2.5));
  });

  it('copies expenses between months', async () => {
    const copied = await api().post('/finance/expenses/copy', { from: '2026-12', to: '2026-11' }).expect(201);
    expect(copied.body.map((e: { name: string }) => e.name)).toEqual(['Аренда', 'Реклама']);
    const o = await api().get('/finance/overview?month=2026-12').expect(200);
    expect(o.body.copyFrom).toContain('2026-11');
    await api().post('/finance/expenses/copy', { from: '2026-12', to: '2026-12' }).expect(422);
  });

  it('builds the tax report and the legacy CSV', async () => {
    await api().put('/finance/tax-settings', { rate: 5, base: 'income' }).expect(200);
    const r = await api().get('/finance/tax-report?period=q0').expect(200);
    expect(r.body.name).toBe('4 кв. 2026');
    expect(r.body.rows.map((x: { month: string }) => x.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(r.body.total).toMatchObject({ sessions: 3, incomeMinor: 31050, expensesMinor: 22000 });
    expect(r.body.rows[2].taxMinor).toBe(Math.round(310.5 * 5));
    const q1 = await api().get('/finance/tax-report?period=q1').expect(200);
    expect(q1.body.name).toBe('3 кв. 2026');
    const y1 = await api().get('/finance/tax-report?period=y1').expect(200);
    expect(y1.body.rows).toHaveLength(12);

    const csv = await api().get('/finance/tax-report?period=q0&format=csv').expect(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.text.charCodeAt(0)).toBe(0xfeff);
    expect(csv.text).toContain('PsyNote — отчёт о доходах: 4 кв. 2026');
    expect(csv.text).toContain('Месяц;Сессий;Доход, BYN;Расходы, BYN;Налог, BYN');
    await api().patch('/me/settings', { currency: 'RUB' }).expect(200);
    const rub = await api().get('/finance/tax-report?period=q0&format=csv').expect(200);
    expect(rub.text).toContain('Доход, RUB');
    await api().patch('/me/settings', { currency: 'BYN' }).expect(200);
    expect(csv.text).toContain('Декабрь 2026;3;310,50;110,00;15,53');
    expect(csv.text).toContain('Итого;3;310,50;220,00;15,53');
  });

  it('reports time stats and technique effectiveness', async () => {
    const tm = await api().get('/insights/time').expect(200);
    expect(tm.body.week).toHaveLength(7);
    expect(tm.body.month.length).toBeGreaterThanOrEqual(4);
    expect(tm.body.totals.noShowRate).toBeGreaterThan(0);
    const te = await api().get('/insights/techniques').expect(200);
    expect(te.body).toEqual([]);
  });

  it('tracks household expenses and budget', async () => {
    await api().put('/household/budget', { monthlyBudgetMinor: 50000 }).expect(200);
    const h = await api().post('/household/expenses', { date: '2026-12-05', amountMinor: 1250, category: 'food', note: 'рынок' }).expect(201);
    await api().post('/household/expenses', { date: '2026-12-06', amountMinor: 500, category: 'cafe' }).expect(201);
    await api().patch(`/household/expenses/${h.body.id}`, { date: '2026-12-05', amountMinor: 1500, category: 'food', note: '' }).expect(200);
    const list = await api().get('/household/expenses?month=2026-12').expect(200);
    expect(list.body).toHaveLength(2);
    const st = await api().get('/household/stats?month=2026-12').expect(200);
    expect(st.body).toMatchObject({ totalMinor: 2000, budgetMinor: 50000 });
    expect(st.body.byCategory).toEqual([
      { category: 'food', amountMinor: 1500 },
      { category: 'cafe', amountMinor: 500 },
    ]);
    expect(st.body.months).toHaveLength(6);
    await api().del(`/household/expenses/${h.body.id}`).expect(200);
    const b = await api().get('/household/budget').expect(200);
    expect(b.body.monthlyBudgetMinor).toBe(50000);
  });
});

describe('journal', () => {
  it('keeps an encrypted diary', async () => {
    const d = await api().post('/diary', { date: '2026-12-20', text: 'Тяжёлый день, много переносов', tag: 'feelings', mood: 2 }).expect(201);
    await api().patch(`/diary/${d.body.id}`, { date: '2026-12-20', text: 'Обновлено', tag: 'reflection', mood: 3 }).expect(200);
    const list = await api().get('/diary?month=2026-12').expect(200);
    expect(list.body[0]).toMatchObject({ text: 'Обновлено', tag: 'reflection', mood: 3 });
    const raw = await t.db.root.execute(sql`select text_enc from diary_entries where id = ${d.body.id}`);
    expect((raw.rows[0] as { text_enc: Buffer }).text_enc.toString('utf8')).not.toContain('Обновлено');
    await api().post('/diary', { date: '2026-12-20', text: '   ' }).expect(400);
    await api().del(`/diary/${d.body.id}`).expect(200);
  });

  it('stores day notes and marks them on the calendar', async () => {
    const n = await api().post('/day-notes', { date: '2026-12-24', text: 'Купить подарки' }).expect(201);
    const cal = await api().get('/calendar?month=2026-12').expect(200);
    expect(cal.body.days.find((x: { date: string }) => x.date === '2026-12-24').hasNote).toBe(true);
    await api().patch(`/day-notes/${n.body.id}`, { date: '2026-12-25', text: 'Перенесено' }).expect(200);
    const list = await api().get('/day-notes?month=2026-12').expect(200);
    expect(list.body).toEqual([expect.objectContaining({ date: '2026-12-25', text: 'Перенесено' })]);
    await api().del(`/day-notes/${n.body.id}`).expect(200);
  });

  it('records supervision and books its cost as an expense', async () => {
    const r = await api()
      .post('/supervision', { type: 'sup', date: '2026-12-15', hours: 1.5, costMinor: 6000, text: 'разбор случая', addExpense: true })
      .expect(201);
    const exp = await api().get('/finance/expenses?month=2026-12').expect(200);
    expect(exp.body.map((e: { name: string }) => e.name)).toContain('Супервизия');
    const tm = await api().get('/insights/time').expect(200);
    expect(tm.body.supervision).toMatchObject({ year: 2026, hoursByType: { sup: 1.5 }, costMinor: 6000 });
    await api().patch(`/supervision/${r.body.id}`, { type: 'sup', date: '2026-12-15', hours: 2, costMinor: 6000, text: '' }).expect(200);
    const list = await api().get('/supervision?year=2026').expect(200);
    expect(list.body[0]).toMatchObject({ hours: 2, text: '' });
    await api().del(`/supervision/${r.body.id}`).expect(200);
    const exp2 = await api().get('/finance/expenses?month=2026-12').expect(200);
    expect(exp2.body.map((e: { name: string }) => e.name)).not.toContain('Супервизия');
  });

  it('keeps supervision topics linked to clients', async () => {
    const clients = await api().get('/clients').expect(200);
    const cid = clients.body[0].id;
    const tp = await api().post('/supervision-topics', { clientId: cid, date: '2026-12-20', text: 'Перенос в терапии' }).expect(201);
    await api().post('/supervision-topics', { clientId: '0190a5b8-7c1e-7000-8000-000000000000', date: '2026-12-20', text: 'x' }).expect(404);
    await api().patch(`/supervision-topics/${tp.body.id}`, { resolved: true }).expect(200);
    const list = await api().get(`/supervision-topics?clientId=${cid}`).expect(200);
    expect(list.body[0]).toMatchObject({ clientName: 'Финансовая', resolved: true });
    await api().del(`/supervision-topics/${tp.body.id}`).expect(200);
  });

  it('keeps a personal crisis plan', async () => {
    expect((await api().get('/crisis-plan').expect(200)).body.text).toBe('');
    await api().put('/crisis-plan', { text: 'Позвонить супервизору' }).expect(200);
    expect((await api().get('/crisis-plan').expect(200)).body.text).toBe('Позвонить супервизору');
  });
});
