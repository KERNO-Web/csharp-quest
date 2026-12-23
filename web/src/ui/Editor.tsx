import { useEffect, useRef } from 'react';
import { EditorView, ViewPlugin, keymap, lineNumbers, Decoration, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { Compartment, EditorState, RangeSetBuilder, StateEffect, StateField } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab, insertNewlineAndIndent } from '@codemirror/commands';
import { StreamLanguage, HighlightStyle, syntaxHighlighting, indentOnInput, bracketMatching, indentUnit } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { tags as t } from '@lezer/highlight';

// цвета те же, что в светлой теме Visual Studio, чуть темнее ради контраста
const style = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.bool, t.null, t.atom], color: 'var(--blue)' },
  { tag: [t.typeName, t.className, t.standard(t.variableName)], color: 'var(--teal)' },
  { tag: [t.string, t.character, t.special(t.string)], color: 'var(--red)' },
  { tag: t.number, color: 'var(--num)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--green)' },
]);

const setErr = StateEffect.define<number[]>();
const errField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = tr.docChanged ? Decoration.none : deco;
    for (const e of tr.effects) if (e.is(setErr)) {
      deco = Decoration.set(e.value
        .filter(n => n >= 1 && n <= tr.state.doc.lines)
        .map(n => Decoration.line({ class: 'cm-errline' }).range(tr.state.doc.line(n).from)), true);
    }
    return deco;
  },
  provide: f => EditorView.decorations.from(f),
});

// длинная строка переносится с отступом, а не уезжает за край; на телефоне отступы вдвое уже (--sp)
const lead = Decoration.mark({ class: 'ind' });
function hang(v: EditorView) {
  const b = new RangeSetBuilder<Decoration>();
  for (const { from, to } of v.visibleRanges) for (let pos = from; pos <= to;) {
    const l = v.state.doc.lineAt(pos), n = /^ */.exec(l.text)![0].length;
    b.add(l.from, l.from, Decoration.line({ attributes: { style: `text-indent:calc(var(--sp) * -${n}ch - 2ch);padding-left:calc(var(--sp) * ${n}ch + 2ch + 10px)` } }));
    if (n) b.add(l.from, l.from + n, lead);
    pos = l.to + 1;
  }
  return b.finish();
}
const wrapIndent = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(v: EditorView) { this.decorations = hang(v); }
  update(u: ViewUpdate) { if (u.docChanged || u.viewportChanged) this.decorations = hang(u.view); }
}, { decorations: v => v.decorations });

const KEYS = [';', '{', '(', '"', '=', '$', '.', '<', '>', '[', '+', '-', '*', '/', '%', '!', '&', '|', ',', ':', "'", ')', '}', ']'];
const PAIRS: Record<string, string> = { '(': ')', '[': ']', '"': '"' };

type Props = { value: string; onChange: (v: string) => void; errorLines?: number[]; onRun?: () => void; label?: string; tall?: boolean; locked?: boolean };

export function Editor({ value, onChange, errorLines = [], onRun, label = 'Редактор кода', tall = false, locked = false }: Props) {
  const lock = useRef(new Compartment());
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const live = useRef({ onChange, onRun });
  useEffect(() => { live.current = { onChange, onRun }; });

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(), history(), indentOnInput(), bracketMatching(), EditorView.lineWrapping, wrapIndent,
          indentUnit.of('    '), lock.current.of(EditorView.editable.of(!locked)),
          StreamLanguage.define(csharp), syntaxHighlighting(style), errField,
          keymap.of([{ key: 'Mod-Enter', run: () => { live.current.onRun?.(); return true; } }, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          EditorView.updateListener.of(u => { if (u.docChanged) live.current.onChange(u.state.doc.toString()); }),
          EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': label }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // редактор создаётся один раз, дальше значение приходит эффектом ниже
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // замена снаружи: вернуть начальный код, вставить решение
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  const errKey = errorLines.join(',');
  useEffect(() => { view.current?.dispatch({ effects: setErr.of(errKey ? errKey.split(',').map(Number) : []) }); }, [errKey]);

  useEffect(() => { view.current?.dispatch({ effects: lock.current.reconfigure(EditorView.editable.of(!locked)) }); }, [locked]);

  const insert = (k: string) => {
    const v = view.current; if (!v) return;
    const sel = v.state.selection.main, close = PAIRS[k];
    if (k === '{') {
      v.dispatch({ changes: { from: sel.from, to: sel.to, insert: '{' }, selection: { anchor: sel.from + 1 } });
      insertNewlineAndIndent(v);
    } else {
      v.dispatch({ changes: { from: sel.from, to: sel.to, insert: k + (close ?? '') }, selection: { anchor: sel.from + k.length } });
    }
    v.focus();
  };

  return (
    <div className={'editor' + (tall ? ' editor-tall' : '')}>
      <div className="cm-host" ref={host} />
      {!locked && <div className="keys" role="group" aria-label="Символы">
        <button type="button" onPointerDown={e => e.preventDefault()} onClick={() => insert('    ')}>Отступ</button>
        {KEYS.map(k => <button type="button" key={k} onPointerDown={e => e.preventDefault()} onClick={() => insert(k)}>{k}</button>)}
      </div>}
    </div>
  );
}
