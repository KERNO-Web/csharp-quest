// Настоящий компилятор C# (Roslyn на .NET WebAssembly) в отдельном потоке: страница не замирает, пока он думает.
// Циклы и рекурсия ограничены внутри раннера; если он всё-таки завис или упал, поток запускается заново.
export type Diag = { s: number; e: number; fix?: string | null; id: string; severity: 'error' | 'warning'; file: string; line: number; col: number; endLine: number; endCol: number; msg: string; args: string[] };
export type RunResult = {
  ok: boolean;
  stage: 'compile' | 'run' | 'runtime' | 'timeout' | 'fatal';
  output: string;
  diags: Diag[];
  error?: { type: string; message: string; line: number } | null;
};
export type RunnerState = 'cold' | 'loading' | 'ready' | 'error';

const base = new URL(import.meta.env.BASE_URL, location.href).href;
let state: RunnerState = 'cold';
const listeners = new Set<(s: RunnerState) => void>();
function setState(s: RunnerState) { if (s !== state) { state = s; listeners.forEach(f => f(s)); } }
export function onRunnerState(f: (s: RunnerState) => void) { listeners.add(f); f(state); return () => { listeners.delete(f); }; }

type Host = { send: (name: string, args: unknown[]) => Promise<any>; stop: () => void };
let host: Host | null = null;

function workerHost(): Host {
  const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const wait = new Map<number, { ok: (v: any) => void; no: (e: Error) => void }>();
  let id = 0;
  const fail = (msg: string) => { for (const x of wait.values()) x.no(new Error(msg)); wait.clear(); };
  w.onmessage = e => {
    const x = wait.get(e.data.id);
    wait.delete(e.data.id);
    if (e.data.err === undefined) x?.ok(e.data.res); else x?.no(new Error(e.data.err));
  };
  w.onerror = e => fail(e.message || 'поток компилятора не запустился');
  return { send: (name, args) => new Promise((ok, no) => { wait.set(++id, { ok, no }); w.postMessage({ id, base, name, args }); }), stop: () => { w.terminate(); fail('остановлен'); } };
}
/** старый браузер без потоков: компилятор работает прямо на странице */
function pageHost(): Host {
  const exp = import('./engine').then(async m => ({ m, exp: await m.boot(base) }));
  return { send: async (name, args) => { const x = await exp; return name === 'warm' ? true : x.m.call(x.exp, name, ...args); }, stop: () => {} };
}

let warm: Promise<void> | null = null;
export function warmUp(): Promise<void> {
  if (!warm) {
    setState('loading');
    warm = (async () => {
      try { host = workerHost(); await host.send('warm', []); }
      catch { host?.stop(); host = pageHost(); await host.send('warm', []); }
      setState('ready');
    })();
    warm.catch(() => { warm = null; host = null; setState('error'); });
  }
  return warm;
}
function restart() { host?.stop(); host = null; warm = null; setState('cold'); void warmUp().catch(() => {}); }

const LIMIT = 20000; // внутри раннера предел 4 секунды, сюда попадает только то, что он сам остановить не смог
async function launch(name: 'Run' | 'Trace', sources: string[], stdin: string): Promise<any> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await warmUp();
    const hang = new Promise<null>(r => { timer = setTimeout(() => r(null), LIMIT); });
    const r = await Promise.race([host!.send(name, [sources, stdin]), hang]);
    if (!r) { restart(); return { ok: false, stage: 'timeout', output: '', diags: [], error: { type: 'Hang', message: '', line: 0 } }; }
    return { ...r, output: r.output ?? '', diags: r.diags ?? [] };
  } catch (e: any) {
    const message = String(e?.message ?? e);
    // бесконечные вызовы, которые съели весь стек, роняют сам раннер: дальше он не ответит
    if (state === 'ready') { restart(); if (/call stack|memory access|unreachable|exit|abort/i.test(message)) return { ok: false, stage: 'timeout', output: '', diags: [], error: { type: 'StackOverflowException', message: '', line: 0 } }; }
    return { ok: false, stage: 'fatal', output: '', diags: [], error: { type: 'Runner', message, line: 0 } };
  } finally { clearTimeout(timer); }
}
export const runCSharp = (sources: string[], stdin = ''): Promise<RunResult> => launch('Run', sources, stdin);

// ---------- показ по шагам ----------
/** значение: v — текст, r — номер объекта в куче (0, если это не ссылка), items — поля структуры */
export type TVal = { n: string; t?: string | null; v?: string | null; r: number; items?: TVal[] | null };
export type THeap = { id: number; t: string; k: 'obj' | 'list' | 'grid' | 'dict' | 'box' | 'sys' | null; items: TVal[] };
export type TStep = { k: string; s: number; e: number; line: number; o: number; x?: string | null; val?: TVal | null; frames: { n: string; vars: TVal[] }[]; heap: THeap[]; stat: TVal[] };
export type TraceResult = RunResult & { steps: TStep[]; cut: boolean };
export const traceCSharp = async (sources: string[], stdin = ''): Promise<TraceResult> => { const r = await launch('Trace', sources, stdin); return { ...r, steps: r.steps ?? [], cut: !!r.cut }; };

// ---------- подсказки редактора ----------
export type Check = { diags: Diag[]; marks: { s: number; e: number; k: 't' | 'm' | 'v' }[] };
export type Item = { l: string; k: string; d: string; o: string; r: number; n: number };
export type Hover = { s: number; e: number; k: string; text: string; name: string; owner: string | null; type: string | null; mine: boolean };
export type Sign = { name: string; owner: string; active: number; items: { ret: string; ps: string[] }[] };
/** спросить компилятор; null, если он ещё не загружен или не смог ответить */
async function ask<T>(name: string, ...args: unknown[]): Promise<T | null> {
  try { await warmUp(); return await host!.send(name, args); } catch { return null; }
}
export const checkCode = (sources: string[]) => ask<Check>('Check', sources);
export const completeCode = (sources: string[], pos: number) => ask<{ from: number; dot: boolean; items: Item[] }>('Complete', sources, pos);
export const hoverCode = (sources: string[], pos: number) => ask<Hover>('Hover', sources, pos);
export const signCode = (sources: string[], pos: number) => ask<Sign>('Sign', sources, pos);

// Живая консоль: программа выполняется с начала на уже введённых строках; дошла до ReadLine без ввода — ждём игрока.
// Введённое игроком помечено в выводе символами \u0001…\u0002, место ожидания — \u0003. После него вывод глушится,
// а счётчик защиты от зависаний выкручивается до упора: иначе catch и finally в коде ученика продолжили бы работу без ввода.
export type LiveResult = RunResult & { waiting: boolean };
let seed = 1;
export async function runLive(code: string, inputs: string[]): Promise<LiveResult> {
  if (!inputs.length) seed = 1 + Math.floor(Math.random() * 1e6); // в пределах одной игры случайные числа не меняются
  const lit = (s: string) => '"' + [...s].map(c => /[\p{L}\p{N} ]/u.test(c) ? c : [...Array(c.length)].map((_, i) => '\\u' + c.charCodeAt(i).toString(16).padStart(4, '0')).join('')).join('') + '"';
  const io = `sealed class __NeedInput : System.Exception { } static class __In { public static System.Random Rnd = new System.Random(${seed}); static string[] L = new string[] { ${inputs.map(lit).join(', ')} }; static int i; public static string ReadLine() { if (i >= L.Length) { System.Console.Write("\\u0003"); System.Console.SetOut(System.IO.TextWriter.Null); typeof(__Guard).GetField("n", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static).SetValue(null, 30000001L); throw new __NeedInput(); } System.Console.WriteLine("\\u0001" + L[i] + "\\u0002"); return L[i++]; } }`;
  const src = code.replaceAll('Console.ReadLine(', '__In.ReadLine(').replace(/\bnew Random\(\s*\)/g, `new Random(${seed})`).replace(/\bRandom\.Shared\b/g, '__In.Rnd');
  const r = await runCSharp([src, io]);
  const at = r.output.indexOf('\u0003');
  if (at < 0) return { ...r, waiting: false };
  return { ...r, ok: false, stage: 'runtime', output: r.output.slice(0, at), error: { type: '__NeedInput', message: '', line: 0 }, waiting: true };
}
