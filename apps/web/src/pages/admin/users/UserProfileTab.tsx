import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { KeyRound, Lock, LockOpen, LogIn, Trash2 } from 'lucide-react';
import { AdminUpdateUserRequest, Password, type AdminUser } from '@psynote/contracts';
import { Button, Card, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, FormField, Input, Segmented, toast } from '@/shared/ui';
import { useDeleteUser, useImpersonate, useResetPassword, useSetBlocked, useUpdateUser } from '@/entities/admin/api';
import { fmtDateTime } from '@/entities/admin/helpers';
import { errorMessage } from '@/shared/api/errors';
import { useAuth } from '@/shared/auth/AuthContext';
import { ConfirmDialog } from '@/widgets/admin/ConfirmDialog';

export function UserProfileTab({ user }: { user: AdminUser }): ReactNode {
  const [form, setForm] = useState({ name: user.name, email: user.email, role: user.role });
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

  useEffect(() => setForm({ name: user.name, email: user.email, role: user.role }), [user]);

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
      onSuccess: () => toast.success('Изменения сохранены'),
      onError: (err) => toast.error(errorMessage(err)),
    });
  };

  const startImpersonation = () =>
    impersonate.mutate(user.id, {
      onSuccess: async (res) => {
        await auth.impersonate(res.accessToken);
        toast.info(`Вы вошли как ${user.email}. Режим длится 15 минут.`);
        navigate('/today');
      },
      onError: (err) => toast.error(errorMessage(err)),
    });

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 p-6">
        <h2 className="text-item font-semibold">Профиль</h2>
        <form className="flex flex-col gap-4" onSubmit={save} noValidate>
          <div className="grid gap-4 md:grid-cols-2">
            <FormField label="Имя" required error={errors.name}>
              {(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
            </FormField>
            <FormField label="Email" required error={errors.email}>
              {(p) => <Input {...p} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
            </FormField>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-label text-ink font-medium">Роль</span>
            <Segmented
              label="Роль"
              kind="radio"
              options={[
                { value: 'user', label: 'Психолог' },
                { value: 'admin', label: 'Администратор' },
              ]}
              value={form.role}
              onChange={(role) => setForm({ ...form, role })}
            />
          </div>
          <dl className="text-meta text-muted-foreground grid gap-x-6 gap-y-1 sm:grid-cols-[auto_1fr]">
            <dt>Создан</dt>
            <dd className="text-ink">{fmtDateTime(user.createdAt)}</dd>
            <dt>Последний вход</dt>
            <dd className="text-ink">{fmtDateTime(user.lastLoginAt)}</dd>
            <dt>ID</dt>
            <dd className="text-ink font-code text-label break-all">{user.id}</dd>
          </dl>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={!dirty} loading={update.isPending}>
              Сохранить
            </Button>
          </div>
        </form>
      </Card>

      <Card className="flex flex-col gap-3 p-6">
        <h2 className="text-item font-semibold">Доступ</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={isSelf}
            loading={block.isPending}
            onClick={() =>
              block.mutate(
                { id: user.id, blocked: user.status === 'active' },
                {
                  onSuccess: () => toast.success(user.status === 'active' ? 'Заблокирован, все сессии завершены' : 'Разблокирован'),
                  onError: (err) => toast.error(errorMessage(err)),
                },
              )
            }
          >
            {user.status === 'active' ? <Lock className="size-4" aria-hidden /> : <LockOpen className="size-4" aria-hidden />}
            {user.status === 'active' ? 'Заблокировать' : 'Разблокировать'}
          </Button>
          <Button variant="outline" onClick={() => setResetOpen(true)}>
            <KeyRound className="size-4" aria-hidden /> Сбросить пароль
          </Button>
          {user.role === 'user' && user.status === 'active' ? (
            <Button variant="outline" loading={impersonate.isPending} onClick={startImpersonation}>
              <LogIn className="size-4" aria-hidden /> Войти от имени
            </Button>
          ) : null}
        </div>
        <p className="text-caption text-muted-foreground">
          Вход от имени открывает расшифрованные данные клиентов — используйте только для поддержки. Действие пишется в аудит.
        </p>
      </Card>

      {!isSelf ? (
        <Card className="border-bad/30 flex flex-col gap-3 border p-6">
          <h2 className="text-item text-bad font-semibold">Опасная зона</h2>
          <p className="text-meta text-muted-foreground">
            Удаление стирает учётную запись и все её данные: клиентов, сессии, заметки, дневник. Отменить нельзя.
          </p>
          <Button variant="destructive" className="w-fit" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="size-4" aria-hidden /> Удалить пользователя
          </Button>
        </Card>
      ) : null}

      <ResetPasswordDialog userId={user.id} open={resetOpen} onOpenChange={setResetOpen} />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Удалить пользователя?"
        description={`Все данные ${user.email} будут удалены без возможности восстановления.`}
        confirmLabel="Удалить навсегда"
        typeToConfirm={user.email}
        loading={del.isPending}
        onConfirm={(typed) =>
          del.mutate(
            { id: user.id, confirmEmail: typed },
            {
              onSuccess: () => {
                toast.success('Пользователь удалён');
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

function ResetPasswordDialog({ userId, open, onOpenChange }: { userId: string; open: boolean; onOpenChange: (o: boolean) => void }): ReactNode {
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
        toast.success('Пароль изменён, все сессии пользователя завершены');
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
          <DialogTitle>Новый пароль</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormField label="Пароль" error={error} hint="Передайте его пользователю безопасным способом">
            {(p) => <Input {...p} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={reset.isPending}>
              Сменить пароль
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
