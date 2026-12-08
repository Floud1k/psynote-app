import { TechniqueFields } from '@psynote/contracts';
import { describe, expect, it } from 'vitest';
import { fieldsFromDraft } from './TechniqueEditPage';

describe('technique form draft', () => {
  const draft = {
    title: 'Своя',
    modality: '',
    formats: ['individual'],
    duration: '15',
    goal: 'цель',
    materials: 'бумага\n\nкарандаш',
    steps: 'шаг 1\nшаг 2',
    reflection: '',
    limits: '',
    keywords: 'тревога',
  };
  it('converts to valid API fields', () => {
    const r = TechniqueFields.safeParse(fieldsFromDraft(draft));
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({
      modality: null,
      durationMin: 15,
      materials: ['бумага', 'карандаш'],
      steps: ['шаг 1', 'шаг 2'],
    });
  });
  it('rejects an empty title or duration', () => {
    expect(TechniqueFields.safeParse(fieldsFromDraft({ ...draft, title: '' })).success).toBe(false);
    expect(TechniqueFields.safeParse(fieldsFromDraft({ ...draft, duration: '' })).success).toBe(false);
  });
});
