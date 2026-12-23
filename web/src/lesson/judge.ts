import type { Check, Stage, Task } from '../course/types';
import { runCSharp, type RunResult } from '../runner/runner';

export type Verdict = { pass: boolean; title: string; text: string };
export const norm = (s: string) => s.replace(/\r\n/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trim();
export const stripComments = (s: string) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
export const esc = (s: string) => s.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]!));

function source(code: string, c: Pick<Check, 'contains' | 'notContains'>): Verdict | null {
  const flat = (s: string) => s.replace(/\s+/g, ' ');
  const src = flat(stripComments(code));
  for (const s of c.contains ?? []) if (!src.includes(flat(s))) return { pass: false, title: 'Почти', text: `Вывод подходит, но в коде должно быть <code>${esc(s)}</code>` };
  for (const s of c.notContains ?? []) if (src.includes(flat(s))) return { pass: false, title: 'Почти', text: `По условию в коде не должно быть <code>${esc(s)}</code>` };
  return null;
}

/** null — программа не дошла до конца, показывать надо ошибку, а не вердикт */
export function judge(task: Pick<Task, 'check'>, code: string, r: RunResult): Verdict | null {
  if (r.stage !== 'run') return null;
  const out = norm(r.output), c = task.check;
  if (c.output !== undefined && out !== norm(c.output)) return { pass: false, title: 'Вывод не совпал', text: diff(norm(c.output), out) };
  if (c.match && !new RegExp(c.match, 's').test(out)) return { pass: false, title: 'Вывод не совпал', text: 'Сравни свой вывод с примером в условии: важен каждый пробел и знак' };
  return source(code, c) ?? { pass: true, title: 'Верно', text: '' };
}

/** первая строка, на которой вывод разошёлся с нужным */
function diff(want: string, got: string) {
  const w = want.split('\n'), g = got.split('\n');
  const i = w.findIndex((l, k) => l !== g[k]);
  if (i < 0) return `Лишняя строка в выводе: <code>${esc(g[w.length] ?? '')}</code>`;
  return `Строка ${i + 1}. Нужно: <code>${esc(w[i])}</code><br>У тебя: <code>${esc(g[i] ?? '') || 'пусто'}</code>`;
}

export const runTask = (t: Task, code: string) => runCSharp(t.harness ? [code, t.harness] : [code], t.stdin ?? '');

export type StageReport = { pass: boolean; result: RunResult; runs: { name: string; pass: boolean; missing?: string }[]; text?: string };
export async function runStage(s: Stage, code: string): Promise<StageReport> {
  const runs: StageReport['runs'] = [];
  let last!: RunResult;
  for (const run of s.runs) {
    last = await runCSharp([code], run.stdin.join('\n'));
    if (last.stage !== 'run') return { pass: false, result: last, runs: [...runs, { name: run.name, pass: false }] };
    const missing = run.expect.find(e => !new RegExp(e, 'is').test(last.output));
    runs.push({ name: run.name, pass: !missing, missing });
  }
  const src = runs.every(r => r.pass) ? source(code, s) : null; // о коде говорим, только когда вывод уже верный
  return { pass: runs.every(r => r.pass) && !src, result: last, runs, text: src?.text };
}
