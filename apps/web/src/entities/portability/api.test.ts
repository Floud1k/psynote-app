import { encryptBackup } from '@psynote/legacy';
import { describe, expect, it } from 'vitest';
import type { ImportCounts } from '@psynote/contracts';
import { COUNT_LABELS, countRows, readLegacyBackup } from './api';

const zero = Object.fromEntries(COUNT_LABELS.map(([k]) => [k, 0])) as ImportCounts;

describe('import preview labels', () => {
  it('lists only non-zero counters in display order', () => {
    expect(countRows({ ...zero, sessions: 12, clients: 3 })).toEqual([
      { label: 'Клиенты', value: 3 },
      { label: 'Записи', value: 12 },
    ]);
    expect(COUNT_LABELS).toHaveLength(19);
  });
});

describe('legacy backup reading', () => {
  it('decrypts and validates the payload', async () => {
    const file = await encryptBackup(
      JSON.stringify({ data: { clients: [] }, savedAt: '2026-12-08' }),
      'pw',
      1000,
    );
    await expect(readLegacyBackup(file, 'pw')).resolves.toMatchObject({ data: { clients: [] } });
    await expect(readLegacyBackup(file, 'bad')).rejects.toThrow('Неверный пароль');
    await expect(readLegacyBackup('{}', 'pw')).rejects.toThrow('не файл резервной копии');
    const noData = await encryptBackup('{"x":1}', 'pw', 1000);
    await expect(readLegacyBackup(noData, 'pw')).rejects.toThrow('не файл резервной копии');
  });
});
