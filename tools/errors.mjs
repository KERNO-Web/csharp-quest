// Что покажут наши объяснения на типичных ошибках новичка: node tools/errors.mjs
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { E } from './errs.mjs';
let s = readFileSync(new URL('./verify.mjs', import.meta.url), 'utf8');
s = s.slice(0, s.indexOf('const body = async')) + `const body = async (shard, N) => { const { runCSharp } = await import('/src/runner/runner.ts'); const { explain } = await import('/src/runner/errors.ts'); const E = ${JSON.stringify(E)}; const bad = []; for (let i = shard; i < E.length; i += N) { const r = await runCSharp([E[i]], ''); const d = r.diags.filter(x => x.severity === 'error').slice(0, 2); bad.push(E[i].replace(/\\n/g, ' ⏎ ') + '\\n   ' + (d.map(x => x.id + ' ' + (explain(x) || '!!! НЕТ ТЕКСТА: ' + x.msg)).join('\\n   ') || '!!! собралось ' + r.stage)); } return JSON.stringify({ n: 0, total: E.length, bad, info: [] }); };\n` + s.slice(s.indexOf('async function win')).replace('9500 + k * 7', '9600 + k * 7');
const gen = new URL('./errrun.gen.mjs', import.meta.url);
writeFileSync(gen, s);
process.argv.splice(2, 9, 'x', '5');
process.on('exit', () => rmSync(gen, { force: true }));
await import(gen.href);
