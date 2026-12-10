import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ImportCounts, ImportPreview, ImportResult, LegacyImportRequest } from '@psynote/contracts';
import { BackupFormatError, BackupPasswordError, decryptBackup } from '@psynote/legacy';
import { api, http } from '@/shared/api/client';
import { tx } from '@/shared/i18n';

/** Russian labels for the import counters, in display order. */
export const COUNT_LABELS: [keyof ImportCounts, string][] = [
  ['clients', tx('Клиенты')],
  ['sessions', tx('Записи')],
  ['series', tx('Постоянные серии')],
  ['services', tx('Услуги')],
  ['notes', tx('Заметки о клиентах')],
  ['goals', tx('Цели')],
  ['scales', tx('Результаты шкал')],
  ['packages', tx('Абонементы')],
  ['expenses', tx('Расходы практики')],
  ['supervision', tx('Супервизии и обучение')],
  ['supervisionTopics', tx('Темы к супервизии')],
  ['diary', tx('Записи дневника')],
  ['dayNotes', tx('Заметки на день')],
  ['householdExpenses', tx('Личные расходы')],
  ['vacations', tx('Отпуска')],
  ['favorites', tx('Избранные техники')],
  ['techniqueNotes', tx('Заметки к техникам')],
  ['customTechniques', tx('Свои техники')],
  ['overrides', tx('Изменённые техники')],
];

/** Non-zero counters as label/value rows. */
export function countRows(counts: ImportCounts): { label: string; value: number }[] {
  return COUNT_LABELS.filter(([k]) => counts[k] > 0).map(([k, label]) => ({ label, value: counts[k] }));
}

/** Decrypts a legacy backup in the browser (the password never leaves the device). */
export async function readLegacyBackup(fileText: string, password: string): Promise<LegacyImportRequest> {
  try {
    const text = await decryptBackup(fileText, password);
    const payload = JSON.parse(text) as LegacyImportRequest;
    if (!payload || typeof payload !== 'object' || !payload.data) throw new BackupFormatError();
    return payload;
  } catch (e) {
    if (e instanceof BackupPasswordError)
      throw new Error(tx('Неверный пароль резервной копии'), { cause: e });
    if (e instanceof BackupFormatError || e instanceof SyntaxError)
      throw new Error(tx('Это не файл резервной копии PsyNote'), { cause: e });
    throw e;
  }
}

export const usePreviewImport = () =>
  useMutation({
    mutationFn: (p: LegacyImportRequest) => api.post<ImportPreview>('/portability/import/preview', p),
  });

export function useImportLegacy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: LegacyImportRequest) => api.post<ImportResult>('/portability/import', p),
    onSuccess: () => qc.invalidateQueries(),
  });
}

/** Downloads the full JSON export with the bearer token. */
export async function downloadExport(today: string): Promise<void> {
  const res = await http.get<Blob>('/portability/export', { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `psynote-export-${today}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
