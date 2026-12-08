import { createSearchEngine, defaultSearchConfig, TECHNIQUES } from '@psynote/catalog';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loginAdmin, registerUser, startApp, type TestApp } from '../support/app.js';

let t: TestApp;
let u: Awaited<ReturnType<typeof registerUser>>;
let admin: Awaited<ReturnType<typeof loginAdmin>>;
const api = () => ({
  get: (p: string) => t.http.get('/api' + p).set(u.auth),
  post: (p: string, b?: object) => t.http.post('/api' + p).set(u.auth).send(b ?? {}),
  put: (p: string, b?: object) => t.http.put('/api' + p).set(u.auth).send(b ?? {}),
  patch: (p: string, b: object) => t.http.patch('/api' + p).set(u.auth).send(b),
  del: (p: string) => t.http.delete('/api' + p).set(u.auth),
});
const adm = () => ({
  get: (p: string) => t.http.get('/api/admin' + p).set(admin.auth),
  post: (p: string, b: object) => t.http.post('/api/admin' + p).set(admin.auth).send(b),
  put: (p: string, b: object) => t.http.put('/api/admin' + p).set(admin.auth).send(b),
  patch: (p: string, b: object) => t.http.patch('/api/admin' + p).set(admin.auth).send(b),
  del: (p: string) => t.http.delete('/api/admin' + p).set(admin.auth),
});

const fields = (title: string, keywords = '') => ({
  title,
  modality: 'cbt',
  formats: ['individual'],
  durationMin: 10,
  goal: 'Снизить тревогу',
  materials: [],
  steps: ['Шаг 1'],
  reflection: [],
  limits: [],
  keywords,
});

beforeAll(async () => {
  t = await startApp();
  u = await registerUser(t);
  admin = await loginAdmin(t);
});
afterAll(async () => {
  await t.close();
});

describe('catalog', () => {
  it('serves the seeded catalog and metadata', async () => {
    const meta = await api().get('/catalog/meta').expect(200);
    expect(meta.body.modalities).toHaveLength(20);
    expect(meta.body.formats.map((f: { key: string }) => f.key)).toEqual(['individual', 'couple', 'family', 'group', 'child', 'online']);
    expect(meta.body.timeBuckets).toHaveLength(4);
    const art = meta.body.modalities.find((m: { key: string }) => m.key === 'art');
    expect(art.count).toBe(36);

    const all = await api().get('/catalog/techniques').expect(200);
    expect(all.body).toHaveLength(149);
    const m = await api().get('/catalog/modalities/cbt').expect(200);
    expect(m.body).toMatchObject({ key: 'cbt', name: 'КПТ', techniqueCount: 28 });
    expect(m.body.theses.length).toBeGreaterThan(0);
    await api().get('/catalog/modalities/NOPE!').expect(404);
    await api().get('/catalog/modalities/nope').expect(404);
  });

  it('searches exactly like the engine over the seeded data', async () => {
    const engine = createSearchEngine(defaultSearchConfig());
    const index = engine.buildIndex(TECHNIQUES);
    for (const q of ['Панические атаки', 'ребенок 6 лет страхи', 'Муж пьёт', 'КПТ тревога']) {
      const res = await api().get(`/catalog/techniques?q=${encodeURIComponent(q)}`).expect(200);
      const expected = engine.search(index, q).map((h) => h.t.id);
      expect(res.body.map((x: { slug: string }) => x.slug)).toEqual(expected);
    }
    const res = await api().get(`/catalog/techniques?q=${encodeURIComponent('паника')}`).expect(200);
    expect(res.body[0].reasons).toContain('паника');
  });

  it('filters by modality, format, time and source', async () => {
    const r = await api().get('/catalog/techniques?modality=art&format=child&time=t15').expect(200);
    expect(r.body.length).toBeGreaterThan(0);
    for (const x of r.body) {
      expect(x.modality).toBe('art');
      expect(x.formats).toContain('child');
      expect(x.durationMin).toBeLessThanOrEqual(15);
    }
  });

  it('returns a technique with similar ones', async () => {
    const tq = await api().get('/catalog/techniques/grounding-54321').expect(200);
    expect(tq.body).toMatchObject({ slug: 'grounding-54321', source: 'base', overridden: false, favorite: false });
    expect(tq.body.steps.length).toBeGreaterThan(3);
    const sim = await api().get('/catalog/techniques/grounding-54321/similar').expect(200);
    expect(sim.body.length).toBeGreaterThan(0);
    expect(sim.body.length).toBeLessThanOrEqual(4);
    expect(sim.body[0].score).toBeGreaterThanOrEqual(3);
    await api().get('/catalog/techniques/does-not-exist').expect(404);
    await api().get('/catalog/techniques/Bad Slug').expect(404);
  });
});

describe('library', () => {
  it('manages favorites, recents and encrypted notes', async () => {
    await api().put('/library/favorites/grounding-54321').expect(200);
    await api().put('/library/favorites/nope-nope').expect(404);
    const favs = await api().get('/catalog/techniques?source=favorites').expect(200);
    expect(favs.body.map((x: { slug: string }) => x.slug)).toEqual(['grounding-54321']);
    for (const s of TECHNIQUES.slice(0, 10)) {
      t.clock.advance(1000);
      await api().post(`/library/recents/${s.id}`).expect(200);
    }
    const lib = await api().get('/library').expect(200);
    expect(lib.body.recents).toHaveLength(8);
    expect(lib.body.recents[0]).toBe(TECHNIQUES[9]!.id);
    expect(lib.body.favorites).toEqual(['grounding-54321']);

    const n = await api().post('/library/techniques/grounding-54321/notes', { text: 'Хорошо зашло с подростком' }).expect(201);
    const notes = await api().get('/library/techniques/grounding-54321/notes').expect(200);
    expect(notes.body[0]).toMatchObject({ text: 'Хорошо зашло с подростком' });
    await api().del(`/library/notes/${n.body.id}`).expect(200);
    await api().del('/library/favorites/grounding-54321').expect(200);
  });

  it('overrides base techniques and finds them by the new text', async () => {
    const o = await api().put('/library/overrides/grounding-54321', fields('Моё заземление «Тюльпан»', 'тюльпан')).expect(200);
    expect(o.body).toMatchObject({ title: 'Моё заземление «Тюльпан»', overridden: true, source: 'base' });
    expect(o.body.tags.panic).toBe(3); // curated tags survive the edit
    const hits = await api().get(`/catalog/techniques?q=${encodeURIComponent('тюльпан')}`).expect(200);
    expect(hits.body[0].slug).toBe('grounding-54321');
    const mine = await api().get('/catalog/techniques?source=mine').expect(200);
    expect(mine.body.map((x: { slug: string }) => x.slug)).toContain('grounding-54321');
    const reset = await api().del('/library/overrides/grounding-54321').expect(200);
    expect(reset.body.overridden).toBe(false);
  });

  it('creates own techniques that search finds by their keywords', async () => {
    const c = await api().post('/library/custom', fields('Авторская «Облака»', 'панические атаки, бессонница')).expect(201);
    expect(c.body.slug).toMatch(/^my-/);
    expect(c.body.source).toBe('custom');
    const hits = await api().get(`/catalog/techniques?q=${encodeURIComponent('бессонница')}`).expect(200);
    expect(hits.body.map((x: { slug: string }) => x.slug)).toContain(c.body.slug);
    await api().patch(`/library/custom/${c.body.slug}`, fields('Облака 2')).expect(200);
    await api().put(`/library/overrides/${c.body.slug}`, fields('x')).expect(422);
    await api().put(`/library/favorites/${c.body.slug}`).expect(200);
    await api().post(`/library/techniques/${c.body.slug}/notes`, { text: 'заметка' }).expect(201);

    // Other users don't see it.
    const other = await registerUser(t);
    await t.http.get(`/api/catalog/techniques/${c.body.slug}`).set(other.auth).expect(404);

    await api().del(`/library/custom/${c.body.slug}`).expect(200);
    const lib = await api().get('/library').expect(200);
    expect(lib.body.favorites).not.toContain(c.body.slug);
    expect(lib.body.noteCount).toBe(0);
    await api().post('/library/custom', { ...fields(''), title: '' }).expect(400);
  });
});

describe('admin catalog', () => {
  it('creates, edits and archives techniques, refreshing the search', async () => {
    const created = await adm()
      .post('/catalog/techniques', { slug: 'admin-new-tech', ...fields('Новая админская техника «Маяк»', 'маяк'), tags: { anxiety: 3 } })
      .expect(201);
    expect(created.body).toMatchObject({ slug: 'admin-new-tech', status: 'published', version: 1 });
    await adm().post('/catalog/techniques', { slug: 'admin-new-tech', ...fields('Дубль') }).expect(409);
    await adm().post('/catalog/techniques', { slug: 'my-reserved', ...fields('X') }).expect(422);
    await adm().post('/catalog/techniques', { slug: 'bad-tags', ...fields('X'), tags: { nope: 2 } }).expect(422);
    await adm().post('/catalog/techniques', { slug: 'bad-mod', ...fields('X'), modality: 'zzz' }).expect(422);

    const found = await api().get(`/catalog/techniques?q=${encodeURIComponent('маяк')}`).expect(200);
    expect(found.body[0].slug).toBe('admin-new-tech');

    const upd = await adm().patch(`/catalog/techniques/${created.body.id}`, { durationMin: 25 }).expect(200);
    expect(upd.body).toMatchObject({ durationMin: 25, version: 2, title: 'Новая админская техника «Маяк»', keywords: 'маяк' });
    expect(upd.body.tags).toEqual({ anxiety: 3 });

    const one = await adm().get(`/catalog/techniques/${created.body.id}`).expect(200);
    expect(one.body.usage).toEqual({ sessions: 0, favorites: 0 });

    await adm().del(`/catalog/techniques/${created.body.id}`).expect(200);
    const gone = await api().get(`/catalog/techniques?q=${encodeURIComponent('маяк')}`).expect(200);
    expect(gone.body.map((x: { slug: string }) => x.slug)).not.toContain('admin-new-tech');
    const list = await adm().get('/catalog/techniques').expect(200);
    expect(list.body.find((x: { slug: string }) => x.slug === 'admin-new-tech').status).toBe('archived');
  });

  it('edits the vocabulary and changes how search understands queries', async () => {
    const vocab = await adm().get('/catalog/vocabulary').expect(200);
    expect(vocab.body.concepts).toHaveLength(52);
    await adm().post('/catalog/formats', { key: 'retreat', label: 'Выезд', sort: 9 }).expect(201);
    await adm().post('/catalog/formats', { key: 'retreat', label: 'Выезд' }).expect(409);
    await adm().put('/catalog/formats/retreat', { key: 'retreat', label: 'Выездная группа' }).expect(200);
    await adm().del('/catalog/formats/individual').expect(422);
    await adm().del('/catalog/formats/retreat').expect(200);

    const before = await adm().get(`/catalog/search-lab?q=${encodeURIComponent('кошмары у кота')}`).expect(200);
    expect(before.body.parsed.concepts).toContain('sleep');
    await adm()
      .post('/catalog/concepts', { id: 'pets', label: 'питомцы', stems: ['кот', 'кота', 'кошк', 'собак'] })
      .expect(201);
    await adm().post('/catalog/concepts', { id: 'bad_alias', label: 'x', stems: ['x'], aliasOf: 'nope' }).expect(422);
    const after = await adm().get(`/catalog/search-lab?q=${encodeURIComponent('кошмары у кота')}`).expect(200);
    expect(after.body.parsed.concepts).toContain('pets');
    await adm().put('/catalog/concepts/pets', { id: 'pets', label: 'животные', stems: ['кот'] }).expect(200);
    await adm().del('/catalog/concepts/family').expect(422); // "relatives" aliases it
    await adm().del('/catalog/concepts/pets').expect(200);

    await adm()
      .post('/catalog/modalities', { key: 'ifs', name: 'Внутренние семейные системы', aliases: [' ifs ', 'субличност'] })
      .expect(201);
    const lab = await adm().get(`/catalog/search-lab?q=${encodeURIComponent('работа с субличностями')}`).expect(200);
    expect(lab.body.parsed.modalities).toContain('ifs');
    await adm().put('/catalog/modalities/ifs', { key: 'ifs', name: 'IFS', active: false }).expect(200);
    await adm().del('/catalog/modalities/cbt').expect(422);
    await adm().del('/catalog/modalities/ifs').expect(200);
  });

  it('is closed to regular users and audited', async () => {
    await api().get('/admin/catalog/techniques').expect(403);
    const audit = await adm().get('/audit?action=admin.catalog&pageSize=100').expect(200);
    const actions = new Set(audit.body.items.map((e: { action: string }) => e.action));
    expect(actions).toContain('admin.catalog.technique.create');
    expect(actions).toContain('admin.catalog.concept.create');
  });
});
