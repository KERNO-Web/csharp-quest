// какое слово, знак или команда встречается в коде раньше, чем объяснено в тексте
// node tools/order.mjs
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const src = new URL('../web/src/course/', import.meta.url), tmp = mkdtempSync(join(tmpdir(), 'csq-order-'));
for (const f of readdirSync(src).filter(f => /^(t\d\d|types)\.ts$/.test(f))) writeFileSync(join(tmp, f), readFileSync(new URL(f, src), 'utf8').replace("'./types'", "'./types.ts'"));
const ORDER = ['t01','t02','t06','t07','t08','t04','t05','t03','t09','t10','t11','t12','t13','t14','t15','t16','t17','t18','t19','t20','t21'];
const T = {}; for (const id of ORDER) T[id] = (await import(pathToFileURL(join(tmp, id + '.ts')).href))[id];
const strip = c => c.replace(/\/\/.*$/gm, '').replace(/"(?:[^"\\]|\\.)*"/g, m => m.includes('{') ? '"" ' + [...m.matchAll(/\{([^{}]*)\}/g)].map(x => x[1].replace(/:.*$/, '')).join(' ') : '""').replace(/'(?:[^'\\]|\\.)'/g, "''");
const toks = c => { const s = strip(c), out = new Set(); const names = new Set([...s.matchAll(/\b(?:class|struct|interface|enum)\s+(\w+)/g)].map(m => m[1]));
  for (const m of s.matchAll(/\b(using|namespace|class|struct|interface|enum|static|void|public|private|protected|internal|const|readonly|var|if|else|switch|case|default|for|foreach|while|do|break|continue|goto|return|new|null|ref|out|in|this|base|abstract|virtual|override|sealed|is|as|try|catch|finally|throw|int|double|float|decimal|bool|char|string|object|long|byte|short|get|set|params|checked|when|record|string\[\]|int\[\])\b/g)) out.add(m[1]);
  for (const m of s.matchAll(/\b(Console|Math|Convert|Array|HashCode|Char|char|int|string|object|Enum)\.(\w+)/g)) out.add(m[1] + '.' + m[2]);
  for (const m of s.matchAll(/\.(Length|Count|Add|Remove\w*|Contains\w*|Sort|Substring|Split|Trim|ToUpper|ToLower|ToString|Replace|IndexOf|Join|Clear|Insert|TryGetValue|Keys|Values|CompareTo|Equals|GetType|Append|Clone|Message|Enqueue|Push|Pop|Dequeue|Any|Sum|Where|Select|Reverse)\b/g)) out.add('.' + m[1]);
  for (const m of s.matchAll(/\b(List|Dictionary|Stack|Queue|StringBuilder|ArrayList|Exception|\w+Exception)\b/g)) out.add(m[1]);
  for (const [re, n] of [[/=>/, '=>'], [/\?\?/, '??'], [/\?\s*[^.?\]\s][^:;]*:/, '?:'], [/\?\./, '?.'], [/&&/, '&&'], [/\|\|/, '||'], [/%/, '%'], [/\+\+/, '++'], [/\+=/, '+='], [/\$"/, '$"'], [/\[\^|\.\./, '..'], [/!\w/, '!x'], [/\[\s*\]|\[\d+\]/, '[]']]) if (re.test(n === '$"' ? c : s)) out.add(n);
  return out; };
const known = new Set(), learn = t => { const p = t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<\/?(code|b|i)>/g, ' ').replace(/<br>/g, ' '); for (const w of p.matchAll(/[A-Za-z_]+(?:\.[A-Za-z]+)?/g)) { known.add(w[0]); w[0].split('.').forEach((x, i) => { known.add(x); if (i) known.add('.' + x); known.add('.' + x); }); } for (const z of ['=>', '??', '?.', '&&', '||', '%', '++', '+=', '$', '..', '[']) if (p.includes(z)) known.add(z === '$' ? '$"' : z === '[' ? '[]' : z); if (/\? /.test(p) || /\?.*:/.test(p)) known.add('?:'); if (/!/.test(p)) known.add('!x'); };
const said = new Set();
const use = (id, c) => { for (const k of toks(c)) if (!known.has(k) && !said.has(k + id)) { said.add(k + id); console.log(id.padEnd(9), k); known.add(k); } };
for (const id of ORDER) { const t = T[id];
  for (const k of t.flow.split(' ')) {
    if (/^\d/.test(k)) { const s = t.core[k - 1]; learn(s.h + ' ' + s.t + ' ' + (s.walk ?? []).map(w => w.join(' ')).join(' ')); for (const [w] of s.walk ?? []) if (!s.code.includes(w)) console.log(`${id} ${k}  в коде нет куска для разбора: ${w}`); s.code && use(`${id} ${k}`, s.code); }
    else if (k[0] === 'r' && k.length > 1) { const r = t.recall[k.slice(1) - 1]; r.code && use(`${id} ${k}`, r.code); }
    else { const x = t.tasks.find(x => x.id === `${id}-${k}`); learn(x.task + ' ' + x.hint); use(`${id} ${k}`, x.start + '\n' + (x.harness ?? '')); use(`${id} ${k} реш`, x.solution); } }
  for (const m of t.minor) learn(m.h + ' ' + m.t);
  for (const q of t.quiz) q.code && use(q.id, q.code);
}
rmSync(tmp, { recursive: true, force: true });
