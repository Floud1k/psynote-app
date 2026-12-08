import { MODALITIES } from '../data/data.js';
import type { ConceptDef, SearchConfig } from '../types.js';
import { CONCEPTS } from './concepts.js';

/** Common short names of modalities in queries (from the legacy search.js). */
export const EXTRA_MODALITY_ALIASES: Record<string, string[]> = {
  cbt: [' кпт ', 'когнитивн'],
  dbt: [' дбт ', 'диалектическ'],
  act: [' act ', ' акт ', 'терапия принятия'],
  art: ['арт-терап', 'арт терап', 'арттерап', ' арт ', 'рисован', 'рисунок', 'рисунк', ' мак ', 'метафорическ'],
  body: ['телесн', 'соматич'],
  mindfulness: ['майндфулнес', 'осознанност', 'медитац'],
  gestalt: ['гештальт'],
  systemic: ['системн'],
  eft: [' эфт ', ' eft '],
  narrative: ['нарратив'],
  sfbt: [' оркт ', 'краткосрочн'],
  schema: ['схема-терап', 'схема терап', 'схематерап'],
  cft: [' cft ', 'сострадани'],
  psychodrama: ['психодрам'],
  ta: ['транзактн', ' та '],
  mi: ['мотивационн'],
  fairytale: ['сказк'],
  play: ['игров', 'игра '],
  crisis: ['кризисн'],
  psychoed: ['психообразован'],
};

/** Alias derived from the modality's display name, as the legacy app did. */
export function nameAlias(name: string): string {
  return ' ' + name.toLowerCase().replace(/ё/g, 'е') + ' ';
}

export function defaultModalityAliases(): Record<string, string[]> {
  return Object.fromEntries(
    Object.keys(MODALITIES).map((m) => [m, [nameAlias(MODALITIES[m]!), ...(EXTRA_MODALITY_ALIASES[m] ?? [])]]),
  );
}

export const STOP_WORDS: readonly string[] = (
  'и в во на с со у к ко из за по о об от до не ни что как это так же ли бы был была были быть ' +
  'клиент клиентка клиента клиенту клиентом клиенты пациент пациентка человек очень сильно сейчас после ' +
  'для при про его ее их мне меня мой моя есть нет уже еще когда где который которая техника техники ' +
  'нужно нужна надо хочу помочь помощь работа работы говорит говорю говорят сказал сказала сказали ' +
  'жалуется жалобы пришла пришел пришли рассказывает рассказала может могу может уже часто всегда ' +
  'хочет хочу хотят хотела хотел знает знаю стал стала стало делать'
).split(' ');

export const WHO: readonly string[] = ['couple', 'family', 'child', 'group'];

export function defaultSearchConfig(concepts: readonly ConceptDef[] = CONCEPTS): SearchConfig {
  return { concepts, modalityAliases: defaultModalityAliases(), stopWords: STOP_WORDS, who: WHO };
}
