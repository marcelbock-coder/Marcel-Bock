// Heerführung: Überblick über die eigenen Verbände und Neuaufstellung.
import { KINDS, mayRaise, homeBase, raiseCost, type Kind } from '../sim/forces';
import { provinces } from '../sim/geo';
import type { Command, World } from '../sim/types';

const num = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function Forces({ world, send, onPoint }: { world: World; send: (c: Command) => void; onPoint: (province: number) => void }) {
  const me = world.player!;
  const own = world.armies.filter((a) => a.nation === me);
  const places = [...new Set(own.map((a) => a.at))];
  return (
    <div className="forces">
      <b>Heerführung</b>
      <label className="check"><input type="checkbox" checked={world.generals} onChange={(e) => send({ type: 'generals', on: e.target.checked })} /> Generäle führen meine Armeen</label>
      {(Object.keys(KINDS) as Kind[]).filter((k) => world.epoch !== 1936 || k !== 'robot').map((k) => {
        const at = homeBase(world, me, k);
        const why = at === undefined ? 'Dir fehlt dafür eine Küste.' : mayRaise(world, me, k, at);
        return (
          <div key={k} className="recruit">
            <span><b>{KINDS[k].name}: {own.filter((a) => a.kind === k).length}</b><small>{why ?? KINDS[k].text}</small></span>
            <button disabled={!!why} onClick={() => send({ type: 'recruit', kind: k })}>Aufstellen<small>{num.format(raiseCost(world, me, k) / 1000)} Mrd. $</small></button>
          </div>
        );
      })}
      {places.length > 0 && <small>Standorte (antippen, dann die Marke anklicken):</small>}
      <div>{places.map((p) => <button key={p} className="link" onClick={() => onPoint(p)}>{provinces()[p].name} ({own.filter((a) => a.at === p).length})</button>)}</div>
    </div>
  );
}
