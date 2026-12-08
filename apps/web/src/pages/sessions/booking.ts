import type { Availability, BookSessionRequest, PaymentMethod, SessionMode } from '@psynote/contracts';
import { parseMoney } from '@/shared/lib/money';
import { tx } from '@/shared/i18n';

export interface BookingForm {
  clientId: string | null;
  newClientName: string;
  date: string;
  time: string;
  durationMin: number;
  price: string;
  paymentMethod: PaymentMethod;
  serviceName: string;
  mode: SessionMode;
  repeatWeekly: boolean;
}

export const DURATIONS = [30, 45, 50, 60, 90];

/** Builds the request or explains what is missing (legacy "Выберите клиента / время"). */
export function buildBooking(
  f: BookingForm,
): { ok: true; body: BookSessionRequest } | { ok: false; field: keyof BookingForm; message: string } {
  if (!f.clientId && !f.newClientName.trim())
    return { ok: false, field: 'clientId', message: tx('Выберите клиента или впишите имя нового') };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return { ok: false, field: 'date', message: tx('Выберите дату') };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.time))
    return { ok: false, field: 'time', message: tx('Выберите время') };
  const priceMinor = parseMoney(f.price || '0');
  if (priceMinor == null)
    return { ok: false, field: 'price', message: tx('Цена — число, например 80 или 80,50') };
  const body: BookSessionRequest = {
    date: f.date,
    time: f.time,
    durationMin: f.durationMin,
    priceMinor,
    paymentMethod: f.paymentMethod,
    serviceName: f.serviceName.trim() || null,
    mode: f.mode,
    repeatWeekly: f.repeatWeekly,
    ...(f.clientId ? { clientId: f.clientId } : { newClientName: f.newClientName.trim() }),
  };
  return { ok: true, body };
}

/** Whether a chosen time is free in the loaded availability (custom times not in the grid count as free). */
export function slotIsTaken(av: Availability | undefined, time: string): boolean {
  return !!av?.slots.find((s) => s.time === time)?.taken;
}
