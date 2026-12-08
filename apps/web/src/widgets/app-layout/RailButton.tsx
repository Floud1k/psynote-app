import {
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type FocusEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '@/shared/ui';

interface Props extends Omit<ComponentProps<'button'>, 'ref'> {
  label: string;
  /** Подсказку не показывать (например, когда открыто всплывающее меню этой кнопки). */
  hideTip?: boolean;
  /** Где подсказка: справа (рейка) или снизу (меню в шапке). */
  tipSide?: 'right' | 'bottom';
  asChild?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** Кнопка рейки с подсказкой. С `asChild` оборачивает ссылку. */
export function RailButton({
  label,
  hideTip = false,
  tipSide = 'right',
  asChild = false,
  className,
  children,
  ref,
  ...rest
}: Props): ReactNode {
  const own = useRef<HTMLElement | null>(null);
  const [tipTop, setTipTop] = useState<{ top: number; left: number } | null>(null);
  const Comp = asChild ? Slot : 'button';

  const show = () => {
    const rect = own.current?.getBoundingClientRect();
    if (!rect) return;
    setTipTop(
      tipSide === 'bottom'
        ? { top: rect.bottom + 8, left: rect.left + rect.width / 2 }
        : { top: rect.top + rect.height / 2, left: rect.right + 10 },
    );
  };
  const hide = () => setTipTop(null);

  useEffect(() => {
    if (!tipTop) return;
    // Подсказка, показанная по фокусу (фокус вернулся на кнопку после закрытия окна поиска), не должна висеть,
    // когда работают мышью: движение указателя вне кнопки, прокрутка и Esc её прячут.
    const onMove = (event: globalThis.PointerEvent) => {
      if (!own.current?.contains(event.target as Node)) hide();
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && hide();
    window.addEventListener('scroll', hide, true);
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('pointermove', onMove, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [tipTop]);

  return (
    <>
      <Comp
        ref={(node: HTMLButtonElement | null) => {
          own.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        aria-label={label}
        className={className}
        {...(asChild ? {} : { type: 'button' as const })}
        {...rest}
        onPointerEnter={(event: PointerEvent<HTMLButtonElement>) => {
          rest.onPointerEnter?.(event);
          if (event.pointerType === 'mouse') show();
        }}
        onPointerLeave={(event: PointerEvent<HTMLButtonElement>) => {
          rest.onPointerLeave?.(event);
          hide();
        }}
        onFocus={(event: FocusEvent<HTMLButtonElement>) => {
          rest.onFocus?.(event);
          if (event.currentTarget.matches(':focus-visible')) show();
        }}
        onBlur={(event: FocusEvent<HTMLButtonElement>) => {
          rest.onBlur?.(event);
          hide();
        }}
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          hide();
          rest.onClick?.(event);
        }}
      >
        {children}
      </Comp>
      {tipTop && !hideTip
        ? createPortal(
            <span
              role="tooltip"
              className={cn(
                // The theme's accent, slightly see-through (gold in «Графит», blue in the kit themes).
                'bg-cta/80 text-on-cta text-label rounded-field shadow-pop pointer-events-none fixed z-50 px-2.5 py-1.5 backdrop-blur-sm',
                'font-semibold whitespace-nowrap transition-opacity duration-150 starting:opacity-0',
                tipSide === 'bottom' ? '-translate-x-1/2' : '-translate-y-1/2',
              )}
              // Место — от измеренной кнопки на экране, а не токен дизайна.
              style={{ top: tipTop.top, left: tipTop.left }}
            >
              {label}
            </span>,
            document.body,
          )
        : null}
    </>
  );
}
