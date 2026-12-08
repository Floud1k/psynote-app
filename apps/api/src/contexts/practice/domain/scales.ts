import { QUESTIONNAIRES, scaleLevel } from '@psynote/contracts';
import { invariant } from '../../../shared-kernel/domain/domain-error.js';
import { newId, type OwnerId } from '../../../shared-kernel/domain/ids.js';

export type ScaleType = 'wb' | 'gad7' | 'phq9';

export interface ScaleResultProps {
  id: string;
  ownerId: OwnerId;
  clientId: string;
  type: ScaleType;
  date: string;
  score: number;
  item9: number | null;
  answers: number[] | null;
  legacyRef: string | null;
}

/** Scores questionnaires on the server: clients never send a precomputed total. */
export class ScaleResult {
  private constructor(readonly props: ScaleResultProps) {}

  static wellbeing(input: { ownerId: OwnerId; clientId: string; date: string; score: number }): ScaleResult {
    invariant(Number.isInteger(input.score) && input.score >= 0 && input.score <= 10, 'Самочувствие от 0 до 10');
    return new ScaleResult({ ...input, id: newId(), type: 'wb', item9: null, answers: null, legacyRef: null });
  }

  static questionnaire(input: {
    ownerId: OwnerId;
    clientId: string;
    type: 'gad7' | 'phq9';
    date: string;
    answers: number[];
  }): ScaleResult {
    const q = QUESTIONNAIRES[input.type];
    invariant(input.answers.length === q.items.length, `Нужно ${q.items.length} ответов`);
    invariant(input.answers.every((a) => Number.isInteger(a) && a >= 0 && a <= 3), 'Ответы от 0 до 3');
    const score = input.answers.reduce((s, a) => s + a, 0);
    return new ScaleResult({
      id: newId(),
      ownerId: input.ownerId,
      clientId: input.clientId,
      type: input.type,
      date: input.date,
      score,
      item9: input.type === 'phq9' ? input.answers[8]! : null,
      answers: [...input.answers],
      legacyRef: null,
    });
  }

  static restore(props: ScaleResultProps): ScaleResult {
    return new ScaleResult({ ...props });
  }

  get level(): string {
    return scaleLevel(this.props.type, this.props.score);
  }

  /** PHQ-9 item 9 > 0 means thoughts of self-harm: the UI must flag it. */
  get riskFlag(): boolean {
    return this.props.type === 'phq9' && (this.props.item9 ?? 0) > 0;
  }
}
