import { useState, type FormEvent, type ReactNode } from 'react';
import { useResettableState } from '@/shared/lib/useSyncedState';
import { useNavigate } from 'react-router';
import { KeyRound, Lock, LockOpen, LogIn, Trash2 } from 'lucide-react';
import { AdminUpdateUserRequest, Password, type AdminUser } from '@psynote/contracts';
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FormField,
  Input,
  Segmented,
  toast,
} from '@/shared/ui';
import {
  useDeleteUser,
  useImpersonate,
  useResetPassword,
  useSetBlocked,
  useUpdateUser,
} from '@/entities/admin/api';
import { fmtDateTime } from '@/entities/admin/helpers';
import { errorMessage } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { ConfirmDialog } from '@/widgets/admin/ConfirmDialog';
import { tx } from '@/shared/i18n';

export function UserProfileTab({ user }: { user: AdminUser }): ReactNode {
  const [form, setForm] = useResettableState(user, (u) => ({ name: u.name, email: u.email, role: u.role }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const update = useUpdateUser(user.id);
  const block = useSetBlocked();
  const impersonate = useImpersonate();
  const del = useDeleteUser();
  const auth = useAuth();
  const navigate = useNavigate();
  const isSelf = auth.user?.id === user.id;

  const dirty = form.name !== user.name || form.email !== user.email || form.role !== user.role;

  const save = (e: FormEvent) => {
    e.preventDefault();
    const patch = {
      ...(form.name !== user.name ? { name: form.name } : {}),
      ...(form.email !== user.email ? { email: form.email } : {}),
      ...(form.role !== user.role ? { role: form.role } : {}),
    };
    const r = AdminUpdateUserRequest.safeParse(patch);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    update.mutate(r.data, {
      onSuccess: () => toast.success(tx('Изменения сохранены')),
      onError: (err) => toast.error(errorMessage(err)),
    });
  };

  const startImpersonation = () =>
    impersonate.mutate(user.id, {
      onSuccess: async (res) => {
        await auth.impersonate(res.accessToken);
        toast.info(tx('Вы вошли как {{v0}}. Режим длится 15 минут.', { v0: user.email }));
        navigate('/today');
      },
      onError: (err) => toast.error(errorMessage(err)),
    });

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 p-6">
        <h2 className="text-item font-semibold">{tx('Профиль')}</h2>
        <form className="flex flex-col gap-4" onSubmit={save} noValidate>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label={tx('Имя')} required error={errors.name}>
              {(p) => (
                <Input
                  {...p}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              )}
            </FormField>
            <FormField label="Email" required error={errors.email}>
              {(p) => (
                <Input
                  {...p}
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              )}
            </FormField>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-label text-ink font-medium">{tx('Роль')}</span>
            <Segmented
              label={tx('Роль')}
              kind="radio"
              options={[
                { value: 'user', label: tx('Психолог') },
                { value: 'admin', label: tx('Администратор') },
              ]}
              value={form.role}
              onChange={(role) => setForm({ ...form, role })}
            />
          </div>
          <dl className="text-meta text-muted-foreground grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
            <dt>{tx('Создан')}</dt>
            <dd className="text-ink">{fmtDateTime(user.createdAt)}</dd>
            <dt>{tx('Последний вход')}</dt>
            <dd className="text-ink">{fmtDateTime(user.lastLoginAt)}</dd>
            <dt>ID</dt>
            <dd className="text-ink font-code text-label break-all">{user.id}</dd>
          </dl>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={!dirty} loading={update.isPending}>
              {tx('Сохранить')}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-item font-semibold">{tx('Доступ')}</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={isSelf}
            loading={block.isPending}
            onClick={() =>
              block.mutate(
                { id: user.id, blocked: user.status === 'active' },
                {
                  onSuccess: () =>
                    toast.success(
                      user.status === 'active'
                        ? tx('Заблокирован, все сессии завершены')
                        : tx('Разблокирован'),
                    ),
                  onError: (err) => toast.error(errorMessage(err)),
                },
              )
            }
          >
            {user.status === 'active' ? (
              <Lock className="size-4" aria-hidden />
            ) : (
              <LockOpen className="size-4" aria-hidden />
            )}
            {user.status === 'active' ? tx('Заблокировать') : tx('Разблокировать')}
          </Button>
          <Button variant="outline" onClick={() => setResetOpen(true)}>
            <KeyRound className="size-4" aria-hidden /> {tx('Сбросить пароль')}
          </Button>
          {user.role === 'user' && user.status === 'active' ? (
            <Button variant="outline" loading={impersonate.isPending} onClick={startImpersonation}>
              <LogIn className="size-4" aria-hidden /> {tx('Войти от имени')}
            </Button>
          ) : null}
        </div>
        <p className="text-caption text-muted-foreground">
          {tx(
            'Вход от имени открывает расшифрованные данные клиентов — используйте только для поддержки. Действие пишется в аудит.',
          )}
        </p>
      </Card>

      {!isSelf ? (
        <Card className="border-bad/30 flex flex-col gap-3 border p-6">
          <h2 className="text-item text-bad font-semibold">{tx('Опасная зона')}</h2>
          <p className="text-meta text-muted-foreground">
            {tx(
              'Удаление стирает учётную запись и все её данные: клиентов, сессии, заметки, дневник. Отменить нельзя.',
            )}
          </p>
          <Button variant="destructive" className="w-fit" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" aria-hidden /> {tx('Удалить пользователя')}
          </Button>
        </Card>
      ) : null}

      <ResetPasswordDialog userId={user.id} open={resetOpen} onOpenChange={setResetOpen} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={tx('Удалить пользователя?')}
        description={tx('Все данные {{v0}} будут удалены без возможности восстановления.', {
          v0: user.email,
        })}
        confirmLabel={tx('Удалить навсегда')}
        typeToConfirm={user.email}
        loading={del.isPending}
        onConfirm={(typed) =>
          del.mutate(
            { id: user.id, confirmEmail: typed },
            {
              onSuccess: () => {
                toast.success(tx('Пользователь удалён'));
                navigate('/admin/users');
              },
              onError: (err) => toast.error(errorMessage(err)),
            },
          )
        }
      />
    </div>
  );
}

function ResetPasswordDialog({
  userId,
  open,
  onOpenChange,
}: {
  userId: string;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}): ReactNode {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const reset = useResetPassword(userId);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = Password.safeParse(password);
    if (!r.success) return setError(r.error.issues[0]?.message);
    setError(undefined);
    reset.mutate(password, {
      onSuccess: () => {
        toast.success(tx('Пароль изменён, все сессии пользователя завершены'));
        setPassword('');
        onOpenChange(false);
      },
      onError: (err) => setError(errorMessage(err)),
    });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tx('Новый пароль')}</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormField
            label={tx('Пароль')}
            error={error}
            hint={tx('Передайте его пользователю безопасным способом')}
          >
            {(p) => (
              <Input
                {...p}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              {tx('Отмена')}
            </Button>
            <Button type="submit" loading={reset.isPending}>
              {tx('Сменить пароль')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
