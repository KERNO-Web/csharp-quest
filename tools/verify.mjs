// Прогон всего курса через настоящий компилятор: примеры, решения, заготовки, вопросы, этапы игры + проверка текста и порядка шагов.
// Нужен запущенный dev-сервер. node verify.mjs [t13,t14|g] [число окон]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const only = (process.argv[2] || '').split(',').filter(x => x && x !== 'all');
const N = Number(process.argv[3] || 5);
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const body = async (shard, N, only) => {
  const { TOPICS, STAGES } = await import('/src/course/course.ts');
  const { runCSharp } = await import('/src/runner/runner.ts');
  const { judge, runTask, runStage, norm } = await import('/src/lesson/judge.ts');
  const { COMPILE_ERR } = await import('/src/course/types.ts');
  const bad = [], info = [], jobs = [];
  const want = id => !only.length || only.some(o => id.startsWith(o));
  const short = r => r.stage === 'compile' ? 'COMPILE ' + r.diags.filter(d => d.severity === 'error').map(d => d.id + ' ' + d.file + ':' + d.line + ' ' + d.msg).slice(0, 2).join(' | ') : r.stage === 'run' ? 'OUT ' + JSON.stringify(norm(r.output)) : r.stage + ' ' + (r.error?.type ?? '') + ' ' + (r.error?.message ?? '') + ' OUT ' + JSON.stringify(norm(r.output));
  const sample = (id, s) => jobs.push([id, async () => {
    const r = await runCSharp([s.code], '');
    const errs = r.diags.filter(d => d.severity === 'error').map(d => d.id);
    if (s.err ? !errs.includes(s.err) : s.crash ? !(r.stage === 'runtime' && r.error?.type === s.crash) : r.stage !== 'run' || (s.out !== undefined && norm(r.output) !== norm(s.out))) bad.push(`${id} ждали ${s.err ?? s.crash ?? JSON.stringify(s.out)} -> ${short(r)}`);
    if (!s.err && !s.crash && s.out === undefined) info.push(`${id} без ожидания -> ${short(r)}`);
  }]);
  for (const t of TOPICS) {
    if (!want(t.id)) continue;
    [...t.core.map((s, i) => [`${t.id} core${i + 1}`, s]), ...t.minor.map((s, i) => [`${t.id} minor${i + 1}`, s])].forEach(([id, s]) => s.code && (s.out !== undefined || s.err || s.crash || !/ReadLine/.test(s.code)) && sample(id, s));
    for (const x of t.tasks) {
      jobs.push([x.id, async () => {
        const r = await runTask(x, x.solution); const v = judge(x, x.solution, r);
        if (!v?.pass) bad.push(`${x.id} РЕШЕНИЕ не прошло: ${v?.text ?? short(r)}`);
        const w = r.diags.filter(d => d.severity === 'warning' && !/^CS86|^CS0169|^CS0649|^CS0414/.test(d.id)); if (w.length) info.push(`${x.id} предупреждение ${w[0].id} ${w[0].msg}`);
      }]);
      if (x.start.trim()) jobs.push([x.id + ' start', async () => { const r = await runTask(x, x.start); if (judge(x, x.start, r)?.pass) bad.push(`${x.id} ЗАГОТОВКА уже проходит`); }]);
    }
    for (const q of t.quiz) if (q.code) jobs.push([q.id, async () => {
      const r = await runCSharp([q.code], ''); const ans = q.options[q.a];
      if (q.run) {
        const real = r.stage === 'compile' ? COMPILE_ERR : r.stage === 'runtime' ? r.error.type : norm(r.output);
        if (real !== norm(ans) && !(r.stage === 'runtime' && ans.includes(real))) bad.push(`${q.id} ответ ${JSON.stringify(ans)} -> ${short(r)}`);
        if (q.options.filter(o => norm(o) === real).length > 1) bad.push(`${q.id} два верных варианта`);
      } else info.push(`${q.id} [${ans}] -> ${short(r)}`);
    }]);
    for (const x of t.recall) if (x.code) jobs.push([x.id, async () => { const r = await runCSharp([x.code], ''); info.push(`${x.id} {${x.points[0]}} -> ${short(r)}`); }]);
  }
  for (const s of STAGES) {
    if (!want(s.id)) continue;
    jobs.push([s.id, async () => { const r = await runStage(s, s.solution); if (!r.pass) bad.push(`${s.id} ЭТАП: ${r.text ?? ''} ${JSON.stringify(r.runs)} ${short(r.result)}`); }]);
    const i = STAGES.indexOf(s), prev = s.start ?? STAGES[i - 1]?.solution;
    if (prev) jobs.push([s.id + ' start', async () => { const r = await runStage(s, prev); if (r.pass) bad.push(`${s.id} проходит без изменений`); }]);
  }
  let n = 0; const t0 = Date.now();
  for (let i = shard; i < jobs.length; i += N) { try { await jobs[i][1](); n++; } catch (e) { bad.push(jobs[i][0] + ' СБОЙ ' + e.message); } }

  if (shard === 0) { // текст и порядок шагов
    const plain = s => s.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '');
    const text = (id, s) => {
      const p = plain(s).replace(/л\.с\./g, 'лс').replace(/! не(?= |$)|, ! не|! — «?не/g, 'не');
      if (/[^.]\.(\s*$|\s*\n)/.test(p.trimEnd() + '\n')) bad.push(`${id} точка в конце: …${p.trim().slice(-40)}`);
      if (/·|[\u{1F300}-\u{1FAFF}]|!(?![=(a-z])(\s|$)/u.test(p)) bad.push(`${id} знак: ${p.slice(0, 60)}`);
      const tags = [...s.matchAll(/<(\/?)([a-z]+)[^>]*>/g)].filter(m => m[2] !== 'br'); const st = [];
      for (const m of tags) m[1] ? st.pop() !== m[2] && bad.push(`${id} теги: ${s.slice(0, 60)}`) : st.push(m[2]);
      if (st.length) bad.push(`${id} не закрыт ${st}: ${s.slice(0, 60)}`);
      if (/<(?!\/?(code|b|i|u|br)\b)/.test(s)) bad.push(`${id} сырой знак <: ${s.match(/.{0,20}<(?!\/?(code|b|i|u|br)\b).{0,20}/)[0]}`);
    };
    const seen = new Set(); const uniq = id => { if (seen.has(id)) bad.push('повтор id ' + id); seen.add(id); };
    for (const t of TOPICS) {
      t.core.concat(t.minor).forEach((s, i) => { text(`${t.id} текст${i + 1}`, s.t); text(`${t.id} заголовок${i + 1}`, s.h); });
      t.sheet.forEach((s, i) => text(`${t.id} шпора${i + 1}`, s.t));
      t.recall.forEach(r => { uniq(r.id); text(r.id, r.q); r.points.forEach(p => /\.$/.test(p) && bad.push(r.id + ' точка')); });
      t.quiz.forEach(q => { uniq(q.id); if (/\.$/.test(q.q) || /[^.]\.$/.test(q.why)) bad.push(q.id + ' точка'); if (!(q.a in q.options) || new Set(q.options).size !== q.options.length) bad.push(q.id + ' варианты'); });
      t.tasks.forEach(x => { uniq(x.id); text(x.id, x.task); });
      const steps = t.flow.split(/\s+/); if (new Set(steps).size !== steps.length) bad.push(t.id + ' flow: повтор');
      const need = [...t.core.map((_, i) => '' + (i + 1)), ...t.recall.map((_, i) => 'r' + (i + 1)), ...t.tasks.filter(x => !x.hard).map(x => x.id.split('-')[1])];
      const all = new Set([...need, ...t.tasks.map(x => x.id.split('-')[1])]);
      need.filter(x => !steps.includes(x)).forEach(x => bad.push(`${t.id} flow: нет ${x}`)); steps.filter(x => !all.has(x)).forEach(x => bad.push(`${t.id} flow: лишний ${x}`));
      const ans = t.quiz.map(q => q.a); if (ans.length > 4 && Math.max(...[0, 1, 2, 3].map(k => ans.filter(a => a === k).length)) / ans.length > .6) info.push(`${t.id} ответы перекошены ${ans.join('')}`);
    }
    STAGES.forEach(s => s.todo.forEach((x, i) => text(`${s.id} todo${i + 1}`, x)));
  }
  return JSON.stringify({ n, total: jobs.length, ms: Date.now() - t0, bad, info });
};

async function win(k) {
  const prof = mkdtempSync(join(tmpdir(), 'csq-')), port = 9500 + k * 7 + Math.floor(Math.random() * 6);
  const p = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let ws; for (let i = 0; i < 100 && !ws; i++) { await sleep(150); try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const t = l.find(x => x.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch {} }
    await new Promise(r => ws.addEventListener('open', r));
    let id = 0; const wait = new Map();
    ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m.result ?? m); wait.delete(m.id); } });
    const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    await send('Page.enable'); await send('Page.navigate', { url: 'http://localhost:5195/package.json' }); await sleep(700);
    const r = await send('Runtime.evaluate', { expression: `(${body})(${k},${N},${JSON.stringify(only)})`, awaitPromise: true, returnByValue: true });
    if (typeof r.result?.value !== 'string') throw new Error((r.exceptionDetails?.exception?.description ?? JSON.stringify(r)).slice(0, 600));
    return JSON.parse(r.result.value);
  } finally { p.kill(); await sleep(400); try { rmSync(prof, { recursive: true, force: true }); } catch {} }
}
const t0 = Date.now();
const rs = await Promise.all([...Array(N).keys()].map(win));
const uniq = [...new Set(rs.flatMap(r => r.bad))].sort();
console.log(`прогнано ${rs.reduce((a, r) => a + r.n, 0)} из ${rs[0].total}, ${Math.round((Date.now() - t0) / 1000)} с, ошибок ${uniq.length}`);
console.log(uniq.join('\n')); if (process.env.INFO) console.log('\n--- для сверки глазами\n' + rs.flatMap(r => r.info).sort().join('\n'));
process.exit(uniq.length ? 1 : 0);
