import { describe, expect, it } from 'vitest';
import type { ClientDocumentation } from '@psynote/contracts';
import { DEFAULT_OPTIONS, EMPTY_IDENTITY, keepUntil, missingFields, sessionDescription } from './documentation';

const profile = { fullName: 'Olena Nowak', registerNumber: 'PL-1', practiceName: 'Gabinet', practiceAddress: 'Kraków' };
const identity = { ...EMPTY_IDENTITY, fullName: 'Anna Kowalska', birthDate: '1990-04-02', address: 'Warszawa', pesel: '9004' };

describe('missingFields (Art. 28 sec. 2)', () => {
  it('lists every required element that is empty', () => {
    expect(missingFields(null, null)).toEqual([
      'client.fullName',
      'client.birthDate',
      'client.address',
      'client.pesel',
      'psychologist.fullName',
      'psychologist.registerNumber',
      'practice.name',
      'practice.address',
    ]);
    expect(missingFields(identity, profile)).toEqual([]);
  });

  it('accepts an identity document instead of PESEL', () => {
    expect(missingFields({ ...identity, pesel: '', idDocument: 'Paszport UA, FX123, Ukraina' }, profile)).toEqual([]);
  });
});

describe('keepUntil (Art. 28 sec. 9-10)', () => {
  const archived = { archive: { date: '2029-06-01', reason: 'goal_reached' as const, summary: '' } };

  it('is none while the client is in work', () => {
    expect(keepUntil({ archive: null }, '2029-03-01', null)).toBeNull();
  });

  it('runs 5 years from the end of the year of the last session', () => {
    expect(keepUntil(archived, '2029-03-01', '1990-01-01')).toBe('2034-12-31');
  });

  it('falls back to the archive date when there were no sessions', () => {
    expect(keepUntil(archived, null, null)).toBe('2034-12-31');
  });

  it('counts a minor from the year of coming of age', () => {
    expect(keepUntil(archived, '2029-03-01', '2015-05-05')).toBe('2038-12-31');
  });
});

describe('sessionDescription', () => {
  const s: ClientDocumentation['sessions'][number] = {
    id: '1',
    date: '2029-03-01',
    time: '10:00',
    durationMin: 50,
    mode: 'offline',
    status: 'scheduled',
    serviceName: null,
    note: { did: 'Wywiad', obs: 'Napięcie', hw: 'Dziennik', plan: 'Dalej' },
    techniques: ['Dziennik myśli'],
  };
  const L = { did: 'did', obs: 'obs', hw: 'hw', plan: 'plan', techniques: 'tech' };

  it('leaves working notes out by default', () => {
    expect(sessionDescription(s, DEFAULT_OPTIONS, L).map((p) => p.label)).toEqual(['did', 'obs', 'tech']);
  });

  it('adds homework and plan on request, and can drop the observations', () => {
    const parts = sessionDescription(s, { ...DEFAULT_OPTIONS, observations: false, workingNotes: true }, L);
    expect(parts.map((p) => p.label)).toEqual(['did', 'tech', 'hw', 'plan']);
  });
});
