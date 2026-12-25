import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router';
import { Printer } from 'lucide-react';
import type { ClientDetail, ClientDocumentation, ClientIdentity, DocProfile, SessionMode } from '@psynote/contracts';
import { useClient, useClientDocumentation, useClientMutations } from '@/entities/practice/api';
import { useSettings } from '@/entities/settings/api';
import { PageHeader } from '@/shared/data-ui/PageHeader';
import { errorMessage } from '@/shared/api/errors';
import { localToday } from '@/shared/lib/dates';
import { SESSION_MODE_LABEL } from '@/shared/lib/labels';
import { Button, DateField, FormField, Input, Notice, Skeleton, Textarea, ToggleChip, toast } from '@/shared/ui';
import { LabeledSwitch, Page, Section } from '@/shared/ui-ext';
import { currentLocale, tx } from '@/shared/i18n';
import {
  DEFAULT_OPTIONS,
  EMPTY_IDENTITY,
  keepUntil,
  missingFields,
  sessionDescription,
  type DocOptions,
  type MissingField,
} from './documentation';

type DocLang = 'pl' | 'ui';

/** Labels of the printed record: in Polish (the language of the law) or in the interface language. */
function docLabels(lang: DocLang) {
  if (lang === 'pl')
    return {
      title: 'Dokumentacja psychologiczna',
      client: 'Odbiorca świadczeń psychologicznych',
      fullName: 'Imię (imiona) i nazwisko',
      birthDate: 'Data urodzenia',
      address: 'Adres miejsca zamieszkania',
      pesel: 'Numer PESEL',
      idDocument: 'Dokument tożsamości (nazwa, numer, państwo wydania)',
      representatives: 'Przedstawiciele ustawowi (imiona, nazwiska, adresy)',
      psychologist: 'Psycholog udzielający świadczeń',
      registerNumber: 'Numer wpisu do Rejestru Psychologów',
      practice: 'Podmiot, w którym udzielono świadczeń (nazwa i adres siedziby)',
      services: 'Opis udzielonych świadczeń psychologicznych',
      noServices: 'Brak zarejestrowanych świadczeń.',
      minutes: 'min',
      mode: { online: 'online', offline: 'stacjonarnie' } as Record<SessionMode, string>,
      did: 'Przebieg',
      obs: 'Obserwacje',
      hw: 'Zadanie domowe',
      plan: 'Plan',
      techniques: 'Zastosowane metody i techniki',
      notes: 'Notatki',
      prepared: 'Data sporządzenia',
      signature: 'Podpis psychologa',
      keep: 'Przechowywać do',
      basis: 'Art. 28 ustawy z dnia 23 stycznia 2026 r. o zawodzie psychologa oraz samorządzie zawodowym psychologów (Dz.U. 2026 poz. 187).',
    };
  return {
    title: tx('Документация психолога'),
    client: tx('Получатель психологических услуг'),
    fullName: tx('Имя и фамилия'),
    birthDate: tx('Дата рождения'),
    address: tx('Адрес проживания'),
    pesel: tx('Номер PESEL'),
    idDocument: tx('Документ, удостоверяющий личность (название, номер, страна выдачи)'),
    representatives: tx('Законные представители (имена, фамилии, адреса)'),
    psychologist: tx('Психолог, оказывающий услуги'),
    registerNumber: tx('Номер в Реестре психологов'),
    practice: tx('Где оказаны услуги (название и адрес)'),
    services: tx('Описание оказанных психологических услуг'),
    noServices: tx('Прошедших встреч пока нет.'),
    minutes: tx('мин'),
    mode: SESSION_MODE_LABEL,
    did: tx('Что делали'),
    obs: tx('Наблюдения'),
    hw: tx('Домашнее задание'),
    plan: tx('План на следующую'),
    techniques: tx('Методы и техники'),
    notes: tx('Заметки'),
    prepared: tx('Дата составления'),
    signature: tx('Подпись психолога'),
    keep: tx('Хранить до'),
    basis: tx('Ст. 28 закона Польши от 23 января 2026 г. о профессии психолога (Dz.U. 2026 poz. 187).'),
  };
}

const MISSING_LABEL = (): Record<MissingField, string> => ({
  'client.fullName': tx('имя и фамилия клиента'),
  'client.birthDate': tx('дата рождения клиента'),
  'client.address': tx('адрес клиента'),
  'client.pesel': tx('PESEL или документ клиента'),
  'psychologist.fullName': tx('ваше имя и фамилия'),
  'psychologist.registerNumber': tx('ваш номер в Реестре психологов'),
  'practice.name': tx('название практики'),
  'practice.address': tx('адрес практики'),
});

export default function DocumentationPage(): ReactNode {
  const { id = '' } = useParams();
  const client = useClient(id);
  const docs = useClientDocumentation(id);
  const settings = useSettings();
  const [lang, setLang] = useState<DocLang>('pl');
  const [options, setOptions] = useState<DocOptions>(DEFAULT_OPTIONS);

  if (client.isLoading || docs.isLoading || settings.isLoading)
    return (
      <Page>
        <Skeleton className="rounded-card h-[36rem]" />
      </Page>
    );
  const c = client.data;
  if (!c || !docs.data)
    return (
      <Page>
        <PageHeader title={tx('Документация')} back={{ to: '/clients', label: tx('Клиенты') }} />
        <Notice tone="error">{tx('Клиент не найден')}</Notice>
      </Page>
    );

  const profile = settings.data?.docProfile ?? null;
  const missing = missingFields(c.identity, profile);
  const labels = MISSING_LABEL();
  const doc = (
    <DocumentBody client={c} docs={docs.data} profile={profile} lang={lang} options={options} />
  );

  return (
    <Page>
      <PageHeader
        title={tx('Документация')}
        back={{ to: `/clients/${c.id}`, label: c.name }}
        actions={
          <Button onClick={() => window.print()}>
            <Printer className="size-4" /> {tx('Печать / PDF')}
          </Button>
        }
      />

      <Notice surface="well">
        {tx(
          'В Польше с 19 мая 2028 года психолог обязан вести документацию по каждому клиенту и хранить её 5 лет (ст. 28 закона о профессии психолога). Здесь она собирается из ваших записей о встречах.',
        )}
      </Notice>

      {missing.length ? (
        <Notice surface="well" tone="error">
          {tx('Для документации по закону не хватает: {{v0}}.', { v0: missing.map((m) => labels[m]).join(', ') })}{' '}
          {missing.some((m) => !m.startsWith('client.')) ? (
            <Link to="/settings/profile" className="text-cta hover:underline">
              {tx('Заполнить свои данные')}
            </Link>
          ) : null}
        </Notice>
      ) : null}

      <IdentityForm client={c} />

      <Section title={tx('Что включить')}>
        <div className="flex flex-wrap gap-2">
          <ToggleChip on={lang === 'pl'} onClick={() => setLang('pl')}>
            Polski
          </ToggleChip>
          <ToggleChip on={lang === 'ui'} onClick={() => setLang('ui')}>
            {tx('Язык интерфейса')}
          </ToggleChip>
        </div>
        <LabeledSwitch
          label={tx('Наблюдения')}
          checked={options.observations}
          onCheckedChange={(v) => setOptions((o) => ({ ...o, observations: v }))}
        />
        <LabeledSwitch
          label={tx('Домашнее задание и план')}
          hint={tx('Рабочие заметки: клиент не вправе требовать их копию.')}
          checked={options.workingNotes}
          onCheckedChange={(v) => setOptions((o) => ({ ...o, workingNotes: v }))}
        />
        <LabeledSwitch
          label={tx('Заметки из карточки клиента')}
          checked={options.clientNotes}
          onCheckedChange={(v) => setOptions((o) => ({ ...o, clientNotes: v }))}
        />
      </Section>

      <Section title={tx('Предпросмотр')}>
        <div className="rounded-well overflow-x-auto bg-white p-6 text-black shadow-inner">{doc}</div>
      </Section>

      {createPortal(<div className="print-root">{doc}</div>, document.body)}
    </Page>
  );
}

function IdentityForm({ client }: { client: ClientDetail }): ReactNode {
  const mut = useClientMutations(client.id);
  const [v, setV] = useState<ClientIdentity>(client.identity ?? EMPTY_IDENTITY);
  const set = <K extends keyof ClientIdentity>(k: K, val: ClientIdentity[K]) => setV((x) => ({ ...x, [k]: val }));
  return (
    <Section title={tx('Данные клиента для документации')}>
      <p className="text-meta text-muted-foreground">
        {tx('Хранятся зашифрованными, отдельно от имени в карточке: там можно оставить код или инициалы.')}
      </p>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          mut.update.mutate(
            { identity: v },
            { onSuccess: () => toast.success(tx('Сохранено')), onError: (x) => toast.error(errorMessage(x)) },
          );
        }}
      >
        <FormField label={tx('Имя и фамилия')}>
          {(p) => <Input {...p} value={v.fullName} onChange={(e) => set('fullName', e.target.value)} />}
        </FormField>
        <FormField label={tx('Дата рождения')}>
          {(p) => (
            <DateField
              {...p}
              clearable
              max={localToday()}
              value={v.birthDate ?? ''}
              onChange={(d) => set('birthDate', d || null)}
            />
          )}
        </FormField>
        <FormField label={tx('Адрес проживания')} className="sm:col-span-2">
          {(p) => <Input {...p} value={v.address} onChange={(e) => set('address', e.target.value)} />}
        </FormField>
        <FormField label={tx('Номер PESEL')}>
          {(p) => <Input {...p} inputMode="numeric" value={v.pesel} onChange={(e) => set('pesel', e.target.value)} />}
        </FormField>
        <FormField label={tx('Документ, если нет PESEL')} hint={tx('Название, номер и страна выдачи')}>
          {(p) => <Input {...p} value={v.idDocument} onChange={(e) => set('idDocument', e.target.value)} />}
        </FormField>
        <FormField
          label={tx('Законные представители')}
          hint={tx('Для несовершеннолетних и недееспособных: имена, фамилии и адреса')}
          className="sm:col-span-2"
        >
          {(p) => (
            <Textarea {...p} rows={2} value={v.representatives} onChange={(e) => set('representatives', e.target.value)} />
          )}
        </FormField>
        <Button type="submit" className="self-start" disabled={mut.update.isPending}>
          {tx('Сохранить')}
        </Button>
      </form>
    </Section>
  );
}

/** The record itself: the same markup on screen (preview) and on paper. */
function DocumentBody({
  client,
  docs,
  profile,
  lang,
  options,
}: {
  client: ClientDetail;
  docs: ClientDocumentation;
  profile: DocProfile | null;
  lang: DocLang;
  options: DocOptions;
}): ReactNode {
  const L = docLabels(lang);
  const locale = lang === 'pl' ? 'pl-PL' : currentLocale();
  const date = (d: string) =>
    new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(`${d}T12:00:00`));
  const i = client.identity ?? EMPTY_IDENTITY;
  const last = docs.sessions.at(-1)?.date ?? null;
  const until = keepUntil(client, last, i.birthDate);
  const row = (label: string, value: string) => (
    <tr>
      <th className="w-2/5 py-1 pr-3 text-left align-top font-normal text-neutral-600">{label}</th>
      <td className="py-1 align-top">{value || '—'}</td>
    </tr>
  );
  return (
    <article className="doc-sheet mx-auto max-w-[180mm] text-[11pt] leading-snug">
      <h1 className="mb-4 text-center text-[16pt] font-bold">{L.title}</h1>

      <h2 className="mt-4 mb-1 font-bold">{L.client}</h2>
      <table className="w-full border-collapse">
        <tbody>
          {row(L.fullName, i.fullName)}
          {row(L.birthDate, i.birthDate ? date(i.birthDate) : '')}
          {row(L.address, i.address)}
          {i.pesel || !i.idDocument ? row(L.pesel, i.pesel) : null}
          {i.idDocument ? row(L.idDocument, i.idDocument) : null}
          {i.representatives ? row(L.representatives, i.representatives) : null}
        </tbody>
      </table>

      <h2 className="mt-4 mb-1 font-bold">{L.psychologist}</h2>
      <table className="w-full border-collapse">
        <tbody>
          {row(L.fullName, profile?.fullName ?? '')}
          {row(L.registerNumber, profile?.registerNumber ?? '')}
          {row(L.practice, [profile?.practiceName, profile?.practiceAddress].filter(Boolean).join(', '))}
        </tbody>
      </table>

      <h2 className="mt-4 mb-1 font-bold">{L.services}</h2>
      {docs.sessions.length ? (
        <ol className="flex flex-col gap-3">
          {docs.sessions.map((s) => (
            <li key={s.id} className="break-inside-avoid border-t border-neutral-300 pt-2">
              <p className="font-semibold">
                {date(s.date)}, {s.time} · {s.durationMin} {L.minutes} · {L.mode[s.mode]}
                {s.serviceName ? ` · ${s.serviceName}` : ''}
              </p>
              {sessionDescription(s, options, L).map((part) => (
                <p key={part.label} className="whitespace-pre-wrap">
                  <span className="text-neutral-600">{part.label}:</span> {part.text}
                </p>
              ))}
            </li>
          ))}
        </ol>
      ) : (
        <p>{L.noServices}</p>
      )}

      {options.clientNotes && docs.notes.length ? (
        <>
          <h2 className="mt-4 mb-1 font-bold">{L.notes}</h2>
          <ul className="flex flex-col gap-2">
            {docs.notes.map((n) => (
              <li key={n.id} className="break-inside-avoid whitespace-pre-wrap">
                <span className="text-neutral-600">{date(n.date)}:</span> {n.text}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="mt-8 flex flex-wrap items-end justify-between gap-6 break-inside-avoid">
        <p>
          {L.prepared}: {date(localToday())}
        </p>
        <p className="min-w-[60mm] border-t border-neutral-500 pt-1 text-center text-neutral-600">{L.signature}</p>
      </div>
      <p className="mt-6 text-[8.5pt] text-neutral-500">
        {until ? `${L.keep} ${date(until)}. ` : ''}
        {L.basis}
      </p>
    </article>
  );
}
