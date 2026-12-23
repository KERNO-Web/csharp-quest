// План: очередь дел в порядке изучения, раскладывается по оставшимся дням с выбранным темпом.
import { TOPICS, STAGES, QUESTIONS, RECALLS, TASKS, type CourseQuestion, type CourseRecall, type CourseTask } from '../course/course';
import type { Task, Topic } from '../course/types';
import { dayKey, FIXED, getProgress, update, type Progress } from './progress';

export const PASS = 80; // процент, с которого проверка темы засчитана
export const EXAMS = 3;
export const NEW_SHARE = .7; // доля дня на новое, остальное уходит на повторение
export type Unit = { id: string; kind: 'topic' | 'stage' | 'exam'; title: string; hours: number; left: number; done: boolean; href: string };

export type Step = { key: string; title: string; minutes: number; done: boolean } & ({ kind: 'core'; i: number } | { kind: 'recall'; i: number } | { kind: 'task'; i: number } | { kind: 'quiz' });
/** Сколько минут занимает шаг у новичка: прочитать, угадать, запустить, поправить. Из этого же складываются часы темы и план */
export const taskMinutes = (x: Task) => (x.hard ? 20 : x.start.trim() && !x.again ? 10 : 15);
/** Тема как цепочка коротких разных действий: пример, объяснение, задача… и проверка в конце */
export function path(p: Progress, t: Topic): Step[] {
  const passed = (k: string) => !!p.steps[`${t.id}:${k}`];
  const out: Step[] = t.flow.split(' ').map(k => {
    if (/^\d+$/.test(k)) { const i = +k - 1; return { key: k, kind: 'core', i, title: t.core[i].h, minutes: t.core[i].code ? 5 : 3, done: passed(k) }; }
    if (/^r\d+$/.test(k)) { const i = +k.slice(1) - 1; return { key: k, kind: 'recall', i, title: 'Объясни: ' + t.recall[i].name, minutes: 3, done: passed(k) }; }
    const i = t.tasks.findIndex(x => x.id === `${t.id}-${k}`);
    return { key: k, kind: 'task', i, title: t.tasks[i].title, minutes: taskMinutes(t.tasks[i]), done: !!p.tasks[t.tasks[i].id] };
  });
  return [...out, { key: 'quiz', kind: 'quiz', title: 'Проверка темы', minutes: 7, done: (p.best[t.id] ?? 0) >= PASS }];
}

const NOBODY = { steps: {}, tasks: {}, best: {} } as unknown as Progress;
export const topicHours = (t: Topic) => path(NOBODY, t).reduce((s, x) => s + x.minutes, 0) / 60;

export function topicState(p: Progress, t: Topic) {
  const steps = path(p, t), must = t.tasks.filter(x => !x.hard);
  const solved = must.filter(x => p.tasks[x.id]).length;
  const passed = (p.best[t.id] ?? 0) >= PASS;
  const all = steps.reduce((s, x) => s + x.minutes, 0), left = steps.reduce((s, x) => s + (x.done ? 0 : x.minutes), 0);
  // сдал проверку и решил все задачи — тема пройдена, даже если не открывал примеры: значит, уже знал
  const done = passed && solved === must.length;
  // «закреплено»: объяснения и ключевые задачи, которые вспомнил верно в 3 разных дня
  const keep = [...t.recall.map(r => r.id), ...t.tasks.filter(x => x.again).map(x => x.id)];
  const fixed = keep.filter(id => (p.quiz[id]?.hits ?? 0) >= FIXED).length;
  return { steps, solved, must: must.length, passed, best: p.best[t.id] ?? 0, started: steps.some(x => x.done), share: done ? 1 : 1 - left / all, done,
    current: steps.find(x => !x.done) ?? steps[steps.length - 1], left: steps.filter(x => !x.done).length, fixed, toFix: keep.length, solid: done && fixed === keep.length };
}

export function units(p: Progress): Unit[] {
  const out: Unit[] = [];
  for (const t of TOPICS) {
    const s = topicState(p, t);
    out.push({ id: t.id, kind: 'topic', title: t.title, hours: topicHours(t), left: s.done ? 0 : topicHours(t) * (1 - s.share), done: s.done, href: '#/t/' + t.id });
    for (const g of STAGES.filter(g => g.after === t.id)) {
      const done = !!p.tasks[g.id];
      out.push({ id: g.id, kind: 'stage', title: g.title, hours: g.hours, left: done ? 0 : g.hours, done, href: '#/game/' + g.id });
    }
  }
  for (let i = 0; i < EXAMS; i++) {
    const done = p.exams.length > i;
    out.push({ id: 'exam' + (i + 1), kind: 'exam', title: `Пробный экзамен ${i + 1}`, hours: 1, left: done ? 0 : 1, done, href: '#/exam' });
  }
  return out;
}

const DAY = 86400000;
const noon = (k: string) => new Date(k + 'T12:00:00').getTime();
export const addDays = (k: string, n: number) => dayKey(noon(k) + n * DAY);
export const daysBetween = (a: string, b: string) => Math.round((noon(b) - noon(a)) / DAY);
export const human = (k: string) => new Date(k + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }).replace(' ', '\u00a0');

export function defaultPlan() { const start = dayKey(); return { start, deadline: addDays(start, 31), pace: 4 }; }

type Plan = { start: string; deadline: string; pace: number };
/** Сколько дел влезает в день: не больше двух главных тем и одного экзамена, чтобы не зубрить пачкой */
function fill(queue: Unit[], pace: number): Unit[] {
  const cap = (pace * NEW_SHARE + .25) * 1.15, out: Unit[] = []; // небольшой перебор лучше, чем полупустой день
  let h = 0, main = 0;
  for (const u of queue) {
    const big = u.kind === 'topic' && TOPICS.find(t => t.id === u.id)!.tier === 1;
    if (out.length && (h + u.left > cap || (big && main >= 2) || u.kind === 'exam')) break;
    out.push(u); h += u.left; if (big) main++;
    if (u.kind === 'exam') break;
  }
  return out;
}

/** Дела на сегодня. Список фиксируется при первом открытии дня и не прыгает, пока его закрываешь */
export function planDay() {
  const p = getProgress(), date = dayKey();
  if (!p.plan || p.today?.date === date) return;
  const items = fill(units(p).filter(u => !u.done), p.plan.pace).map(u => u.id);
  update(q => { q.today = { date, items }; return q; });
}
/** Закрыл всё и хочет ещё: добавить следующее дело в сегодня */
export function takeMore() {
  update(p => {
    const next = units(p).find(u => !u.done && !p.today?.items.includes(u.id));
    if (next && p.today) p.today.items.push(next.id);
    return p;
  });
}

/** Раскладка оставшегося по дням начиная с сегодня */
function layout(p: Progress, plan: Plan) {
  const today = dayKey(), all = units(p), days: { date: string; items: Unit[] }[] = [];
  const ids = p.today?.date === today && p.plan ? p.today.items : null;
  const first = ids ? all.filter(u => ids.includes(u.id)) : fill(all.filter(u => !u.done), plan.pace);
  days.push({ date: today, items: first });
  let queue = all.filter(u => !u.done && !first.includes(u));
  for (let d = addDays(today, 1); queue.length && days.length < 200; d = addDays(d, 1)) {
    const items = fill(queue, plan.pace);
    days.push({ date: d, items }); queue = queue.slice(items.length);
  }
  return days;
}

/** plan можно передать временный, чтобы показать прогноз до сохранения */
export function forecast(p: Progress, plan: Plan = p.plan!) {
  const all = units(p), left = all.reduce((s, u) => s + u.left, 0), total = all.reduce((s, u) => s + u.hours, 0);
  const lastDay = (pl: Plan, q = p) => layout(q, pl).filter(d => d.items.some(u => !u.done)).at(-1)?.date ?? dayKey();
  const finish = lastDay(plan), spare = daysBetween(finish, plan.deadline); // spare < 0 — не успевает
  let paceNeeded = plan.pace;
  if (spare < 0) while (paceNeeded < 12 && daysBetween(lastDay({ ...plan, pace: paceNeeded }, { ...p, today: null }), plan.deadline) < 0) paceNeeded += .5;
  return { left, total, daysLeft: Math.max(0, daysBetween(dayKey(), plan.deadline)), finish, spare, paceNeeded, possible: spare >= 0 || paceNeeded < 12, done: left === 0 };
}

/** Календарь: прошедшие дни по факту, сегодня и дальше по плану, после тем — дни на закрепление (пустой items) */
export function calendar(p: Progress) {
  const plan = p.plan!, today = dayKey(), days = layout(p, plan), last = [plan.deadline, days.at(-1)!.date].sort().at(-1)!;
  const out: { date: string; past: boolean; today: boolean; deadline: boolean; closed: number; items: Unit[] }[] = [];
  for (let d = plan.start < today ? plan.start : today; d <= last && out.length < 200; d = addDays(d, 1))
    out.push({ date: d, past: d < today, today: d === today, deadline: d === plan.deadline, closed: p.days[d] ?? 0, items: days.find(x => x.date === d)?.items ?? [] });
  return out;
}

export type ReviewItem = { id: string; topic: Topic; minutes: number } & ({ kind: 'quiz'; q: CourseQuestion } | { kind: 'recall'; r: CourseRecall } | { kind: 'task'; t: CourseTask });
export const SPRINT = 9; // минут в одном заходе
/** Один заход повторения: чему подошёл срок, вперемешку по темам, сначала самое слабое. waiting — сколько останется на следующий заход */
export function review(p: Progress): { items: ReviewItem[]; minutes: number; waiting: number } {
  const now = Date.now(), due = (id: string) => p.quiz[id] && p.quiz[id].due <= now;
  const all: ReviewItem[] = [
    ...RECALLS.filter(r => due(r.id)).map(r => ({ id: r.id, topic: r.topic, minutes: 1.5, kind: 'recall' as const, r })),
    ...TASKS.filter(t => t.again && due(t.id)).map(t => ({ id: t.id, topic: t.topic, minutes: 6, kind: 'task' as const, t })),
    ...QUESTIONS.filter(q => due(q.id)).map(q => ({ id: q.id, topic: q.topic, minutes: .5, kind: 'quiz' as const, q })),
  ].sort((a, b) => p.quiz[a.id].box - p.quiz[b.id].box || a.topic.tier - b.topic.tier || p.quiz[a.id].due - p.quiz[b.id].due);
  // один заход короткий: длинное повторение дробится на несколько и чередуется с новым
  const picked: ReviewItem[] = [];
  let minutes = 0;
  for (const it of all) if (!picked.length || minutes + it.minutes <= SPRINT) { picked.push(it); minutes += it.minutes; }
  // вперемешку: рядом не должны стоять два вопроса одной темы, если есть из чего выбрать
  const pool = shuffle(picked), items: ReviewItem[] = [];
  while (pool.length) { const i = pool.findIndex(x => x.topic.id !== items.at(-1)?.topic.id); items.push(...pool.splice(i < 0 ? 0 : i, 1)); }
  return { items, minutes: items.length ? Math.max(5, Math.round(minutes / 5) * 5) : 0, waiting: all.length - picked.length };
}
export type Next = { kind: 'review' | 'topic' | 'stage' | 'exam'; href: string; title: string; detail: string; minutes: number };
const stepHref = (t: Topic, s: Step) => `#/t/${t.id}/${s.key}`;
function unitNext(p: Progress, u: Unit): Next {
  if (u.kind === 'topic') {
    const t = TOPICS.find(x => x.id === u.id)!, s = topicState(p, t);
    return { kind: 'topic', href: stepHref(t, s.current), title: s.current.title, detail: `${t.title}: шаг\u00a0${s.steps.indexOf(s.current) + 1} из\u00a0${s.steps.length}`, minutes: s.current.minutes };
  }
  return { kind: u.kind, href: u.href, title: u.title, detail: u.kind === 'stage' ? 'Этап игры' : '30 вопросов и 2 задачи', minutes: Math.round(u.hours * 60) };
}
const reviewNext = (p: Progress): Next | null => {
  const r = review(p);
  return r.items.length ? { kind: 'review', href: '#/review', title: 'Повторение', detail: `${r.items.length}\u00a0${r.items.length % 10 === 1 && r.items.length !== 11 ? 'задание' : r.items.length < 5 ? 'задания' : 'заданий'}`, minutes: r.minutes } : null;
};
/** Одно следующее действие. Повторение встаёт между делами раз в 25 минут, а при коротком дне раз в 40, иначе съест всё время на новое */
export function nextStep(p: Progress): Next | null {
  const u = units(p).find(u => !u.done && p.today?.items.includes(u.id));
  const r = reviewNext(p);
  if (r && (!u || Date.now() - p.sprintAt > ((p.plan?.pace ?? 4) < 3 ? 40 : 25) * 60000)) return r;
  return u ? unitNext(p, u) : r;
}
/** «Не идёт» — чем заняться вместо текущего, не выпадая из учёбы: до трёх вариантов другого типа */
export function switchTo(p: Progress, now: string): Next[] {
  const open = units(p).filter(u => !u.done), out: Next[] = [];
  const r = reviewNext(p); if (r) out.push(r);
  const played = STAGES.filter(g => p.tasks[g.id] || p.codes[g.id]).at(-1);
  const stage = open.find(u => u.kind === 'stage' && u === open[0]);
  if (stage) out.push(unitNext(p, stage));
  else if (played) out.push({ kind: 'stage', href: '#/game/' + played.id, title: 'Поиграть и поковырять свою игру', detail: played.title, minutes: 10 });
  const hard = TOPICS.filter(t => topicState(p, t).done).flatMap(t => t.tasks.filter(x => x.hard && !p.tasks[x.id]).map(x => ({ t, x })))[0];
  if (hard) out.push({ kind: 'topic', href: `#/t/${hard.t.id}/${hard.x.id.split('-')[1]}`, title: hard.x.title, detail: `Дополнительная задача, ${hard.t.title}`, minutes: taskMinutes(hard.x) });
  const quick = open.find(u => u.kind === 'topic' && !now.includes(u.id) && TOPICS.find(t => t.id === u.id)!.tier === 3);
  if (quick) out.push(unitNext(p, quick));
  return out.filter(x => x.href !== now).slice(0, 3);
}

/** «Объясни сам» засчитан, если назвал все пункты, а при четырёх и больше можно пропустить один */
export const recallOk = (named: number, total: number) => named >= (total >= 4 ? total - 1 : total);

function shuffle<T>(a: T[]): T[] { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export { shuffle };

/** Пробный экзамен: по вопросу из каждой темы, ещё 9 из главных и 2 задачи на код */
export function makeExam() {
  const one = TOPICS.map(t => shuffle(QUESTIONS.filter(q => q.topic.id === t.id))[0]).filter(Boolean);
  const more = shuffle(QUESTIONS.filter(q => q.topic.tier === 1 && !one.includes(q))).slice(0, 9);
  const tasks = shuffle(TOPICS.filter(t => t.tier === 1 && t.n >= 5).flatMap(t => t.tasks.filter(x => !x.hard))).slice(0, 2);
  return { questions: shuffle([...one, ...more]), tasks, minutes: 60 };
}

/** Ежедневное напоминание в календарь телефона или ПК (.ics) */
export function reminderFile(p: Progress, hour = 11) {
  const plan = p.plan!, f = (k: string) => k.replaceAll('-', ''), h = String(hour).padStart(2, '0');
  const url = location.origin + location.pathname;
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//csharp-quest//RU', 'BEGIN:VEVENT', 'UID:csharp-quest-daily', `DTSTAMP:${f(plan.start)}T000000Z`,
    `DTSTART:${f(dayKey())}T${h}0000`, 'DURATION:PT1H', `RRULE:FREQ=DAILY;UNTIL=${f(plan.deadline)}T235900`, 'SUMMARY:C#: план на сегодня', `URL:${url}`, `DESCRIPTION:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:C#: план на сегодня', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
