import { TECHNIQUES, MODALITIES, FORMATS, TIME_BUCKETS } from './data.js';
import { MODALITY_INFO } from './data-modalities.js';
import { buildIndex, search, detectConcepts, conceptLabel } from './search.js';
import { store } from './store.js';

// ───────── Утилиты ─────────
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };
const fmtDate = (iso) => new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
const modLabel = (m) => MODALITIES[m] || m || 'Авторская';
// Открыто внутри PsyNote (бывш. «Записи») (во встроенном окне) или с ?embed для проверки.
const EMBED = window.parent !== window || new URLSearchParams(location.search).has('embed');
const ICON = {
  star: '<svg viewBox="0 0 24 24"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  filter: '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>',
  search: '<svg class="icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
};

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ───────── Данные ─────────
let all = [];
let byId = new Map();
let index = [];

function rebuild() {
  const { overrides, custom } = store.data;
  all = TECHNIQUES.map((t) => (overrides[t.id] ? { ...t, ...overrides[t.id], edited: true } : t))
    .concat(custom.map((c) => ({ ...c, custom: true })));
  byId = new Map(all.map((t) => [t.id, t]));
  index = buildIndex(all);
}

// ───────── Состояние ─────────
const state = {
  query: '',
  filters: { mod: new Set(), fmt: new Set(), time: new Set() },
  filtersOpen: false,
  listView: 'search',
  detailId: null,
  doneSteps: new Map(), // id -> Set индексов отмеченных шагов (на время сессии)
  pick: null, // режим выбора техники для сессии в PsyNote: { label }
};
const EXAMPLES = ['Клиентка в остром стрессе, плачет', 'Семейная пара, конфликт из-за денег', 'РПП, срыв, чувство вины', 'Панические атаки', 'Утрата близкого', 'Подросток, гнев', 'Выгорание', 'Первая встреча с ребёнком', 'Узнала об измене', 'Муж пьёт', 'Метафорические карты'];

const filterCount = () => state.filters.mod.size + state.filters.fmt.size + state.filters.time.size;

function applyFilters(results) {
  const { mod, fmt, time } = state.filters;
  return results.filter(({ t }) =>
    (!mod.size || mod.has(t.modality || 'custom'))
    && (!fmt.size || (t.formats || []).some((f) => fmt.has(f)))
    && (!time.size || TIME_BUCKETS.some((b) => time.has(b.id) && b.test(+t.duration || 0))));
}

// ───────── Рендер элементов ─────────
function itemHTML(t, reasons = []) {
  const fav = store.isFav(t.id);
  const formats = (t.formats || []).slice(0, 3).map((f) => FORMATS[f]).join(', ');
  return `<li><a class="item${state.detailId === t.id ? ' current' : ''}" href="#/t/${esc(t.id)}">
    <h3>${esc(t.title)}${t.custom ? '<span class="tag-mine">моя</span>' : t.edited ? '<span class="tag-mine">изменена</span>' : ''}</h3>
    <p>${esc(t.goal)}</p>
    <div class="meta"><span>${esc(modLabel(t.modality))}</span>${t.duration ? `<span>~${esc(t.duration)} мин</span>` : ''}${formats ? `<span>${esc(formats)}</span>` : ''}</div>
    ${reasons.length ? `<div class="reasons">${reasons.map((r) => `<span class="reason">${esc(r)}</span>`).join('')}</div>` : ''}
  </a><button class="star" data-act="fav" data-id="${esc(t.id)}" aria-pressed="${fav}" aria-label="${fav ? 'Убрать из избранного' : 'В избранное'}">${ICON.star}</button></li>`;
}

function chip(group, id, label, on) {
  return `<button class="chip" data-act="filter" data-group="${group}" data-id="${esc(id)}" aria-pressed="${on}">${esc(label)}</button>`;
}

function filtersHTML() {
  const f = state.filters;
  const mods = [...new Set(all.map((t) => t.modality || 'custom'))]
    .sort((a, b) => Object.keys(MODALITIES).indexOf(a) - Object.keys(MODALITIES).indexOf(b));
  return `<div class="filters" id="filters">
    <div class="group"><h4>Модальность <a class="h4-link" href="#/mods">о направлениях</a></h4><div class="chips">${mods.map((m) => MODALITY_INFO[m]
      ? `<span class="chip-pair">${chip('mod', m, modLabel(m), f.mod.has(m))}<a class="info-dot" href="#/m/${esc(m)}" aria-label="О направлении ${esc(modLabel(m))}">ⓘ</a></span>`
      : chip('mod', m, modLabel(m === 'custom' ? '' : m), f.mod.has(m))).join('')}</div></div>
    <div class="group"><h4>Формат работы</h4><div class="chips">${Object.entries(FORMATS).map(([k, v]) => chip('fmt', k, v, f.fmt.has(k))).join('')}</div></div>
    <div class="group"><h4>Время</h4><div class="chips">${TIME_BUCKETS.map((b) => chip('time', b.id, b.label, f.time.has(b.id))).join('')}</div></div>
    ${filterCount() ? '<div class="row"><button class="btn ghost" data-act="reset-filters">Сбросить фильтры</button></div>' : ''}
  </div>`;
}

// ───────── Список: поиск ─────────
function renderSearchShell() {
  const list = $('#list');
  list.innerHTML = `
    <div class="search">${ICON.search}
      <input id="q" type="search" enterkeyhint="search" autocomplete="off" spellcheck="true"
        placeholder="Опишите запрос клиента…" aria-label="Поиск техники по запросу клиента" value="${esc(state.query)}">
      <button class="clear" data-act="clear" aria-label="Очистить"${state.query ? '' : ' hidden'}>×</button>
    </div>
    <div id="results"></div>`;
  list.dataset.view = 'search';
}

function renderSearchResults() {
  const box = $('#results');
  if (!box) return;
  $('.search .clear').hidden = !state.query;
  const results = applyFilters(search(index, state.query));
  const fc = filterCount();
  let html = '';
  if (!state.query) {
    html += `<div class="chips examples">${EXAMPLES.map((e) => `<button class="chip" data-act="example">${esc(e)}</button>`).join('')}</div>`;
  }
  html += `<div class="toolbar">
    <span class="count">${state.query ? `Подходит: ${results.length}` : `Все техники: ${results.length}`}</span>
    <button class="btn" data-act="toggle-filters" aria-expanded="${state.filtersOpen}">${ICON.filter}Фильтры${fc ? `<span class="badge">${fc}</span>` : ''}</button>
  </div>`;
  if (state.filtersOpen) html += filtersHTML();

  if (!state.query && store.data.recent.length && !fc) {
    const recent = store.data.recent.map((id) => byId.get(id)).filter(Boolean).slice(0, 3);
    if (recent.length) html += `<div class="section-title">Недавние</div><ul class="list">${recent.map((t) => itemHTML(t)).join('')}</ul><div class="section-title">Все техники</div>`;
  }

  if (results.length) {
    html += `<ul class="list">${results.map((r) => itemHTML(r.t, r.reasons)).join('')}</ul>`;
  } else {
    html += `<div class="empty"><p>Ничего не нашлось.</p><p>Попробуйте описать состояние другими словами${fc ? ' или сбросьте фильтры' : ''}.</p>
      ${fc ? '<button class="btn" data-act="reset-filters">Сбросить фильтры</button>' : ''}</div>`;
  }
  box.innerHTML = html;
}

// ───────── Список: избранное, кабинет ─────────
function renderFav() {
  const favs = store.data.favorites.map((id) => byId.get(id)).filter(Boolean);
  $('#list').innerHTML = `<h1 class="page-title">Избранное</h1>${favs.length
    ? `<ul class="list">${favs.map((t) => itemHTML(t)).join('')}</ul>`
    : '<div class="empty"><p>Здесь появятся техники, отмеченные звёздочкой.</p><p>Удобно собрать свой «быстрый набор» на сессию.</p></div>'}`;
}

function renderMine() {
  const mine = all.filter((t) => t.custom);
  const edited = all.filter((t) => t.edited);
  $('#list').innerHTML = `<a class="btn ghost detail-back" href="#/me" style="display:inline-flex">${ICON.back}Кабинет</a>
    <h1 class="page-title">Мои техники</h1>
    <a class="btn primary" href="#/new">${ICON.plus}Добавить технику</a>
    ${mine.length ? `<div class="section-title">Авторские</div><ul class="list">${mine.map((t) => itemHTML(t)).join('')}</ul>` : '<div class="empty"><p>Добавьте свои авторские техники — они будут находиться поиском так же, как базовые.</p></div>'}
    ${edited.length ? `<div class="section-title">Изменённые вами</div><ul class="list">${edited.map((t) => itemHTML(t)).join('')}</ul>` : ''}`;
}

function renderNotes() {
  const entries = Object.entries(store.data.notes)
    .flatMap(([id, ns]) => ns.map((n) => ({ ...n, t: byId.get(id) })))
    .filter((n) => n.t)
    .sort((a, b) => b.date.localeCompare(a.date));
  $('#list').innerHTML = `<a class="btn ghost detail-back" href="#/me" style="display:inline-flex">${ICON.back}Кабинет</a>
    <h1 class="page-title">Заметки о практике</h1>
    ${entries.length ? entries.map((n) => `<a class="note" href="#/t/${esc(n.t.id)}" style="display:block;text-decoration:none;color:inherit">
      <time>${fmtDate(n.date)} · ${esc(n.t.title)}</time>${esc(n.text)}</a>`).join('')
    : '<div class="empty"><p>Заметки о том, как техника сработала, добавляются в карточке техники.</p></div>'}`;
}

function renderMe() {
  const d = store.data;
  const notesCount = Object.values(d.notes).reduce((s, n) => s + n.length, 0);
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-act="setting" data-key="${key}" data-val="${v}" aria-pressed="${d.settings[key] === v}">${l}</button>`).join('')}</div>`;
  $('#list').innerHTML = `<h1 class="page-title">Кабинет</h1>
    <div class="tiles">
      <a class="tile" href="#/fav"><b>${d.favorites.length}</b><span>в избранном</span></a>
      <a class="tile" href="#/mine"><b>${d.custom.length}</b><span>${plural(d.custom.length, 'моя техника', 'мои техники', 'моих техник')}</span></a>
      <a class="tile" href="#/notes"><b>${notesCount}</b><span>${plural(notesCount, 'заметка', 'заметки', 'заметок')}</span></a>
    </div>
    <div class="row" style="margin-top:1rem"><a class="btn primary" href="#/new">${ICON.plus}Добавить свою технику</a><a class="btn" href="#/mine">Мои техники</a><a class="btn" href="#/mods">Направления</a></div>

    <div class="section-title">Отображение</div>
    <div class="settings">
      ${EMBED ? '' : `<div class="setting"><span>Тема</span>${seg('theme', [['auto', 'Авто'], ['light', 'Светлая'], ['dark', 'Тёмная']])}</div>`}
      <div class="setting"><span>Размер шрифта</span>${seg('font', [['s', 'А−'], ['m', 'А'], ['l', 'А+'], ['xl', 'А++']])}</div>
    </div>

    <div class="section-title">Данные</div>
    <div class="settings">
      ${EMBED
        ? '<div class="setting"><span>Избранное, заметки и ваши техники хранятся на этом устройстве и входят в резервную копию PsyNote (⚙ → «Резервная копия»).</span></div>'
        : `<div class="setting"><span>Все данные хранятся только на этом устройстве. Сохраните копию, чтобы перенести их или не потерять.</span></div>
      <div class="setting"><button class="btn" data-act="export">Сохранить копию</button><label class="btn">Восстановить из файла<input type="file" accept=".json,application/json" data-act="import" hidden></label></div>`}
    </div>
    <p class="about">${EMBED ? '«Техники»' : '«Под рукой»'} — справочник техник для практикующих психологов: ${TECHNIQUES.length} ${plural(TECHNIQUES.length, 'техника', 'техники', 'техник')} в базе, работает без интернета.
    Карточки — опора для специалиста и не заменяют профессиональную подготовку, супервизию и оценку рисков.</p>`;
}

// ───────── Направления ─────────
const byModality = (m) => all.filter((t) => t.modality === m).sort((a, b) => a.title.localeCompare(b.title, 'ru'));

function renderMods() {
  const mods = Object.keys(MODALITIES).filter((m) => MODALITY_INFO[m]);
  $('#list').innerHTML = `<h1 class="page-title">Направления</h1>
    <p class="hint" style="margin:-.4rem .2rem 1rem">Коротко о каждом подходе: суть, ключевые тезисы, когда подходит и его техники.</p>
    <ul class="list">${mods.map((m) => {
      const n = byModality(m).length;
      return `<li><a class="item${state.detailMod === m ? ' current' : ''}" href="#/m/${esc(m)}" style="padding-right:1rem">
        <h3>${esc(MODALITIES[m])}</h3><p>${esc(MODALITY_INFO[m].essence)}</p>
        <div class="meta"><span>${n} ${plural(n, 'техника', 'техники', 'техник')}</span></div></a></li>`;
    }).join('')}</ul>`;
}

function renderModality(m) {
  const info = MODALITY_INFO[m];
  const list = (arr) => `<ul class="plain">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const techs = byModality(m);
  const back = state.listView === 'search' ? '#/' : '#/' + state.listView;
  $('#detail').innerHTML = `
    <a class="btn ghost detail-back" href="${back}" data-act="hist-back">${ICON.back}Назад</a>
    <article class="card">
      <div class="kicker">Направление</div>
      <h1>${esc(MODALITIES[m])}</h1>
      <p class="goal">${esc(info.essence)}</p>
      <section><h2>Ключевые тезисы</h2><ol class="theses">${info.theses.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>
      <section><h2>Когда подходит особенно хорошо</h2>${list(info.bestFor)}</section>
      <section class="limits"><h2>Ограничения</h2>${list(info.limits)}</section>
      ${info.people ? `<section><h2>Ключевые имена</h2><p style="margin:0">${esc(info.people)}</p></section>` : ''}
      <section><h2>Техники направления · ${techs.length}</h2>
        <div class="similar">${techs.map((t) => `<a href="#/t/${esc(t.id)}">${esc(t.title)} <small>· ~${esc(t.duration)} мин</small></a>`).join('')}</div>
      </section>
      <p class="hint" style="margin-top:1.5rem">Справка — краткая опора для практики, а не замена обучению методу.</p>
    </article>`;
}

const LIST_RENDERERS = { search: null, fav: renderFav, me: renderMe, mine: renderMine, notes: renderNotes, mods: renderMods };

function renderList() {
  if (state.listView === 'search') {
    if ($('#list').dataset.view !== 'search') renderSearchShell();
    renderSearchResults();
  } else {
    $('#list').dataset.view = state.listView;
    LIST_RENDERERS[state.listView]();
  }
}

// ───────── Карточка техники ─────────
function similarTo(t) {
  const tags = index.find((x) => x.t.id === t.id)?.tags || {};
  return index.filter((x) => x.t.id !== t.id)
    .map((x) => ({ t: x.t, s: Object.keys(tags).reduce((s, k) => s + Math.min(tags[k], x.tags[k] || 0), 0) }))
    .filter((x) => x.s >= 3).sort((a, b) => b.s - a.s).slice(0, 4);
}

// Текст упражнения для клиента: без ограничений и вопросов для психолога.
function clientText(t) {
  const out = [t.title, '', 'Зачем: ' + t.goal];
  if (t.materials?.length) out.push('Понадобится: ' + t.materials.join(', '));
  if (t.steps?.length) out.push('', 'Как выполнять:', ...t.steps.map((s, i) => `${i + 1}. ${s}`));
  return out.join('\n');
}

async function shareText(text) {
  if (EMBED) { try { if (await window.parent.psyShareText(text)) return; } catch {} }
  try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Текст скопирован — вставьте его в мессенджер'); } catch { toast('Не получилось — скопируйте текст вручную'); }
}

function renderTechnique(t) {
  const fav = store.isFav(t.id);
  const done = state.doneSteps.get(t.id) || new Set();
  const notes = store.notesFor(t.id);
  const sim = similarTo(t);
  const list = (arr) => `<ul class="plain">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  $('#detail').innerHTML = `
    <a class="btn ghost detail-back" href="#/${state.listView === 'search' ? '' : state.listView}">${ICON.back}Назад</a>
    <article class="card">
      <h1>${esc(t.title)}</h1>
      <div class="meta">${MODALITY_INFO[t.modality]
        ? `<a class="pill pill-link" href="#/m/${esc(t.modality)}" title="О направлении">${esc(modLabel(t.modality))} <span aria-hidden="true">ⓘ</span></a>`
        : `<span class="pill">${esc(modLabel(t.modality))}</span>`}${t.duration ? `<span class="pill">~${esc(t.duration)} мин</span>` : ''}${(t.formats || []).map((f) => `<span class="pill">${esc(FORMATS[f])}</span>`).join('')}</div>
      ${t.edited ? `<div class="edited-note">Вы изменили эту технику.<button class="btn ghost" data-act="reset" data-id="${esc(t.id)}">Вернуть исходную</button></div>` : ''}
      <div class="card-actions">
        ${state.pick ? `<button class="btn primary" data-act="pick" data-id="${esc(t.id)}">${ICON.plus}Добавить в сессию</button>` : ''}
        <button class="btn" data-act="fav" data-id="${esc(t.id)}" aria-pressed="${fav}">${ICON.star}${fav ? 'В избранном' : 'В избранное'}</button>
        <button class="btn" data-act="share-open" data-id="${esc(t.id)}">${ICON.send}Отправить клиенту</button>
        <a class="btn" href="#/edit/${esc(t.id)}">${ICON.edit}Редактировать</a>
        ${t.custom ? `<button class="btn ghost danger" data-act="delete" data-id="${esc(t.id)}">Удалить</button>` : ''}
      </div>
      ${state.shareId === t.id ? `<section class="share-box"><h2>Инструкция для клиента</h2>
        <p class="steps-hint" style="margin-top:0">Шаги написаны для психолога — перед отправкой поправьте текст под клиента.</p>
        <textarea id="share-text" rows="10">${esc(clientText(t))}</textarea>
        <div class="row"><button class="btn primary" data-act="share-send">${ICON.send}Отправить</button><button class="btn" data-act="share-copy">Скопировать</button><button class="btn ghost" data-act="share-close">Закрыть</button></div>
      </section>` : ''}

      <section><h2>Цель</h2><p class="goal">${esc(t.goal)}</p></section>
      <section><h2>Материалы</h2>${t.materials?.length ? list(t.materials) : '<p style="margin:0">Не требуются</p>'}</section>
      ${t.steps?.length ? `<section><h2>Алгоритм проведения</h2>
        <ol class="steps">${t.steps.map((s, i) => `<li data-act="step" data-i="${i}" class="${done.has(i) ? 'done' : ''}">${esc(s)}</li>`).join('')}</ol>
        <p class="steps-hint">Нажмите на шаг, чтобы отметить его выполненным во время сессии.${done.size ? ` <button class="btn ghost" data-act="steps-reset" style="min-height:auto;padding:0 .3rem">Сбросить</button>` : ''}</p></section>` : ''}
      ${t.reflection?.length ? `<section><h2>Вопросы для рефлексии</h2><ul class="questions">${t.reflection.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></section>` : ''}
      ${t.limits?.length ? `<section class="limits"><h2>Ограничения и предостережения</h2>${list(t.limits)}</section>` : ''}

      <section class="notes"><h2>Мои заметки о практике</h2>
        <textarea id="note-text" rows="3" placeholder="Как техника сработала: с каким запросом, что получилось, что изменить в следующий раз"></textarea>
        <div class="row"><button class="btn primary" data-act="add-note" data-id="${esc(t.id)}">Сохранить заметку</button></div>
        ${notes.map((n) => `<div class="note"><time>${fmtDate(n.date)}</time>${esc(n.text)}
          <button class="btn ghost del" data-act="del-note" data-id="${esc(t.id)}" data-note="${esc(n.id)}" aria-label="Удалить заметку">×</button></div>`).join('')}
      </section>

      ${sim.length ? `<section class="similar-wrap"><h2>Похожие техники</h2><div class="similar">${sim.map(({ t: s }) => `<a href="#/t/${esc(s.id)}">${esc(s.title)} <small>· ${esc(modLabel(s.modality))}, ~${esc(s.duration)} мин</small></a>`).join('')}</div></section>` : ''}
    </article>`;
}

function renderWelcome() {
  $('#detail').innerHTML = `<div class="card" style="color:var(--muted)">
    <h1 style="color:var(--text)">Найдите технику за пару секунд</h1>
    <p>Опишите запрос клиента своими словами в поле поиска — состояние, ситуацию, формат работы. Например:</p>
    <ul class="questions"><li>клиентка в остром стрессе, плачет</li><li>семейная пара, конфликт из-за денег</li><li>РПП, срыв, чувство вины</li><li>подросток 14 лет, гнев, 15 минут</li></ul>
    <p>Можно указать время («5 минут»), формат («онлайн», «группа») или «без материалов». Клавиша <b>/</b> — быстро перейти к поиску.</p>
    <p>База работает без интернета. Свои техники и заметки — в разделе «Кабинет».</p></div>`;
}

// ───────── Форма добавления / редактирования ─────────
function renderForm(t) {
  const isNew = !t;
  t = t || { formats: ['individual'], duration: 15, modality: '' };
  const modOptions = Object.entries(MODALITIES).map(([k, v]) => `<option value="${k}"${t.modality === k ? ' selected' : ''}>${esc(v)}</option>`).join('');
  $('#detail').innerHTML = `
    <a class="btn ghost detail-back" href="${isNew ? '#/me' : `#/t/${esc(t.id)}`}">${ICON.back}Отмена</a>
    <form class="card form" id="tform" autocomplete="off">
      <h1>${isNew ? 'Новая техника' : 'Редактирование'}</h1>
      ${!isNew && !t.custom ? '<p class="hint">Изменения сохранятся только у вас. Исходную версию можно вернуть в любой момент.</p>' : ''}
      <label for="f-title">Название</label>
      <input id="f-title" name="title" required value="${esc(t.title)}">
      <label for="f-mod">Модальность</label>
      <select id="f-mod" name="modality"><option value="">Авторская / другое</option>${modOptions}</select>
      <label>Формат работы</label>
      <div class="chips">${Object.entries(FORMATS).map(([k, v]) => `<button type="button" class="chip" data-act="fmt-toggle" data-id="${k}" aria-pressed="${(t.formats || []).includes(k)}">${esc(v)}</button>`).join('')}</div>
      <label for="f-dur">Время проведения, мин</label>
      <input id="f-dur" name="duration" type="number" min="1" max="240" inputmode="numeric" value="${esc(t.duration)}">
      <label for="f-goal">Цель</label>
      <textarea id="f-goal" name="goal" rows="3" required>${esc(t.goal)}</textarea>
      <label for="f-mat">Материалы <small>— каждый с новой строки</small></label>
      <textarea id="f-mat" name="materials" rows="2">${esc((t.materials || []).join('\n'))}</textarea>
      <label for="f-steps">Алгоритм <small>— каждый шаг с новой строки</small></label>
      <textarea id="f-steps" name="steps" rows="7">${esc((t.steps || []).join('\n'))}</textarea>
      <label for="f-refl">Вопросы для рефлексии <small>— каждый с новой строки</small></label>
      <textarea id="f-refl" name="reflection" rows="3">${esc((t.reflection || []).join('\n'))}</textarea>
      <label for="f-lim">Ограничения <small>— каждое с новой строки</small></label>
      <textarea id="f-lim" name="limits" rows="3">${esc((t.limits || []).join('\n'))}</textarea>
      <label for="f-kw">С какими запросами работает <small>— для поиска: состояния, ситуации, через запятую</small></label>
      <input id="f-kw" name="keywords" value="${esc(t.keywords)}" placeholder="например: тревога, подростки, конфликт с родителями">
      <p class="hint" id="kw-hint"></p>
      <div class="actions"><button class="btn primary" type="submit">Сохранить</button><a class="btn" href="${isNew ? '#/me' : `#/t/${esc(t.id)}`}">Отмена</a></div>
    </form>`;
  const form = $('#tform');
  const updateHint = () => {
    const ids = detectConcepts([form.title.value, form.goal.value, form.keywords.value].join(' '));
    $('#kw-hint').textContent = ids.length ? 'Поиск будет находить её по темам: ' + [...new Set(ids.map(conceptLabel))].join(', ') : '';
  };
  form.addEventListener('input', updateHint);
  updateHint();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fields = {
      title: form.title.value.trim(),
      modality: form.modality.value,
      formats: [...form.querySelectorAll('[data-act="fmt-toggle"][aria-pressed="true"]')].map((b) => b.dataset.id),
      duration: Math.max(1, parseInt(form.duration.value, 10) || 0),
      goal: form.goal.value.trim(),
      materials: lines(form.materials.value),
      steps: lines(form.steps.value),
      reflection: lines(form.reflection.value),
      limits: lines(form.limits.value),
      keywords: form.keywords.value.trim(),
    };
    if (!fields.title || !fields.goal) return toast('Заполните название и цель');
    const id = store.saveTechnique(isNew ? null : t, fields);
    toast('Сохранено');
    location.hash = '#/t/' + id;
  });
}

// ───────── Роутер ─────────
function route() {
  const hash = location.hash.replace(/^#\/?/, '');
  const [view, id] = hash.split('/').map(decodeURIComponent);
  document.body.classList.remove('show-detail');
  state.detailId = null;
  state.detailMod = null;

  if (view === 'm' && MODALITY_INFO[id]) {
    state.detailMod = id;
    renderModality(id);
    document.body.classList.add('show-detail');
  } else if (view === 't' && byId.has(id)) {
    state.detailId = id;
    store.touchRecent(id);
    renderTechnique(byId.get(id));
    document.body.classList.add('show-detail');
  } else if (view === 'edit' && byId.has(id)) {
    renderForm(byId.get(id));
    document.body.classList.add('show-detail');
  } else if (view === 'new') {
    renderForm(null);
    document.body.classList.add('show-detail');
  } else {
    state.listView = LIST_RENDERERS.hasOwnProperty(view) ? view : 'search';
    renderWelcome();
  }
  renderList();
  const nav = ['fav'].includes(state.listView) ? 'fav' : ['me', 'mine', 'notes'].includes(state.listView) ? 'me' : 'search';
  document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === nav));
  if (document.body.classList.contains('show-detail') && innerWidth < 980) scrollTo(0, 0);
}

// ───────── События ─────────
let searchTimer;
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') {
    state.query = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderSearchResults, 80);
  }
});

document.addEventListener('change', (e) => {
  if (e.target.dataset.act === 'import' && e.target.files[0]) {
    e.target.files[0].text().then((txt) => {
      if (!confirm('Заменить текущие данные (избранное, заметки, мои техники) данными из файла?')) return;
      store.importJSON(txt);
      toast('Данные восстановлены');
    }).catch((err) => toast(err.message || 'Не удалось прочитать файл'));
    e.target.value = '';
  }
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  switch (act) {
    case 'fav':
      e.preventDefault();
      store.toggleFav(id);
      toast(store.isFav(id) ? 'Добавлено в избранное' : 'Убрано из избранного');
      break;
    case 'clear':
      state.query = '';
      $('#q').value = '';
      $('#q').focus();
      renderSearchResults();
      break;
    case 'example':
      state.query = el.textContent;
      $('#q').value = state.query;
      renderSearchResults();
      break;
    case 'toggle-filters':
      state.filtersOpen = !state.filtersOpen;
      renderSearchResults();
      break;
    case 'filter': {
      const set = state.filters[el.dataset.group];
      set.has(id) ? set.delete(id) : set.add(id);
      renderSearchResults();
      break;
    }
    case 'reset-filters':
      Object.values(state.filters).forEach((s) => s.clear());
      renderSearchResults();
      break;
    case 'step': {
      const tid = state.detailId;
      const set = state.doneSteps.get(tid) || new Set();
      const i = +el.dataset.i;
      set.has(i) ? set.delete(i) : set.add(i);
      state.doneSteps.set(tid, set);
      el.classList.toggle('done', set.has(i));
      if (set.size <= 1) renderTechnique(byId.get(tid));
      break;
    }
    case 'steps-reset':
      state.doneSteps.delete(state.detailId);
      renderTechnique(byId.get(state.detailId));
      break;
    case 'add-note': {
      const ta = $('#note-text');
      if (!ta.value.trim()) { ta.focus(); return; }
      store.addNote(id, ta.value.trim());
      toast('Заметка сохранена');
      break;
    }
    case 'del-note':
      if (confirm('Удалить заметку?')) store.deleteNote(id, el.dataset.note);
      break;
    case 'reset':
      if (confirm('Вернуть исходную версию техники? Ваши правки будут удалены, заметки останутся.')) { store.resetOverride(id); toast('Исходная версия восстановлена'); }
      break;
    case 'delete':
      if (confirm('Удалить вашу технику вместе с заметками к ней? Это нельзя отменить.')) { store.deleteCustom(id); location.hash = '#/mine'; toast('Техника удалена'); }
      break;
    case 'hist-back':
      // Пришли из карточки техники — возвращаемся в неё, а не в список.
      if (history.length > 1) { e.preventDefault(); history.back(); }
      break;
    case 'host-close':
      closeToHost();
      break;
    case 'pick': {
      // Выбрана техника для сессии — отдаём её блокноту, он сам закроет «Терапии».
      const t = byId.get(id);
      if (t) { try { window.parent.psyTerPicked({ id: t.id, title: t.title }); } catch {} }
      break;
    }
    case 'share-open':
      state.shareId = id;
      route();
      setTimeout(() => { const b = $('.share-box'); if (b) b.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
      break;
    case 'share-close':
      state.shareId = null;
      route();
      break;
    case 'share-send':
      shareText($('#share-text').value);
      break;
    case 'share-copy':
      navigator.clipboard.writeText($('#share-text').value).then(() => toast('Текст скопирован'), () => toast('Выделите текст и скопируйте вручную'));
      break;
    case 'pick-cancel':
      setPick(null);
      closeToHost();
      break;
    case 'fmt-toggle':
      el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true');
      break;
    case 'setting':
      store.setSetting(el.dataset.key, el.dataset.val);
      break;
    case 'export': {
      const blob = new Blob([store.exportJSON()], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `pod-rukoy-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      break;
    }
  }
});

document.addEventListener('keydown', (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
  if (e.key === '/' && !typing) {
    e.preventDefault();
    if (state.listView !== 'search' || (innerWidth < 980 && document.body.classList.contains('show-detail'))) location.hash = '#/';
    setTimeout(() => $('#q')?.focus(), 0);
  } else if (e.key === 'Escape' && document.body.classList.contains('show-detail') && !typing) {
    location.hash = state.listView === 'search' ? '#/' : '#/' + state.listView;
  } else if (e.key === 'Enter' && e.target.id === 'q') {
    e.target.blur(); // на телефоне прячем клавиатуру, чтобы увидеть результаты
  }
});

function applySettings() {
  const { theme, font } = store.data.settings;
  const root = document.documentElement;
  if (EMBED) {
    // Внутри «Записей» — та же тема, что выбрана в блокноте.
    let skin = 'graphite';
    try { skin = localStorage.getItem('psy-theme') === 'mint' ? 'mint' : 'graphite'; } catch {}
    root.dataset.skin = skin;
    root.removeAttribute('data-theme');
  } else {
    theme === 'auto' ? root.removeAttribute('data-theme') : root.setAttribute('data-theme', theme);
  }
  root.dataset.font = font;
}

// ───────── Режим «внутри Записей» ─────────
// Блокнот открывает эту страницу во встроенном окне (iframe) из меню ⚙ → «Терапии».
function setupEmbed() {
  document.documentElement.dataset.embed = '1';
  document.title = 'Техники';
  const fonts = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '../fonts/fonts.css' });
  document.head.append(fonts);
  const brand = $('.brand');
  brand.outerHTML = `<button class="brand host-back" data-act="host-close" aria-label="Вернуться в PsyNote">${ICON.back}<span>Техники</span></button>`;
  // Кнопка «Назад» Android: блокнот спрашивает, обработали ли мы её сами.
  window.podrukoyBack = () => {
    if (document.body.classList.contains('show-detail')) {
      const v = state.listView;
      location.hash = v === 'search' ? '#/' : '#/' + v;
      return true;
    }
    if (['mine', 'notes'].includes(state.listView)) { location.hash = '#/me'; return true; }
    if (state.listView !== 'search') { location.hash = '#/'; return true; }
    return false;
  };
  // Блокнот зовёт это при каждом открытии: подтянуть тему, если её сменили.
  window.podrukoyRefresh = () => applySettings();
  // Полоска режима выбора техники для сессии.
  const bar = document.createElement('div');
  bar.className = 'pickbar';
  bar.hidden = true;
  $('.layout').before(bar);
  // Команды от блокнота: { search: 'запрос' } · { open: id } · { pick: { label, q } } · { pickOff: true }
  window.podrukoyCmd = (c) => {
    c = c || {};
    if (c.pickOff) setPick(null);
    if (c.pick) setPick(c.pick);
    const q = c.search != null ? c.search : (c.pick && c.pick.q != null ? c.pick.q : null);
    if (c.open && byId.has(c.open)) {
      location.hash = '#/t/' + c.open;
    } else if (q != null) {
      state.query = String(q);
      if (location.hash === '#/' || location.hash === '') route(); else location.hash = '#/';
      const inp = $('#q');
      if (inp) inp.value = state.query;
      renderSearchResults();
    } else if (c.pick || c.pickOff) {
      route();
    }
  };
}
function setPick(p) {
  state.pick = p || null;
  const bar = $('.pickbar');
  if (!bar) return;
  bar.hidden = !state.pick;
  bar.innerHTML = state.pick
    ? `<span>Выберите технику для сессии${state.pick.label ? ` · <b>${esc(state.pick.label)}</b>` : ''}</span><button class="btn ghost" data-act="pick-cancel">Отмена</button>`
    : '';
}
function closeToHost() {
  try { window.parent.psyTerClose(); } catch {}
}

store.onChange(() => {
  rebuild();
  applySettings();
  renderList();
  if (state.detailId && byId.has(state.detailId)) renderTechnique(byId.get(state.detailId));
});

// ───────── Офлайн ─────────
const updateOnline = () => { $('#offline').hidden = navigator.onLine; };
addEventListener('online', updateOnline);
addEventListener('offline', updateOnline);

if (!EMBED && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('SW:', err));
}

// ───────── Старт ─────────
if (EMBED) setupEmbed();
rebuild();
applySettings();
updateOnline();
addEventListener('hashchange', route);
route();
// Сообщаем блокноту, что «Терапии» загрузились и готовы принимать команды.
if (EMBED) { try { window.parent.psyTerReady(); } catch {} }
if (innerWidth >= 980 && !location.hash.startsWith('#/t/')) $('#q')?.focus();
