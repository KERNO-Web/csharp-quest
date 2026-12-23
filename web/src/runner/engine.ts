// Загрузка .NET и вызов раннера. Работает и в отдельном потоке, и на странице.
const REFS = ['System.Runtime', 'System.Console', 'System.Collections', 'System.Collections.NonGeneric', 'System.Linq', 'System.Memory', 'System.Text.RegularExpressions', 'System.Runtime.Extensions', 'netstandard'];

// hidden from Vite's dev rewriter, which breaks imports of files in /public
const nativeImport = new Function('u', 'return import(u)') as (u: string) => Promise<any>;

/** первый вызов новой части Roslyn может упасть на ленивой инициализации («monitors»), второй проходит */
export function call(exp: any, name: string, ...args: unknown[]): any {
  let raw: string;
  try { raw = exp.Runner[name](...args); }
  catch (e: any) { if (!String(e?.message).includes('monitors')) throw e; raw = exp.Runner[name](...args); }
  return JSON.parse(raw);
}

export async function boot(base: string) {
  const { dotnet } = await nativeImport(base + 'runner/_framework/dotnet.js');
  const rt = await dotnet.create();
  const exp = await rt.getAssemblyExports(rt.getConfig().mainAssemblyName);
  const bufs = await Promise.all(REFS.map(r => fetch(base + 'runner/refs/' + r + '.dll').then(x => { if (!x.ok) throw new Error(r + ' ' + x.status); return x.arrayBuffer(); })));
  for (const b of bufs) exp.Runner.AddReference(new Uint8Array(b));
  // Roslyn's first compile of a full program trips a lazy init that needs threads; warm it up twice.
  const warm = 'using System;\nnamespace W { class P { static int F(ref int a, out int b) { b = a; return a; } static void Main() { int x = 1; string s = $"{x}"; var l = new List<int> { x }; foreach (var i in l) { if (i > 0) continue; } try { F(ref x, out var y); } catch (Exception) { } Console.WriteLine(s + l.Sum()); } } }';
  for (let i = 0; i < 2; i++) { try { exp.Runner.Run([warm], ''); } catch { /* expected once */ } }
  return exp;
}
