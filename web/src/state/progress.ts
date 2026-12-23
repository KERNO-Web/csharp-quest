import { useSyncExternalStore } from 'react';

// Progress lives in localStorage and, if a GitHub token is set, in a secret Gist (one file).
// hits — в скольких РАЗНЫХ днях вспомнил верно, hitDay — последний такой день
export type QStat = { box: number; due: number; at: number; ok: number; bad: number; hits: number; hitDay: string };
export const FIXED = 3; // столько разных дней нужно, чтобы считать закреплённым
export type ExamResult = { at: number; right: number; total: number; tasks: number; tasksTotal: number; byTopic: Record<string, [number, number]> };
export type Progress = {
  v: 2;
  tasks: Record<string, number>;         // taskId / stageId -> когда решил
  best: Record<string, number>;          // topicId -> лучший результат проверки, 0..100
  quiz: Record<string, QStat>;           // id вопроса, «объясни сам» или задачи -> повторение
  codes: Record<string, string>;         // последний код каждой задачи
  exams: ExamResult[];
  plan: { start: string; deadline: string; pace: number; at: number } | null; // даты YYYY-MM-DD, pace = часов в день
  today: { date: string; items: string[] } | null;  // план дня фиксируется утром
  days: Record<string, number>;          // YYYY-MM-DD -> сколько дел закрыто
  steps: Record<string, number>;         // `${topicId}:${шаг}` -> когда пройден
  last: { href: string; title: string; at: number } | null; // где остановился
  sprintAt: number;                      // когда закончил последний заход повторения
  updatedAt: number;
};

const KEY = 'csq.progress.v2';
const TOKEN = 'csq.gh.token';
const GIST = 'csq.gh.gist';
const FILE = 'csharp-quest-progress.json';

const empty = (): Progress => ({ v: 2, tasks: {}, best: {}, quiz: {}, codes: {}, exams: [], plan: null, today: null, days: {}, steps: {}, last: null, sprintAt: 0, updatedAt: 0 });
const pick = (raw: any): Progress => {
  const e = empty() as any;
  if (!raw || raw.v !== 2) return e; // прогресс первой версии (одна тема) не переносим
  for (const k of Object.keys(e)) if (raw[k] !== undefined) e[k] = raw[k];
  return e;
};

function load(): Progress {
  try { const raw = localStorage.getItem(KEY); if (raw) return pick(JSON.parse(raw)); } catch { /* private mode */ }
  return empty();
}

let state = load();
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());

function save(p: Progress, push = true) {
  state = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* ignore */ }
  emit();
  if (push) schedulePush();
}

export function useProgress() {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state);
}
export const getProgress = () => state;

export function update(fn: (p: Progress) => Progress) {
  save({ ...fn(structuredClone(state)), updatedAt: Date.now() });
}

export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const bump = (p: Progress) => { const k = dayKey(); p.days[k] = (p.days[k] ?? 0) + 1; };

export function passStep(topicId: string, key: string) { update(p => { p.steps[`${topicId}:${key}`] ??= Date.now(); return p; }); }
export function leaveMark(href: string, title: string) { update(p => { p.last = { href, title, at: Date.now() }; return p; }); }
export function finishSprint() { update(p => { p.sprintAt = Date.now(); bump(p); return p; }); }
export function saveCode(id: string, code: string) { update(p => { p.codes[id] = code; return p; }); }
/** honest = решил сам. Подсмотрел решение — задача вернётся завтра и день не засчитается */
export function solve(id: string, honest = true) {
  update(p => { if (!p.tasks[id]) { p.tasks[id] = Date.now(); bump(p); } return p; });
  answer(id, honest);
}
export function saveTopicScore(topicId: string, percent: number) { update(p => { p.best[topicId] = Math.max(p.best[topicId] ?? 0, percent); bump(p); return p; }); }
export function saveExam(r: ExamResult) { update(p => { p.exams = [...p.exams, r]; bump(p); return p; }); }
export function setPlan(plan: { start: string; deadline: string; pace: number }) { update(p => { p.plan = { ...plan, at: Date.now() }; p.today = null; return p; }); }

// Повторение: верно вспомнил — вернётся через 1, 3, 7, 12 дней, ошибся — завтра.
// Интервалы подобраны под срок около месяца и сжимаются, чтобы последний повтор пришёлся до экзамена.
const GAPS = [1, 1, 3, 7, 12];
const DAY = 86400000;
export function answer(id: string, right: boolean) {
  update(p => {
    const today = dayKey();
    const s: QStat = p.quiz[id] ?? { box: 0, due: 0, at: 0, ok: 0, bad: 0, hits: 0, hitDay: '' };
    const again = right && s.hitDay === today;            // второй верный ответ за день ничего не двигает
    const box = !right ? 0 : again ? s.box : Math.min(s.box + 1, GAPS.length - 1);
    const morning = new Date(); morning.setHours(4, 0, 0, 0);
    let due = morning.getTime() + GAPS[box] * DAY;
    if (p.plan) {
      const eve = new Date(p.plan.deadline + 'T04:00:00').getTime() - DAY;
      // последний повтор у каждого задания в свой день из пяти перед экзаменом, иначе накануне всплывает всё сразу
      const mine = eve - [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 5 * DAY;
      if (due > mine && mine > morning.getTime()) due = mine;
    }
    p.quiz[id] = {
      box, due: again ? s.due : due, at: Date.now(), ok: s.ok + (right ? 1 : 0), bad: s.bad + (right ? 0 : 1),
      hits: s.hits + (right && !again ? 1 : 0), hitDay: right ? today : s.hitDay,
    };
    return p;
  });
}

export function merge(a: Progress, b: Progress): Progress {
  const newer = (a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b;
  const older = newer === a ? b : a;
  const each = <T,>(x: Record<string, T>, y: Record<string, T>, f: (p: T, q: T) => T) => {
    const r = { ...x }; for (const [k, v] of Object.entries(y)) r[k] = k in r ? f(r[k], v) : v; return r;
  };
  const exams = new Map([...a.exams, ...b.exams].map(e => [e.at, e]));
  return {
    v: 2,
    tasks: each(a.tasks, b.tasks, Math.min), best: each(a.best, b.best, Math.max),
    quiz: each(a.quiz, b.quiz, (x, y) => x.at >= y.at ? x : y),
    codes: { ...older.codes, ...newer.codes },
    exams: [...exams.values()].sort((x, y) => x.at - y.at),
    plan: !a.plan ? b.plan : !b.plan ? a.plan : a.plan.at >= b.plan.at ? a.plan : b.plan,
    today: newer.today ?? older.today, days: each(a.days, b.days, Math.max),
    steps: each(a.steps, b.steps, Math.min), sprintAt: Math.max(a.sprintAt, b.sprintAt),
    last: (a.last?.at ?? 0) >= (b.last?.at ?? 0) ? a.last : b.last,
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
  };
}

// ---------------- GitHub Gist sync ----------------
export type SyncState = { status: 'off' | 'syncing' | 'ok' | 'error'; message?: string; at?: number };
let sync: SyncState = { status: getToken() ? 'ok' : 'off' };
const syncSubs = new Set<() => void>();
function setSync(s: SyncState) { sync = s; syncSubs.forEach(f => f()); }
export function useSync() {
  return useSyncExternalStore(f => { syncSubs.add(f); return () => syncSubs.delete(f); }, () => sync);
}

export function getToken() { try { return localStorage.getItem(TOKEN) || ''; } catch { return ''; } }
function getGistId() { try { return localStorage.getItem(GIST) || ''; } catch { return ''; } }

async function gh(path: string, init: RequestInit = {}) {
  const r = await fetch('https://api.github.com' + path, {
    ...init,
    headers: { Authorization: 'Bearer ' + getToken(), Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!r.ok) throw new Error(r.status === 401 ? 'Ключ не подошёл (401). Проверь, что скопировал целиком' : r.status === 403 || r.status === 404 ? 'У ключа нет права на Gist' : 'GitHub ответил ' + r.status);
  return r.json();
}

async function findGist(): Promise<string> {
  const known = getGistId();
  if (known) return known;
  for (let page = 1; page <= 5; page++) {
    const list: any[] = await gh(`/gists?per_page=100&page=${page}`);
    const hit = list.find(g => g.files && g.files[FILE]);
    if (hit) { localStorage.setItem(GIST, hit.id); return hit.id; }
    if (list.length < 100) break;
  }
  const created = await gh('/gists', { method: 'POST', body: JSON.stringify({ description: 'C# Quest progress', public: false, files: { [FILE]: { content: JSON.stringify(state) } } }) });
  localStorage.setItem(GIST, created.id);
  return created.id;
}

export async function pull() {
  if (!getToken()) return;
  setSync({ status: 'syncing' });
  try {
    const id = await findGist();
    const g = await gh('/gists/' + id);
    const file = g.files?.[FILE];
    let remote: Progress | null = null;
    if (file?.truncated && file.raw_url) remote = await fetch(file.raw_url).then(r => r.json());
    else if (file?.content) remote = JSON.parse(file.content);
    if (remote) save(merge(state, pick(remote)), false);
    await push();
  } catch (e: any) {
    setSync({ status: 'error', message: e.message });
  }
}

let pushTimer: number | undefined;
function schedulePush() {
  if (!getToken()) return;
  clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => { push(); }, 2500);
}

export async function push() {
  if (!getToken()) return;
  setSync({ status: 'syncing' });
  try {
    const id = await findGist();
    await gh('/gists/' + id, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(state) } } }) });
    setSync({ status: 'ok', at: Date.now() });
  } catch (e: any) {
    setSync({ status: 'error', message: e.message });
  }
}

export async function connect(token: string) {
  localStorage.setItem(TOKEN, token.trim());
  localStorage.removeItem(GIST);
  await pull();
  return sync;
}

export function disconnect() {
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(GIST);
  setSync({ status: 'off' });
}

export function resetAll() {
  save({ ...empty(), updatedAt: Date.now() });
}

// pull on start and when the tab comes back
if (typeof window !== 'undefined') {
  if (getToken()) pull();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); });
}
