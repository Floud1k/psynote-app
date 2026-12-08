import { readFileSync } from 'node:fs';
import { decryptBackup } from '@psynote/legacy';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { registerUser, startApp, type TestApp } from '../support/app.js';

let t: TestApp;
let u: Awaited<ReturnType<typeof registerUser>>;
const api = () => ({
  get: (p: string) => t.http.get('/api' + p).set(u.auth),
  post: (p: string, b?: object) => t.http.post('/api' + p).set(u.auth).send(b ?? {}),
});

beforeAll(async () => {
  t = await startApp();
  u = await registerUser(t);
});
afterAll(async () => {
  await t.close();
});

describe('legacy import and export', () => {
  it('decrypts in the "browser", previews, imports and exposes the data through the API', async () => {
    const file = readFileSync(new URL('../../../../packages/legacy/fixtures/backup.v1.enc.json', import.meta.url), 'utf8');
    const payload = JSON.parse(await decryptBackup(file, 'fixture-pass'));

    // Existing data is replaced by the import.
    await api().post('/clients', { name: 'Будет удалён' }).expect(201);
    const preview = await api().post('/portability/import/preview', payload).expect(200);
    expect(preview.body.counts).toMatchObject({ clients: 3, sessions: 8, series: 1 });
    expect(preview.body.existing).toEqual({ clients: 1, sessions: 0 });

    const res = await api().post('/portability/import', payload).expect(200);
    expect(res.body.counts.clients).toBe(3);

    const clients = await api().get('/clients?status=all').expect(200);
    expect(clients.body.map((c: { name: string }) => c.name).sort()).toEqual(['Анна Тестовая', 'Борис Новый', 'Вера Архивная']);
    const anna = clients.body.find((c: { name: string }) => c.name === 'Анна Тестовая');
    const detail = await api().get(`/clients/${anna.id}`).expect(200);
    expect(detail.body.goals).toHaveLength(1);
    expect(detail.body.packages[0]).toMatchObject({ sessionsCount: 4 });

    // The series continues weekly after import (reconcile extends it to the horizon).
    const future = await api().get(`/sessions?from=2026-12-12&to=2027-02-15&clientId=${anna.id}&includeCancelled=true`).expect(200);
    expect(future.body.length).toBeGreaterThan(5);
    expect(future.body.find((s: { date: string }) => s.date === '2027-01-01')?.status).toBe('cancelled'); // vacation

    const settings = await api().get('/me/settings').expect(200);
    expect(settings.body.theme).toBe('light');
    const work = await api().get('/settings/work').expect(200);
    expect(work.body.workDays).toEqual([1, 2, 3, 4, 5]);
    const tax = await api().get('/finance/tax-settings').expect(200);
    expect(tax.body).toEqual({ rate: 5.5, base: 'profit' });
    const custom = await api().get('/catalog/techniques/my-abc12').expect(200);
    expect(custom.body.title).toBe('Моя техника «Облака»');
    const lib = await api().get('/library').expect(200);
    expect(lib.body).toMatchObject({ favorites: ['grounding-54321', 'my-abc12'], customCount: 1, overrideCount: 1, noteCount: 2 });
    const diary = await api().get('/diary').expect(200);
    expect(diary.body).toHaveLength(2);

    // Re-import replaces instead of duplicating.
    await api().post('/portability/import', payload).expect(200);
    const again = await api().get('/clients?status=all').expect(200);
    expect(again.body).toHaveLength(3);

    const exp = await api().get('/portability/export').expect(200);
    expect(exp.headers['content-disposition']).toMatch(/psynote-export-/);
    expect(exp.body).toMatchObject({ format: 'psynote-export', version: 2 });
    expect(exp.body.clients).toHaveLength(3);
    expect(exp.body.sessions.length).toBeGreaterThan(8);
    expect(exp.body.library.custom[0].slug).toBe('my-abc12');
    expect(exp.body.crisisPlan).toBe('Позвонить супервизору');
    expect(JSON.stringify(exp.body)).not.toMatch(/ownerId/);
  });

  it('rejects malformed payloads', async () => {
    await api().post('/portability/import', { nope: true }).expect(400);
  });
});
