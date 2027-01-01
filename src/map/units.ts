// Einheitenmarken nach Art der Kriegsspiel-Karten: Rahmen in Seitenfarbe, Zeichen je Gattung.
import type { Kind } from '../sim/forces';

export const unitImage = (kind: Kind, color: string) => `unit:${kind}:${color}`;

export function drawUnit(id: string): ImageData | null {
  const [tag, kind, color] = id.split(':');
  if (tag !== 'unit') return null;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 44;
  const g = c.getContext('2d')!;
  g.fillStyle = color; g.fillRect(2, 2, 60, 40);
  g.strokeStyle = '#0b0f0a'; g.lineWidth = 4; g.strokeRect(2, 2, 60, 40);
  g.fillStyle = 'rgba(8,12,8,.35)'; g.fillRect(8, 8, 48, 28);
  g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 3.5; g.lineCap = 'round';
  g.beginPath();
  if (kind === 'land') { g.moveTo(9, 9); g.lineTo(55, 35); g.moveTo(55, 9); g.lineTo(9, 35); g.stroke(); }
  else if (kind === 'air') {
    g.ellipse(21, 22, 11, 6, 0, 0, 7); g.ellipse(43, 22, 11, 6, 0, 0, 7); g.fill();
  } else if (kind === 'sea') {
    g.arc(32, 13, 4, 0, 7); g.moveTo(32, 17); g.lineTo(32, 35); g.moveTo(24, 21); g.lineTo(40, 21);
    g.moveTo(19, 27); g.quadraticCurveTo(21, 36, 32, 36); g.quadraticCurveTo(43, 36, 45, 27); g.stroke();
  } else {
    for (let i = 0; i < 6; i++) g.lineTo(32 + 14 * Math.cos((i * Math.PI) / 3), 22 + 13 * Math.sin((i * Math.PI) / 3));
    g.closePath(); g.stroke(); g.beginPath(); g.arc(32, 22, 4, 0, 7); g.fill();
  }
  return g.getImageData(0, 0, 64, 44);
}
