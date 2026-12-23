import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { COMPILE_ERR, type Question, type Recall } from '../course/types';
import { norm } from '../lesson/judge';
import { recallOk, shuffle } from '../state/plan';
import { CodeView } from './CodeView';
import { Rich } from './Rich';
import { Output } from './run';

const typing = () => { const a = document.activeElement; return !!a && (a.matches('input, textarea, select') || !!a.closest('.cm-editor')); };

type CardProps = { q: Question; onAnswer: (ok: boolean, picked: number) => void; onNext: () => void; last?: boolean; order?: number[] };

/** Вопрос с вариантами: клавиши 1-4 выбирают, Enter ведёт дальше */
export function Choice({ q, onAnswer, onNext, last = false }: CardProps) {
  const order = useMemo(() => shuffle(q.options.map((_, i) => i)), [q]);
  const [pick, setPick] = useState<number | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const choose = (i: number) => { if (pick !== null) return; setPick(i); onAnswer(i === q.a, i); };
  useEffect(() => { if (pick !== null) next.current?.focus({ preventScroll: true }); }, [pick]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (pick === null && n >= 1 && n <= order.length) choose(order[n - 1]);
      if (pick !== null && e.key === 'Enter' && document.activeElement === document.body) { e.preventDefault(); onNext(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  return (
    <div className="card-q">
      <Rich as="p" className="question" html={q.q} terms />
      {q.code && <CodeView code={q.code} />}
      <Options q={q} order={order} pick={pick} reveal={pick !== null} onPick={choose} />
      {pick !== null && <Why ok={pick === q.a} why={q.why} />}
      {pick !== null && <div className="btns"><button ref={next} className="btn" onClick={onNext}>{last ? 'Показать итог' : 'Следующий вопрос'}</button></div>}
    </div>
  );
}

export function Options({ q, order, pick, reveal, onPick }: { q: Question; order: number[]; pick: number | null; reveal: boolean; onPick: (i: number) => void }) {
  return (
    <div className="options" role="group" aria-label="Варианты ответа">
      {order.map((i, n) => {
        const right = reveal && i === q.a, wrong = reveal && i === pick && i !== q.a;
        return (
          <button key={i} className={'option' + (right ? ' is-right' : wrong ? ' is-wrong' : !reveal && i === pick ? ' is-picked' : '')} disabled={reveal} aria-pressed={i === pick} onClick={() => onPick(i)}>
            <span className="option-n">{right ? <Check size={18} strokeWidth={2.5} aria-label="Верный" /> : wrong ? <X size={18} strokeWidth={2.5} aria-label="Твой ответ, неверный" /> : n + 1}</span>
            <Rich className={q.run && q.options[i] !== COMPILE_ERR ? 'mono' : ''} html={q.options[i]} />
          </button>
        );
      })}
    </div>
  );
}

const Why = ({ ok, why }: { ok: boolean; why: string }) => (
  <div aria-live="polite">
    <p className={ok ? 'good-title' : 'bad-title'}>{ok ? 'Верно' : 'Неверно'}</p>
    <Rich as="p" className="read" html={why} terms />
  </div>
);

/** Вопрос на вывод без вариантов: ответ надо написать самому */
export function Typed({ q, onAnswer, onNext }: Omit<CardProps, 'order' | 'last'>) {
  const [text, setText] = useState('');
  const [said, setSaid] = useState<string | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const want = q.options[q.a];
  const ok = said !== null && norm(said) === norm(want);
  const send = (v: string) => { if (said !== null) return; setSaid(v); onAnswer(norm(v) === norm(want), -1); };
  useEffect(() => { if (said !== null) next.current?.focus({ preventScroll: true }); }, [said]);
  return (
    <div className="card-q">
      <p className="question">Напиши, что напечатает программа</p>
      {q.code && <CodeView code={q.code} />}
      {said === null ? (
        <form className="stack" onSubmit={e => { e.preventDefault(); if (text.trim()) send(text); else field.current?.focus(); }}>
          <textarea ref={field} className="field mono" rows={3} autoFocus value={text} onChange={e => setText(e.target.value)} aria-label="Что напечатает программа" spellCheck={false} autoCapitalize="off"
            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) { e.preventDefault(); send(text); } }} />
          <div className="btns">
            <button className="btn" type="submit">Сверить</button>
            <button className="btn alt" type="button" onClick={() => send(COMPILE_ERR)}>Не соберётся</button>
          </div>
        </form>
      ) : (<>
        <div className="two">
          <div><p className="cap">Твой ответ</p>{said === COMPILE_ERR ? <p>Не соберётся</p> : <Output text={said} />}</div>
          <div><p className="cap">Программа напечатала</p><Output text={want} /></div>
        </div>
        <Why ok={ok} why={q.why} />
        <div className="btns"><button ref={next} className="btn" onClick={onNext}>Дальше</button></div>
      </>)}
    </div>
  );
}

/** «Объясни сам»: ответ по памяти, потом сверка по пунктам */
type ExplainProps = { r: Recall; onDone?: (ok: boolean) => void; onState?: (open: boolean, ok: boolean) => void; tools?: ReactNode };
export function Explain({ r, onDone, onState, tools }: ExplainProps) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [named, setNamed] = useState<number[]>([]);
  const ok = recallOk(named.length, r.points.length);
  const tell = useRef(onState);
  useEffect(() => { tell.current = onState; });
  useEffect(() => { tell.current?.(open, ok); }, [open, ok]);
  const need = r.points.length >= 4 ? r.points.length - 1 : r.points.length;
  return (
    <div className="card-q">
      <Rich as="p" className="question" html={r.q} terms />
      {r.code && <CodeView code={r.code} />}
      {!open ? (<>
        <label className="stack">
          <span className="dim">Ответь по памяти. Можно вслух, тогда поле оставь пустым</span>
          <textarea className="field" rows={6} value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setOpen(true); } }} />
        </label>
        <div className="btns"><button className="btn" onClick={() => setOpen(true)}>Сверить</button>{tools}</div>
      </>) : (<>
        <div className="two">
          <div><h3>Твой ответ</h3><p className="said">{text.trim() || 'Ты отвечал вслух'}</p></div>
          <fieldset className="points">
            <legend>Отметь, что назвал</legend>
            {r.points.map((t, i) => (
              <label key={i} className="point">
                <input type="checkbox" checked={named.includes(i)} onChange={() => setNamed(n => n.includes(i) ? n.filter(x => x !== i) : [...n, i])} />
                <Rich html={t} />
              </label>
            ))}
          </fieldset>
        </div>
        <p>{ok ? `Названо ${named.length} из ${r.points.length}, этого хватает` : `Названо ${named.length} из ${r.points.length}, для зачёта нужно ${need}. ${onDone ? 'Вопрос вернётся в конце захода' : 'Вопрос останется открытым в списке шагов'}`}</p>
        <div className="btns">
          {onDone && <button className="btn" onClick={() => onDone(ok)}>{ok ? 'Засчитать' : 'Дальше'}</button>}
          {!onDone && !ok && <button className="btn alt" onClick={() => { setOpen(false); setNamed([]); setText(''); }}>Ответить ещё раз</button>}
        </div>
      </>)}
    </div>
  );
}
