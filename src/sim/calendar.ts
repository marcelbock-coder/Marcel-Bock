export const START = Date.UTC(2026, 11, 31);
export const dateOf = (day: number) => new Date(START + day * 86400000);
export const formatDay = (day: number) =>
  dateOf(day).toLocaleDateString('de-DE', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });
export const dayOf = (year: number, month: number) => Math.round((Date.UTC(year, month - 1, 15) - START) / 86400000);
