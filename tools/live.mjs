// Живая консоль: ожидание ввода внутри try/catch/finally, случайные числа, этап 6 целиком. node tools/live.mjs
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
let s = readFileSync(new URL('./verify.mjs', import.meta.url), 'utf8');
const body = async shard => {
  const { runLive } = await import('/src/runner/runner.ts'), { STAGES } = await import('/src/course/course.ts');
  const ask = `int n;\nwhile (true)\n{\n    try { Console.WriteLine("Число?"); n = int.Parse(Console.ReadLine()); break; }\n    catch (Exception) { Console.WriteLine("Не число"); }\n    finally { Console.WriteLine("f"); }\n}\nConsole.WriteLine(n * 2);`;
  const g6 = STAGES.at(-1).solution, rnd = 'var r = new Random();\nint a = r.Next(1000000);\nConsole.WriteLine(a);\nstring s = Console.ReadLine();\nConsole.WriteLine(Random.Shared.Next(100) >= 0);';
  const C = [
    ['ждёт в try', ask, [], r => r.waiting && r.output === 'Число?\n'],
    ['ошибка и снова ждёт', ask, ['абв'], r => r.waiting && r.output.endsWith('Не число\nf\nЧисло?\n')],
    ['дождался', ask, ['абв', '21'], r => !r.waiting && r.stage === 'run' && r.output.endsWith('f\n42\n')],
    ['этап 6 ждёт имя', g6, [], r => r.waiting && !/Итог/.test(r.output)],
    ['этап 6 в лавке', g6, ['Тор', 'щит'], r => r.waiting && !/Итог/.test(r.output) && /осталось 0/.test(r.output)],
    ['этап 6 до конца', g6, ['Тор', 'бой', '0'], r => !r.waiting && r.stage === 'run' && /Итог: побеждено 0/.test(r.output)],
    ['зависание без ввода', 'while (true) { }', [], r => r.stage === 'timeout' && !r.waiting],
  ];
  const bad = [], t = [];
  for (const [n, c, i, ok] of C) { const t0 = Date.now(), r = await runLive(c, i); t.push(n + ' ' + (Date.now() - t0) + ' мс'); if (!ok(r)) bad.push(n + ' -> ' + JSON.stringify({ ...r, diags: r.diags.slice(0, 2) })); }
  const a = await runLive(rnd, []), b = await runLive(rnd, ['x']); if (a.output.split('\n')[0] !== b.output.split('\n')[0]) bad.push('случайное число сменилось посреди игры');
  // то, что раннер сам остановить не может: свойство читает само себя; после такого сбоя компилятор обязан ожить
  const { runCSharp } = await import('/src/runner/runner.ts');
  const t1 = Date.now(), loop = await runCSharp(['Console.WriteLine(new A().Hp);\nclass A { public int Hp => Hp; }']), after = await runCSharp(['Console.WriteLine(5);']);
  t.push('рекурсия в свойстве ' + loop.stage + ' ' + (loop.error?.type ?? '') + ' ' + (Date.now() - t1) + ' мс');
  if (loop.stage !== 'timeout' || after.output !== '5\n') bad.push('после рекурсии в свойстве ' + JSON.stringify([loop, after]));
  return JSON.stringify({ n: C.length + 2, total: C.length + 2, bad, info: t });
};
s = s.slice(0, s.indexOf('const body = async')) + `const body = ${body};\n` + s.slice(s.indexOf('async function win'));
const gen = new URL('./live.gen.mjs', import.meta.url); writeFileSync(gen, s.replace('9500 + k * 7', '9950 + k * 7'));
process.env.INFO = '1'; process.argv.splice(2, 9, 'x', '1'); process.on('exit', () => rmSync(gen, { force: true })); await import(gen.href);
