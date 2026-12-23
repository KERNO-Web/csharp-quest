import type { ReactNode } from 'react';

const KW = new Set('abstract as base break case catch class const continue default delegate do else enum event explicit false finally for foreach goto if implicit in interface internal is lock namespace new null out override params private protected public readonly record ref return sealed static struct switch this throw true try typeof using var virtual void when where while yield get set init int string bool double float char long object decimal byte short uint'.split(' '));
const TY = new Set('Console List Dictionary Array String Math Exception Random Func Action Program'.split(' '));

/** раскраска для кода, который нельзя править: вопросы, шпаргалка, решение */
export function paint(code: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\/\/.*|\/\*[\s\S]*?\*\/)|(\$?@?"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?)|(\b\d+(?:\.\d+)?[mfdL]?\b)|([\p{L}_][\p{L}\p{N}_]*)|(\s+|.)/gu;
  let i = 0;
  for (const m of code.matchAll(re)) {
    const [t, com, str, n, id] = m;
    const cls = com ? 'c-com' : str ? 'c-str' : n ? 'c-num' : id && KW.has(id) ? 'c-key' : id && TY.has(id) ? 'c-type' : '';
    out.push(cls ? <span key={i++} className={cls} data-w={cls === 'c-key' || cls === 'c-type' ? t : undefined}>{t}</span> : t);
  }
  return out;
}

export function CodeView({ code }: { code: string }) {
  return (
    <pre className="code-view">
      {code.split('\n').map((l, i) => {
        const n = /^ */.exec(l)![0].length;
        return <code key={i} style={{ paddingLeft: `calc(var(--sp) * ${n}ch + 2ch)`, textIndent: `calc(var(--sp) * -${n}ch - 2ch)` }}>{n > 0 && <span className="ind">{l.slice(0, n)}</span>}{l ? paint(l.slice(n)) : '\u00a0'}</code>;
      })}
    </pre>
  );
}
