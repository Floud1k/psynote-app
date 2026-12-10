import { parseLooseNumber, toMinor, type ImportCounts } from '@psynote/contracts';
import {
  normalizeLegacy,
  parsePodrukoy,
  type LegacyBackupPayload,
  type LegacyTechniqueFields,
} from '@psynote/legacy';
import type { OwnerId } from '../../../shared-kernel/domain/ids.js';
import { Client, type ArchiveReason, type SessionMode } from '../../practice/domain/client.js';
import { ScaleResult } from '../../practice/domain/scales.js';
import { RecurringSeries } from '../../practice/domain/series.js';
import { Session, type GoalMark, type TechniqueRating } from '../../practice/domain/session.js';
import type { ClientNoteData, ServiceData } from '../../practice/domain/ports.js';
import type { ExpenseData, HouseholdExpenseData } from '../../finance/domain/ports.js';
import type { TaxSettings } from '../../finance/domain/tax.js';
import type { DayNote, DiaryEntry, DiaryTag, SupervisionRecord, SupervisionTopic, SupervisionType } from '../../journal/domain/journal.js';
import type { CustomTechnique, TechniqueFields, TechniqueNote } from '../../library/domain/library.js';

/**
 * Anti-corruption layer for the legacy on-device data. Pure: builds new aggregates from a
 * decrypted backup, mapping legacy ids to uuids and collecting warnings. Applied atomically
 * by ImportService.
 */

export interface ImportPlan {
  clients: Client[];
  notes: ClientNoteData[];
  scales: ScaleResult[];
  services: ServiceData[];
  series: RecurringSeries[];
  sessions: Session[];
  workSettings: { workDays: number[]; defaultDurationMin: number; slots: string[]; vacations: { from: string; to: string }[] } | null;
  expenses: ExpenseData[];
  tax: TaxSettings | null;
  household: HouseholdExpenseData[];
  householdBudgetMinor: number | null;
  supervision: SupervisionRecord[];
  topics: SupervisionTopic[];
  diary: DiaryEntry[];
  dayNotes: DayNote[];
  crisisPlan: string | null;
  settings: { homeMode?: boolean; theme?: 'light' | 'dark' };
  favorites: string[];
  recents: string[];
  techniqueNotes: TechniqueNote[];
  customs: CustomTechnique[];
  overrides: { slug: string; fields: TechniqueFields }[];
  warnings: string[];
  counts: ImportCounts;
}

export interface MapperContext {
  ownerId: OwnerId;
  now: Date;
  newId: () => string;
  /** Slugs of the global catalog (to validate favorites/overrides/session techniques). */
  baseSlugs: ReadonlySet<string>;
}

const MODE: Record<string, SessionMode> = { онлайн: 'online', очно: 'offline' };
const ARCH: Record<string, ArchiveReason> = {
  'цель достигнута': 'goal_reached',
  'клиент решил закончить': 'client_decided',
  'пропал, не выходит на связь': 'lost_contact',
  'направлен к другому специалисту': 'referred',
};
const DTAG: Record<string, DiaryTag> = {
  'после сессии': 'after_session',
  рефлексия: 'reflection',
  чувства: 'feelings',
  идея: 'idea',
  'к супервизии': 'for_supervision',
  обучение: 'learning',
};
const HCATS = new Set(['food', 'cafe', 'clothes', 'transport', 'home', 'health', 'fun', 'beauty', 'gifts', 'other']);
const SUPT = new Set(['sup', 'ther', 'int', 'edu']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim();
const mode = (v: unknown): SessionMode | null => MODE[str(v).toLowerCase()] ?? null;
const lines = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

export function mapLegacyBackup(payload: LegacyBackupPayload, ctx: MapperContext): ImportPlan {
  const warnings: string[] = [];
  const warn = (w: string) => {
    if (warnings.length < 200 && !warnings.includes(w)) warnings.push(w);
  };
  const owner = ctx.ownerId;
  const data = normalizeLegacy(payload.data ?? {}, payload.savedAt);
  const ter = parsePodrukoy(payload.ter);

  /* ───── clients, goals, packages, notes, scales ───── */
  const clientIds = new Map<string, string>();
  const goalIds = new Map<string, string>();
  const pkgIds = new Map<string, string>();
  const clients: Client[] = [];
  const notes: ClientNoteData[] = [];
  const scales: ScaleResult[] = [];
  let goalCount = 0;
  let pkgCount = 0;

  for (const lc of data.clients ?? []) {
    const name = str(lc.name);
    if (!name) {
      warn(`Пропущен клиент без имени (id ${String(lc.id)})`);
      continue;
    }
    const id = ctx.newId();
    clientIds.set(String(lc.id), id);
    const c = Client.create({
      id,
      ownerId: owner,
      name,
      contact: str(lc.contact),
      mode: mode(lc.mode) ?? 'online',
      request: str(lc.req),
      now: ctx.now,
      legacyRef: `c:${String(lc.id)}`,
    });
    if (lc.past)
      c.update({
        priorHistory: {
          count: Math.max(0, Math.round(Number(lc.past.count) || 0)),
          receivedMinor: toMinor(lc.past.received),
          debtMinor: toMinor(lc.past.debt),
          last: lines(lc.past.last),
        },
      });
    for (const g of lc.goals ?? []) {
      if (!str(g.t)) continue;
      const goal = c.addGoal(str(g.t));
      goalIds.set(`${String(lc.id)}:${g.id}`, goal.id);
      goalCount += 1;
    }
    for (const p of lc.pkgs ?? []) {
      const n = Math.round(Number(p.n) || 0);
      if (n <= 0 || !DATE.test(str(p.date))) {
        warn(`Пропущен некорректный пакет у клиента «${name}»`);
        continue;
      }
      const pkg = c.addPackage({ id: ctx.newId(), sessionsCount: n, priceMinor: toMinor(p.price), purchasedOn: str(p.date) });
      pkgIds.set(p.id, pkg.id);
      pkgCount += 1;
    }
    if (lc.arch) {
      const reason = ARCH[str(lc.arch.why).toLowerCase()] ?? 'other';
      const date = DATE.test(str(lc.arch.date)) ? str(lc.arch.date) : ctx.now.toISOString().slice(0, 10);
      c.archiveOn({ date, reason, summary: str(lc.arch.sum) }, ctx.now);
      c.pullEvents(); // the series of an imported archived client are stopped below
    }
    for (const n of lc.notes ?? []) {
      if (!str(n.t)) continue;
      notes.push({ id: ctx.newId(), ownerId: owner, clientId: id, date: str(n.date), text: str(n.t), legacyRef: `cn:${n.id}` });
    }
    for (const s of lc.scales ?? []) {
      const type = s.type === 'wb' || s.type === 'gad7' || s.type === 'phq9' ? s.type : null;
      if (!type || !DATE.test(str(s.date)) || !Number.isFinite(Number(s.score))) {
        warn(`Пропущен результат шкалы у клиента «${name}»`);
        continue;
      }
      scales.push(
        ScaleResult.restore({
          id: ctx.newId(),
          ownerId: owner,
          clientId: id,
          type,
          date: str(s.date),
          score: Math.round(Number(s.score)),
          item9: type === 'phq9' && s.i9 !== undefined ? Number(s.i9) : null,
          answers: null,
          legacyRef: `sc:${s.id ?? ''}`,
        }),
      );
    }
    clients.push(c);
  }
  const clientById = new Map(clients.map((c) => [c.id, c]));

  /* ───── services (by name, case-insensitive) ───── */
  const services = new Map<string, ServiceData>();
  const service = (name: unknown, price?: unknown): ServiceData | null => {
    const n = str(name);
    if (!n) return null;
    const key = n.toLowerCase();
    const found = services.get(key);
    if (found) return found;
    const s: ServiceData = {
      id: ctx.newId(),
      ownerId: owner,
      name: n.slice(0, 120),
      priceMinor: price === undefined ? null : toMinor(price) || null,
      archived: false,
    };
    services.set(key, s);
    return s;
  };
  for (const s of data.services ?? []) service(s.name, s.price);

  /* ───── own techniques (slugs may need remapping) ───── */
  const slugMap = new Map<string, string>();
  const customs: CustomTechnique[] = [];
  const techFields = (f: LegacyTechniqueFields): TechniqueFields => ({
    title: str(f.title) || 'Без названия',
    modality: str(f.modality) || null,
    formats: Array.isArray(f.formats) ? f.formats.map(str).filter(Boolean) : [],
    durationMin: Math.min(600, Math.max(1, Math.round(parseLooseNumber(f.duration)) || 10)),
    goal: str(f.goal),
    materials: lines(f.materials),
    steps: lines(f.steps),
    reflection: lines(f.reflection),
    limits: lines(f.limits),
    keywords: str(f.keywords),
  });
  for (const c of ter?.custom ?? []) {
    const legacy = str(c.id);
    const slug = SLUG.test(legacy) && legacy.startsWith('my-') && legacy.length <= 120 ? legacy : `my-${ctx.newId().slice(-12)}`;
    slugMap.set(legacy, slug);
    customs.push({ id: ctx.newId(), ownerId: owner, slug, fields: techFields(c), legacyRef: `ct:${legacy}` });
  }
  const resolveSlug = (id: string): string | null => {
    if (slugMap.has(id)) return slugMap.get(id)!;
    if (ctx.baseSlugs.has(id)) return id;
    return null;
  };

  /* ───── sessions and weekly series ───── */
  const legacySessions = data.sessions ?? [];
  // A series exists for a legacy sid whose latest occurrence is still marked "rep".
  const latestBySid = new Map<string, (typeof legacySessions)[number]>();
  for (const s of legacySessions) {
    const sid = String(s.sid ?? s.id);
    const cur = latestBySid.get(sid);
    if (!cur || str(s.date) > str(cur.date)) latestBySid.set(sid, s);
  }
  const seriesBySid = new Map<string, RecurringSeries>();
  for (const [sid, last] of latestBySid) {
    if (!last.rep) continue;
    const clientId = clientIds.get(String(last.cid));
    if (!clientId || !DATE.test(str(last.date)) || !TIME.test(str(last.t))) continue;
    const svc = service(last.svc);
    const maxDate = legacySessions
      .filter((x) => String(x.sid ?? x.id) === sid)
      .reduce((m, x) => (str(x.date) > m ? str(x.date) : m), str(last.date));
    const rec = RecurringSeries.restore({
      id: ctx.newId(),
      ownerId: owner,
      clientId,
      anchorDate: str(last.date),
      startTime: str(last.t),
      durationMin: Number(last.dur) > 0 ? Math.round(Number(last.dur)) : null,
      priceMinor: toMinor(last.price),
      paymentMethod: last.pay === 'card' ? 'card' : 'cash',
      serviceId: svc?.id ?? null,
      serviceName: svc?.name ?? null,
      mode: mode(last.mode),
      materializedUntil: maxDate,
      active: !clientById.get(clientId)?.archived,
      endedOn: clientById.get(clientId)?.archived ? (clientById.get(clientId)!.archive!.date ?? null) : null,
      legacyRef: `sr:${sid}`,
    });
    seriesBySid.set(sid, rec);
  }

  const sessions: Session[] = [];
  const seriesDates = new Set<string>();
  let techUnknown = 0;
  for (const s of legacySessions) {
    const clientId = clientIds.get(String(s.cid));
    if (!clientId) {
      warn(`Пропущена запись ${String(s.id)}: клиент не найден`);
      continue;
    }
    const date = str(s.date);
    const time = str(s.t);
    if (!DATE.test(date) || !TIME.test(time)) {
      warn(`Пропущена запись ${String(s.id)}: неверная дата или время`);
      continue;
    }
    const rec = seriesBySid.get(String(s.sid ?? s.id)) ?? null;
    let seriesId: string | null = null;
    if (rec) {
      const key = `${rec.id}:${date}`;
      if (!seriesDates.has(key)) {
        seriesDates.add(key);
        seriesId = rec.id;
      }
    }
    const svc = service(s.svc);
    const durationMin = Number(s.dur) > 0 ? Math.min(240, Math.max(10, Math.round(Number(s.dur)))) : null;
    const goalMarks: Record<string, GoalMark> = {};
    for (const [g, m] of Object.entries(s.gm ?? {})) {
      const gid = goalIds.get(`${String(s.cid)}:${g}`);
      if (!gid) {
        warn('Пропущены отметки по удалённым целям');
        continue;
      }
      if (m === 1 || m === 0 || m === -1) goalMarks[gid] = m;
    }
    const techniques = (s.tech ?? []).flatMap((t) => {
      const slug = resolveSlug(str(t.id));
      if (!slug) techUnknown += 1;
      const rating: TechniqueRating | null = t.r === 0 || t.r === 1 || t.r === 2 ? t.r : null;
      // Unknown techniques keep their title snapshot under a stable placeholder slug.
      return [{ slug: slug ?? `legacy-${str(t.id).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown'}`, title: str(t.title) || str(t.id), rating }];
    });
    const pkg = s.pkg ? (pkgIds.get(s.pkg) ?? null) : null;
    if (s.pkg && !pkg) warn('Списание с удалённого абонемента снято');
    const note = s.note
      ? { did: str(s.note.did), obs: str(s.note.obs), hw: str(s.note.hw), plan: str(s.note.plan) }
      : null;
    const load = Number(s.load);
    sessions.push(
      Session.restore({
        id: ctx.newId(),
        ownerId: owner,
        clientId,
        seriesId,
        originalDate: date,
        date,
        time,
        durationMin,
        priceMinor: toMinor(s.price),
        paymentMethod: s.pay === 'card' ? 'card' : 'cash',
        paid: !!s.paid || !!pkg,
        serviceId: svc?.id ?? null,
        serviceName: svc?.name ?? null,
        mode: mode(s.mode),
        status: s.cx ? 'cancelled' : s.ns ? 'no_show' : 'scheduled',
        packageId: pkg,
        noPackage: !!s.nopkg,
        note: note && (note.did || note.obs || note.hw || note.plan) ? note : null,
        techniques,
        goalMarks,
        load: Number.isInteger(load) && load >= 1 && load <= 5 ? load : null,
        legacyRef: `s:${String(s.id)}`,
      }),
    );
  }
  if (techUnknown) warn(`Техник, которых больше нет в каталоге: ${techUnknown} — сохранены названия`);

  /* ───── schedule ───── */
  const work = data.work;
  const workSettings =
    work || data.slots
      ? {
          workDays: Array.isArray(work?.days) ? work!.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [0, 1, 2, 3, 4, 5, 6],
          defaultDurationMin: Math.max(10, Math.min(240, parseInt(String(work?.dur ?? ''), 10) || 50)),
          slots: (data.slots ?? ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30']).filter((x) => TIME.test(x)),
          vacations: (work?.vac ?? [])
            .filter((v) => DATE.test(str(v.from)) && DATE.test(str(v.to)) && str(v.from) <= str(v.to))
            .map((v) => ({ from: str(v.from), to: str(v.to) })),
        }
      : null;

  /* ───── finance ───── */
  const expenses: ExpenseData[] = [];
  for (const [period, list] of Object.entries(data.exp ?? {})) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      warn(`Пропущены расходы с неизвестным месяцем «${period}»`);
      continue;
    }
    (list ?? []).forEach((e, i) => {
      if (!str(e.name)) return;
      expenses.push({ id: ctx.newId(), ownerId: owner, period, name: str(e.name).slice(0, 200), amountMinor: toMinor(e.amount), sort: i });
    });
  }
  const tax: TaxSettings | null =
    data.rate !== undefined || data.base
      ? { rate: Math.min(100, data.rate === undefined ? 5 : parseLooseNumber(data.rate)), base: data.base === 'profit' ? 'profit' : 'income' }
      : null;
  const household: HouseholdExpenseData[] = [];
  for (const h of data.hexp ?? []) {
    const amount = toMinor(h.amount);
    if (!DATE.test(str(h.date)) || amount <= 0) continue;
    const cat = HCATS.has(str(h.cat)) ? (str(h.cat) as HouseholdExpenseData['category']) : 'other';
    if (!HCATS.has(str(h.cat))) warn('Личные расходы с неизвестной категорией отнесены к «Другое»');
    household.push({ id: ctx.newId(), ownerId: owner, date: str(h.date), amountMinor: amount, category: cat, note: str(h.note).slice(0, 500) });
  }

  /* ───── journal ───── */
  const supervision: SupervisionRecord[] = (data.sup ?? [])
    .filter((r) => DATE.test(str(r.date)))
    .map((r) => ({
      id: ctx.newId(),
      ownerId: owner,
      type: (SUPT.has(str(r.type)) ? str(r.type) : 'sup') as SupervisionType,
      date: str(r.date),
      hours: Math.min(100, parseLooseNumber(r.h)),
      costMinor: toMinor(r.cost),
      text: str(r.t),
      expenseId: null,
    }));
  const topics: SupervisionTopic[] = (data.supTopics ?? [])
    .filter((x) => str(x.t))
    .map((x) => ({
      id: ctx.newId(),
      ownerId: owner,
      clientId: x.cid !== undefined ? (clientIds.get(String(x.cid)) ?? null) : null,
      date: DATE.test(str(x.date)) ? str(x.date) : ctx.now.toISOString().slice(0, 10),
      text: str(x.t),
      resolved: false,
    }));
  const diary: DiaryEntry[] = (data.diary ?? [])
    .filter((d) => str(d.t) && DATE.test(str(d.date)))
    .map((d) => {
      const tag = d.tag ? (DTAG[str(d.tag).toLowerCase()] ?? null) : null;
      if (d.tag && !tag) warn('Записи дневника с неизвестным тегом импортированы без тега');
      const mood = Number(d.mood);
      return {
        id: ctx.newId(),
        ownerId: owner,
        date: str(d.date),
        writtenAt: Number.isFinite(d.ts) ? new Date(d.ts!) : new Date(str(d.date) + 'T12:00:00Z'),
        text: str(d.t),
        tag,
        mood: Number.isInteger(mood) && mood >= 0 && mood <= 5 ? mood : null,
      };
    });
  const dayNotes: DayNote[] = (data.dnotes ?? [])
    .filter((n) => str(n.t) && DATE.test(str(n.date)))
    .map((n) => ({ id: ctx.newId(), ownerId: owner, date: str(n.date), text: str(n.t) }));

  /* ───── library ───── */
  const known = (slug: string) => resolveSlug(slug);
  const favorites = (ter?.favorites ?? []).map(known).filter((s): s is string => !!s);
  if ((ter?.favorites ?? []).length !== favorites.length) warn('Часть избранного не найдена в каталоге');
  const recents = (ter?.recent ?? []).map(known).filter((s): s is string => !!s).slice(0, 8);
  const techniqueNotes: TechniqueNote[] = [];
  for (const [legacy, list] of Object.entries(ter?.notes ?? {})) {
    const slug = known(legacy);
    if (!slug) {
      warn('Заметки к удалённым техникам пропущены');
      continue;
    }
    for (const n of list ?? []) {
      if (!str(n.text)) continue;
      const created = new Date(str(n.date));
      techniqueNotes.push({
        id: ctx.newId(),
        ownerId: owner,
        slug,
        text: str(n.text),
        createdAt: Number.isNaN(created.getTime()) ? ctx.now : created,
        legacyRef: `tn:${n.id ?? ''}`,
      });
    }
  }
  const overrides = Object.entries(ter?.overrides ?? {})
    .filter(([slug]) => ctx.baseSlugs.has(slug) || (warn('Правки удалённых техник пропущены'), false))
    .map(([slug, f]) => ({ slug, fields: techFields(f) }));

  /* ───── settings ───── */
  const settings: ImportPlan['settings'] = {};
  if (data.hmode !== undefined) settings.homeMode = data.hmode === 'home';
  if (payload.theme === 'mint') settings.theme = 'light';
  if (payload.theme === 'graphite') settings.theme = 'dark';

  const series = [...seriesBySid.values()];
  return {
    clients,
    notes,
    scales,
    services: [...services.values()],
    series,
    sessions,
    workSettings,
    expenses,
    tax,
    household,
    householdBudgetMinor: data.hbudget !== undefined ? toMinor(data.hbudget) || null : null,
    supervision,
    topics,
    diary,
    dayNotes,
    crisisPlan: str(data.crisisOwn) || null,
    settings,
    favorites,
    recents,
    techniqueNotes,
    customs,
    overrides,
    warnings,
    counts: {
      clients: clients.length,
      sessions: sessions.length,
      series: series.length,
      services: services.size,
      notes: notes.length,
      goals: goalCount,
      scales: scales.length,
      packages: pkgCount,
      expenses: expenses.length,
      supervision: supervision.length,
      supervisionTopics: topics.length,
      diary: diary.length,
      dayNotes: dayNotes.length,
      householdExpenses: household.length,
      vacations: workSettings?.vacations.length ?? 0,
      favorites: favorites.length,
      techniqueNotes: techniqueNotes.length,
      customTechniques: customs.length,
      overrides: overrides.length,
    },
  };
}
