import { useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { AdminCreateUserRequest } from '@psynote/contracts';
import { Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, FormField, Input, Segmented, toast } from '@/shared/ui';
import { useCreateUser } from '@/entities/admin/api';
import { errorMessage } from '@/shared/api/errors';

export function CreateUserDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }): ReactNode {
  const [form, setForm] = useState({ email: '', name: '', password: '', role: 'user' as 'user' | 'admin' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useCreateUser();
  const navigate = useNavigate();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = AdminCreateUserRequest.safeParse(form);
    if (!r.success) {
      setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    create.mutate(r.data, {
      onSuccess: (u) => {
        toast.success(`Пользователь ${u.email} создан`);
        onOpenChange(false);
        setForm({ email: '', name: '', password: '', role: 'user' });
        navigate(`/admin/users/${u.id}`);
      },
      onError: (err) => setErrors({ email: errorMessage(err) }),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новый пользователь</DialogTitle>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <FormField label="Email" required error={errors.email}>
            {(p) => <Input {...p} type="email" autoComplete="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
          </FormField>
          <FormField label="Имя" required error={errors.name}>
            {(p) => <Input {...p} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}
          </FormField>
          <FormField label="Пароль" required error={errors.password} hint="Не короче 8 символов, буквы и цифры">
            {(p) => <Input {...p} type="text" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
          </FormField>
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
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            <Button type="submit" loading={create.isPending}>
              Создать
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
