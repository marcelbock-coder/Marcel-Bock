// Live-Ansicht der Gefechte: eine Zeichenfläche über der Karte. Reine Darstellung, die Kämpfe rechnet die Simulation.
import type maplibregl from 'maplibre-gl';
import type { Fx } from './warLayers';

const RAD = Math.PI / 180;
type Point = { x: number; y: number };
const mix = (a: Point, b: Point, t: number, lift = 0): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * lift });

/** Liegt der Ort auf der sichtbaren Seite des Globus? */
function visible(m: maplibregl.Map, [lon, lat]: [number, number]) {
  if (m.getZoom() > 5) return true;
  const c = m.getCenter();
  return Math.sin(lat * RAD) * Math.sin(c.lat * RAD) + Math.cos(lat * RAD) * Math.cos(c.lat * RAD) * Math.cos((lon - c.lng) * RAD) > 0.35;
}

/** Zeichnet, bis die zurückgegebene Funktion aufgerufen wird. */
export function runBattleFx(m: maplibregl.Map, canvas: HTMLCanvasElement, current: () => Fx): () => void {
  const g = canvas.getContext('2d')!;
  const born = new Map<string, number>();
  let frame = 0;

  const dot = (p: Point, r: number, fill: string, alpha = 1) => {
    g.globalAlpha = alpha;
    g.fillStyle = fill;
    g.beginPath();
    g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  };
  const shape = (p: Point, angle: number, points: number[][], fill: string) => {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(angle);
    g.fillStyle = fill;
    g.strokeStyle = '#0d1422';
    g.lineWidth = 1;
    g.beginPath();
    g.scale(1.3, 1.3);
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  };
  const PLANE = [[9, 0], [1, -2], [-2, -8], [-4, -8], [-3, -2], [-7, -1], [-9, -4], [-9, 4], [-7, 1], [-3, 2], [-4, 8], [-2, 8], [1, 2]];
  const DRONE = [[6, 0], [-5, -5], [-2, 0], [-5, 5]];

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const ratio = window.devicePixelRatio || 1;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (canvas.width !== width * ratio || canvas.height !== height * ratio) { canvas.width = width * ratio; canvas.height = height * ratio; }
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, width, height);
    if (m.getZoom() < 2.2) return;
    const fx = current();

    // Eroberte Provinzen leuchten kurz auf: So sieht man die Front wandern.
    for (const c of fx.captures) {
      if (!born.has(c.key)) born.set(c.key, now);
      const age = (now - born.get(c.key)!) / 1800;
      if (age >= 1 || !visible(m, c.at)) continue;
      const p = m.project(c.at);
      g.globalAlpha = 1 - age;
      g.strokeStyle = c.color;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(p.x, p.y, 8 + age * 40, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }

    fx.battles.forEach((b, n) => {
      if (!visible(m, b.to) || !visible(m, b.from)) return;
      const a = m.project(b.from);
      const z = m.project(b.to);
      const angle = Math.atan2(z.y - a.y, z.x - a.x);
      const t = (now / 1000 + n * 0.37) % 1000;
      // Boden: Leuchtspuren in beide Richtungen und Einschläge.
      for (let i = 0; i < 6; i++) {
        const s = (t * 0.9 + i / 6) % 1;
        dot(mix(a, z, s * 0.85 + 0.08), 3, i % 2 ? '#fde68a' : b.color, 0.9);
        dot(mix(z, a, ((t * 0.7 + i / 6) % 1) * 0.5), 2.2, '#f87171', 0.85);
      }
      for (let i = 0; i < 3; i++) {
        const s = (t * 1.4 + i / 3) % 1;
        const seed = Math.floor(t * 1.4 + i / 3) * 7 + i * 13 + n;
        const hit = { x: z.x + Math.sin(seed * 12.9) * 16, y: z.y + Math.cos(seed * 7.3) * 16 };
        dot(hit, 3 + s * 13, s < 0.3 ? '#fff7cc' : '#fb923c', (1 - s) * 0.85);
      }
      if (b.kinds.includes('luft')) {
        const s = (t * 0.35) % 1;
        for (const offset of [0, -0.07]) {
          const u = s + offset;
          if (u < 0 || u > 1) continue;
          const p = mix(a, z, u * 1.3 - 0.1, 42);
          shape(p, angle + (u - 0.5) * 0.6, PLANE, b.color);
          g.globalAlpha = 0.35;
          g.strokeStyle = '#ffffff';
          g.beginPath();
          g.moveTo(p.x, p.y);
          g.lineTo(p.x - Math.cos(angle) * 26, p.y - Math.sin(angle) * 26);
          g.stroke();
          g.globalAlpha = 1;
        }
      }
      if (b.kinds.includes('drohne')) {
        for (let i = 0; i < 3; i++) {
          const s = (t * 0.5 + i / 3) % 1;
          const p = mix(a, z, s);
          const wobble = Math.sin(s * 18 + i) * 9;
          shape({ x: p.x - Math.sin(angle) * wobble, y: p.y + Math.cos(angle) * wobble }, angle, DRONE, '#e2e8f0');
        }
      }
    });
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
