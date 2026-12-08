// Личные данные психолога: избранное, заметки, авторские и отредактированные техники, настройки.
// Хранятся только на устройстве (localStorage). Резервная копия — экспорт в JSON-файл.

const KEY = 'podrukoy.v1';

const empty = () => ({
  favorites: [],
  notes: {},        // id техники -> [{ id, date, text }]
  custom: [],       // авторские техники
  overrides: {},    // id базовой техники -> изменённые поля
  recent: [],       // последние открытые
  settings: { theme: 'auto', font: 'm' },
});

let data = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : {};
    const e = empty();
    return { ...e, ...d, settings: { ...e.settings, ...(d.settings || {}) } };
  } catch {
    return empty();
  }
}

function save() {
  const json = JSON.stringify(data);
  try { localStorage.setItem(KEY, json); } catch (err) { console.warn('Не удалось сохранить', err); }
  // Внутри «Записей»: дублируем в хранилище Android, чтобы данные попадали в автокопию Google.
  try { if (window.parent !== window && typeof window.parent.psyMirror === 'function') window.parent.psyMirror(KEY, json); } catch {}
  listeners.forEach((fn) => fn());
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const store = {
  get data() { return data; },
  onChange(fn) { listeners.add(fn); },

  isFav: (id) => data.favorites.includes(id),
  toggleFav(id) {
    data.favorites = data.favorites.includes(id) ? data.favorites.filter((x) => x !== id) : [id, ...data.favorites];
    save();
  },

  notesFor: (id) => data.notes[id] || [],
  addNote(id, text) {
    (data.notes[id] ||= []).unshift({ id: uid(), date: new Date().toISOString(), text });
    save();
  },
  deleteNote(id, noteId) {
    data.notes[id] = (data.notes[id] || []).filter((n) => n.id !== noteId);
    if (!data.notes[id].length) delete data.notes[id];
    save();
  },

  touchRecent(id) {
    data.recent = [id, ...data.recent.filter((x) => x !== id)].slice(0, 8);
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
  },

  saveTechnique(base, fields) {
    if (base && !base.custom) {
      data.overrides[base.id] = fields;
    } else if (base && base.custom) {
      const i = data.custom.findIndex((c) => c.id === base.id);
      data.custom[i] = { ...data.custom[i], ...fields, updated: new Date().toISOString() };
    } else {
      const t = { id: 'my-' + uid(), ...fields, created: new Date().toISOString() };
      data.custom.unshift(t);
      save();
      return t.id;
    }
    save();
    return base.id;
  },
  resetOverride(id) { delete data.overrides[id]; save(); },
  deleteCustom(id) {
    data.custom = data.custom.filter((c) => c.id !== id);
    data.favorites = data.favorites.filter((x) => x !== id);
    delete data.notes[id];
    save();
  },

  setSetting(k, v) { data.settings[k] = v; save(); },

  exportJSON() { return JSON.stringify({ app: 'podrukoy', version: 1, exported: new Date().toISOString(), data }, null, 2); },
  importJSON(text) {
    const parsed = JSON.parse(text);
    const d = parsed && parsed.app === 'podrukoy' ? parsed.data : null;
    if (!d || typeof d !== 'object') throw new Error('Это не файл резервной копии «Под рукой»');
    const e = empty();
    data = { ...e, ...d, settings: { ...e.settings, ...(d.settings || {}) } };
    save();
  },
};
