import { useEffect, useState } from 'react';
import type { World } from '../sim/types';

const SEEN = 'zeitenwende.tutorial';
export const tutorialSeen = () => { try { return localStorage.getItem(SEEN) !== null; } catch { return false; } };

interface State { world: World; country: string | null; running: boolean }
const STEPS: { title: string; text: string; done?: (s: State) => boolean }[] = [
  { title: 'Deine Welt', text: 'Mit Mausrad oder zwei Fingern zoomst du bis in die Städte. Unten springst du zwischen Welt, Kontinent, Region und Stadt.' },
  { title: 'Ein anderer Staat', text: 'Klicke einen fremden Staat auf der Karte an.', done: (s) => !!s.country && s.country !== s.world.player },
  { title: 'Diplomatie', text: 'Links kannst du Beziehungen verbessern oder ein Handelsabkommen anbieten. Die Prozentzahl ist die Chance auf ein Ja.' },
  { title: 'Die Zeit', text: 'Oben startest du die Zeit. Nimm ▶▶ für eine Woche je Sekunde.', done: (s) => s.running },
  { title: 'Entscheidungen', text: 'Ereignisse landen unter „Post“ im Fach Inland. Die Zeit läuft weiter; du hast 90 Tage zum Entscheiden.' },
  { title: 'Rat und Ziele', text: 'Rechts findest du unter „Berater“ Vorschläge und unter „Chronik“ deine vier Wege zum Sieg.' },
  { title: 'Krieg', text: 'Krieg erklärst du im Fenster eines Staates. Unter „Kriege“ führst du deine Truppen, forschst und bietest Frieden an. Angebote und Hilferufe landen unter „Post“. Viel Erfolg!' },
];

export function Tutorial({ onDone, ...state }: State & { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const finish = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* ohne Speicher eben jedes Mal */ } onDone(); };
  const next = () => (index + 1 < STEPS.length ? setIndex(index + 1) : finish());
  const reached = !!step.done?.(state);
  useEffect(() => { if (reached) next(); }, [reached]);
  return (
    <div className="tutorial" role="status">
      <small>Einführung {index + 1} von {STEPS.length}</small>
      <p><b>{step.title}.</b> {step.text}</p>
      <button onClick={next}>{index + 1 < STEPS.length ? (step.done ? 'Überspringen' : 'Weiter') : 'Fertig'}</button>
      {index + 1 < STEPS.length && <button onClick={finish}>Einführung beenden</button>}
    </div>
  );
}
