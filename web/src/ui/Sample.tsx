import { useEffect, useRef, useState } from 'react';
import type { Section } from '../course/types';
import { norm } from '../lesson/judge';
import { runCSharp, type RunResult } from '../runner/runner';
import { Brace } from './Brace';
import { Editor } from './Editor';
import { Live } from './Live';
import { errorLines, Output, Problems, RunnerNote } from './run';
import { Steps, Walk } from './Steps';

type Fate = 'run' | 'compile' | 'runtime';
const FATE: [Fate, string][] = [['run', 'Отработает'], ['compile', 'Не соберётся'], ['runtime', 'Упадёт в работе']];

/** Пример из темы: сначала предположение, потом запуск, потом код можно менять */
export function Sample({ s, onTried }: { s: Section & { code: string }; onTried?: () => void }) {
  const asks = /Console\.ReadLine\(/.test(s.code) && !s.err;
  const bad = !!(s.err || s.crash);
  const [code, setCode] = useState(s.code);
  const [guess, setGuess] = useState('');
  const [said, setSaid] = useState<string | null>(null);
  const [fate, setFate] = useState<Fate | null>(null);
  const [res, setRes] = useState<RunResult | null>(null);
  const [first, setFirst] = useState(true);   // ещё не запускал
  const [stale, setStale] = useState(false);  // код поменяли после запуска
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(0);
  const [walking, setWalking] = useState(!!s.walk);  // сначала разбор по кусочкам
  const [steps, setSteps] = useState(false);         // показ выполнения по шагам
  const alive = useRef(true);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const wide = asks || s.code.split('\n').some(l => l.length > 54) || (s.out ?? '').split('\n').some(l => l.length > 27);

  const run = async () => {
    if (busy) return;
    onTried?.();
    if (asks) { setFirst(false); setStale(false); setLive(n => n + 1); return; }
    setBusy(true);
    const r = await runCSharp([code]);
    if (!alive.current) return;
    setRes(r); setBusy(false); setFirst(false); setStale(false);
    if (code !== s.code) { setSaid(null); setFate(null); }
  };
  // вывод примера уже сверен с компилятором, поэтому первое сравнение не ждёт загрузки
  const compare = (answer: string | null) => {
    onTried?.(); setSaid(answer); setFirst(false);
    setRes({ ok: true, stage: 'run', output: s.out ?? '', diags: [] });
  };
  const pickFate = (f: Fate) => { setFate(f); void run(); };
  const change = (v: string) => { setCode(v); if (!first && v !== code) setStale(true); };
  const send = () => { if (guess.trim()) compare(guess); else field.current?.focus(); };
  const back = () => { setCode(s.code); setStale(false); setRes(null); setSaid(null); setFate(null); setGuess(''); setFirst(true); setLive(0); };

  const right = said !== null && res ? norm(said) === norm(res.output) : null;
  const miss = said !== null && res && !right ? firstMiss(norm(said), norm(res.output)) : -1;
  const truth: Fate = s.err ? 'compile' : 'runtime';
  const askOut = first && !asks && !bad && s.out !== undefined;
  const askFate = first && bad && !busy && !s.walk; // после разбора ответ уже известен, остаётся увидеть ошибку своими глазами

  if (walking && s.walk) return <Walk code={s.code} walk={s.walk} onDone={() => { setWalking(false); if (bad && first) void run(); }} done={!first ? 'Вернуться к коду' : asks ? 'Понятно, попробую' : bad ? 'Запустить и увидеть ошибку' : 'Понятно, угадаю вывод'} />;
  if (steps) return <Steps code={code} onClose={() => setSteps(false)} />;
  return (<>
    <div className={'pair' + (wide ? ' pair-under' : '')}>
      <Editor value={code} onChange={change} onRun={askOut || askFate ? undefined : run} locked={askOut || askFate} errorLines={stale ? [] : errorLines(res)} label="Код примера" />
      <Brace kind={bad && !first && !stale ? 'bad' : 'code'} down={wide} />
      <div className="result">
        {askOut && (
          <label className="stack">
            <span className="result-title">Что напечатает?</span>
            <textarea ref={field} className="field mono" rows={3} value={guess} onChange={e => setGuess(e.target.value)} spellCheck={false} autoCapitalize="off"
              onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } }} />
          </label>
        )}
        {askFate && (
          <div className="stack">
            <p className="result-title">Что будет при запуске?</p>
            <div className="btns">{FATE.map(([f, name]) => <button key={f} className="btn alt" onClick={() => pickFate(f)}>{name}</button>)}</div>
          </div>
        )}
        {asks && <Live code={code} run={live} empty="Программа попросит ввод, запусти и ответь ей" />}
        {busy && <p className="dim">Запускаю</p>}
        <RunnerNote on={busy} />
        {!asks && !busy && !first && (stale ? <p className="dim">Код изменён, запусти его снова</p> : res && (
          <div className="stack" aria-live="polite">
            {fate && <p className={fate === truth ? 'good-title' : 'result-title'}>{fate === truth ? 'Угадал' : s.err ? 'Нет, не соберётся' : 'Нет, упадёт в работе'}</p>}
            {right && <p className="good-title">Совпало</p>}
            {right === false && <>
              <p className="bad-title">Разошлось на строке {miss + 1}</p>
              <div><p className="cap">Твой ответ</p><Output text={norm(said!)} mark={miss} /></div>
            </>}
            {(res.output || res.stage === 'run') && <div><p className="cap">Программа напечатала</p><Output text={norm(res.output)} mark={right === false ? miss : undefined} /></div>}
            <Problems r={res} />
          </div>
        ))}
      </div>
    </div>
    {!askFate && <div className="btns">
      {askOut ? <>
        <button className="btn" onClick={send}>Запустить и сравнить</button>
        <button className="btn alt" onClick={() => compare(null)}>Запустить без ответа</button>
      </> : <button className={'btn' + (first && !bad ? '' : ' alt')} onClick={run} disabled={busy} title="Ctrl + Enter">{first ? 'Запустить' : 'Запустить снова'}</button>}
      {!askOut && res?.stage !== 'compile' && (!first || asks) && <button className={'btn' + (right === false ? '' : ' alt')} onClick={() => setSteps(true)} disabled={busy}>Показать по шагам</button>}
      {code !== s.code && <button className="btn alt" onClick={back}>Вернуть код</button>}
      {s.walk && !askOut && <button className="btn quiet" onClick={() => setWalking(true)}>Разбор ещё раз</button>}
    </div>}
  </>);
}

function firstMiss(a: string, b: string) {
  const x = a.split('\n'), y = b.split('\n');
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) return i;
  return 0;
}
