import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';

import { cn } from './cn.js';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        default: 'bg-cta text-on-cta shadow-cta hover:bg-cta/90',
        destructive: 'bg-bad text-destructive-foreground hover:bg-bad/90',
        outline: 'bg-paper text-ink shadow-paper hover:text-cta',
        secondary: 'bg-paper-sunk text-ink hover:bg-glass-fill',
        ghost: 'text-muted-foreground hover:bg-glass-fill hover:text-ink',
        link: 'text-cta underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4.5 text-control',
        sm: 'h-7.5 px-3 text-label',
        lg: 'h-11 px-5.5 text-item',
        icon: 'size-9',
        'icon-sm': 'size-7.5',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** React 19 passes a ref as a prop; it reaches the button with the rest. */
  ref?: Ref<HTMLButtonElement>;
  asChild?: boolean;
  /**
   * Shows a spinner and blocks input. Pending state belongs on the button
   * itself: a form that can be submitted twice is how duplicate invitations
   * and double charges happen.
   */
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps): ReactNode {
  if (asChild) {
    return (
      <Slot className={cn(buttonVariants({ variant, size }), className)} {...props}>
        {children}
      </Slot>
    );
  }

  return (
    <button
      className={cn(buttonVariants({ variant, size }), className)}
      // Either one blocks: `disabled ?? loading` let a button passed an explicit
      // `disabled={false}` be pressed again while it was still pending.
      disabled={loading || disabled}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export { buttonVariants };
