import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { STAGES, TOPICS } from '../course/course';
import { calendar, defaultPlan, EXAMS, forecast, human, nextStep, planDay, reminderFile, review, takeMore, topicState, units, type Unit } from '../state/plan';
import { dayKey, setPlan, useProgress, type Progress } from '../state/progress';
import { Brace } from '../ui/Brace';
import { mins, Switch } from '../ui/nav';
import { clock, days, hours, num, plural, round5 } from '../ui/text';
import { PlanForm, words } from './PlanForm';

const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const tierOf = (u: Unit) => TOPICS.find(t => t.id === u.id)?.tier ?? 2;
const kindName = (u: Unit) => (u.kind === 'stage' ? 'Этап игры: ' : '') + u.title;

export function Today() {
  const p = useProgress();
  const date = p.today?.date, plan = p.plan?.at;
  useEffect(() => { planDay(); }, [date, plan]);
  return p.plan ? <Day p={p} /> : <FirstRun p={p} />;
}

function FirstRun({ p }: { p: Progress }) {
  const [draft, setDraft] = useState(defaultPlan);
  const f = useMemo(() => forecast(p, draft), [p, draft]);
  const w = words(f, draft.pace);
  return (
    <div className="page">
      <h1>Курс C# за первый семестр</h1>
      <p className="read lead">{plural(TOPICS.length, 'тема', 'темы', 'тем')}, {plural(STAGES.length, 'этап', 'этапа', 'этапов')} своей игры и {plural(EXAMS, 'пробный экзамен', 'пробных экзамена', 'пробных экзаменов')}, всего {hours(f.total)} занятий. Выбери дату и темп, план разложится по дням</p>
      <section className="sum">
        <PlanForm value={draft} onChange={setDraft} />
        <Brace kind="main" />
        <div className="sum-end">
          <p className={'sum-big sum-words' + (w.ok ? '' : ' is-bad')}>{w.main}</p>
          <p>{w.rest}</p>
          <button className="btn" onClick={() => setPlan(draft)}>Составить план</button>
        </div>
      </section>
      <Month p={{ ...p, plan: { ...draft, at: 0 } }} title="Как это ляжет на дни">
        <a className="btn alt" href="#/how">Как тут учиться</a>
      </Month>
    </div>
  );
}

function Day({ p }: { p: Progress }) {
  const plan = p.plan!;
  const all = useMemo(() => units(p), [p]);
  const rev = useMemo(() => review(p), [p]);
  const f = useMemo(() => forecast(p), [p]);
  const next = useMemo(() => nextStep(p), [p]);
  const items = (p.today?.date === dayKey() ? p.today.items : []).flatMap(id => all.find(u => u.id === id) ?? []);
  const left = rev.minutes + items.reduce((s, u) => s + round5(u.left), 0); // минуты
  const w = words(f, plan.pace);
  const more = all.some(u => !u.done && !p.today?.items.includes(u.id));
  const here = !!next && p.last?.href === next.href;

  const download = () => {
    const url = URL.createObjectURL(new Blob([reminderFile(p)], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'csharp-plan.ics' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="page">
      <section className="start">
        {next ? <>
          <h1>{next.title}</h1>
          <p className="read">{next.detail} на {mins(next.minutes)}{here ? '. На этом ты остановился' : p.last && <>. В прошлый раз остановился на «<a href={p.last.href}>{p.last.title}</a>»</>}</p>
          <div className="btns"><a className="btn btn-big" href={next.href}>{here ? 'Продолжить' : 'Начать'}</a><Switch now={next.href} /></div>
        </> : <>
          <h1>{f.done ? 'Все темы и экзамены закрыты' : 'На сегодня всё'}</h1>
          <p className="read">{f.done ? 'Осталось повторение, оно вернётся, когда подойдёт срок' : 'Можно остановиться или взять следующее дело из плана'}</p>
          {more && <div className="btns"><button className="btn btn-big" onClick={takeMore}>Взять ещё</button></div>}
        </>}
      </section>
      {(items.length > 0 || rev.items.length > 0) && <section className="part">
        <h2>{cap(new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>
        <div className="sum">
          <ol className="deals">
            {rev.items.length > 0 && (
              <li><a className="deal" href="#/review">
                <span className="deal-name">Повторение</span>
                <span className="deal-sub">Вопросы и задачи из пройденных тем, вперемешку</span>
                <span className="deal-time">{mins(rev.minutes)}</span>
              </a></li>
            )}
            {items.map(u => (
              <li key={u.id}><a className={`deal tier-${tierOf(u)}` + (u.done ? ' is-done' : '')} href={u.href}>
                <span className="deal-name">{kindName(u)}</span>
                <span className="deal-sub">{sub(p, u)}</span>
                <span className="deal-time">{u.done ? <Check size={22} strokeWidth={2.5} aria-label="Закрыто" /> : clock(round5(u.left))}</span>
              </a></li>
            ))}
          </ol>
          <Brace kind="main" />
          <div className="sum-end">
            <p className="sum-big">{left > 0 ? clock(left) : 'Всё закрыто'}</p>
            <p className={w.ok ? '' : 'is-bad'}>{w.main}, {w.rest}</p>
            {f.spare < 0 && f.possible && f.paceNeeded > plan.pace && <button className="btn alt" onClick={() => setPlan({ ...plan, pace: f.paceNeeded })}>Поставить {num(f.paceNeeded)} ч в день</button>}
            {f.spare < 0 && !f.possible && <a className="btn alt" href="#/settings">Сдвинуть дату</a>}
          </div>
        </div>
      </section>}
      <Month p={p} title={`План до ${human(plan.deadline)}`}>
        <a className="btn alt" href="#/settings">Изменить план</a>
        <button className="btn alt" onClick={download} title="Файл с ежедневным напоминанием для календаря">Напоминание</button>
      </Month>
    </div>
  );
}

function sub(p: Progress, u: Unit) {
  if (u.kind === 'exam') return '30 вопросов и 2 задачи, 60 минут';
  if (u.kind === 'stage') return u.done ? 'Этап собран' : STAGES.find(s => s.id === u.id)!.goal;
  const t = TOPICS.find(x => x.id === u.id)!, s = topicState(p, t);
  return s.done ? 'Пройдена' : s.started ? `Осталось ${plural(s.left, 'шаг', 'шага', 'шагов')} из ${s.steps.length}` : t.sub;
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Month({ p, title, children }: { p: Progress; title: string; children?: React.ReactNode }) {
  const [full, setFull] = useState(false);
  const cells = useMemo(() => calendar(p), [p]);
  const lead = (new Date(cells[0].date + 'T12:00:00').getDay() + 6) % 7;
  const from = cells.findIndex(c => c.today);
  return (
    <section className="month">
      <div className="head-row"><h2>{title}</h2><div className="btns">{children}</div></div>
      <div className="week" aria-hidden="true">{DAYS.map(d => <span key={d}>{d}</span>)}</div>
      <ol className={'days' + (full ? ' is-full' : '')}>
        {Array.from({ length: lead }, (_, i) => <li key={'x' + i} className="day-gap" aria-hidden="true" />)}
        {cells.map((c, i) => {
          const d = new Date(c.date + 'T12:00:00'), n = d.getDate();
          return (
            <li key={c.date} className={'day' + (c.today ? ' is-today' : c.past ? ' is-past' : '') + (i < from || i > from + 6 ? ' is-far' : '')}>
              <p className="day-n">{n === 1 || i === 0 ? human(c.date) : n}<span className="day-w"> {DAYS[(d.getDay() + 6) % 7].toLowerCase()}</span></p>
              {c.past ? (c.closed > 0 && <p className="day-ok">Закрыто {c.closed}</p>)
                : c.items.length ? c.items.map(u => <a key={u.id} className={u.done ? 'is-done' : ''} href={u.href}>{u.kind === 'stage' ? 'Игра: ' + u.title : u.title}</a>)
                : <p className="dim">Повторение</p>}
              {c.deadline && <p className="day-end">Срок</p>}
            </li>
          );
        })}
      </ol>
      {cells.length > 7 && <button className="btn alt only-phone" onClick={() => setFull(!full)}>{full ? 'Только неделя' : `Весь план, ${days(cells.length - from)}`}</button>}
    </section>
  );
}
