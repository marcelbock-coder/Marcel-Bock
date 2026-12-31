import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { buildStyle, fillColor, relationColor } from '../map/style';
import { cities, type City } from '../world';

export interface Target { lon: number; lat: number; zoom: number; key: number }
interface Props {
  selected: string | null;
  alliance: string | null;
  relations: { own: string; values: Record<string, number> } | null;
  target: Target | null;
  onCountry: (id: string) => void;
  onCity: (city: City) => void;
  onZoom: (zoom: number) => void;
  onStreetsMissing: () => void;
}

export function WorldMap(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const latest = useRef(props);
  latest.current = props;

  const apply = () => {
    const m = map.current;
    if (!m?.getLayer('selected')) return;
    m.setFilter('selected', ['==', ['get', 'id'], latest.current.selected ?? '']);
    m.setPaintProperty('countries', 'fill-color', latest.current.relations ? relationColor(latest.current.relations.values, latest.current.relations.own) : fillColor(latest.current.alliance));
  };

  useEffect(() => {
    const m = new maplibregl.Map({ container: box.current!, style: buildStyle(), center: [15, 35], zoom: 1.6, maxZoom: 18, attributionControl: { compact: true, customAttribution: 'Natural Earth' } });
    map.current = m;
    (window as unknown as { zwMap: maplibregl.Map }).zwMap = m;
    m.addControl(new maplibregl.NavigationControl(), 'bottom-right');
    m.addControl(new maplibregl.ScaleControl(), 'bottom-left');
    m.on('load', apply);
    m.on('zoom', () => latest.current.onZoom(m.getZoom()));
    m.on('error', (e) => {
      if ((e as unknown as { sourceId?: string }).sourceId === 'streets' || /openfreemap/.test(e.error?.message ?? '')) latest.current.onStreetsMissing();
      else console.error(e.error);
    });
    m.on('click', (e) => {
      const { x, y } = e.point;
      const near = m.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: ['city-dots', 'city-names'] });
      if (near.length) {
        const p = near[0].properties as { name: string; country: string };
        const city = cities.find((c) => c.name === p.name && c.country === p.country);
        if (city) return latest.current.onCity(city);
      }
      const hit = m.queryRenderedFeatures(e.point, { layers: ['countries'] })[0];
      if (hit) latest.current.onCountry((hit.properties as { id: string }).id);
    });
    return () => m.remove();
  }, []);

  useEffect(apply, [props.selected, props.alliance, JSON.stringify(props.relations)]);
  useEffect(() => {
    const t = props.target;
    if (t) map.current?.flyTo({ center: [t.lon, t.lat], zoom: t.zoom, speed: 1.4 });
  }, [props.target]);

  return <div ref={box} className="map" />;
}
