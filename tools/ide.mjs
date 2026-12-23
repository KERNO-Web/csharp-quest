// Показ по шагам и подсказки редактора: каждый пример, решение и вопрос по шагам печатает то же, что и обычный запуск; подсказки отвечают как надо.
// Нужен dev-сервер. node tools/ide.mjs [число окон]
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
let s = readFileSync(new URL('./verify.mjs', import.meta.url), 'utf8');
const body = async (shard, N) => {
  const R = await import('/src/runner/runner.ts'), { TOPICS, STAGES } = await import('/src/course/course.ts');
  const { runCSharp, traceCSharp, checkCode, completeCode, hoverCode, signCode } = R;
  const bad = [], info = [], jobs = [];
  const add = (id, src, stdin = '') => jobs.push([id, async () => {
    if (/NextDouble|new Random|Random\.Shared|DateTime|Guid|GetHashCode\(\)\)/.test(src[0])) return;
    const a = await runCSharp(src, stdin), t0 = performance.now(), b = await traceCSharp(src, stdin), ms = performance.now() - t0;
    if (a.stage !== b.stage || a.output !== b.output || a.error?.type !== b.error?.type || a.error?.line !== b.error?.line) bad.push(`${id} по шагам иначе: ${a.stage} ${JSON.stringify(a.output.slice(0, 80))} -> ${b.stage} ${JSON.stringify(b.output.slice(0, 80))} ${b.diags.filter(d => d.severity === 'error').slice(0, 2).map(d => d.id + ' ' + d.msg + ' @ ' + (d.file ?? '').slice(0, 90)).join(' | ')} ${b.error?.type ?? ''} ${b.error?.message ?? ''} ${a.error?.line ?? ''}/${b.error?.line ?? ''}`);
    else if (a.stage === 'run' && !b.steps.length && id !== 't10-r1') bad.push(id + ' нет шагов'); // в t10-r1 одни объявления методов, выполнять нечего
    if (b.cut) info.push(`${id} обрезан на ${b.steps.length}`);
    if (ms > 1500) info.push(`${id} долго ${Math.round(ms)} мс`);
  }]);
  for (const t of TOPICS) {
    t.core.concat(t.minor).forEach((c, i) => c.code && add(`${t.id} ${i + 1}`, [c.code], '5\n7\n'));
    t.tasks.forEach(x => add(x.id, [x.solution, ...(x.harness ? [x.harness] : [])], x.stdin ?? ''));
    t.quiz.concat(t.recall).forEach(q => q.code && add(q.id, [q.code]));
  }
  STAGES.forEach(x => x.runs.forEach((r, i) => add(`${x.id} ${i}`, [x.solution], r.stdin.join('\n'))));
  const at = c => { const p = c.indexOf('|'); return [[c.slice(0, p) + c.slice(p + 1)], p]; };
  const has = (id, c, want, not = []) => jobs.push([id, async () => { const r = await completeCode(...at(c)), l = r?.items.map(i => i.l) ?? []; if (want.some(w => !l.includes(w)) || not.some(w => l.includes(w))) bad.push(`${id}: ${l.slice(0, 25).join(' ')} (${l.length})`); }]);
  has('точка у Console', 'Console.|', ['WriteLine', 'ReadLine', 'Write']); has('точка у строки', 'string s = "a";\ns.|', ['Length', 'ToUpper', 'Replace'], ['Join']);
  has('точка у списка', 'var l = new List<int>();\nl.|\n', ['Add', 'Count', 'Sum']); has('своё поле', 'var h = new Hero();\nh.|\nclass Hero { public int Hp; int secret; }', ['Hp'], ['secret']);
  has('имена рядом', 'int gold = 5;\ngo|', ['gold', 'Console']); has('после new', 'var h = new |;\nclass Hero { }\nabstract class A { }', ['Hero', 'List'], ['A', 'Console']);
  has('варианты enum', 'var w = W.|;\nenum W { Bow, Axe }', ['Bow', 'Axe']); has('имя новой переменной', 'int go|', [], ['Console', 'gold']); has('в строке молчит', 'Console.WriteLine("Con|");', [], ['Console']);
  has('в подстановке', 'int hp = 1;\nConsole.WriteLine($"{h|}");', ['hp']); has('this', 'class A { int hp; void F() { this.| } }', ['hp', 'F']);
  const fix = (c, id, w) => jobs.push(['опечатка ' + w, async () => { const r = await checkCode([c]), d = r?.diags.find(d => d.id === id); if (d?.fix !== w) bad.push(`опечатка ${c}: ${JSON.stringify(r?.diags.map(d => [d.id, d.fix]))}`); }]);
  fix('Console.WritLine("a");', 'CS0117', 'WriteLine'); fix('Consol.WriteLine("a");', 'CS0103', 'Console'); fix('int gold = 5;\nConsole.WriteLine(glod);', 'CS0103', 'gold'); fix('string s = "a";\nConsole.WriteLine(s.Lenght);', 'CS1061', 'Length');
  fix('sting s = "a";', 'CS0246', 'string'); fix('boll b = true;', 'CS0246', 'bool'); fix('var h = new Hero();\nh.hp = 1;\nclass Hero { public int Hp; }', 'CS1061', 'Hp');
  const hov = (c, w) => jobs.push(['описание ' + w, async () => { const r = await hoverCode(...at(c)); if (!r || !(r.k + ' ' + r.text).startsWith(w)) bad.push(`описание ${c}: ${JSON.stringify(r)}`); }]);
  hov('int gold = 5;\nConsole.WriteLine(go|ld);', 'local int gold'); hov('Console.Write|Line(5);', 'method void WriteLine('); hov('Con|sole.WriteLine(5);', 'class Console'); hov('v|ar x = 5.0;', 'var double'); hov('var h = new He|ro(5);\nclass Hero { public Hero(int hp) { } }', 'ctor Hero(int hp)');
  jobs.push(['скобки метода', async () => { const r = await signCode(...at('F(1, |);\nstatic int F(int a, string b) { return a; }')); if (r?.name !== 'F' || r.active !== 1 || r.items[0].ps[1] !== 'string b') bad.push('скобки метода ' + JSON.stringify(r)); }]);
  jobs.push(['ref виден снаружи', async () => { const r = await traceCSharp(['class P { static void F(ref int a) { a += 10; } static void Main() { int x = 5; F(ref x); } }']); const st = r.steps.filter(x => x.frames.length === 2).at(-1); if (st?.frames[0].vars[0].v !== '15') bad.push('ref ' + JSON.stringify(r.steps)); }]);
  jobs.push(['время', async () => { const c = STAGES.at(-1).solution; for (const [n, f] of [['проверка', () => checkCode([c])], ['проверка 2', () => checkCode([c + ' '])], ['дополнение', () => completeCode([c], c.indexOf('Console.') + 8)], ['описание', () => hoverCode([c], 40)], ['малая проверка', () => checkCode(['int a = 5;\nConsole.WriteLine(a);'])]]) { const t = performance.now(); await f(); info.push(n + ' ' + Math.round(performance.now() - t) + ' мс, строк ' + c.split('\n').length); } }]);
  let n = 0;
  for (let i = shard; i < jobs.length; i += N) { try { await jobs[i][1](); n++; } catch (e) { bad.push(jobs[i][0] + ' СБОЙ ' + e.message); } }
  return JSON.stringify({ n, total: jobs.length, bad, info });
};
s = s.slice(0, s.indexOf('const body = async')) + `const body = ${body};\n` + s.slice(s.indexOf('async function win'));
const gen = new URL('./ide.gen.mjs', import.meta.url); writeFileSync(gen, s.replace('9500 + k * 7', '9700 + k * 7'));
process.env.INFO = '1'; process.argv.splice(2, 9, 'x', process.argv[2] ?? '5'); process.on('exit', () => rmSync(gen, { force: true })); await import(gen.href);
