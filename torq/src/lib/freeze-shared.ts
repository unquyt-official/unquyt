/** Pause helpers that are safe in browser code too. */
export const FREEZE_MIN_DAYS = 3;
export const FREEZE_MAX_DAYS = 60;

export const freezeDays = (f: { startDate: Date; endDate: Date }) =>
  Math.round((f.endDate.getTime() - f.startDate.getTime()) / 86_400_000) + 1;
