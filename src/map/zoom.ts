export const ZOOM_LEVELS = [
  { name: 'Welt', from: 0, goto: 1.6 },
  { name: 'Kontinent', from: 3, goto: 3.6 },
  { name: 'Land und Region', from: 5, goto: 6 },
  { name: 'Stadt', from: 9, goto: 11.5 },
] as const;

export function zoomLevel(zoom: number): number {
  let level = 0;
  ZOOM_LEVELS.forEach((l, i) => { if (zoom >= l.from) level = i; });
  return level;
}
