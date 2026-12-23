// Месяц занятий за минуту: подменяем часы, идём только по кнопке «следующее» и смотрим, успевает ли план
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
let s = readFileSync(new URL('./verify.mjs', import.meta.url), 'utf8');
const body = async (shard, N) => {
  const P = await import('/src/state/plan.ts'), S = await import(performance.getEntriesByType('resource').map(e => e.name).find(n => n.includes('/state/progress.ts'))), { topicById, TOPICS, TASKS } = await import('/src/course/course.ts');
  const R = Date; let clock = 0;
  window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } };
  const SC = [
    { name: 'ровно по плану, 4 ч, верно 80%', pace: 4, ok: .8, skip: () => false },
    { name: '4 ч, верно 65%, пропуск каждого 4-го дня', pace: 4, ok: .65, skip: d => d % 4 === 3 },
    { name: '2 ч в день, верно 75%', pace: 2, ok: .75, skip: () => false },
    { name: '4 ч, выпал на 10 дней после первых пяти', pace: 4, ok: .8, skip: d => d >= 5 && d < 15 },
    { name: '6 ч, верно 90%', pace: 6, ok: .9, skip: () => false },
  ];
  const bad = [], sc = SC[shard]; if (!sc) return JSON.stringify({ n: 0, total: 0, bad, info: [] });
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  clock = new R('2026-12-24T10:00:00').getTime(); const d0 = clock;
  S.setPlan({ start: S.dayKey(), deadline: P.addDays(S.dayKey(), 30), pace: sc.pace });
  const f0 = P.forecast(S.getProgress()); const log = []; let doneDay = null, idle = 0, maxWait = 0, revTotal = 0, stuck = 0;
  for (let d = 0; d < 31; d++) {
    clock = d0 + d * 86400000; if (sc.skip(d)) { log.push('-'); continue; }
    P.planDay(); const end = clock + sc.pace * 3600000; let rev = 0, neu = 0, sprints = 0, prev = '', extra = 0;
    for (let guard = 0; clock < end && guard < 400; guard++) {
      const n = P.nextStep(S.getProgress());
      if (!n) { if (P.units(S.getProgress()).some(u => !u.done) && extra < 3) { P.takeMore(); extra++; continue; } break; }
      const t0 = clock;
      if (n.kind === 'review') {
        const r = P.review(S.getProgress()); maxWait = Math.max(maxWait, r.waiting); sprints++;
        if (r.minutes > 10) bad.push('длинный заход ' + r.minutes);
        for (const it of r.items) { clock += it.minutes * 60000; const ok = rnd() < sc.ok; S.answer(it.id, ok); if (!ok) S.answer(it.id, true); }
        S.finishSprint(); rev += (clock - t0) / 60000;
      } else if (n.kind === 'topic') {
        const [, , tid, key] = n.href.split('/'), t = topicById(tid); clock += n.minutes * 60000 * 1.25; // запас на раскачку
        if (key === 'quiz') { let right = 0; for (const q of t.quiz) { const ok = rnd() < Math.max(sc.ok, .75); right += ok; S.answer(q.id, ok); } S.saveTopicScore(tid, Math.round(right / t.quiz.length * 100)); }
        else if (/^\d+$/.test(key)) S.passStep(tid, key);
        else if (key[0] === 'r') { const r = t.recall[+key.slice(1) - 1]; const ok = rnd() < sc.ok; S.answer(r.id, ok); if (ok || prev === n.href) S.passStep(tid, key); }
        else S.solve(tid + '-' + key, rnd() < sc.ok);
        neu += (clock - t0) / 60000;
      } else if (n.kind === 'stage') { clock += n.minutes * 60000; S.solve(n.href.split('/').at(-1)); neu += n.minutes; }
      else { clock += 3600000; S.saveExam({ at: clock, right: 24, total: 30, tasks: 1, tasksTotal: 2, byTopic: {} }); neu += 60; }
      stuck = prev === n.href ? stuck + 1 : 0; if (stuck > 24) { bad.push(sc.name + ' застрял на ' + n.href); break; }
      prev = n.href;
    }
    log.push(`${Math.round(neu)}+${Math.round(rev)}/${sprints}`); revTotal += rev;
    const f = P.forecast(S.getProgress()); if (f.done && !doneDay) doneDay = d + 1;
  }
  const p = S.getProgress(), st = TOPICS.map(t => P.topicState(p, t)), f = P.forecast(p);
  return JSON.stringify({ n: 1, total: 5, bad, info: [`${sc.name}\n  всего ${f0.total} ч, прогноз сразу: до ${f0.finish}, запас ${f0.spare} дн, нужно ${f0.paceNeeded} ч/день\n  новое закончено на день ${doneDay ?? 'НЕ УСПЕЛ, осталось ' + f.left.toFixed(1) + ' ч, прогноз говорит нужно ' + f.paceNeeded + ' ч, успеет: ' + f.possible}, повторение всего ${Math.round(revTotal / 60)} ч, макс. хвост ${maxWait}\n  закреплено ${st.reduce((a, s) => a + s.fixed, 0)} из ${st.reduce((a, s) => a + s.toFix, 0)}, тем целиком ${st.filter(s => s.solid).length}\n  минут нового+повторения/заходов: ${log.join(' ')}`] });
};
s = s.slice(0, s.indexOf('const body = async')) + `const body = ${body};\n` + s.slice(s.indexOf('async function win')).replace('9500 + k * 7', '9700 + k * 7');
const gen = new URL('./sim.gen.mjs', import.meta.url);
writeFileSync(gen, s);
process.env.INFO = '1'; process.argv.splice(2, 9, 'x', '5');
process.on('exit', () => rmSync(gen, { force: true }));
await import(gen.href);
