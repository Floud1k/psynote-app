import { useState, type ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@/shared/ui';
import { tx } from '@/shared/i18n';

/** Destructive confirmation; with `typeToConfirm` the user must type the value (e.g. the email). */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = tx('Подтвердить'),
  destructive = true,
  typeToConfirm,
  loading,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  typeToConfirm?: string;
  loading?: boolean;
  onConfirm: (typed: string) => void;
}): ReactNode {
  const [typed, setTyped] = useState('');
  const ok = !typeToConfirm || typed.trim().toLowerCase() === typeToConfirm.toLowerCase();
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setTyped('');
        onOpenChange(o);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {typeToConfirm ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirm-typed">
              {tx('Введите')} <span className="font-code">{typeToConfirm}</span> {tx('для подтверждения')}
            </Label>
            <Input
              id="confirm-typed"
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {tx('Отмена')}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            disabled={!ok}
            loading={loading}
            onClick={() => onConfirm(typed)}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
