import { useState } from 'react';
import { cities, countries, type City, type Country } from '../world';

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export type Hit = { country: Country } | { city: City };

export function search(query: string): Hit[] {
  const q = norm(query.trim());
  if (q.length < 2) return [];
  const states = [...countries.values()].filter((c) => !c.id.startsWith('X_') && !c.id.startsWith('R_') && norm(c.name).startsWith(q)).map((country) => ({ country }));
  const towns = cities.filter((c) => norm(c.name).startsWith(q) || norm(c.alt).startsWith(q)).sort((a, b) => b.pop - a.pop).map((city) => ({ city }));
  return [...states, ...towns].slice(0, 8);
}

export function Search({ onPick }: { onPick: (hit: Hit) => void }) {
  const [q, setQ] = useState('');
  const hits = search(q);
  const pick = (h: Hit) => { setQ(''); onPick(h); };
  return (
    <div className="search">
      <input value={q} placeholder="Staat oder Stadt suchen …" aria-label="Staat oder Stadt suchen"
        onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && hits[0] && pick(hits[0])} />
      {hits.length > 0 && (
        <ul>
          {hits.map((h, i) => (
            <li key={i}><button onClick={() => pick(h)}>
              {'country' in h ? <>{h.country.name} <small>Staat</small></> : <>{h.city.name} <small>{countries.get(h.city.country)?.name}</small></>}
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
