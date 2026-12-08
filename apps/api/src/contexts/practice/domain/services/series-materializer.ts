import type { RecurringSeries } from '../series.js';
import { Session } from '../session.js';
import type { WorkSchedule } from '../work-schedule.js';
import type { OwnerId } from '../../../../shared-kernel/domain/ids.js';

/**
 * Creates the missing weekly occurrences up to `until`. An occurrence falling into a vacation
 * is created cancelled so the series keeps its cadence (legacy behaviour).
 */
export function materializeSeries(
  series: RecurringSeries,
  schedule: WorkSchedule,
  until: string,
  ownerId: OwnerId,
): Session[] {
  const dates = series.pendingDates(until);
  const t = series.template();
  const out = dates.map((date) =>
    Session.book({
      ownerId,
      clientId: series.clientId,
      seriesId: series.id,
      originalDate: date,
      slot: { date, time: t.startTime, durationMin: t.durationMin },
      priceMinor: t.priceMinor,
      paymentMethod: t.paymentMethod,
      serviceId: t.serviceId,
      serviceName: t.serviceName,
      mode: t.mode,
      cancelled: schedule.vacationOn(date) !== null,
    }),
  );
  series.markMaterialized(until);
  return out;
}
