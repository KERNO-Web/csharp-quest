import { useCallback, useEffect, useRef, useState } from 'react';
import { runLive, type LiveResult } from '../runner/runner';
import { Problems, RunnerNote } from './run';

// Живая консоль: каждая новая строка ввода перезапускает программу с начала на всех уже введённых строках
type Props = { code: string; run: number; onResult?: (r: LiveResult | null) => void; tall?: boolean; empty?: string };

export function Live({ code, run, onResult, tall = false, empty = 'Запусти программу, она заработает здесь' }: Props) {
  const [res, setRes] = useState<LiveResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState('');
  const inputs = useRef<string[]>([]);
  const snap = useRef(code);
  const turn = useRef(0);
  const field = useRef<HTMLInputElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const cb = useRef(onResult);
  const latest = useRef(code);
  useEffect(() => { cb.current = onResult; latest.current = code; });

  const go = useCallback(async () => {
    const my = ++turn.current;
    setBusy(true);
    const r = await runLive(snap.current, inputs.current);
    if (my !== turn.current) return;
    setRes(r); setBusy(false); cb.current?.(r);
  }, []);
  const start = useCallback(() => { inputs.current = []; snap.current = latest.current; setLine(''); setRes(null); cb.current?.(null); void go(); }, [go]);

  useEffect(() => { if (run > 0) start(); }, [run, start]);
  useEffect(() => {
    screen.current?.scrollTo({ top: screen.current.scrollHeight });
    if (res?.waiting && !busy) field.current?.focus({ preventScroll: true });
  }, [res, busy]);

  const parts = (res?.output ?? '').replace(/\n$/, '').split(/(\u0001[^\u0002]*\u0002)/);
  return (
    <div className={'live' + (tall ? ' live-tall' : '')}>
      <div className="live-screen" ref={screen} aria-live="polite">
        {!res && !busy && <p className="dim">{empty}</p>}
        {!res && busy && <p className="dim">Запускаю</p>}
        <RunnerNote on={busy} />
        {res && <pre className="output">{parts.map((p, i) => p[0] === '\u0001' ? <span key={i} className="you">{p.slice(1, -1) || ' '}</span> : p)}</pre>}
        {res && !res.waiting && !busy && <Problems r={res} />}
        {res?.stage === 'run' && !busy && <p className="dim">Программа закончила работу</p>}
      </div>
      {res?.waiting && (
        <form className="live-form" onSubmit={e => { e.preventDefault(); if (busy) return; inputs.current = [...inputs.current, line]; setLine(''); void go(); }}>
          <input ref={field} className="field mono" value={line} onChange={e => setLine(e.target.value)} aria-label="Ввод для программы" placeholder="Программа ждёт строку" autoComplete="off" autoCapitalize="off" spellCheck={false} />
          <button className="btn" type="submit">Ввести</button>
        </form>
      )}
    </div>
  );
}
