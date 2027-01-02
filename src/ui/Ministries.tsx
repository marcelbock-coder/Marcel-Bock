// Ministerien mit Lagebericht und Maßnahmen.
import { briefing, MEASURES, mayEnact, MINISTRIES } from '../sim/measures';
import type { Command, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

const signed = (v: number) => `${v > 0 ? '+' : '−'}${num.format(Math.abs(v))}`;
function effects(key: string): string {
  const m = MEASURES[key];
  const l = m.law ?? {};
  const o = m.once ?? {};
  return [
    l.income && `Einnahmen ${signed(l.income * 100)} %`, l.stability && `Stabilität ${signed(l.stability)}`, l.growth && `Wachstum ${signed(l.growth)}`,
    l.manpower && `Personal ×${num.format(l.manpower)}`, l.military && `Militär ×${num.format(l.military)}`, l.combat && `Kampfkraft ${signed(l.combat * 100)} %`,
    l.research && `Forschung ${signed(l.research * 100)} %`, l.tech && `Technik ${signed(l.tech * 12)} im Jahr`,
    o.treasury && `Kasse ${signed(o.treasury * 100)} % der Wirtschaft`, o.military && `Militär ${signed(o.military * 100)} %`, o.stability && `Stabilität ${signed(o.stability)}`,
    o.industry && `Industrie ${signed(o.industry * 100)} %`, o.gdp && `Wirtschaft ${signed(o.gdp * 100)} %`,
  ].filter(Boolean).join(', ');
}

export function Ministries({ world, send }: { world: World; send: (c: Command) => void }) {
  const me = world.player!;
  const n = world.nations[me];
  return (
    <div className="ministries">
      {MINISTRIES.map((ministry) => {
        const report = briefing(world, me, ministry);
        const active = Object.keys(MEASURES).filter((k) => MEASURES[k].ministry === ministry && world.laws.includes(k)).length;
        return (
          <details key={ministry}>
            <summary>{ministry} <strong>{active ? `${active} aktiv` : report.advise.length ? 'Vorschlag' : ''}</strong></summary>
            <p className="muted">{report.text}</p>
            {Object.entries(MEASURES).filter(([, m]) => m.ministry === ministry).map(([key, m]) => {
              const on = world.laws.includes(key);
              const why = on ? null : mayEnact(world, me, key);
              return (
                <div key={key} className={`recruit ${report.advise.includes(key) ? 'advised' : ''}`}>
                  <span><b>{m.name}{report.advise.includes(key) ? ' · empfohlen' : ''}</b><small>{m.text} {effects(key)}.{why ? ` ${why}` : ''}</small></span>
                  <button disabled={!!why} className={on ? 'danger' : ''} onClick={() => send({ type: 'measure', key })}>
                    {on ? 'Beenden' : m.law ? 'Einführen' : 'Beschließen'}{!on && m.cost ? <small>{num.format(n.gdp * m.cost / 1000)} Mrd. $</small> : null}
                  </button>
                </div>
              );
            })}
          </details>
        );
      })}
    </div>
  );
}
