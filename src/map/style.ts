import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import admin1 from '../data/admin1.json';
import provinces from '../data/provinces.json';
import { airportsGeo, citiesGeo, countries, countriesGeo, labelsGeo, portsGeo } from '../world';
import { ALLIANCES } from '../data/states2026';

export const PALETTE = ['#5b7f6b', '#8a7a55', '#6d6f92', '#8c6560', '#4f7d82', '#7d8456', '#83607c', '#607a9b', '#93754d'];
const FONT = ['Arial', 'sans-serif'];

/** Färbt nach dem Verhältnis zu einem Staat. */
export function relationColor(values: Record<string, number>, own: string): ExpressionSpecification {
  const color = (v: number) => (v <= -55 ? '#b4434a' : v <= -20 ? '#b77a52' : v < 20 ? '#5c6370' : v < 55 ? '#5b8a72' : '#3f9d63');
  const pairs = Object.entries(values).filter(([id]) => id !== own).flatMap(([id, v]) => [id, color(v)]);
  return ['match', ['get', 'id'], own, '#ffd166', ...pairs, '#5c6370'] as unknown as ExpressionSpecification;
}

/** Dieselbe Farbe, die fillColor oder relationColor diesem Staat geben. */
export function stateColor(id: string, alliance: string | null, blocs: Record<string, string[]> | undefined, relations: { own: string; values: Record<string, number> } | null): string {
  if (relations) {
    const v = relations.values[id];
    return id === relations.own ? '#ffd166' : v === undefined ? '#5c6370' : v <= -55 ? '#b4434a' : v <= -20 ? '#b77a52' : v < 20 ? '#5c6370' : v < 55 ? '#5b8a72' : '#3f9d63';
  }
  const a = ALLIANCES.find((x) => x.id === alliance) ?? (alliance && blocs?.[alliance] ? { id: alliance, color: '#c89b2c', members: blocs[alliance] } : undefined);
  if (a) return (blocs?.[a.id] ?? a.members).includes(id) ? a.color : '#3a4250';
  return PALETTE[((countries.get(id)?.color ?? 0) - 1) % PALETTE.length] ?? '#5c6370';
}

export function fillColor(alliance: string | null, blocs?: Record<string, string[]>): ExpressionSpecification | string {
  const a = ALLIANCES.find((x) => x.id === alliance) ?? (alliance && blocs?.[alliance] ? { id: alliance, color: '#c89b2c', members: blocs[alliance] } : undefined);
  const members = a && (blocs?.[a.id] ?? a.members);
  if (a && members?.length) return ['match', ['get', 'id'], members, a.color, '#3a4250'];
  return ['match', ['get', 'color'], ...PALETTE.flatMap((c, i) => [i + 1, c]), '#5c6370'] as unknown as ExpressionSpecification;
}

// NE-Feld min_zoom steuert, ab wann eine Stadt erscheint.
const cityFilter = ['step', ['zoom'],
  ['<=', ['get', 'zoom'], 2], 3, ['<=', ['get', 'zoom'], 3.5], 4, ['<=', ['get', 'zoom'], 5],
  5, ['<=', ['get', 'zoom'], 6.5], 6.5, ['<=', ['get', 'zoom'], 8], 8, true,
] as unknown as ExpressionSpecification;

/** Straßenebene aus OpenStreetMap (Kacheln von OpenFreeMap). Fehlt das Netz, bleibt die Übersichtskarte nutzbar. */
const street = (id: string, type: 'fill' | 'line', sourceLayer: string, minzoom: number, paint: object): LayerSpecification =>
  ({ id, type, source: 'streets', 'source-layer': sourceLayer, minzoom, paint }) as LayerSpecification;

export function buildStyle(): StyleSpecification {
  return {
    version: 8,
    projection: { type: 'globe' },
    sky: { 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.8, 5, 0] },
    sources: {
      countries: { type: 'geojson', data: countriesGeo },
      labels: { type: 'geojson', data: labelsGeo },
      admin1: { type: 'geojson', data: admin1 as never },
      cities: { type: 'geojson', data: citiesGeo },
      airports: { type: 'geojson', data: airportsGeo },
      ports: { type: 'geojson', data: portsGeo },
      provinces: { type: 'geojson', data: provinces as never },
      armies: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      'new-borders': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      arrows: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      streets: { type: 'vector', url: 'https://tiles.openfreemap.org/planet', attribution: '© OpenStreetMap-Mitwirkende, OpenFreeMap' },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': '#14263d' } },
      { id: 'countries', type: 'fill', source: 'countries', paint: { 'fill-color': fillColor(null), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 1, 10, 0.45] } },
      { id: 'provinces', type: 'fill', source: 'provinces', paint: { 'fill-opacity': 0 } },
      { id: 'held', type: 'fill', source: 'provinces', filter: ['==', ['get', 'i'], -1], paint: { 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.95, 10, 0.4] } },
      { id: 'front', type: 'line', source: 'provinces', filter: ['==', ['get', 'i'], -1], paint: { 'line-color': '#ef4444', 'line-width': 1.6, 'line-dasharray': [2, 1] } },
      { id: 'zones', type: 'line', source: 'provinces', filter: ['==', ['get', 'i'], -1], paint: { 'line-color': '#f2ead3', 'line-width': 1.4, 'line-dasharray': [1, 2] } },
      { id: 'admin1', type: 'line', source: 'admin1', minzoom: 3.5, paint: { 'line-color': '#dbe4f0', 'line-opacity': 0.3, 'line-width': 0.7, 'line-dasharray': [3, 2] } },
      street('water', 'fill', 'water', 8, { 'fill-color': '#1d3a5c' }),
      street('green', 'fill', 'park', 9, { 'fill-color': '#3f6b4a', 'fill-opacity': 0.6 }),
      street('roads', 'line', 'transportation', 8, { 'line-color': '#f1e9d8', 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], 8, 0.4, 14, 2.5, 18, 12] }),
      street('buildings', 'fill', 'building', 13, { 'fill-color': '#b9b2a3', 'fill-opacity': 0.75 }),
      { id: 'borders', type: 'line', source: 'countries', paint: { 'line-color': '#0d1422', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.6, 12, 3] } },
      { id: 'borders-moved', type: 'line', source: 'new-borders', layout: { visibility: 'none' }, paint: { 'line-color': '#0d1422', 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.5, 6, 1.6, 12, 3] } },
      { id: 'selected-moved', type: 'line', source: 'new-borders', layout: { visibility: 'none' }, filter: ['==', ['get', 'a'], ''], paint: { 'line-color': '#ffd166', 'line-width': 2.5 } },
      { id: 'selected', type: 'line', source: 'countries', filter: ['==', ['get', 'id'], ''], paint: { 'line-color': '#ffd166', 'line-width': 2.5 } },
      { id: 'airports', type: 'circle', source: 'airports', minzoom: 5, paint: { 'circle-radius': 4, 'circle-color': '#7dd3fc', 'circle-stroke-width': 1, 'circle-stroke-color': '#0d1422' } },
      { id: 'ports', type: 'circle', source: 'ports', minzoom: 5, paint: { 'circle-radius': 4, 'circle-color': '#c4b5fd', 'circle-stroke-width': 1, 'circle-stroke-color': '#0d1422' } },
      { id: 'city-dots', type: 'circle', source: 'cities', filter: cityFilter, paint: { 'circle-radius': ['case', ['==', ['get', 'capital'], 1], 4.5, 2.8], 'circle-color': ['case', ['==', ['get', 'capital'], 1], '#ffd166', '#f8fafc'], 'circle-stroke-width': 1, 'circle-stroke-color': '#0d1422' } },
      { id: 'city-names', type: 'symbol', source: 'cities', minzoom: 3, filter: cityFilter,
        layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 12, 'text-offset': [0, 0.9], 'text-anchor': 'top', 'symbol-sort-key': ['-', 0, ['get', 'pop']] },
        paint: { 'text-color': '#f8fafc', 'text-halo-color': '#0d1422', 'text-halo-width': 1.4 } },
      { id: 'country-names', type: 'symbol', source: 'labels', maxzoom: 7,
        layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 1, 11, 5, 18], 'symbol-sort-key': ['get', 'rank'] },
        paint: { 'text-color': '#ffffff', 'text-halo-color': '#0d1422', 'text-halo-width': 1.6 } },
      { id: 'arrows', type: 'line', source: 'arrows', minzoom: 2.5, paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-opacity': 0.8, 'line-dasharray': [2, 1.5] } },
      { id: 'armies', type: 'symbol', source: 'armies', minzoom: 2.2,
        layout: {
          'icon-image': ['get', 'icon'], 'icon-offset': ['get', 'offset'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
          'icon-size': ['interpolate', ['linear'], ['zoom'], 2.2, 0.6, 5, 1],
          'text-field': ['get', 'label'], 'text-font': FONT, 'text-size': 11, 'text-offset': ['get', 'textOffset'], 'text-allow-overlap': true, 'text-ignore-placement': true,
        },
        paint: {
          'icon-opacity': ['+', 0.45, ['/', ['get', 'strength'], 182]],
          'text-color': ['case', ['==', ['get', 'selected'], 1], '#ffe27a', ['==', ['get', 'fighting'], 1], '#ffab57', '#ffffff'],
          'text-halo-color': '#0b0f0a', 'text-halo-width': 2,
        } },
    ],
  };
}
