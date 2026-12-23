import { useState } from 'react';
import { switchTo, type Next } from '../state/plan';
import { useProgress } from '../state/progress';

export const go = (h: string) => { location.hash = h; };
export const mins = (n: number) => `${n}\u00a0мин`;
export const nextLabel = (n: Pick<Next, 'title' | 'minutes'>) => `Дальше: ${n.title.replace(/^Объясни: (.+)$/, 'объясни «$1»')}, ${mins(n.minutes)}`;

/** «Не идёт, дай другое»: до трёх занятий другого типа, чтобы сменить дело и не выпасть из учёбы */
export function Switch({ now }: { now: string }) {
  const p = useProgress();
  const [open, setOpen] = useState(false);
  const list = open ? switchTo(p, now) : [];
  return (<>
    <button className="btn quiet" aria-expanded={open} onClick={() => setOpen(!open)}>Не идёт, дай другое</button>
    {open && (
      <div className="others" aria-live="polite">
        {list.length ? list.map(x => (
          <a key={x.href} className="deal" href={x.href}>
            <span className="deal-name">{x.title}</span><span className="deal-sub">{x.detail}</span><span className="deal-time">{mins(x.minutes)}</span>
          </a>
        )) : <p>Пока сменить не на что: повторение, игра и быстрые темы появятся после первой темы</p>}
      </div>
    )}
  </>);
}
