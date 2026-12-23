// Синхронизация двух устройств на поддельном GitHub (в сеть ничего не уходит) и файл напоминания. node tools/sync.mjs
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
let s = readFileSync(new URL('./verify.mjs', import.meta.url), 'utf8');
const body = async shard => {
  const store = {}, calls = [], bad = [], real = window.fetch;
  let fail = 0;
  window.fetch = async (u, i = {}) => {
    u = String(u); if (!u.startsWith('https://api.github.com')) return real(u, i);
    const m = i.method ?? 'GET', path = u.slice(22), R = (o, st = 200) => new Response(JSON.stringify(o), { status: st });
    calls.push(m + ' ' + path); if (fail) return R({}, fail);
    if (path.startsWith('/gists?')) return R(Object.values(store));
    if (m === 'POST') { const g = { id: 'g1', files: JSON.parse(i.body).files }; store.g1 = g; return R(g); }
    if (m === 'PATCH') { Object.assign(store.g1.files, JSON.parse(i.body).files); return R(store.g1); }
    return store[path.slice(7)] ? R(store[path.slice(7)]) : R({}, 404);
  };
  const remote = () => JSON.parse(Object.values(store.g1.files)[0].content);
  const is = (n, v) => { if (!v) bad.push(n); };
  localStorage.clear();
  const A = await import('/src/state/progress.ts?sync=a'), day = A.dayKey();
  A.setPlan({ start: day, deadline: A.dayKey(Date.now() + 31 * 864e5), pace: 4 }); A.solve('t01-a'); A.saveCode('t01-a', 'код А'); A.passStep('t01', '1');
  is('первый вход создаёт копию', (await A.connect('dummy')).status === 'ok' && remote().tasks['t01-a']);
  localStorage.clear();
  const B = await import('/src/state/progress.ts?sync=b');
  is('второе устройство пустое до входа', !B.getProgress().tasks['t01-a']);
  await B.connect('dummy');
  is('второе устройство получило задачу, код и план', B.getProgress().tasks['t01-a'] && B.getProgress().codes['t01-a'] === 'код А' && B.getProgress().plan?.pace === 4);
  B.solve('t02-a'); B.answer('t01-r1', true); await B.push();
  A.solve('t01-b'); await A.pull();
  is('первое видит работу второго', A.getProgress().tasks['t02-a'] && A.getProgress().quiz['t01-r1']?.hits === 1);
  is('в облаке всё от обоих', ['t01-a', 't01-b', 't02-a'].every(k => remote().tasks[k]));
  fail = 401; const before = JSON.stringify(A.getProgress().tasks), r = await A.connect('wrong');
  is('плохой ключ: ошибка словами, прогресс цел', r.status === 'error' && /Ключ/.test(r.message) && JSON.stringify(A.getProgress().tasks) === before);
  fail = 0; localStorage.clear(); window.fetch = real;
  const { reminderFile } = await import('/src/state/plan.ts'), ics = reminderFile(A.getProgress()), L = ics.split('\r\n');
  is('файл напоминания: начало, конец, повтор', L[0] === 'BEGIN:VCALENDAR' && L.at(-1) === 'END:VCALENDAR' && /^RRULE:FREQ=DAILY;UNTIL=\d{8}T235900$/m.test(ics.replace(/\r/g, '')) && L.filter(x => x.startsWith('BEGIN:')).length === L.filter(x => x.startsWith('END:')).length);
  is('строки файла короче 75 байт', L.every(x => new TextEncoder().encode(x).length <= 75));
  return JSON.stringify({ n: 8, total: 8, bad, info: calls.concat(L) });
};
s = s.slice(0, s.indexOf('const body = async')) + `const body = ${body};\n` + s.slice(s.indexOf('async function win'));
const gen = new URL('./sync.gen.mjs', import.meta.url); writeFileSync(gen, s.replace('9500 + k * 7', '9970 + k * 7'));
process.env.INFO = '1'; process.argv.splice(2, 9, 'x', '1'); process.on('exit', () => rmSync(gen, { force: true })); await import(gen.href);
