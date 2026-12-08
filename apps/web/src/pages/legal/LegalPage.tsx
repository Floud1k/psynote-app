import { useEffect, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { LEGAL_VERSION } from '@psynote/contracts';
import { dayMonth } from '@/shared/lib/dates';
import { Logo } from '@/widgets/app-layout/Logo';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';
import { legalTexts } from './content';
import type { Block } from './content/types';
import { Copyright } from './Copyright';
import { useAuth } from '@/shared/auth/AuthContext';
import { tx } from '@/shared/i18n';

const EMAIL_RE = /([\w.+-]+@[\w-]+\.[\w.-]+)/g;

/** Text with e-mail addresses turned into mailto: links. */
function Linkified({ text }: { text: string }): ReactNode {
  return text.split(EMAIL_RE).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={`mailto:${part}`} className="text-cta hover:underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

function BlockView({ block }: { block: Block }): ReactNode {
  if (typeof block === 'string')
    return (
      <p>
        <Linkified text={block} />
      </p>
    );
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-muted-foreground">
      {block.list.map((item) => (
        <li key={item}>
          <Linkified text={item} />
        </li>
      ))}
    </ul>
  );
}

export type LegalKind = 'privacy' | 'terms' | 'refund';
const ALL_DOCS: LegalKind[] = ['terms', 'privacy', 'refund'];

/** Public, readable document page (privacy policy / terms / refunds), for guests and signed-in users. */
export function LegalPage({ kind }: { kind: LegalKind }): ReactNode {
  const texts = legalTexts();
  const { status } = useAuth();
  const doc = texts[kind];
  const navigate = useNavigate();
  const { hash } = useLocation();

  useEffect(() => {
    document.title = `${doc.title} — PsyNote`;
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [doc.title, hash]);

  return (
    <div className="bg-field h-dvh overflow-y-auto px-4 py-8 sm:py-12">
      <article className="mx-auto flex max-w-3xl flex-col gap-6">
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
            className="text-meta text-muted-foreground hover:text-ink inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="size-4" aria-hidden /> {texts.ui.back}
          </button>
          <div className="flex items-center gap-2">
            <LanguageSelect instant compact />
            <Logo />
          </div>
        </header>

        <div className="flex flex-col gap-2">
          <h1 className="text-hero font-bold tracking-tight">{doc.title}</h1>
          <p className="text-lead text-muted-foreground">{doc.lead}</p>
          <p className="text-meta text-muted-foreground">
            {texts.ui.version} {dayMonth(LEGAL_VERSION, '0000-01-01')}
          </p>
        </div>

        <nav aria-label={texts.ui.contents} className="bg-paper rounded-card shadow-paper p-5">
          <p className="text-label text-muted-foreground mb-2 font-semibold">{texts.ui.contents}</p>
          <ol className="text-control flex flex-col gap-1">
            {doc.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-cta hover:underline">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="bg-paper rounded-card shadow-paper text-body flex flex-col gap-7 p-5 leading-relaxed sm:p-8">
          {doc.sections.map((s) => (
            <section key={s.id} id={s.id} className="flex scroll-mt-6 flex-col gap-3">
              <h2 className="text-section font-semibold">{s.title}</h2>
              {s.blocks.map((b, i) => (
                <BlockView key={i} block={b} />
              ))}
            </section>
          ))}
        </div>

        <footer className="text-meta text-muted-foreground flex flex-col gap-4 pb-6">
          <div className="flex flex-wrap items-center gap-2">
            {status === 'authenticated' ? (
              <Link
                to="/today"
                className="bg-cta text-on-cta shadow-cta rounded-full px-4 py-2 font-semibold"
              >
                {tx('Вернуться в приложение')}
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="bg-cta text-on-cta shadow-cta rounded-full px-4 py-2 font-semibold"
                >
                  {tx('Зарегистрироваться')}
                </Link>
                <Link
                  to="/login"
                  className="text-ink hover:bg-glass-fill rounded-full px-4 py-2 font-semibold"
                >
                  {tx('Войти')}
                </Link>
              </>
            )}
          </div>
          <div className="flex flex-wrap justify-between gap-3">
            <Copyright />
            <nav className="flex flex-wrap gap-x-4 gap-y-1">
              <Link to="/pricing" className="text-cta hover:underline">
                {texts.ui.otherDoc.pricing}
              </Link>
              {ALL_DOCS.filter((d) => d !== kind).map((d) => (
                <Link key={d} to={`/${d}`} className="text-cta hover:underline">
                  {texts.ui.otherDoc[d]}
                </Link>
              ))}
            </nav>
          </div>
        </footer>
      </article>
    </div>
  );
}

export const PrivacyPage = () => <LegalPage kind="privacy" />;
export const TermsPage = () => <LegalPage kind="terms" />;
export const RefundPage = () => <LegalPage kind="refund" />;
