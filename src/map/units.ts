// Einheitenmarken als Stecknadel: Die Spitze zeigt genau auf die Region, Farbe = Seite, Zeichen = Gattung.
import type { Kind } from '../sim/forces';

export const unitImage = (kind: Kind, color: string) => `unit:${kind}:${color}`;

export function drawUnit(id: string): ImageData | null {
  const [tag, kind, color] = id.split(':');
  if (tag !== 'unit') return null;
  const c = document.createElement('canvas');
  c.width = 44; c.height = 56;
  const g = c.getContext('2d')!;
  // Tropfenform mit Spitze nach unten.
  g.beginPath(); g.arc(22, 22, 19, Math.PI * 0.75, Math.PI * 0.25); g.lineTo(22, 54); g.closePath();
  g.fillStyle = color; g.fill();
  g.strokeStyle = '#0b0f0a'; g.lineWidth = 3; g.lineJoin = 'round'; g.stroke();
  g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3.5; g.lineCap = 'round';
  g.beginPath();
  if (kind === 'land') { g.moveTo(13, 15); g.lineTo(31, 29); g.moveTo(31, 15); g.lineTo(13, 29); g.stroke(); }
  else if (kind === 'air') {
    g.moveTo(22, 11); g.lineTo(22, 33); g.moveTo(10, 24); g.lineTo(22, 18); g.lineTo(34, 24); g.moveTo(16, 33); g.lineTo(28, 33); g.stroke();
  } else if (kind === 'sea') {
    g.arc(22, 13, 3.5, 0, 7); g.moveTo(22, 17); g.lineTo(22, 32); g.moveTo(16, 21); g.lineTo(28, 21);
    g.moveTo(11, 24); g.quadraticCurveTo(13, 33, 22, 33); g.quadraticCurveTo(31, 33, 33, 24); g.stroke();
  } else {
    for (let i = 0; i < 6; i++) g.lineTo(22 + 11 * Math.cos((i * Math.PI) / 3), 22 + 11 * Math.sin((i * Math.PI) / 3));
    g.closePath(); g.stroke(); g.beginPath(); g.arc(22, 22, 3.5, 0, 7); g.fill();
  }
  return g.getImageData(0, 0, 44, 56);
}
