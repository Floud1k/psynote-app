import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Download, FileText, Upload } from 'lucide-react';
import type { ImportPreview, LegacyImportRequest } from '@psynote/contracts';
import { Button, FormField, Input, Notice, toast } from '@/shared/ui';
import { Section } from '@/shared/ui-ext';
import { errorMessage } from '@/shared/api/errors';
import { localToday } from '@/shared/lib/dates';
import {
  countRows,
  downloadExport,
  readLegacyBackup,
  useImportLegacy,
  usePreviewImport,
} from '@/entities/portability/api';
import { tx } from '@/shared/i18n';

export function DataTab(): ReactNode {
  return (
    <>
      <ImportSection />
      <ExportSection />
      <LegalSection />
    </>
  );
}

function ImportSection(): ReactNode {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [payload, setPayload] = useState<LegacyImportRequest | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const previewMut = usePreviewImport();
  const importMut = useImportLegacy();

  const reset = () => {
    setPayload(null);
    setPreview(null);
    setError(null);
  };

  const check = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    reset();
    setDecrypting(true);
    try {
      const p = await readLegacyBackup(await file.text(), password);
      const pr = await previewMut.mutateAsync(p);
      setPayload(p);
      setPreview(pr);
    } catch (x) {
      setError(errorMessage(x));
    } finally {
      setDecrypting(false);
    }
  };

  const run = () => {
    if (!payload) return;
    importMut.mutate(payload, {
      onSuccess: (r) => {
        toast.success(
          tx('Импорт завершён: клиентов {{v0}}, записей {{v1}}', {
            v0: r.counts.clients,
            v1: r.counts.sessions,
          }),
        );
        reset();
        setFile(null);
        setPassword('');
      },
      onError: (x) => toast.error(errorMessage(x)),
    });
  };

  const replacing = !!preview && (preview.existing.clients > 0 || preview.existing.sessions > 0);

  return (
    <Section title={tx('Перенос из старой версии PsyNote')}>
      <p className="text-meta text-muted-foreground">
        {tx(
          'Выберите файл резервной копии из приложения и введите её пароль. Файл расшифровывается прямо в браузере — пароль никуда не отправляется.',
        )}
      </p>
      <form onSubmit={check} className="flex flex-col gap-3 sm:max-w-md">
        <FormField label={tx('Файл резервной копии (.json)')}>
          {(p) => (
            <Input
              {...p}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                reset();
              }}
            />
          )}
        </FormField>
        <FormField label={tx('Пароль копии')}>
          {(p) => (
            <Input
              {...p}
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </FormField>
        {error ? (
          <Notice surface="well" tone="error">
            {error}
          </Notice>
        ) : null}
        <Button type="submit" className="self-start" disabled={!file || !password || decrypting}>
          <Upload className="size-4" /> {decrypting ? tx('Проверяем…') : tx('Проверить файл')}
        </Button>
      </form>
      {preview ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-item font-semibold">{tx('В копии найдено')}</h3>
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {countRows(preview.counts).map((r) => (
              <div
                key={r.label}
                className="text-control flex justify-between gap-3 border-b border-line py-1"
              >
                <dt className="text-muted-foreground">{r.label}</dt>
                <dd className="font-semibold tabular-nums">{r.value}</dd>
              </div>
            ))}
          </dl>
          {preview.warnings.length ? (
            <Notice surface="well">
              <ul className="list-disc space-y-0.5 pl-5">
                {preview.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Notice>
          ) : null}
          {replacing ? (
            <div className="bg-bad-wash text-bad rounded-well text-body p-3 font-semibold" role="alert">
              {tx('Все текущие данные будут заменены: сейчас в аккаунте клиентов')} {preview.existing.clients}
              {tx(', записей')} {preview.existing.sessions}.
            </div>
          ) : null}
          <div className="flex gap-2">
            <Button
              variant={replacing ? 'destructive' : 'default'}
              onClick={run}
              disabled={importMut.isPending}
            >
              {importMut.isPending
                ? tx('Импортируем…')
                : replacing
                  ? tx('Заменить данные')
                  : tx('Импортировать')}
            </Button>
            <Button variant="ghost" onClick={reset}>
              {tx('Отмена')}
            </Button>
          </div>
        </div>
      ) : null}
    </Section>
  );
}

function ExportSection(): ReactNode {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await downloadExport(localToday());
    } catch (x) {
      toast.error(errorMessage(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title={tx('Экспорт')}>
      <p className="text-meta text-muted-foreground">
        {tx(
          'Все ваши данные одним файлом JSON: клиенты, записи, заметки, финансы, дневник и техники. Файл не зашифрован — храните его в надёжном месте.',
        )}
      </p>
      <Button variant="secondary" className="self-start" onClick={run} disabled={busy}>
        <Download className="size-4" /> {tx('Скачать все данные (JSON)')}
      </Button>
    </Section>
  );
}

function LegalSection(): ReactNode {
  return (
    <Section title={tx('Документы и аккаунт')}>
      <ul className="text-control flex flex-col gap-1.5">
        <li>
          <Link to="/privacy" className="text-cta inline-flex items-center gap-1.5 hover:underline">
            <FileText className="size-4" aria-hidden /> {tx('Политика конфиденциальности')}
          </Link>
        </li>
        <li>
          <Link to="/terms" className="text-cta inline-flex items-center gap-1.5 hover:underline">
            <FileText className="size-4" aria-hidden /> {tx('Условия использования')}
          </Link>
        </li>
      </ul>
      <Notice surface="well">
        {tx('Чтобы удалить аккаунт и все данные, напишите администратору:')}{' '}
        <a href="mailto:hlebishenko@gmail.com" className="text-cta hover:underline">
          hlebishenko@gmail.com
        </a>
        {tx('. Перед удалением скачайте свои данные.')}
      </Notice>
    </Section>
  );
}
