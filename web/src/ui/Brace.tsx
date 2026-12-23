import { useLayoutEffect, useRef, useState } from 'react';

// Фигурная скобка: объединяет то, что слева (или сверху), и указывает на итог.
// Без итога у носика не ставится. На телефоне ложится горизонтально.
type Props = { kind?: 'main' | 'code' | 'bad'; down?: boolean };

/** контур в координатах «вдоль, поперёк»: len вдоль блока, dep до носика */
function outline(len: number, dep: number, t: number, down: boolean) {
  const c = dep * .46, a = c + t / 2, b = c - t / 2, m = len / 2, r = Math.min(dep * .95, len / 4);
  const P = (x: number, y: number) => { const p = down ? [y, x] : [x, y]; return p.map(v => v.toFixed(1)).join(' '); };
  return [
    `M${P(0, 0)}`,
    `C${P(a * .8, 0)} ${P(a, r * .45)} ${P(a, r)}`, `L${P(a, m - r)}`,
    `C${P(a, m - r * .4)} ${P(dep * .68, m - t * .16)} ${P(dep, m)}`,
    `C${P(dep * .68, m + t * .16)} ${P(a, m + r * .4)} ${P(a, m + r)}`, `L${P(a, len - r)}`,
    `C${P(a, len - r * .45)} ${P(a * .8, len)} ${P(0, len)}`,
    `C${P(b * .75, len - r * .08)} ${P(b, len - r * .5)} ${P(b, len - r)}`, `L${P(b, m + r)}`,
    `C${P(b, m + r * .45)} ${P(b + t * .5, m + t * .5)} ${P(dep * .78, m)}`,
    `C${P(b + t * .5, m - t * .5)} ${P(b, m - r * .45)} ${P(b, m - r)}`, `L${P(b, r)}`,
    `C${P(b, r * .5)} ${P(b * .75, r * .08)} ${P(0, 0)}Z`,
  ].join('');
}

export function Brace({ kind = 'code', down = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const { w, h } = box;
  const flat = w > h * 1.6 || (down && w > h);
  const t = kind === 'main' ? 9 : 4.5;
  return (
    <div ref={ref} className={`brace brace-${kind}${down ? ' brace-down' : ''}`} aria-hidden="true">
      {w > 0 && h > 0 && <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}><path d={flat ? outline(w, h, t, true) : outline(h, w, t, false)} /></svg>}
    </div>
  );
}
