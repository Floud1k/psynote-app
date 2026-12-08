import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BackupFormatError,
  BackupPasswordError,
  decryptBackup,
  encryptBackup,
  guessNoteDate,
  isLegacyBackup,
  normalizeLegacy,
  parsePodrukoy,
  referenceDate,
  type LegacyPsyData,
} from '../src/index.js';

const fixture = (name: string) => readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');

describe('backup crypto', () => {
  it('round-trips the legacy file format', async () => {
    const file = await encryptBackup('{"hello":"мир"}', 'pass', 1000);
    expect(isLegacyBackup(file)).toBe(true);
    expect(JSON.parse(file)).toMatchObject({ app: 'psy-notebook-backup', v: 1, kdf: 'PBKDF2-SHA256', iter: 1000 });
    expect(await decryptBackup(file, 'pass')).toBe('{"hello":"мир"}');
    await expect(decryptBackup(file, 'wrong')).rejects.toBeInstanceOf(BackupPasswordError);
    await expect(decryptBackup('not json', 'x')).rejects.toBeInstanceOf(BackupFormatError);
    await expect(decryptBackup('{"app":"other"}', 'x')).rejects.toBeInstanceOf(BackupFormatError);
    expect(isLegacyBackup('{}')).toBe(false);
    expect(isLegacyBackup('nope')).toBe(false);
  });

  it('decrypts the committed fixture backup', async () => {
    const text = await decryptBackup(fixture('backup.v1.enc.json'), 'fixture-pass');
    const payload = JSON.parse(text);
    expect(payload.data.clients).toHaveLength(3);
    expect(parsePodrukoy(payload.ter)?.custom).toHaveLength(1);
    expect(payload.savedAt).toBe('2026-12-08T09:00:00.000Z');
  });
});

describe('normalizeLegacy', () => {
  const data = JSON.parse(fixture('psy-data.full.json')) as LegacyPsyData;
  const n = normalizeLegacy(data, '2026-12-08T09:00:00.000Z');

  it('fills note dates and ids relative to savedAt', () => {
    const notes = n.clients![0]!.notes!;
    expect(notes[1]).toMatchObject({ date: '2026-11-25', id: 'o1-1' });
    expect(guessNoteDate('3 декабря', referenceDate('2027-01-02T00:00:00Z'))).toBe('2026-12-03');
    expect(guessNoteDate('мусор', referenceDate('2026-12-08T00:00:00Z'))).toBe('2026-12-08');
  });

  it('converts day offsets to dates', () => {
    const s = n.sessions!.find((x) => x.id === 105)!;
    expect(s.date).toBe('2026-12-10');
    expect('day' in s).toBe(false);
  });

  it('renames old month keys of expenses and drops empty ones', () => {
    expect(Object.keys(n.exp!).sort()).toEqual(['2026-10', '2026-11']);
  });

  it('parses podrukoy in raw and envelope forms', () => {
    expect(parsePodrukoy('{"favorites":["a"]}')?.favorites).toEqual(['a']);
    expect(parsePodrukoy('{"app":"podrukoy","version":1,"data":{"favorites":["b"]}}')?.favorites).toEqual(['b']);
    expect(parsePodrukoy({ favorites: ['c'] })?.favorites).toEqual(['c']);
    expect(parsePodrukoy('broken')).toBeNull();
    expect(parsePodrukoy(null)).toBeNull();
  });
});
