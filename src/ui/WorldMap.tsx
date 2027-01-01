import { drawUnit } from '../map/units';
import { epoch } from '../sim/epoch';
import { citiesGeo } from '../world';
import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { borderLines } from '../map/borders';
import { movedLabels } from '../map/labels';
import { runBattleFx } from '../map/battleFx';
import { buildStyle, fillColor, relationColor, stateColor } from '../map/style';
import type { WarMap } from '../map/warLayers';
import { cities, type City } from '../world';

export interface Target { lon: number; lat: number; zoom: number; key: number }
interface Props {
  selected: string | null;
  alliance: string | null;
  blocs?: Record<string, string[]>;
  renamed?: Record<string, string>;
  relations: { own: string; values: Record<string, number> } | null;
  target: Target | null;
  onCountry: (id: string) => void;
  onCity: (city: City) => void;
  onZoom: (zoom: number) => void;
  onStreetsMissing: () => void;
  war: WarMap;
  /** Ist eine eigene Armee gewählt, setzt der nächste Klick ihr Ziel. */
  ordering: boolean;
  onArmy: (nation: string, ids: number[]) => void;
  onProvince: (province: number) => void;
}

export function WorldMap(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  latest.current = props;

  const shownBorders = useRef('');
  const shownEpoch = useRef(2026);
  const applyBorders = () => {
    const m = map.current!;
    const moved = latest.current.war.moved;
    const changed = Object.keys(moved).length > 0;
    // Städtenamen und moderne Häfen/Flughäfen hängen vom Zeiteinstieg ab.
    if (epoch() !== shownEpoch.current) {
      shownEpoch.current = epoch();
      shownBorders.current = '';
      m.getSource<maplibregl.GeoJSONSource>('cities')!.setData(citiesGeo);
      for (const id of ['airports', 'ports']) m.setLayoutProperty(id, 'visibility', epoch() === 2026 ? 'visible' : 'none');
    }
    const zones = latest.current.war.zones;
    const dead = latest.current.war.dead;
    const key = JSON.stringify([moved, zones, dead]);
    if (key !== shownBorders.current) {
      shownBorders.current = key;
      if (changed) m.getSource<maplibregl.GeoJSONSource>('new-borders')!.setData(borderLines(moved));
      m.getSource<maplibregl.GeoJSONSource>('labels')!.setData(movedLabels(moved, zones, dead));
    }
    const renamed = Object.entries(latest.current.renamed ?? {});
    m.setLayoutProperty('country-names', 'text-field', (renamed.length ? ['match', ['get', 'id'], ...renamed.flat(), ['get', 'name']] : ['get', 'name']) as unknown as maplibregl.ExpressionSpecification);
    for (const [id, on] of [['borders', !changed], ['selected', !changed], ['borders-moved', changed], ['selected-moved', changed]] as const) {
      m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    }
    const sel = latest.current.selected ?? '-';
    m.setFilter('selected-moved', ['any', ['==', ['get', 'a'], sel], ['==', ['get', 'b'], sel]]);
  };
  const applyWar = () => {
    const m = map.current;
    if (!m?.getLayer('held')) return;
    const { held, armies, arrows } = latest.current.war;
    const only = (ids: number[]) => ['in', ['get', 'i'], ['literal', ids]] as maplibregl.FilterSpecification;
    m.setFilter('held', only(held.map((h) => h.i)));
    m.setFilter('front', only(held.filter((h) => h.occupied).map((h) => h.i)));
    m.setFilter('zones', only(Object.keys(latest.current.war.zones).map(Number)));
    const { alliance, blocs, relations } = latest.current;
    const paint = held.flatMap((h) => [h.i, h.dead ? '#8a8a86' : h.mine ? '#e9b949' : stateColor(h.holder, alliance, blocs, relations)]);
    if (held.length) m.setPaintProperty('held', 'fill-color', ['match', ['get', 'i'], ...paint, '#000000'] as unknown as maplibregl.ExpressionSpecification);
    applyBorders();
    m.getSource<maplibregl.GeoJSONSource>('armies')!.setData(armies);
    m.getSource<maplibregl.GeoJSONSource>('arrows')!.setData(arrows);
  };
  const apply = () => {
    const m = map.current;
    if (!m?.getLayer('selected')) return;
    m.setFilter('selected', ['==', ['get', 'id'], latest.current.selected ?? '']);
    applyBorders();
    m.setPaintProperty('countries', 'fill-color', latest.current.relations ? relationColor(latest.current.relations.values, latest.current.relations.own) : fillColor(latest.current.alliance, latest.current.blocs));
  };

  useEffect(() => {
    const m = new maplibregl.Map({ container: box.current!, style: buildStyle(), center: [15, 35], zoom: 1.6, maxZoom: 18, attributionControl: { compact: true, customAttribution: 'Natural Earth' } });
    map.current = m;
    (window as unknown as { zwMap: maplibregl.Map }).zwMap = m;
    m.addControl(new maplibregl.NavigationControl(), 'bottom-right');
    m.addControl(new maplibregl.ScaleControl(), 'bottom-left');
    m.on('styleimagemissing', (e) => {
      const image = drawUnit(e.id);
      if (image && !m.hasImage(e.id)) m.addImage(e.id, image, { pixelRatio: 2 });
    });
    m.on('load', () => { apply(); applyWar(); });
    m.on('zoom', () => latest.current.onZoom(m.getZoom()));
    m.on('error', (e) => {
      if ((e as unknown as { sourceId?: string }).sourceId === 'streets' || /openfreemap/.test(e.error?.message ?? '')) latest.current.onStreetsMissing();
      else console.error(e.error);
    });
    m.on('click', (e) => {
      const { x, y } = e.point;
      const army = m.queryRenderedFeatures(e.point, { layers: ['armies'] })[0];
      if (army) {
        const p = army.properties as { nation: string; ids: string };
        return latest.current.onArmy(p.nation, JSON.parse(p.ids) as number[]);
      }
      if (latest.current.ordering) {
        const target = m.queryRenderedFeatures(e.point, { layers: ['provinces'] })[0];
        if (target) return latest.current.onProvince((target.properties as { i: number }).i);
      }
      const near = m.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['city-dots', 'city-names'] });
      if (near.length) {
        const p = near[0].properties as { name: string; country: string };
        const city = cities.find((c) => c.name === p.name && c.country === p.country);
        if (city) {
          const under = m.queryRenderedFeatures(e.point, { layers: ['provinces'] })[0];
          const newOwner = under && latest.current.war.moved[(under.properties as { i: number }).i];
          return latest.current.onCity(newOwner ? { ...city, country: newOwner } : city);
        }
      }
      // Abgetretenes Land gehört beim Anklicken dem neuen Eigentümer.
      const province = m.queryRenderedFeatures(e.point, { layers: ['provinces'] })[0];
      const owner = province && latest.current.war.moved[(province.properties as { i: number }).i];
      if (owner) return latest.current.onCountry(owner);
      const hit = m.queryRenderedFeatures(e.point, { layers: ['countries'] })[0];
      if (hit) latest.current.onCountry((hit.properties as { id: string }).id);
    });
    const stop = runBattleFx(m, canvas.current!, () => latest.current.war.fx);
    return () => { stop(); m.remove(); };
  }, []);

  useEffect(apply, [props.selected, props.alliance, JSON.stringify(props.relations), JSON.stringify(props.blocs)]);
  useEffect(applyWar, [props.war, JSON.stringify(props.renamed), props.alliance, JSON.stringify(props.relations), JSON.stringify(props.blocs)]);
  useEffect(() => {
    const t = props.target;
    if (t) map.current?.flyTo({ center: [t.lon, t.lat], zoom: t.zoom, speed: 1.4 });
  }, [props.target]);

  return (
    <>
      <div ref={box} className="map" />
      <canvas ref={canvas} className="fx" aria-hidden="true" />
    </>
  );
}
