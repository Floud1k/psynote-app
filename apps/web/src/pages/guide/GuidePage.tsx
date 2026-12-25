import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Logo } from '@/widgets/app-layout/Logo';
import { LanguageSelect } from '@/widgets/app-layout/LanguageSelect';
import { useAuth } from '@/shared/auth/AuthContext';
import { currentLang } from '@/shared/i18n';
import { Copyright } from '../legal/Copyright';
import { GUIDE_SOURCE_URL, guideTexts, type Block } from './content';

function BlockView({ block }: { block: Block }): ReactNode {
  if (typeof block === 'string') return <p>{block}</p>;
  return (
    <ul className="marker:text-muted-foreground flex list-disc flex-col gap-1.5 pl-5">
      {block.list.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/** Sets the page's description meta tag while the guide is open (search snippets). */
function useMeta(description: string, lang: string): void {
  useEffect(() => {
    let tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const created = !tag;
    if (!tag) {
      tag = document.createElement('meta');
      tag.name = 'description';
      document.head.appendChild(tag);
    }
    const before = tag.content;
    const htmlLang = document.documentElement.lang;
    tag.content = description;
    document.documentElement.lang = lang;
    return () => {
      if (created) tag.remove();
      else tag.content = before;
      document.documentElement.lang = htmlLang;
    };
  }, [description, lang]);
}

/** Public guide: what the 2026 Polish act on the profession of psychologist requires of the records. */
export function GuidePage(): ReactNode {
  useTranslation(); // re-render when the language picker switches without a reload
  const t = guideTexts(currentLang());
  const { status } = useAuth();
  useEffect(() => {
    document.title = `${t.title} — PsyNote`;
  }, [t.title]);
  useMeta(t.description, t.lang);
  const signup = `/register?lang=${t.lang}&utm_source=guide&utm_medium=organic&utm_campaign=dokumentacja_${t.lang}`;

  return (
    <div className="bg-field h-dvh overflow-y-auto px-4 py-8 sm:py-12">
      <div className="mx-auto flex max-w-3xl flex-col gap-8">
        <header className="flex items-center justify-between gap-3">
          <Link to="/" aria-label="PsyNote">
            <Logo />
          </Link>
          <LanguageSelect instant compact />
        </header>

        <article className="bg-paper rounded-card shadow-paper text-body flex flex-col gap-6 p-5 leading-relaxed sm:p-10">
          <div className="flex flex-col gap-3">
            <h1 className="text-hero font-bold tracking-tight">{t.title}</h1>
            <p className="text-lead text-muted-foreground">{t.lead}</p>
            <p className="text-meta text-muted-foreground">{t.updated}</p>
          </div>

          <nav aria-label={t.contents} className="bg-paper-sunk rounded-well p-4">
            <p className="text-label text-muted-foreground mb-2 font-semibold">{t.contents}</p>
            <ol className="text-control flex list-decimal flex-col gap-1 pl-5">
              {t.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-cta hover:underline">
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          {t.sections.map((s) => (
            <section key={s.id} id={s.id} className="flex scroll-mt-6 flex-col gap-3">
              <h2 className="text-section font-semibold">{s.title}</h2>
              {s.blocks.map((b, i) => (
                <BlockView key={i} block={b} />
              ))}
            </section>
          ))}

          <section className="bg-cta/10 rounded-well flex flex-col items-start gap-3 p-5">
            <h2 className="text-title font-semibold">{t.cta.title}</h2>
            <p>{t.cta.text}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={status === 'authenticated' ? '/clients' : signup}
                className="bg-cta text-on-cta shadow-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-semibold"
              >
                {t.cta.button} <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link to="/pricing" className="text-ink hover:bg-glass-fill rounded-full px-4 py-2.5 font-semibold">
                {t.cta.pricing}
              </Link>
            </div>
          </section>

          <p className="text-meta text-muted-foreground">
            {t.disclaimer}{' '}
            <a href={GUIDE_SOURCE_URL} target="_blank" rel="noopener noreferrer" className="text-cta hover:underline">
              {t.source}
            </a>
          </p>
        </article>

        <footer className="text-meta text-muted-foreground pb-6">
          <Copyright />
        </footer>
      </div>
    </div>
  );
}
