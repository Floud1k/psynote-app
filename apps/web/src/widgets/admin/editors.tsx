import type { ComponentProps } from 'react';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { Button, Input, Label, Segmented, Select, Textarea, cn } from '@/shared/ui';
import { removeTag, setTag, sortedTags, type Tags } from '@/entities/admin/helpers';
import { tx } from '@/shared/i18n';

/** Ordered list of text lines (steps, theses…) with add / reorder / remove. */
export function LinesEditor({
  label,
  value,
  onChange,
  placeholder,
  numbered,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  numbered?: boolean;
}): ReactNode {
  const id = useId();
  const update = (i: number, s: string) => onChange(value.map((x, j) => (j === i ? s : x)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j]!, next[i]!];
    onChange(next);
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-label text-ink mb-1 font-medium" id={id}>
        {label}
      </legend>
      {value.map((line, i) => (
        <div key={i} className="flex items-start gap-2">
          {numbered ? (
            <span className="text-muted-foreground text-meta mt-2.5 w-5 shrink-0 text-right tabular-nums">
              {i + 1}.
            </span>
          ) : null}
          <Textarea
            aria-label={`${label}: ${i + 1}`}
            value={line}
            rows={1}
            className="min-h-10 flex-1"
            placeholder={placeholder}
            onChange={(e) => update(i, e.target.value)}
          />
          <div className="flex shrink-0 gap-0.5 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={tx('Выше')}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            >
              <ArrowUp className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={tx('Ниже')}
              disabled={i === value.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={tx('Удалить строку')}
              onClick={() => onChange(value.filter((_, j) => j !== i))}
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="w-fit"
        onClick={() => onChange([...value, ''])}
      >
        <Plus className="size-4" aria-hidden /> {tx('Добавить строку')}
      </Button>
    </fieldset>
  );
}

/** Free-form chips (aliases, stems): Enter or comma adds, × removes. */
export function ChipsInput({
  label,
  value,
  onChange,
  placeholder,
  hint,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  hint?: string;
}): ReactNode {
  const id = useId();
  const [draft, setDraft] = useState('');
  const add = () => {
    const parts = draft
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    onChange([...value, ...parts.filter((p) => !value.includes(p))]);
    setDraft('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add();
    } else if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
  };
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="bg-paper-sunk rounded-field flex min-h-10 flex-wrap items-center gap-1.5 px-2 py-1.5">
        {value.map((v) => (
          <span
            key={v}
            className="bg-paper shadow-seg text-label inline-flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5"
          >
            {v}
            <button
              type="button"
              aria-label={tx('Убрать {{v0}}', { v0: v })}
              className="hover:text-bad rounded-full p-0.5"
              onClick={() => onChange(value.filter((x) => x !== v))}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={add}
          placeholder={value.length ? '' : placeholder}
          className="text-control min-w-[8rem] flex-1 bg-transparent px-1 py-1 outline-none"
        />
      </div>
      {hint ? <p className="text-caption text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Toggle chips over a fixed set (formats). */
export function ChipToggleGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
}): ReactNode {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="text-label text-ink mb-1 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
              className={cn(
                'text-label rounded-full px-3 py-1.5 font-medium transition-colors',
                on ? 'bg-cta text-on-cta' : 'bg-paper-sunk text-ink hover:bg-glass-fill',
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const WEIGHTS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
] as const;

/** Concept → weight (1 fits, 2 fits well, 3 main use). */
export function TagsEditor({
  value,
  onChange,
  concepts,
}: {
  value: Tags;
  onChange: (v: Tags) => void;
  concepts: { id: string; label: string }[];
}): ReactNode {
  const labelOf = (id: string) => concepts.find((c) => c.id === id)?.label ?? id;
  const free = concepts.filter((c) => !(c.id in value));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-label text-ink mb-1 font-medium">{tx('Концепты поиска и вес')}</legend>
      <p className="text-caption text-muted-foreground -mt-1">
        {tx('1 — уместно, 2 — хорошо подходит, 3 — основной запрос.')}
      </p>
      {sortedTags(value).map(([id, w]) => (
        <div key={id} className="bg-paper-sunk rounded-well flex flex-wrap items-center gap-3 px-3 py-2">
          <span className="text-control min-w-0 flex-1 font-medium">
            {labelOf(id)} <span className="text-muted-foreground text-caption font-code">{id}</span>
          </span>
          <Segmented
            size="sm"
            label={tx('Вес «{{v0}}»', { v0: labelOf(id) })}
            options={WEIGHTS}
            value={String(w) as '1' | '2' | '3'}
            onChange={(v) => onChange(setTag(value, id, Number(v)))}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={tx('Убрать {{v0}}', { v0: labelOf(id) })}
            onClick={() => onChange(removeTag(value, id))}
          >
            <X className="size-4" />
          </Button>
        </div>
      ))}
      {free.length ? (
        <Select
          title={tx('Добавить концепт')}
          placeholder={tx('+ Добавить концепт')}
          className="max-w-sm"
          options={free.map((c) => ({ value: c.id, label: c.label, keywords: c.id }))}
          value={undefined}
          search={{ placeholder: tx('Найти концепт'), empty: tx('Ничего не найдено') }}
          onValueChange={(id) => onChange(setTag(value, id, 2))}
        />
      ) : null}
    </fieldset>
  );
}

/** Text input bound to a number (empty → null). */
export function NumberInput({
  value,
  onChange,
  ...rest
}: { value: number | null; onChange: (v: number | null) => void } & Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChange'
>): ReactNode {
  return (
    <Input
      inputMode="decimal"
      value={value === null ? '' : String(value)}
      onChange={(e) => {
        const s = e.target.value.replace(',', '.').trim();
        onChange(s === '' ? null : Number.isFinite(Number(s)) ? Number(s) : value);
      }}
      {...rest}
    />
  );
}
