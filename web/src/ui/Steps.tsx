import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { explainRuntime } from '../runner/errors';
import { traceCSharp, type THeap, type TraceResult, type TStep, type TVal } from '../runner/runner';
import { paint } from './CodeView';
import { Rich } from './Rich';
import { Problems, RunnerNote } from './run';
import { say } from './say';
import { nodot } from './text';

// Программа по шагам: слева код с подсветкой места, справа переменные, объекты и стрелки между ними.
// Шаги записал настоящий компилятор, здесь они только показываются.

// ---------- код с подсвеченным куском ----------
export function Stage({ code, s, e, bad = false, onAt }: { code: string; s: number; e: number; bad?: boolean; onAt?: (y: number) => void }) {
  const box = useRef<HTMLPreElement>(null);
  const [bar, setBar] = useState<{ top: number; h: number } | null>(null);
  const lines = code.split('\n');
  const starts = lines.reduce<number[]>((a, _, i) => { a.push(i ? a[i - 1] + lines[i - 1].length + 1 : 0); return a; }, []);
  const first = Math.max(0, starts.findLastIndex(x => x <= s)), last = Math.max(first, starts.findLastIndex(x => x < Math.max(e, s + 1)));
  const tell = useRef(onAt);
  useEffect(() => { tell.current = onAt; });
  useLayoutEffect(() => {
    const b = box.current!;
    const place = () => {
      const a = b.children[first + 1] as HTMLElement | undefined, z = b.children[last + 1] as HTMLElement | undefined;
      if (!a || !z || s < 0) { setBar(null); return; }
      setBar({ top: a.offsetTop, h: z.offsetTop + z.offsetHeight - a.offsetTop });
      const y = a.offsetTop - b.clientHeight / 3, max = b.scrollHeight - b.clientHeight;
      tell.current?.(a.offsetTop - Math.max(0, Math.min(max, y)));
      if (b.scrollHeight > b.clientHeight + 4) b.scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(b);
    return () => ro.disconnect();
  }, [first, last, s, code]);
  return (
    <pre className={'code-view stage' + (bad ? ' is-bad' : '')} ref={box}>
      <i className="stage-bar" style={bar ? { transform: `translateY(${bar.top}px)`, height: bar.h } : { opacity: 0 }} />
      {lines.map((l, i) => {
        const n = /^ */.exec(l)![0].length, at = starts[i], a = Math.max(n, Math.min(l.length, s - at)), z = Math.max(a, Math.min(l.length, e - at));
        const lit = s >= 0 && i >= first && i <= last && z > a;
        return (
          <code key={i} style={{ paddingLeft: `calc(var(--sp) * ${n}ch + 2ch)`, textIndent: `calc(var(--sp) * -${n}ch - 2ch)` }}>
            {n > 0 && <span className="ind">{l.slice(0, n)}</span>}
            {!l ? '\u00a0' : lit ? <>{paint(l.slice(n, a))}<mark>{paint(l.slice(a, z))}</mark>{paint(l.slice(z))}</> : paint(l.slice(n))}
          </code>
        );
      })}
    </pre>
  );
}

// ---------- кнопки ----------
function useSteps(n: number, wait: (i: number) => number) {
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  const delay = useRef(wait);
  useEffect(() => { delay.current = wait; });
  useEffect(() => {
    if (!play) return;
    const t = setTimeout(() => { if (i >= n - 1) setPlay(false); else setI(i + 1); }, delay.current(i));
    return () => clearTimeout(t);
  }, [play, i, n]);
  const to = (x: number) => { setPlay(false); setI(Math.max(0, Math.min(n - 1, x))); };
  return { i, to, play, toggle: () => { if (!play && i >= n - 1) setI(0); setPlay(!play); } };
}
type Deck = ReturnType<typeof useSteps>;

function Controls({ d, n, end, close }: { d: Deck; n: number; end?: ReactNode; close?: ReactNode }) {
  return (
    <div className="deck">
      <div className="btns">
        <button className="btn alt" onClick={() => d.to(d.i - 1)} disabled={d.i === 0} aria-label="Шаг назад"><ChevronLeft size={20} aria-hidden="true" /></button>
        {d.i === n - 1 && end ? end : <button className="btn" onClick={() => d.to(d.i + 1)} disabled={d.i === n - 1}>Дальше<ChevronRight size={20} aria-hidden="true" /></button>}
        {n > 3 && <button className="btn alt" onClick={d.toggle}>{d.play ? <><Pause size={18} aria-hidden="true" />Пауза</> : <><Play size={18} aria-hidden="true" />{d.i === n - 1 ? 'Ещё раз' : 'Проиграть'}</>}</button>}
        <span className="deck-n">{d.i + 1} из {n}</span>
        {d.i < n - 1 && close}
      </div>
      {n > 3 && <input type="range" min={0} max={n - 1} value={d.i} onChange={e => d.to(+e.target.value)} aria-label="Шаг" />}
    </div>
  );
}
const arrows = (d: Deck) => (e: React.KeyboardEvent) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return;
  if (e.key === 'ArrowRight') { e.preventDefault(); d.to(d.i + 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); d.to(d.i - 1); }
};

// ---------- разбор по частям ----------
/** место каждого куска в коде: ищем дальше предыдущего, а если там нет, с начала */
export function places(code: string, walk: [string, string][]) {
  let at = 0;
  return walk.map(([part]) => { let i = code.indexOf(part, at); if (i < 0) i = code.indexOf(part); if (i >= 0) at = i; return { s: i, e: i + part.length }; });
}
export function Walk({ code, walk, onDone, done }: { code: string; walk: [string, string][]; onDone: () => void; done: string }) {
  const d = useSteps(walk.length, i => 1200 + walk[i][1].length * 45), p = places(code, walk)[d.i];
  const [y, setY] = useState(0); // объяснение стоит напротив подсвеченной строки
  const box = useRef<HTMLDivElement>(null);
  // на телефоне кнопки прилипают снизу и могут закрыть код: подводим объяснение с кодом к верху экрана
  useEffect(() => {
    const b = box.current;
    if (!d.i || !b || !matchMedia('(max-width: 820px)').matches) return;
    const hidden = b.querySelector('.stage')!.getBoundingClientRect().bottom > b.querySelector('.deck')!.getBoundingClientRect().top + 4;
    if (hidden || b.getBoundingClientRect().top < 0) b.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [d.i]);
  return (
    <div className="steps" ref={box} onKeyDown={arrows(d)}>
      <div className="steps-main walk">
        <Stage code={code} s={p.s} e={p.e} onAt={setY} />
        <div className="steps-say" aria-live="polite" style={{ '--y': `${Math.round(y)}px` } as React.CSSProperties}><Rich key={d.i} as="p" className="read appear" html={walk[d.i][1]} terms /></div>
      </div>
      <Controls d={d} n={walk.length} end={<button className="btn" onClick={onDone}>{done}</button>} close={<button className="btn quiet" onClick={onDone}>Пропустить разбор</button>} />
    </div>
  );
}

// ---------- память ----------
const simple = (v: TVal) => !v.r && !v.items;
function Val({ v, was }: { v: TVal; was?: TVal }) {
  const same = was && was.v === v.v && was.r === v.r;
  if (v.items) return <span className="val val-struct">{v.items.map(x => <span key={x.n}><i>{x.n}</i><Val v={x} was={was?.items?.find(y => y.n === x.n)} /></span>)}</span>;
  if (v.r) return <span key={v.r} className={'val val-ref' + (same ? '' : ' is-new')} data-to={v.r}>{v.v}</span>;
  return <span key={v.v ?? ''} className={'val' + (same ? '' : ' is-new') + (v.v?.startsWith('"') || v.v?.startsWith("'") ? ' c-str' : v.v === 'null' ? ' is-null' : '')}>{v.v}</span>;
}
const Rows = ({ list, was, types = false }: { list: TVal[]; was?: TVal[]; types?: boolean }) => (
  <dl className="rows-v">{list.map(v => (
    <div key={v.n} className={was?.some(x => x.n === v.n) ? '' : 'appear'}>
      <dt>{types && v.t && v.n !== 'this' && <span className="val-t">{v.t}</span>}{v.n}</dt><dd><Val v={v} was={was?.find(x => x.n === v.n)} /></dd>
    </div>
  ))}</dl>
);
const title = (h: THeap, all: THeap[]) => (h.k === 'box' ? 'коробка object' : h.t + (all.filter(x => x.t === h.t).length > 1 ? ` №${all.filter(x => x.t === h.t).sort((a, b) => a.id - b.id).findIndex(x => x.id === h.id) + 1}` : ''));
function frameName(n: string) {
  if (n === 'Main') return 'Main';
  if (n.startsWith('new ')) return `Конструктор ${n.slice(4)}`;
  const p = n.split('.');
  return p.length === 3 ? `Свойство ${p[1]}, ${p[2]}` : `Метод ${n}`;
}

function Memory({ st, was }: { st: TStep; was?: TStep }) {
  const box = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<{ d: string; k: string }[]>([]);
  const heap = [...st.heap].sort((a, b) => a.id - b.id);
  useLayoutEffect(() => {
    const b = box.current!;
    const draw = () => {
      const o = b.getBoundingClientRect(), out: { d: string; k: string }[] = [];
      b.querySelectorAll<HTMLElement>('[data-to]').forEach((f, i) => {
        const t = b.querySelector<HTMLElement>(`[data-heap="${f.dataset.to}"]`);
        if (!t) return;
        const a = f.getBoundingClientRect(), z = t.getBoundingClientRect(), inside = !!f.closest('[data-heap]');
        const x1 = a.right - o.left, y1 = a.top + a.height / 2 - o.top, y2 = z.top + 16 - o.top;
        // из объекта в объект стрелка огибает справа, из переменной идёт влево-вправо напрямую
        const x2 = (inside ? z.right : z.left) - o.left, c = inside ? Math.max(x1, x2) + 22 : (x1 + x2) / 2;
        const tip = inside ? 1 : -1;
        out.push({ k: `${i}-${f.dataset.to}`, d: `M${x1} ${y1}C${c} ${y1} ${c} ${y2} ${x2 + tip * 2} ${y2}m${tip * 7} -5l${-tip * 7} 5l${tip * 7} 5` });
      });
      setLines(out);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(b);
    return () => ro.disconnect();
  }, [st]);
  const only = st.frames.length === 1 && st.frames[0].n === 'Main';
  const empty = !heap.length && !st.stat.length && st.frames.every(f => !f.vars.length);
  return (
    <div className={'mem' + (heap.length ? ' has-heap' : '')} ref={box}>
      {empty && <p className="dim">Переменных пока нет</p>}
      <div className="mem-vars">
        {st.stat.length > 0 && <section className="frame"><h4>Общее, static</h4><Rows list={st.stat} was={was?.stat} /></section>}
        {!empty && st.frames.map((f, i) => (
          <section key={i + f.n} className={'frame' + (i === st.frames.length - 1 ? ' is-now' : '') + (was?.frames[i]?.n === f.n ? '' : ' appear')}>
            <h4>{only ? 'Переменные' : frameName(f.n)}</h4>
            {f.vars.length ? <Rows list={f.vars} was={was?.frames[i]?.n === f.n ? was.frames[i].vars : undefined} types /> : <p className="dim">пусто</p>}
          </section>
        ))}
      </div>
      {heap.length > 0 && <div className="mem-heap">{heap.map(h => {
        const old = was?.heap.find(x => x.id === h.id);
        return (
          <section key={h.id} data-heap={h.id} className={'obj obj-' + h.k + (old ? '' : ' appear')}>
            <h4>{title(h, heap)}</h4>
            {h.k === 'list' && h.items.every(simple)
              ? <div className="cells-v">{h.items.length ? h.items.map((v, i) => <span key={i}><i>{v.n.replace(/[[\]]/g, '')}</i><Val v={v} was={old?.items[i]} /></span>) : <span className="dim">пусто</span>}</div>
              : h.items.length > 0 && <Rows list={h.items} was={old?.items} />}
          </section>
        );
      })}</div>}
      <svg className="mem-lines" aria-hidden="true">{lines.map(l => <path key={l.k} d={l.d} pathLength={1} />)}</svg>
    </div>
  );
}

// ---------- программа по шагам ----------
type Props = { code: string; extra?: string[]; stdin?: string; onClose: () => void };
export function Steps({ code, extra = [], stdin, onClose }: Props) {
  const asks = /Console\.Read(?:Line)?\(/.test(code) && !extra.length;
  const [input, setInput] = useState(stdin ?? '');
  const [go, setGo] = useState(!asks || !!stdin);
  const [r, setR] = useState<TraceResult | null>(null);
  const src = useRef([code, ...extra]);
  const top = useRef<HTMLDivElement>(null);
  // подводим показ к глазам, когда он открылся и когда шаги записаны: до этого страница короче, чем нужно
  useEffect(() => {
    const b = top.current?.getBoundingClientRect();
    if (b && (b.top < 0 || b.bottom > innerHeight - 80)) top.current!.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [r]);
  useEffect(() => {
    if (!go) return;
    let on = true;
    void traceCSharp(src.current, input).then(x => { if (on) setR(x); });
    return () => { on = false; };
    // ввод берём таким, каким он был при запуске
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);
  const close = <button className="btn quiet" onClick={onClose}>Вернуться к коду</button>;
  const body = () => {
    if (!go) return (
      <form className="steps stack" onSubmit={e => { e.preventDefault(); if (input.trim()) setGo(true); }}>
        <label className="stack"><span className="result-title">Программа спросит ввод. Что ответить? Каждый ответ с новой строки</span>
          <textarea className="field mono" rows={3} value={input} onChange={e => setInput(e.target.value)} spellCheck={false} autoFocus /></label>
        <div className="btns"><button className="btn">Показать по шагам</button>{close}</div>
      </form>
    );
    if (!r) return <div className="steps stack"><p className="dim">Записываю шаги</p><RunnerNote on /></div>;
    if (!r.steps.length) return <div className="steps stack">{r.stage === 'run' ? <p>В этом коде нечего показывать по шагам: ни одна команда не выполнилась</p> : <Problems r={r} />}<div className="btns">{close}</div></div>;
    return <Show code={code} r={r} close={close} />;
  };
  return <div ref={top} className="steps-top">{body()}</div>;
}

function Show({ code, r, close }: { code: string; r: TraceResult; close: ReactNode }) {
  const n = r.steps.length + 1; // последний кадр — чем всё кончилось
  const text = (i: number) => (i < r.steps.length ? say(r.steps[i], r.steps[i - 1], r.output) : finish(r));
  const d = useSteps(n, i => 1100 + text(i).replace(/<[^>]+>/g, '').length * 34);
  const end = d.i === n - 1, st = r.steps[Math.min(d.i, r.steps.length - 1)], was = end ? st : r.steps[d.i - 1];
  const out = end ? r.output : r.output.slice(0, st.o), before = d.i === 0 ? 0 : end ? r.output.length : r.steps[d.i - 1].o;
  const fell = end && r.stage !== 'run' && r.error?.line, at = fell ? lineSpan(code, r.error!.line) : end ? { s: -1, e: -1 } : st;
  return (
    <div className="steps" onKeyDown={arrows(d)}>
      <div className="steps-say" aria-live="polite"><Rich key={d.i} as="p" className={'read appear' + (fell ? ' is-bad' : '')} html={text(d.i)} /></div>
      <div className="steps-main">
        <Stage code={code} s={at.s} e={at.e} bad={!!fell} />
        <div className="steps-side">
          <Memory st={st} was={was} />
          {r.output.trim() && <div className="steps-out"><h4>На экране</h4><pre className="output">{out ? <>{out.slice(0, before)}{out.length > before && <span key={d.i} className="is-print">{out.slice(before)}</span>}</> : <span className="dim">пока пусто</span>}</pre></div>}
        </div>
      </div>
      <Controls d={d} n={n} end={close} close={close} />
    </div>
  );
}
function lineSpan(code: string, line: number) {
  const l = code.split('\n'), s = l.slice(0, line - 1).reduce((a, x) => a + x.length + 1, 0);
  return { s: s + /^ */.exec(l[line - 1] ?? '')![0].length, e: s + (l[line - 1]?.length ?? 0) };
}
function finish(r: TraceResult) {
  if (r.cut) return `Показал первые ${r.steps.length} шагов, дальше программа работает так же`;
  if (r.stage === 'timeout') return 'Программа остановлена: она повторяет одно и то же без конца';
  if (r.stage === 'runtime' && r.error) return `Программа упала${r.error.line ? ` на строке ${r.error.line}` : ''}: <code>${r.error.type}</code>. ${nodot(explainRuntime(r.error.type))}`;
  return 'Команды кончились, программа завершилась';
}
