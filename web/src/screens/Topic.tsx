import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { topicById } from '../course/course';
import type { Question, Section, Topic } from '../course/types';
import { answer, FIXED, getProgress, leaveMark, passStep, saveCode, saveTopicScore, solve, useProgress } from '../state/progress';
import { nextStep, PASS, taskMinutes, topicState, type Step } from '../state/plan';
import { Bench } from '../ui/Bench';
import { Brace } from '../ui/Brace';
import { Choice, Explain } from '../ui/cards';
import { CodeView } from '../ui/CodeView';
import { go, mins, nextLabel, Switch } from '../ui/nav';
import { Rich, TopicNow } from '../ui/Rich';
import { Output } from '../ui/run';
import { Sample } from '../ui/Sample';
import { plural, questions } from '../ui/text';

const steps = (n: number) => plural(n, 'шаг', 'шага', 'шагов');

export function TopicPage({ id, step }: { id: string; step?: string }) {
  const t = topicById(id);
  const hard = t?.tasks.find(x => x.hard && x.id === `${id}-${step}`);
  const p = useProgress();
  const s = t && topicState(p, t);
  const known = !!(hard || step === 'minor' || s?.steps.some(x => x.key === step));
  // без шага в адресе открываем первый непройденный
  useEffect(() => { if (t && !known) location.replace(`#/t/${id}/${topicState(getProgress(), t).current.key}`); }, [t, id, known]);
  if (!t || !s) return <div className="page"><h1>Такой темы нет</h1><div className="btns"><a className="btn" href="#/topics">Ко всем темам</a></div></div>;
  if (!known || !step) return null;
  return (
    <div className="page cols">
      <Chain key={'c' + step} t={t} s={s} now={step} />
      <StepView key={step} t={t} now={step} />
    </div>
  );
}

// ---------- Список шагов ----------
function Chain({ t, s, now }: { t: Topic; s: ReturnType<typeof topicState>; now: string }) {
  const p = useProgress();
  const [open, setOpen] = useState(false);
  const left = s.steps.filter(x => !x.done), at = s.steps.findIndex(x => x.key === now);
  const hard = t.tasks.filter(x => x.hard);
  const link = (key: string, title: string, end: string, done: boolean) => (
    <a key={key} href={`#/t/${t.id}/${key}`} aria-current={key === now ? 'step' : undefined} className={done ? 'is-done' : ''}>
      <span className="chain-ok">{done && <Check size={18} strokeWidth={2.5} aria-label="Пройден" />}</span><span>{title}</span><span className="chain-min">{end}</span>
    </a>
  );
  return (
    <aside className={'chain' + (open ? ' is-open' : '')}>
      <p className="chain-title">{t.title}</p>
      <p className="chain-sum">
        {s.solid ? 'Пройдена и закреплена' : s.done ? (s.fixed ? `Пройдена, закреплено ${s.fixed} из ${s.toFix}. Нужны верные ответы в ${FIXED} разных дня` : 'Пройдена, вопросы вернутся в повторении') : `Осталось ${steps(left.length)}, ${mins(left.reduce((n, x) => n + x.minutes, 0))}`}
      </p>
      <button className="btn alt chain-more" aria-expanded={open} onClick={() => setOpen(!open)}>{at >= 0 ? `Шаг ${at + 1} из ${s.steps.length}` : 'Все шаги'}<ChevronDown size={20} strokeWidth={2} aria-hidden="true" /></button>
      <nav className="chain-list" aria-label="Шаги темы">
        {s.steps.map(x => link(x.key, x.title, mins(x.minutes), x.done))}
        {(hard.length > 0 || t.minor.length > 0) && <p className="chain-extra">Необязательное</p>}
        {hard.map(x => link(x.id.slice(t.id.length + 1), x.title, mins(taskMinutes(x)), !!p.tasks[x.id]))}
        {t.minor.length > 0 && link('minor', 'Второстепенное', mins(Math.max(2, Math.ceil(t.minor.length / 2))), false)}
      </nav>
    </aside>
  );
}

// ---------- Возврат после отвлечения ----------
const AWAY = 10 * 60000;
function useReturned(href: string) {
  const [back, setBack] = useState(() => { const l = getProgress().last; return !!l && l.href === href && Date.now() - l.at > AWAY; });
  useEffect(() => {
    let hid = 0;
    const see = () => { if (document.visibilityState === 'hidden') hid = Date.now(); else if (hid && Date.now() - hid > AWAY) setBack(true); };
    document.addEventListener('visibilitychange', see);
    return () => document.removeEventListener('visibilitychange', see);
  }, []);
  useEffect(() => {
    if (!back) return;
    const off = () => setBack(false);
    addEventListener('click', off); addEventListener('keydown', off);
    return () => { removeEventListener('click', off); removeEventListener('keydown', off); };
  }, [back]);
  return back;
}

// ---------- Один шаг ----------
function StepView({ t, now }: { t: Topic; now: string }) {
  const p = useProgress(), s = topicState(p, t);
  const href = `#/t/${t.id}/${now}`;
  const at = s.steps.findIndex(x => x.key === now), step = s.steps[at] as Step | undefined;
  const task = step?.kind === 'task' ? t.tasks[step.i] : step ? undefined : t.tasks.find(x => x.id === `${t.id}-${now}`);
  const title = step?.title ?? task?.title ?? 'Второстепенное';
  const back = useReturned(href);
  useEffect(() => { leaveMark(href, /^(quiz|minor)$/.test(now) ? `${title}, ${t.title}` : title); }, [href, title, now, t.title]);

  const [ready, setReady] = useState(() => (step ? step.done : !task) || (step?.kind === 'core' && !t.core[step.i].code)); // дело сделано, «Дальше» становится главной
  const [said, setSaid] = useState<boolean | null>(null);  // сверил «объясни сам»: засчитано или нет

  // следующий непройденный шаг: сначала впереди, потом пропущенные; тема закрыта — дальше по плану дня
  const rest = [...s.steps.slice(at + 1), ...s.steps.slice(0, Math.max(0, at))].find(x => !x.done && x.key !== now);
  const plan = rest ? null : nextStep(p);
  const next = rest ? { href: `#/t/${t.id}/${rest.key}`, label: nextLabel(rest) }
    : plan && plan.href !== href ? { href: plan.href, label: nextLabel(plan) } : { href: '#/today', label: 'К делам на сегодня' };
  const forward = () => {
    if (step?.kind === 'core') passStep(t.id, step.key);
    if (step?.kind === 'recall' && said !== null) { answer(t.recall[step.i].id, said); if (said) passStep(t.id, step.key); }
    go(next.href);
  };
  const [peeking, setPeeking] = useState(false);
  const solved = !!task && !!p.tasks[task.id];
  const main = ready || solved || said !== null;
  const peek = step?.kind === 'recall' ? near(t, s.steps, at, t.recall[step.i].q + ' ' + t.recall[step.i].points.join(' '))
    : task ? near(t, s.steps, at, `${task.title} ${task.task} ${task.hint} ${task.solution}`) : -1;

  const tools = peek >= 0 && <button className="btn alt" aria-expanded={peeking} onClick={() => setPeeking(!peeking)}>{peeking ? 'Убрать пример' : 'Подсмотреть пример'}</button>;

  return (
    <TopicNow value={t.id}><article className="step">
      {back && <p className="back">Ты остановился здесь, осталось {steps(s.left)} из {s.steps.length}</p>}
      <h1>{title}</h1>
      {step?.kind === 'core' && <Core c={t.core[step.i]} onTried={() => setReady(true)} open={ready || step.done} />}
      {step?.kind === 'recall' && <Explain r={t.recall[step.i]} tools={tools} onState={(open, ok) => setSaid(open ? ok : null)} />}
      {task && <Bench title={false} tools={tools} task={task} initial={p.codes[task.id] ?? task.start} onCode={c => saveCode(task.id, c)} onPass={honest => solve(task.id, honest)} />}
      {step?.kind === 'quiz' && <Quiz t={t} onDone={ok => setReady(ok)} />}
      {now === 'minor' && <div className="minor">{t.minor.map((m, i) => <section key={i}><h2>{m.h}</h2><Paragraphs html={m.t} />{m.code && <Sample s={{ ...m, code: m.code }} />}</section>)}</div>}
      {peek >= 0 && peeking && <Peek c={t.core[peek]} />}
      <div className="foot">
        <button className={'btn' + (main ? '' : ' quiet')} onClick={forward}>{next.label}</button>
        {!(main && (task || said || step?.kind === 'quiz')) && <Switch now={href} />}
      </div>
    </article></TopicNow>
  );
}

/** каждое определение отдельным абзацем, чтобы начало следующего было видно */
const Paragraphs = ({ html }: { html: string }) => <>{html.split(/(?:<br\s*\/?>)+/).map((x, i) => <Rich key={i} as="p" className="read" html={x} terms />)}</>;

/** то же самое языком учебника: этими словами отвечают на экзамене */
const Say = ({ text }: { text?: string }) => (text ? <div className="say"><h3>На экзамене скажи так</h3><Rich as="p" className="read" html={text.replace(/^[а-яё]/, x => x.toUpperCase())} terms /></div> : null);

function Core({ c, onTried, open }: { c: Section; onTried: () => void; open: boolean }) {
  return (<>
    <Paragraphs html={c.t} />
    {c.code && <Sample s={{ ...c, code: c.code }} onTried={onTried} />}
    {(open || !c.code) && <Say text={c.say} />}
  </>);
}

/** материал рядом с задачей: раскрывается на месте, со страницы не уводит */
function Peek({ c }: { c: Section }) {
  return (
    <section className="peek">
      <h2>{c.h}</h2>
      <Paragraphs html={c.t} />
      {c.code && (c.out !== undefined || c.err || c.crash ? (
        <div className="pair">
          <CodeView code={c.code} />
          <Brace kind={c.out === undefined ? 'bad' : 'code'} />
          <div className="result">{c.out !== undefined ? <Output text={c.out} /> : <p className="bad-title">{c.err ? `Не соберётся, ошибка ${c.err}` : `Упадёт: ${c.crash}`}</p>}</div>
        </div>
      ) : <CodeView code={c.code} />)}
      <Say text={c.say} />
    </section>
  );
}

// ---------- Проверка ----------
function Quiz({ t, onDone }: { t: Topic; onDone: (ok: boolean) => void }) {
  const [run, setRun] = useState(0);
  const p = useProgress(), best = p.best[t.id];
  if (!run) return (<>
    <p className="read">{questions(t.quiz.length)}, для зачёта нужно {PASS}%. Можно сдать сразу, не открывая остальные шаги{best !== undefined && `. Лучший результат ${best}%`}</p>
    <div className="btns"><button className={'btn' + (best !== undefined && best >= PASS ? ' alt' : '')} onClick={() => setRun(1)}>Начать проверку</button></div>
  </>);
  return <QuizRun key={run} t={t} onDone={onDone} again={() => { onDone(false); setRun(r => r + 1); }} />;
}

function QuizRun({ t, onDone, again }: { t: Topic; onDone: (ok: boolean) => void; again: () => void }) {
  const [at, setAt] = useState(0);
  const [bad, setBad] = useState<Question[]>([]);
  const q = t.quiz[at], total = t.quiz.length;
  const percent = Math.round((total - bad.length) / total * 100), ok = percent >= PASS;
  const reread = useMemo(() => [...new Set(bad.map(x => closest(t, `${x.q} ${x.why} ${x.code ?? ''} ${x.options[x.a]}`)))].filter(i => i >= 0), [bad, t]);
  const next = () => { if (at === total - 1) { saveTopicScore(t.id, percent); onDone(ok); } setAt(at + 1); };
  if (q) return (<>
    <p className="count">Вопрос {at + 1} из {total}{bad.length > 0 && `, ошибок ${bad.length}`}</p>
    <Choice key={q.id} q={q} last={at === total - 1} onAnswer={right => { answer(q.id, right); if (!right) setBad(b => [...b, q]); }} onNext={next} />
  </>);
  return (<>
    <h2 className={ok ? 'is-ok' : ''}>{percent}%, {ok ? 'проверка засчитана' : `для зачёта нужно ${PASS}%`}</h2>
    {bad.length > 0 && <ul className="faults">{bad.map(x => <li key={x.id}><Rich as="p" className="read" html={x.q} terms /><Rich as="p" html={x.why} terms /></li>)}</ul>}
    {reread.length > 0 && <div className="stack"><h3>Что перечитать</h3><div className="btns">{reread.map(i => <a key={i} className="btn alt" href={`#/t/${t.id}/${i + 1}`}>{t.core[i].h}</a>)}</div></div>}
    <div className="btns"><button className={'btn' + (ok ? ' alt' : '')} onClick={again}>Пройти ещё раз</button></div>
  </>);
}

// ---------- Какой раздел подходит ----------
const roots = (s: string) => new Set((s.replace(/<[^>]+>/g, ' ').toLowerCase().match(/[\p{L}_]{4,}/gu) ?? []).map(w => w.slice(0, 6)));
/** раздел «Главного», ближе всего по словам; -1, если совпадений мало */
function closest(t: Topic, text: string, among = t.core.map((_, i) => i)) {
  const ask = roots(text);
  let best = -1, top = .3;
  for (const i of among) {
    const c = t.core[i], all = roots(`${c.h} ${c.t} ${c.code ?? ''}`), head = roots(c.h);
    let n = 0;
    for (const w of ask) if (all.has(w)) n += head.has(w) ? 3 : 1;
    const score = n / Math.sqrt(all.size || 1);
    if (score > top) { top = score; best = i; }
  }
  return best;
}
/** пример к шагу — один из двух последних перед ним: порядок шагов так и составлен */
function near(t: Topic, list: Step[], at: number, text: string) {
  const seen = (at < 0 ? list : list.slice(0, at)).flatMap(x => (x.kind === 'core' ? [x.i] : [])).slice(at < 0 ? 0 : -2);
  return seen.length ? (i => (i < 0 ? seen.at(-1)! : i))(closest(t, text, seen)) : -1;
}
