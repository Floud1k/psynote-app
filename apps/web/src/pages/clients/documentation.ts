import type { ClientDetail, ClientDocumentation, ClientIdentity, DocProfile } from '@psynote/contracts';

/**
 * Client documentation as Polish law requires it (Art. 28 of the Act of 23 January 2026 on the
 * profession of psychologist, in force from 19 May 2028): what is missing, and how long to keep it.
 */

export const EMPTY_IDENTITY: ClientIdentity = {
  fullName: '',
  birthDate: null,
  address: '',
  pesel: '',
  idDocument: '',
  representatives: '',
};

export const EMPTY_PROFILE: DocProfile = { fullName: '', registerNumber: '', practiceName: '', practiceAddress: '' };

export type MissingField =
  | 'client.fullName'
  | 'client.birthDate'
  | 'client.address'
  | 'client.pesel'
  | 'psychologist.fullName'
  | 'psychologist.registerNumber'
  | 'practice.name'
  | 'practice.address';

/** Art. 28 sec. 2 items 1-3: the elements every record must carry. PESEL or else an identity document. */
export function missingFields(identity: ClientIdentity | null, profile: DocProfile | null): MissingField[] {
  const i = identity ?? EMPTY_IDENTITY;
  const p = profile ?? EMPTY_PROFILE;
  const out: MissingField[] = [];
  if (!i.fullName.trim()) out.push('client.fullName');
  if (!i.birthDate) out.push('client.birthDate');
  if (!i.address.trim()) out.push('client.address');
  if (!i.pesel.trim() && !i.idDocument.trim()) out.push('client.pesel');
  if (!p.fullName.trim()) out.push('psychologist.fullName');
  if (!p.registerNumber.trim()) out.push('psychologist.registerNumber');
  if (!p.practiceName.trim()) out.push('practice.name');
  if (!p.practiceAddress.trim()) out.push('practice.address');
  return out;
}

/**
 * Art. 28 sec. 9: kept 5 years from the end of the calendar year in which the services ended. For an
 * archived client that is the year of the last session (or of archiving, when there were none); for a
 * client still in work there is no end yet (null). Minors: sec. 10 counts from their 18th birthday.
 */
export function keepUntil(
  client: Pick<ClientDetail, 'archive'>,
  lastSessionDate: string | null,
  birthDate: string | null,
): string | null {
  if (!client.archive) return null;
  const ended = Number((lastSessionDate ?? client.archive.date).slice(0, 4));
  let base = ended;
  if (birthDate) {
    const adult = Number(birthDate.slice(0, 4)) + 18;
    if (adult > ended) base = adult;
  }
  return `${base + 5}-12-31`;
}

/** Which parts of a session note go into the record. */
export interface DocOptions {
  /** "Наблюдения" ("Что делали", the description of the service, always goes in). */
  observations: boolean;
  /** Homework and the plan for the next meeting: working notes of short-term use (sec. 4). */
  workingNotes: boolean;
  /** Free notes on the client card. */
  clientNotes: boolean;
}

export const DEFAULT_OPTIONS: DocOptions = { observations: true, workingNotes: false, clientNotes: false };

/** The text of one session's description, from the note parts the options let in. */
export function sessionDescription(
  s: ClientDocumentation['sessions'][number],
  o: DocOptions,
  labels: { did: string; obs: string; hw: string; plan: string; techniques: string },
): { label: string; text: string }[] {
  const parts: { label: string; text: string }[] = [];
  if (s.note.did.trim()) parts.push({ label: labels.did, text: s.note.did.trim() });
  if (o.observations && s.note.obs.trim()) parts.push({ label: labels.obs, text: s.note.obs.trim() });
  if (s.techniques.length) parts.push({ label: labels.techniques, text: s.techniques.join(', ') });
  if (o.workingNotes) {
    if (s.note.hw.trim()) parts.push({ label: labels.hw, text: s.note.hw.trim() });
    if (s.note.plan.trim()) parts.push({ label: labels.plan, text: s.note.plan.trim() });
  }
  return parts;
}
