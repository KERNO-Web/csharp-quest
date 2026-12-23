import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { STAGES, topicById } from '../course/course';
import type { Stage } from '../course/types';
import { runStage, type StageReport } from '../lesson/judge';
import type { LiveResult } from '../runner/runner';
import { getProgress, leaveMark, saveCode, solve, useProgress } from '../state/progress';
import { Brace } from '../ui/Brace';
import { CodeView } from '../ui/CodeView';
import { Editor } from '../ui/Editor';
import { Steps } from '../ui/Steps';
import { Live } from '../ui/Live';
import { nextStep, topicState } from '../state/plan';
import { nextLabel, Switch } from '../ui/nav';
import { Rich } from '../ui/Rich';
import { errorLines, Problems, RunnerNote } from '../ui/run';
import { readable } from '../ui/text';

/** код этапа: свой, иначе из прошлого этапа, иначе решение прошлого */
function codeFor(s: Stage) {
  const codes = getProgress().codes, prev = STAGES[STAGES.indexOf(s) - 1];
  return codes[s.id] ?? (prev && codes[prev.id]) ?? prev?.solution ?? s.start ?? '';
}

export function Game({ id }: { id?: string }) {
  const p = useProgress();
  const s = STAGES.find(x => x.id === id) ?? STAGES.find(x => !p.tasks[x.id]) ?? STAGES.at(-1);
  if (!s) return <div className="page"><h1>Своя игра</h1><p className="read">Этапы ещё не добавлены</p></div>;
  return (
    <div className="page">
      <h1>Своя игра</h1>
      <nav className="parts" aria-label="Этапы">
        {STAGES.map(x => (
          <a key={x.id} href={'#/game/' + x.id} aria-current={x === s ? 'page' : undefined}>
            <b>{x.title}</b>
            <span>{p.tasks[x.id] ? <><Check size={16} strokeWidth={2.5} aria-hidden="true" />собран</> : `этап ${x.n}`}</span>
          </a>
        ))}
      </nav>
      <StageBench key={s.id} s={s} />
    </div>
  );
}

function StageBench({ s }: { s: Stage }) {
  const p = useProgress();
  const [code, setCode] = useState(() => codeFor(s));
  const [play, setPlay] = useState(0);
  const [live, setLive] = useState<LiveResult | null>(null);
  const [report, setReport] = useState<StageReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [hint, setHint] = useState(false);
  const [sure, setSure] = useState(false);
  const [solution, setSolution] = useState(false);
  const alive = useRef(true);
  const [steps, setSteps] = useState(false);
  const dirty = useRef<string | null>(null);
  useEffect(() => { leaveMark('#/game/' + s.id, 'Игра: ' + s.title); }, [s.id, s.title]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (dirty.current !== null) saveCode(s.id, dirty.current); dirty.current = null; }; }, [s.id]);
  useEffect(() => {
    if (dirty.current === null) return;
    const t = setTimeout(() => { if (dirty.current !== null) saveCode(s.id, dirty.current); dirty.current = null; }, 500);
    return () => clearTimeout(t);
  }, [code, s.id]);
  const change = (v: string) => { dirty.current = v; setCode(v); };

  const check = async () => {
    if (busy) return;
    setBusy(true); setReport(null);
    const r = await runStage(s, code);
    if (!alive.current) return;
    setBusy(false); setReport(r);
    if (r.pass) { saveCode(s.id, code); dirty.current = null; solve(s.id, !solution); } else setFails(f => f + 1);
  };
  const show = () => { if (fails < 2 && !sure) setSure(true); else { setSolution(true); setSure(false); } };
  const need = topicById(s.after), next = report?.pass ? nextStep(p) : null;
  const marks = report && report.result.stage !== 'run' ? errorLines(report.result) : errorLines(live);

  return (
    <div className="flow">
      <div className="ask">
        <h2>{s.goal}</h2>
        <ol className="todo">{s.todo.map((x, i) => <Rich key={i} html={x} />).map((x, i) => <li key={i}>{x}</li>)}</ol>
        {need && !topicState(p, need).done && <p className="dim">Понадобится тема «{need.title}»</p>}
      </div>
      {steps ? <Steps code={code} onClose={() => setSteps(false)} /> : <>
      <div className="pair pair-game">
        <Editor value={code} onChange={change} onRun={() => setPlay(n => n + 1)} errorLines={marks} tall label="Код игры" />
        <Brace />
        <div className="result"><Live code={code} run={play} onResult={setLive} tall empty="Запусти игру и играй здесь" /></div>
      </div>
      <div className="btns">
        {report?.pass && <a className="btn" href={next?.href ?? '#/today'}>{next ? nextLabel(next) : 'К делам на сегодня'}</a>}
        <button className={'btn' + (report?.pass ? ' alt' : '')} onClick={() => setPlay(n => n + 1)} title="Ctrl + Enter">{play ? 'Играть заново' : 'Запустить игру'}</button>
        <button className="btn alt" onClick={check} disabled={busy}>{busy ? 'Проверяю' : 'Проверить этап'}</button>
        {code.trim() && <button className="btn alt" onClick={() => setSteps(true)} disabled={busy}>По шагам</button>}
        {!hint && <button className="btn alt" onClick={() => setHint(true)}>Подсказка</button>}
        {!solution && <button className="btn quiet" onClick={show}>{sure ? 'Точно открыть решение' : 'Решение'}</button>}
      </div>
      <RunnerNote on={busy} />
      </>}
      {report && (
        <div className="help" aria-live="polite">
          <h3 className={report.pass ? 'is-ok' : 'is-bad'}>{report.pass ? 'Этап собран' : 'Пока не всё'}</h3>
          <ul className="runs">{report.runs.map((r, i) => (
            <li key={i} className={r.pass ? 'is-ok' : 'is-bad'}>
              {r.pass ? <Check size={20} strokeWidth={2.5} aria-label="Прошёл" /> : <X size={20} strokeWidth={2.5} aria-label="Не прошёл" />}
              <span>{r.name}{r.missing && <>: в выводе нет <code>{readable(r.missing)}</code></>}</span>
            </li>
          ))}</ul>
          {report.text && report.runs.every(r => r.pass) && <Rich as="p" html={report.text} />}
          <Problems r={report.result} />
        </div>
      )}
      {hint && <div className="help"><h3>Подсказка</h3><Rich as="p" className="read" html={s.hint} /></div>}
      {solution && <div className="help"><h3>Решение</h3><CodeView code={s.solution} /></div>}
      {!report?.pass && <div className="foot"><Switch now={'#/game/' + s.id} /></div>}
    </div>
  );
}
