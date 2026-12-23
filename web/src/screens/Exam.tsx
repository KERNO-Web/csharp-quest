import { useCallback, useEffect, useRef, useState } from 'react';
import { QUESTIONS, TASKS, topicById, type CourseQuestion, type CourseTask } from '../course/course';
import { judge, runTask } from '../lesson/judge';
import { makeExam, shuffle } from '../state/plan';
import { answer, dayKey, saveExam, useProgress, type ExamResult } from '../state/progress';
import { human } from '../state/plan';
import { Bench } from '../ui/Bench';
import { Options } from '../ui/cards';
import { CodeView } from '../ui/CodeView';
import { Rich } from '../ui/Rich';
import { RunnerNote } from '../ui/run';
import { questions, tasks as nTasks } from '../ui/text';

// попытка живёт в sessionStorage: обновление страницы её не сбрасывает
const KEY = 'csq.exam';
type Try = { at: number; minutes: number; qs: { id: string; order: number[] }[]; tasks: string[]; picks: Record<string, number>; codes: Record<string, string>; now: number };
type Done = { result: ExamResult; wrong: { id: string; pick?: number }[]; failed: string[] };
const load = (): Try | null => { try { const t = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Try | null; return t && t.qs.every(q => byId(q.id)) ? t : null; } catch { return null; } };
const store = (t: Try | null) => { try { if (t) sessionStorage.setItem(KEY, JSON.stringify(t)); else sessionStorage.removeItem(KEY); } catch { /* приватный режим */ } };
const byId = (id: string) => QUESTIONS.find(q => q.id === id) as CourseQuestion;
const taskOf = (id: string) => TASKS.find(t => t.id === id) as CourseTask;

export function Exam() {
  const [t, setT] = useState(load);
  const [done, setDone] = useState<Done | null>(null);
  const set = useCallback((f: (t: Try) => Try) => setT(old => { if (!old) return old; const n = f(old); store(n); return n; }), []);
  const begin = () => {
    const e = makeExam();
    const n: Try = { at: Date.now(), minutes: e.minutes, qs: e.questions.map(q => ({ id: q.id, order: shuffle(q.options.map((_, i) => i)) })), tasks: e.tasks.map(x => x.id), picks: {}, codes: {}, now: 0 };
    store(n); setT(n); setDone(null); scrollTo(0, 0);
  };
  const finish = useCallback((d: Done) => { store(null); setT(null); setDone(d); scrollTo(0, 0); }, []);
  if (t) return <Run t={t} set={set} finish={finish} />;
  if (done) return <Result d={done} again={begin} />;
  return <Intro begin={begin} />;
}

function Intro({ begin }: { begin: () => void }) {
  const { exams } = useProgress();
  return (
    <div className="page">
      <h1>Пробный экзамен</h1>
      <p className="read lead">30 вопросов из всех тем и 2 задачи на код за 60 минут, без подсказок. К любому вопросу можно вернуться. Ответы видны только в конце</p>
      <div className="btns"><button className="btn" onClick={begin}>Начать экзамен</button></div>
      {exams.length > 0 && (
        <section className="part">
          <h2>Прошлые попытки</h2>
          <table className="table">
            <thead><tr><th>Дата</th><th>Вопросы</th><th>Задачи</th></tr></thead>
            <tbody>{[...exams].reverse().map(e => <tr key={e.at}><td>{human(dayKey(e.at))}</td><td>{e.right} из {e.total}</td><td>{e.tasks} из {e.tasksTotal}</td></tr>)}</tbody>
          </table>
        </section>
      )}
    </div>
  );
}

function Run({ t, set, finish }: { t: Try; set: (f: (t: Try) => Try) => void; finish: (d: Done) => void }) {
  const end = t.at + t.minutes * 60000;
  const [clock, setClock] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const sent = useRef(false);
  const total = t.qs.length + t.tasks.length;
  const left = Math.max(0, Math.ceil((end - clock) / 1000));
  const asked = t.qs[t.now], q = asked && byId(asked.id), task = asked ? undefined : taskOf(t.tasks[t.now - t.qs.length]);
  const ready = (i: number) => i < t.qs.length ? t.picks[t.qs[i].id] !== undefined : t.codes[t.tasks[i - t.qs.length]] !== undefined;
  const open = Array.from({ length: total }, (_, i) => i).filter(i => !ready(i)).length;

  const submit = async () => {
    if (sent.current) return;
    sent.current = true; setBusy(true);
    const byTopic: ExamResult['byTopic'] = {}, wrong: Done['wrong'] = [], failed: string[] = [];
    const add = (id: string, ok: boolean) => { const x = byTopic[id] ??= [0, 0]; x[1]++; if (ok) x[0]++; };
    for (const x of t.qs) { const y = byId(x.id), ok = t.picks[x.id] === y.a; add(y.topic.id, ok); if (!ok) wrong.push({ id: x.id, pick: t.picks[x.id] }); }
    for (const id of t.tasks) {
      const x = taskOf(id), code = t.codes[id];
      const ok = code !== undefined && !!judge(x, code, await runTask(x, code))?.pass;
      add(x.topic.id, ok); if (!ok) failed.push(id);
    }
    for (const x of t.qs) answer(x.id, t.picks[x.id] === byId(x.id).a);
    for (const id of t.tasks) answer(id, !failed.includes(id));
    const result: ExamResult = { at: Date.now(), right: t.qs.length - wrong.length, total: t.qs.length, tasks: t.tasks.length - failed.length, tasksTotal: t.tasks.length, byTopic };
    saveExam(result);
    finish({ result, wrong, failed });
  };
  const submitNow = useRef(submit);
  useEffect(() => { submitNow.current = submit; });
  useEffect(() => {
    const i = setInterval(() => { setClock(Date.now()); if (Date.now() >= end) void submitNow.current(); }, 1000);
    return () => clearInterval(i);
  }, [end]);
  const move = useCallback((i: number) => { setSure(false); set(x => ({ ...x, now: Math.max(0, Math.min(total - 1, i)) })); }, [set, total]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea, .cm-editor') || e.ctrlKey || e.metaKey || !asked) return;
      const n = Number(e.key);
      if (n >= 1 && n <= asked.order.length) set(x => ({ ...x, picks: { ...x.picks, [asked.id]: asked.order[n - 1] } }));
      if (e.key === 'Enter' && !(e.target as HTMLElement).closest?.('a, .btn, .cells')) { e.preventDefault(); move(t.now + 1); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [asked, set, move, t.now]);

  if (busy) return <div className="page"><h1>Проверяю ответы</h1><p className="read lead">Запускаю твои задачи</p><RunnerNote on /></div>;
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  return (
    <div className="page">
      <div className="head-row"><h1>Пробный экзамен</h1><p className={'timer' + (left < 300 ? ' is-bad' : '')} role="timer">{mm}:{ss}</p></div>
      <div className="cols">
        <div className="side side-exam">
          <div className="cells" role="group" aria-label="Вопросы и задачи">
            {Array.from({ length: total }, (_, i) => (
              <button key={i} className={ready(i) ? 'is-set' : ''} aria-current={i === t.now ? 'true' : undefined} aria-label={(i < t.qs.length ? `Вопрос ${i + 1}` : `Задача ${i - t.qs.length + 1}`) + (ready(i) ? ', есть ответ' : '')} onClick={() => move(i)}>
                {i < t.qs.length ? i + 1 : 'К' + (i - t.qs.length + 1)}
              </button>
            ))}
          </div>
          <p className="dim">К1 и К2 это задачи на код</p>
        </div>
        <div className="flow">
          {q && asked && (
            <div className="card-q" key={q.id}>
              <Rich as="p" className="question" html={q.q} />
              {q.code && <CodeView code={q.code} />}
              <Options q={q} order={asked.order} pick={t.picks[q.id] ?? null} reveal={false} onPick={i => set(x => ({ ...x, picks: { ...x.picks, [q.id]: i } }))} />
            </div>
          )}
          {task && <Bench key={task.id} exam task={task} initial={t.codes[task.id] ?? task.start} onCode={c => set(x => ({ ...x, codes: { ...x.codes, [task.id]: c } }))} />}
          <div className="btns">
            {t.now < total - 1 && <button className="btn" onClick={() => move(t.now + 1)}>Дальше</button>}
            {t.now > 0 && <button className="btn alt" onClick={() => move(t.now - 1)}>Назад</button>}
            <button className={'btn' + (t.now === total - 1 ? '' : ' alt')} onClick={() => { if (open && !sure) setSure(true); else void submit(); }}>{sure ? 'Точно сдать' : 'Сдать экзамен'}</button>
          </div>
          {sure && <p className="is-bad">Без ответа осталось {open}, они пойдут как ошибки</p>}
        </div>
      </div>
    </div>
  );
}

function Result({ d, again }: { d: Done; again: () => void }) {
  const { result: r, wrong, failed } = d;
  const weak = Object.entries(r.byTopic).filter(([, [ok, n]]) => ok < n).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]);
  const all = Object.values(r.byTopic), clean = all.filter(([ok, n]) => ok === n).length;
  return (
    <div className="page">
      <h1>Экзамен: {r.right} из {r.total}</h1>
      <p className="read lead">Задачи на код: {r.tasks} из {r.tasksTotal}{clean > 0 && `. Тем без ошибок: ${clean} из ${all.length}`}</p>
      <div className="btns"><a className="btn" href="#/today">К делам на сегодня</a><button className="btn alt" onClick={again}>Новая попытка</button></div>
      {weak.length > 0 && <section className="part">
        <h2>Что перечитать</h2>
        <ul className="links">{weak.map(([id, [ok, n]]) => (
          <li key={id}><a href={`#/t/${id}/1`}><span>{topicById(id)?.title}</span><span>{ok} из {n}</span></a></li>
        ))}</ul>
      </section>}
      {(wrong.length > 0 || failed.length > 0) && (
        <section className="part">
          <h2>Разбор: {[wrong.length && questions(wrong.length), failed.length && nTasks(failed.length)].filter(Boolean).join(' и ')}</h2>
          <div className="faults">
            {wrong.map(({ id, pick }) => { const q = byId(id); return (
              <article key={id}>
                <Rich as="p" className="read" html={q.q} terms />
                {q.code && <CodeView code={q.code} />}
                <p className="is-bad">{pick === undefined ? 'Без ответа' : <>Твой ответ: <Rich html={q.options[pick]} /></>}</p>
                <p className="is-ok">Верно: <Rich html={q.options[q.a]} /></p>
                <Rich as="p" html={q.why} terms />
              </article>
            ); })}
            {failed.map(id => { const x = taskOf(id); return <article key={id}><p className="read">Задача «{x.title}»</p><CodeView code={x.solution} /><div className="btns"><a className="btn alt" href={`#/t/${x.topic.id}/${id.slice(x.topic.id.length + 1)}`}>Решить заново</a></div></article>; })}
          </div>
        </section>
      )}
    </div>
  );
}
