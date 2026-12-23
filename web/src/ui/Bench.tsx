import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Task } from '../course/types';
import { judge, runTask, type Verdict } from '../lesson/judge';
import type { RunResult } from '../runner/runner';
import { Brace } from './Brace';
import { CodeView } from './CodeView';
import { Editor } from './Editor';
import { Rich } from './Rich';
import { errorLines, Output, Problems, RunnerNote } from './run';
import { Steps } from './Steps';

type Props = {
  task: Task;
  initial: string;
  exam?: boolean;                       // без подсказок, решения и вердикта
  onCode?: (code: string) => void;
  onPass?: (honest: boolean) => void;
  onGiveUp?: () => void;                // открыл решение
  next?: ReactNode;                     // кнопка, которая появляется после решения
  title?: boolean;                      // показать название задачи над условием
  tools?: ReactNode;                    // ещё кнопки рядом с подсказкой
  leave?: ReactNode;                    // кнопка, которая появляется, если открыл решение и не решил
};

/** Рабочее место задачи: условие, редактор, вывод у скобки */
export function Bench({ task, initial, exam = false, title = true, onCode, onPass, onGiveUp, next, leave, tools }: Props) {
  const [code, setCode] = useState(initial);
  const [res, setRes] = useState<RunResult | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [busy, setBusy] = useState(false);
  const [fails, setFails] = useState(0);
  const [hint, setHint] = useState(false);
  const [sure, setSure] = useState(false);
  const [solution, setSolution] = useState(false);
  const [steps, setSteps] = useState(false);
  const alive = useRef(true);
  const save = useRef(onCode);
  useEffect(() => { save.current = onCode; });
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // код сохраняется сам, через полсекунды после последней правки и при уходе с экрана
  const dirty = useRef<string | null>(null);
  useEffect(() => {
    if (dirty.current === null) return;
    const t = setTimeout(() => { if (dirty.current !== null) save.current?.(dirty.current); dirty.current = null; }, 500);
    return () => clearTimeout(t);
  }, [code]);
  useEffect(() => () => { if (dirty.current !== null) save.current?.(dirty.current); dirty.current = null; }, []);
  const change = (v: string) => { dirty.current = v; setCode(v); };

  const run = async () => {
    if (busy) return;
    setBusy(true); setVerdict(null);
    const r = await runTask(task, code);
    if (!alive.current) return;
    const v = judge(task, code, r);
    setRes(r); setBusy(false);
    if (exam) return;
    setVerdict(v);
    if (v?.pass) onPass?.(!solution); else setFails(f => f + 1);
  };
  const show = () => {
    if (fails < 2 && !sure) { setSure(true); return; }
    setSolution(true); setSure(false); onGiveUp?.();
  };
  const passed = !!verdict?.pass;

  return (
    <div className="bench">
      <div className="ask">
        {title && <h2>{task.title}</h2>}
        <Rich as="p" className="read" html={task.task} terms={!exam} />
        {task.stdin !== undefined && <p>На ввод придёт: <code>{task.stdin.split('\n').join(', ')}</code></p>}
      </div>
      {steps ? <Steps code={code} extra={task.harness ? [task.harness] : undefined} stdin={task.stdin} onClose={() => setSteps(false)} /> : <>
      <div className="pair">
        <Editor value={code} onChange={change} onRun={run} errorLines={errorLines(res)} tall plain={exam} extra={task.harness ? [task.harness] : undefined} label={'Код задачи ' + task.title} />
        <Brace kind={res && !passed && !exam && (res.stage !== 'run' || verdict) ? 'bad' : 'code'} />
        <div className="result" aria-live="polite">
          {busy ? <p className="dim">Запускаю</p> : !res ? <p className="dim">Запусти код, вывод появится здесь</p> : (
            <div className="stack">
              {verdict && <div>
                <p className={passed ? 'good-title' : 'bad-title'}>{verdict.title}</p>
                {verdict.text && <Rich as="p" html={verdict.text} />}
              </div>}
              {(res.output || res.stage === 'run') && <div><p className="cap">Программа напечатала</p><Output text={res.output} /></div>}
              <Problems r={res} />
            </div>
          )}
          <RunnerNote on={busy} />
        </div>
      </div>
      <div className="btns">
        {passed && next}
        <button className={'btn' + (passed ? ' alt' : '')} onClick={run} disabled={busy} title="Ctrl + Enter">Запустить</button>
        {!exam && code.trim() && <button className="btn alt" onClick={() => setSteps(true)} disabled={busy}>По шагам</button>}
        {!exam && !hint && !passed && <button className="btn alt" onClick={() => setHint(true)}>Подсказка</button>}
        {!exam && !solution && !passed && <button className="btn quiet" onClick={show}>{sure ? 'Точно открыть решение' : 'Решение'}</button>}
        {tools}
        {code !== task.start && <button className="btn quiet" onClick={() => { change(task.start); setRes(null); setVerdict(null); }}>Начальный код</button>}
      </div>
      </>}
      {sure && <p className="dim">{task.again ? 'Решённая с подглядыванием задача завтра вернётся в повторение' : 'Подсказка короче, можно сначала открыть её'}</p>}
      {hint && !passed && <div className="help"><h3>Подсказка</h3><Rich as="p" className="read" html={task.hint} terms /></div>}
      {solution && <div className="help"><h3>Решение</h3><CodeView code={task.solution} /></div>}
      {solution && !passed && leave && <div className="btns">{leave}</div>}
    </div>
  );
}
