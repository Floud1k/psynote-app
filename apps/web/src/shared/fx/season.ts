/** New-year season: 1 December – 15 January (local date). */
export function isSnowSeason(d = new Date()): boolean {
  const m = d.getMonth();
  const day = d.getDate();
  return m === 11 || (m === 0 && day <= 15);
}
