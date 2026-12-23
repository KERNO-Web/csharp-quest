import { useMemo, useState } from 'react';
import { TIER, TOPICS } from '../course/course';
import type { Tier } from '../course/types';
import { CodeView } from '../ui/CodeView';
import { Rich } from '../ui/Rich';

/** делит строку на видимое начало и закрытый ответ по первому тире или двоеточию вне тегов */
function split(s: string): [string, string] {
  const parts = s.split(/(<(code|b|i)>[\s\S]*?<\/\2>|<br\s*\/?>)/);
  let head = '';
  for (let i = 0; i < parts.length; i += 3) {
    const at = /\s[—–-]\s|:\s/.exec(parts[i]);
    if (at) {
      const cut = head.length + at.index + (at[0][0] === ':' ? 1 : 0);
      return [s.slice(0, cut), s.slice(cut).trim()];
    }
    head += parts[i] + (parts[i + 1] ?? '');
  }
  return [s, ''];
}

const plain = (s: string) => s.replace(/<[^>]+>/g, '').toLowerCase();

export function Sheet() {
  const [find, setFind] = useState('');
  const [tier, setTier] = useState<Tier | 0>(0);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const words = find.trim().toLowerCase();
  const groups = useMemo(() => TOPICS.filter(t => !tier || t.tier === tier).map(t => ({
    t, rows: t.sheet.map((r, i) => ({ ...r, id: `${t.id}-${i}` })).filter(r => !words || plain(t.title).includes(words) || plain(`${r.t} ${r.code ?? ''}`).includes(words)),
  })).filter(g => g.rows.length), [tier, words]);
  return (
    <div className="page sheet-page">
      <h1>Шпаргалка</h1>
      <p className="read lead no-print">Сначала вспомни, потом нажми на строку и сверь. Поиск и печать показывают ответы сразу</p>
      <div className="tools no-print">
        <input className="field" type="search" placeholder="Найти" aria-label="Найти в шпаргалке" value={find} onChange={e => setFind(e.target.value)} />
        <div className="seg" role="group" aria-label="Важность">{([0, 1, 2, 3] as const).map(n => <button key={n} aria-pressed={tier === n} onClick={() => setTier(n)}>{n ? TIER[n] : 'Все'}</button>)}</div>
        <div className="btns">
          <button className="btn alt" aria-pressed={all} onClick={() => { setAll(!all); setOpen({}); }}>{all ? 'Закрыть ответы' : 'Показать всё'}</button>
          <button className="btn alt" onClick={() => print()}>Печать</button>
        </div>
      </div>
      {groups.length === 0 && <p className="read">По запросу «{find}» ничего нет</p>}
      <div className="sheet">
        {groups.map(({ t, rows }) => (
          <section key={t.id}>
            <h2>{t.title}</h2>
            {rows.map(r => {
              const [head, tail] = r.code ? [r.t, ''] : split(r.t);
              const shown = all || !!words || !!open[r.id];
              if (!r.code && !tail) return <Rich key={r.id} as="p" className="fact" html={r.t} />;
              return (
                <button key={r.id} className={'fact' + (shown ? '' : ' is-shut')} aria-expanded={shown} onClick={() => setOpen(o => ({ ...o, [r.id]: !o[r.id] }))}>
                  <Rich html={head} />{' '}
                  {tail && <span className="cover" aria-hidden={!shown}><Rich html={tail} /></span>}
                  {r.code && <span className="cover" aria-hidden={!shown}><CodeView code={r.code} /></span>}
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
