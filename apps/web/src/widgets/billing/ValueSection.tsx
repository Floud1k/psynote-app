import type { ReactNode } from 'react';
import {
  BookOpenText,
  CalendarHeart,
  Check,
  HeartHandshake,
  LockKeyhole,
  NotebookPen,
  ServerCog,
  Smartphone,
  Sparkles,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { WITHDRAWAL_DAYS } from '@psynote/contracts';
import { tx } from '@/shared/i18n';
import { cn } from '@/shared/ui';

/** Computed while rendering: the language can change on this screen without a reload. */
const included = () => [
  {
    icon: UsersRound,
    title: tx('Клиенты и записи'),
    text: tx('Карточки, цели, заметки к сессиям и шкалы GAD-7 / PHQ-9 — история работы всегда под рукой'),
  },
  {
    icon: CalendarHeart,
    title: tx('Расписание без хаоса'),
    text: tx('Постоянные клиенты, переносы, отпуска и свободные окна'),
  },
  {
    icon: Wallet,
    title: tx('Деньги под контролем'),
    text: tx('Оплаты, абонементы, расходы и налог за пару касаний'),
  },
  {
    icon: BookOpenText,
    title: tx('149 техник под рукой'),
    text: tx('Опишите запрос своими словами — поиск подберёт упражнения'),
  },
  {
    icon: NotebookPen,
    title: tx('Дневник и супервизия'),
    text: tx('Дневник, супервизии и кризисный план'),
  },
  {
    icon: Smartphone,
    title: tx('Телефон и компьютер'),
    text: tx('Установите на главный экран — работает как приложение'),
  },
];

const why = () => [
  {
    icon: HeartHandshake,
    title: tx('Без рекламы и продажи данных'),
    text: tx(
      'Блокнот живёт только на подписку: мы не показываем рекламу и не продаём данные — ни ваши, ни клиентов.',
    ),
  },
  {
    icon: ServerCog,
    title: tx('Надёжное хранение'),
    text: tx('Шифрование, сервер и резервные копии стоят денег каждый месяц — подписка их оплачивает.'),
  },
  {
    icon: Sparkles,
    title: tx('Развитие и поддержка'),
    text: tx('Новые функции и ответы на вопросы — от команды, которая делает блокнот для психологов.'),
  },
];

export const guarantees = () => [
  tx('Отмена в любой момент в настройках — без писем и звонков'),
  tx('Когда подписка закончится, данные не удаляются: доступен просмотр и экспорт.'),
  tx('{{v0}} дней на отказ от договора для потребителей — по закону ЕС.', { v0: WITHDRAWAL_DAYS }),
];

function IconBadge({ icon: Icon }: { icon: typeof Check }): ReactNode {
  return (
    <span className="bg-cta/12 text-cta grid size-9 shrink-0 place-items-center rounded-full">
      <Icon className="size-4.5" aria-hidden />
    </span>
  );
}

/** What the subscription includes and what the money pays for — honestly, without fine print. */
export function ValueSection({ className }: { className?: string }): ReactNode {
  return (
    <div className={cn('flex flex-col gap-8', className)}>
      <section className="flex flex-col gap-3" aria-labelledby="value-included">
        <h2 id="value-included" className="text-section font-semibold">
          {tx('Что входит в подписку')}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {included().map((f) => (
            <li key={f.title} className="bg-glass rounded-card shadow-glass flex gap-3 p-4 backdrop-blur-xl">
              <IconBadge icon={f.icon} />
              <span className="flex flex-col gap-0.5">
                <span className="text-title font-semibold">{f.title}</span>
                <span className="text-meta text-muted-foreground">{f.text}</span>
              </span>
            </li>
          ))}
          <li className="bg-glass rounded-card shadow-glass flex gap-3 p-4 backdrop-blur-xl sm:col-span-2">
            <IconBadge icon={LockKeyhole} />
            <span className="flex flex-col gap-0.5">
              <span className="text-title font-semibold">{tx('Данные клиентов зашифрованы')}</span>
              <span className="text-meta text-muted-foreground">
                {tx('Заметки, шкалы и дневник хранятся в зашифрованном виде')}
              </span>
            </span>
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="value-why">
        <h2 id="value-why" className="text-section font-semibold">
          {tx('За что вы платите')}
        </h2>
        <ul className="bg-paper rounded-card shadow-paper flex flex-col divide-line divide-y">
          {why().map((w) => (
            <li key={w.title} className="flex gap-3 p-4">
              <IconBadge icon={w.icon} />
              <span className="flex flex-col gap-0.5">
                <span className="text-title font-semibold">{w.title}</span>
                <span className="text-meta text-muted-foreground">{w.text}</span>
              </span>
            </li>
          ))}
        </ul>
        <ul className="text-meta text-muted-foreground flex flex-col gap-1.5 px-1">
          {guarantees().map((g) => (
            <li key={g} className="flex items-start gap-2">
              <Check className="text-cta mt-0.5 size-4 shrink-0" aria-hidden />
              {g}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
