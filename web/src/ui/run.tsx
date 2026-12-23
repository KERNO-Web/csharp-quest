import { useEffect, useState } from 'react';
import { explain, explainRuntime } from '../runner/errors';
import { onRunnerState, type Diag, type RunnerState, type RunResult } from '../runner/runner';
import { Rich } from './Rich';
import { nodot } from './text';

export function useRunner() {
  const [rs, setRs] = useState<RunnerState>('cold');
  useEffect(() => onRunnerState(setRs), []);
  return rs;
}

const errorsOf = (r: RunResult) => r.diags.filter(d => d.severity === 'error');
const inMain = (d: Diag) => !d.file.startsWith('test');

/** строки, которые надо подсветить в редакторе */
export function errorLines(r: RunResult | null): number[] {
  if (!r) return [];
  if (r.stage === 'compile') return errorsOf(r).filter(d => inMain(d) && d.id !== 'CS5001').slice(0, 2).map(d => d.line);
  return r.error?.line && r.error.type !== '__NeedInput' ? [r.error.line] : [];
}

/** что пошло не так, простыми словами; пусто, если программа дошла до конца */
export function Problems({ r }: { r: RunResult }) {
  if (r.stage === 'run') return null;
  if (r.stage === 'compile') {
    const all = errorsOf(r), mine = all.filter(inMain), shown = (mine.length ? mine : all).slice(0, 2);
    return (
      <div className="problems">
        {mine.length === 0 && <p className="bad-title">Проверка обращается к тому, чего в твоём коде нет</p>}
        {shown.map((d, i) => (
          <div key={i}>
            {mine.length > 0 && <p className="bad-title">{d.id === 'CS5001' ? 'Нечего запускать' : `Строка ${d.line}, ошибка ${d.id}`}</p>}
            <Rich as="p" html={nodot(explain(d) || 'Компилятор не понял эту строку, вот его сообщение')} />
            <p className="orig" lang="en">{nodot(d.msg)}</p>
          </div>
        ))}
      </div>
    );
  }
  if (r.stage === 'timeout') return (
    <div className="problems">
      <p className="bad-title">Программа остановлена{r.error?.line ? ` на строке ${r.error.line}` : ''}</p>
      <p>{r.error?.type === 'StackOverflowException' ? 'Метод вызывает сам себя без конца' : 'Прошло 4 секунды, цикл так и не закончился. Проверь условие выхода'}</p>
    </div>
  );
  if (r.stage === 'runtime' && r.error) return (
    <div className="problems">
      <p className="bad-title">Программа упала{r.error.line ? ` на строке ${r.error.line}` : ''}</p>
      <p><code>{r.error.type}</code></p>
      <Rich as="p" html={nodot(explainRuntime(r.error.type))} />
    </div>
  );
  return (
    <div className="problems">
      <p className="bad-title">Компилятор не загрузился</p>
      <p>Проверь интернет и запусти ещё раз</p>
      {r.error?.message && <p className="orig" lang="en">{r.error.message}</p>}
    </div>
  );
}

export function Output({ text, mark }: { text: string; mark?: number }) {
  if (!text.trim()) return <p className="dim">Программа ничего не напечатала</p>;
  return <pre className="output">{text.replace(/\n$/, '').split('\n').map((l, i) => <span key={i} className={i === mark ? 'line-bad' : undefined}>{l || ' '}</span>)}</pre>;
}

/** честно говорит, почему первый запуск долгий */
export function RunnerNote({ on }: { on: boolean }) {
  const rs = useRunner();
  if (!on || rs === 'ready') return null;
  return <p className="dim" role="status">Загружаю компилятор C#, в первый раз это 5-15 секунд</p>;
}
