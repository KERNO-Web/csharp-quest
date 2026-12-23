// Умный редактор: ошибки на лету, исправления в один клик, подсказки команд, описание под курсором, параметры метода.
// Отвечает настоящий компилятор (runner), поэтому подсказки знают и твои классы с переменными.
import { EditorView, hoverTooltip, showTooltip, ViewPlugin, keymap, Decoration, type DecorationSet, type Tooltip, type ViewUpdate } from '@codemirror/view';
import { EditorSelection, StateEffect, StateField, type EditorState, type Extension } from '@codemirror/state';
import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completionStatus, pickedCompletion, startCompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { setDiagnostics, type Action, type Diagnostic } from '@codemirror/lint';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { copyLineDown, toggleComment } from '@codemirror/commands';
import { indentService } from '@codemirror/language';
import { checkCode, completeCode, hoverCode, signCode, type Diag, type Item, type Sign } from '../runner/runner';
import { explain } from '../runner/errors';
import { doc, KIND, WORDS } from '../runner/docs';
import { rich } from './text';

// ---------- мелочи ----------
const el = (tag: string, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
const code = (s: string) => `<code>${esc(s)}</code>`;

// ---------- ошибки ----------
/** проблема в коде: что не так и чем исправить в один клик */
export type Problem = { from: number; to: number; line: number; bad: boolean; faint: boolean; html: string; fix?: { name: string; from: number; to: number; insert: string } };

const TWINS: Record<string, string> = { а: 'a', е: 'e', о: 'o', с: 'c', р: 'p', х: 'x', у: 'y', к: 'k', і: 'i', А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y' };
/** русские буквы, которые выглядят как английские: компилятор считает их другим именем, а глазами не отличить */
function twins(src: string): Problem[] {
  const out: Problem[] = [];
  const re = /\/\/.*|\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|[\p{L}_][\p{L}\p{N}_]*/gu;
  for (const m of src.matchAll(re)) {
    const w = m[0];
    if (!/^[\p{L}_]/u.test(w) || !/[а-яёі]/i.test(w)) continue;
    const lat = [...w].map(c => TWINS[c] ?? c).join('');
    if (/[а-яёі]/i.test(lat) || (!/[a-z]/i.test(w) && w.length > 2)) continue;
    const letter = [...w].find(c => TWINS[c])!;
    out.push({ from: m.index, to: m.index + w.length, line: 0, bad: true, faint: false, html: `В имени ${code(w)} русская буква «${letter}». Выглядит как английская, но для компилятора это другое имя`, fix: { name: 'Заменить на английскую', from: m.index, to: m.index + w.length, insert: lat } });
  }
  return out;
}

const FAINT: Record<string, (a: string[]) => string> = {
  CS0168: a => `Переменная ${code(a[0] ?? '')} создана, но пока нигде не нужна`,
  CS0219: a => `В переменную ${code(a[0] ?? '')} записали значение, но пока его никто не читает`,
  CS0162: () => 'Сюда программа никогда не дойдёт',
};
const WARN: Record<string, (a: string[]) => string> = {
  CS0642: () => 'После условия стоит точка с запятой, поэтому оно ни на что не влияет. Убери её',
  CS0665: () => 'Здесь одно <b>=</b>, это запись, а не сравнение. Сравнить — <b>==</b>',
  CS1717: () => 'Переменную записывают саму в себя, ничего не изменится. Для поля нужно <b>this.</b> слева',
  CS0108: a => `У родителя уже есть ${code(a[1] ?? '')}, этот его прячет. Хотел переделать — нужны <b>virtual</b> у родителя и <b>override</b> здесь`,
  CS0114: a => `У родителя уже есть ${code(a[1] ?? '')}. Чтобы переделать его, напиши <b>override</b>`,
  CS0659: () => 'Переделал <b>Equals</b> — переделай и <b>GetHashCode</b>',
};
const PUT: Record<string, [string, string]> = { CS1002: ['Поставить ;', ';'], CS1513: ['Закрыть }', '}'], CS1514: ['Поставить {', '{'], CS1026: ['Закрыть )', ')'] };

function toProblem(d: Diag, src: string): Problem | null {
  const base = { from: Math.min(d.s, src.length), to: Math.min(Math.max(d.e, d.s), src.length), line: d.line };
  if (d.id === 'CS5001') return null;
  if (d.severity === 'warning') {
    const f = FAINT[d.id], w = WARN[d.id];
    return f ? { ...base, bad: false, faint: true, html: f(d.args) } : w ? { ...base, bad: false, faint: false, html: w(d.args) } : null;
  }
  const p: Problem = { ...base, bad: true, faint: false, html: explain(d) || `Компилятор не понял это место: ${esc(d.msg)}` };
  const semi = d.id === 'CS1003' && d.args[0] === ',';
  if (d.fix) {
    const word = /^\w+/.exec(src.slice(d.s, d.e))?.[0] ?? '';
    if (word) p.fix = { name: `Заменить на ${d.fix}`, from: d.s, to: d.s + word.length, insert: d.fix };
  } else if (PUT[d.id] || semi) {
    // «поставить» — сразу после последнего знака перед местом ошибки
    const [name, insert] = semi ? PUT.CS1002 : PUT[d.id];
    const at = d.id === 'CS1513' ? src.trimEnd().length : src.slice(0, d.s).trimEnd().length;
    const close = d.id === 'CS1513' && src.slice(at).trim() === '' ? '\n' + ' '.repeat(outer(src)) + '}' : insert;
    if (d.id !== 'CS1513' || at === src.trimEnd().length) p.fix = { name, from: at, to: at, insert: close };
  }
  return p;
}
/** отступ последней незакрытой скобки */
function outer(src: string) {
  const open: number[] = [];
  src.split('\n').forEach(l => { const pad = /^ */.exec(l)![0].length; for (const c of l.replace(/"(?:[^"\\]|\\.)*"|\/\/.*/g, '')) { if (c === '{') open.push(pad); else if (c === '}') open.pop(); } });
  return open.at(-1) ?? 0;
}

export function apply(v: EditorView, f: NonNullable<Problem['fix']>) {
  v.dispatch({ changes: { from: f.from, to: f.to, insert: f.insert }, selection: { anchor: f.from + f.insert.length }, scrollIntoView: true });
  v.focus();
}

/** Забытая «;» ломает разбор следующей строки, и подсказывать становится нечего. Для подсказок считаем, что она стоит:
    перенос строки меняется на «;», поэтому места в коде не съезжают */
const heal = (src: string) => src.replace(/^(?!\s*(?:if|else|for|foreach|while|do|switch|case|default|using|catch|try|class|struct|enum|interface|namespace|public|private|protected|internal|static|\/\/)\b)(.*[\p{L}\p{N}_"')\]])[ \t]*\n(?=[ \t]*[\p{L}_])/gmu, m => m.slice(0, -1) + ';');

// ---------- раскраска по смыслу ----------
const setMarks = StateEffect.define<DecorationSet>();
const MARK = { t: Decoration.mark({ class: 'sem-t' }), m: Decoration.mark({ class: 'sem-m' }), v: Decoration.mark({ class: 'sem-v' }) };
const marksField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(d, tr) { d = d.map(tr.changes); for (const e of tr.effects) if (e.is(setMarks)) d = e.value; return d; },
  provide: f => EditorView.decorations.from(f),
});

/** проверка через полсекунды после последней правки; ответ на устаревший текст выбрасывается */
function checker(extra: () => string[], onProblems: (p: Problem[]) => void): Extension {
  return ViewPlugin.fromClass(class {
    timer = 0; busy = false; dead = false; view: EditorView;
    constructor(view: EditorView) { this.view = view; this.plan(60); }
    update(u: ViewUpdate) { if (u.docChanged) this.plan(450); }
    destroy() { this.dead = true; clearTimeout(this.timer); }
    plan(ms: number) { clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.check(), ms); }
    async check() {
      if (this.busy) { this.plan(150); return; }
      const src = this.view.state.doc.toString();
      if (!src.trim()) { onProblems([]); this.view.dispatch(setDiagnostics(this.view.state, []), { effects: setMarks.of(Decoration.none) }); return; }
      this.busy = true;
      const r = await checkCode([src, ...extra()]);
      this.busy = false;
      if (this.dead || !r) return;
      if (this.view.state.doc.toString() !== src) { this.plan(150); return; }
      const lines = this.view.state.doc;
      const odd = twins(src);
      const list = [...odd, ...r.diags.filter(d => d.file === 'main.cs' || !d.file).map(d => toProblem(d, src)).filter(p => p !== null).filter(p => !odd.some(o => o.from === p.from))]
        .map(p => ({ ...p, line: lines.lineAt(p.from).number }));
      const diags: Diagnostic[] = list.map(p => {
        // место без ширины не подчеркнуть: берём знак перед ним
        const from = p.from === p.to ? Math.max(lines.lineAt(p.from).from, p.from - 1) : p.from, to = Math.max(p.to, Math.min(from + 1, lines.length));
        const actions: Action[] = p.fix ? [{ name: p.fix.name, apply: v => apply(v, p.fix!) }] : [];
        return { from, to, severity: (p.bad ? 'error' : p.faint ? 'hint' : 'warning') as Diagnostic['severity'], message: p.html, renderMessage: () => el('span', '', rich(p.html)), actions, markClass: p.faint ? 'cm-faint' : undefined };
      }).sort((a, b) => a.from - b.from);
      this.view.dispatch(setDiagnostics(this.view.state, diags), { effects: setMarks.of(Decoration.set(r.marks.filter(m => m.e <= lines.length).map(m => MARK[m.k].range(m.s, m.e)), true)) });
      onProblems(list);
    }
  });
}

// ---------- подсказки команд ----------
const ICON: Record<string, string> = { local: 'variable', param: 'variable', const: 'constant', field: 'property', value: 'enum', prop: 'property', method: 'method', class: 'class', struct: 'class', interface: 'interface', enum: 'enum', namespace: 'namespace' };
// то же самое, что ключевые слова int, string и другие: новичка сбивает с толку
const DOUBLE = new Set('String Int16 Int32 Int64 UInt16 UInt32 UInt64 Boolean Double Single Decimal Char Object Byte SByte Void'.split(' '));
const KEYS = Object.keys(WORDS).filter(w => w !== 'value');
const AFTER_NEW = new Set(['int', 'string', 'double', 'bool', 'char']);

function info(title: string, text: string | undefined, kind = '') {
  const box = el('div', 'tip');
  box.append(el('p', 'tip-code', esc(title)));
  if (kind) box.append(el('p', 'tip-kind', esc(kind)));
  if (text) box.append(el('p', '', rich(text)));
  return box;
}
const about = (i: Item) => info(i.d, doc(i.o || null, i.l), (KIND[i.k] ?? '') + (i.n > 1 && i.k === 'method' ? `, есть ещё способы вызвать: ${i.n - 1}` : ''));

function insertCall(i: Item) {
  return (v: EditorView, c: Completion, from: number, to: number) => {
    const open = v.state.sliceDoc(to, to + 1) === '(', bare = /\(\)$/.test(i.d) && i.n === 1;
    const text = i.l + (open ? '' : '()');
    v.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + i.l.length + (open ? 1 : bare ? 2 : 1) }, annotations: pickedCompletion.of(c), userEvent: 'input.complete' });
  };
}

const source = (extra: () => string[]) => async (c: CompletionContext): Promise<CompletionResult | null> => {
  const word = c.matchBefore(/[\p{L}_][\p{L}\p{N}_]*/u), dotted = c.matchBefore(/\.\s*[\p{L}\p{N}_]*$/u);
  if (!c.explicit && !word && !dotted) return null;
  if (!c.explicit && /\d\.$/.test(c.state.sliceDoc(Math.max(0, c.pos - 2), c.pos))) return null; // дробное число, а не точка
  const src = c.state.doc.toString();
  const r = await completeCode([heal(src), ...extra()], c.pos);
  if (c.aborted || (r && !r.items.length)) return null;
  const from = r?.from ?? word?.from ?? c.pos, typed = c.state.sliceDoc(from, c.pos), dot = r?.dot ?? !!dotted;
  const isNew = /\bnew\s+$/.test(c.state.sliceDoc(Math.max(0, from - 12), from));
  // редкие имена из библиотеки показываем, только если ничего знакомого на эти буквы нет
  const near = (x: string) => x.toLowerCase().startsWith(typed.toLowerCase());
  const known = !dot && ((r?.items ?? []).some(i => i.r < 3 && near(i.l)) || KEYS.some(near));
  const options: Completion[] = (r?.items ?? []).filter(i => dot || (!DOUBLE.has(i.l) && !(known && i.r === 3))).map(i => ({
    label: i.l, type: ICON[i.k] ?? 'text', boost: i.l === 'WriteLine' ? 40 : [30, 24, 12, -30, -40][i.r], info: () => about(i),
    detail: i.k === 'method' ? '' : i.k === 'local' || i.k === 'param' || i.k === 'field' || i.k === 'prop' ? i.d.replace(/^(?:ref |out |in |params )?/, '').split(` ${i.l}`)[0] : '',
    apply: i.k === 'method' ? insertCall(i) : undefined,
  }));
  if (!dot) {
    for (const w of isNew ? AFTER_NEW : KEYS) options.push({ label: w, type: 'keyword', boost: 10, info: () => info(w, WORDS[w], 'слово языка') });
    if (!isNew) options.push({ label: 'cw', displayLabel: 'cw', detail: 'Console.WriteLine()', type: 'text', boost: -5, info: () => info('Console.WriteLine()', 'Быстрый набор: напиши cw и нажми Tab', 'сокращение'), apply: (v, comp, a, b) => v.dispatch({ changes: { from: a, to: b, insert: 'Console.WriteLine();' }, selection: { anchor: a + 18 }, annotations: pickedCompletion.of(comp), userEvent: 'input.complete' }) });
  }
  return { from, options, validFor: t => /^[\p{L}\p{N}_]*$/u.test(t) && (dot || t.length >= 3 === typed.length >= 3) };
};

// ---------- описание под курсором ----------
const wordAt = (s: EditorState, pos: number) => { const l = s.doc.lineAt(pos); for (const m of l.text.matchAll(/[\p{L}_][\p{L}\p{N}_]*/gu)) if (l.from + m.index <= pos && pos < l.from + m.index + m[0].length) return { from: l.from + m.index, to: l.from + m.index + m[0].length, text: m[0] }; return null; };
/** внутри текста в кавычках или комментария подсказывать нечего */
const quiet = (s: EditorState, pos: number) => { const l = s.doc.lineAt(pos), t = l.text.slice(0, pos - l.from).replace(/\\./g, '__'); return /\/\//.test(t.replace(/"[^"]*"/g, '')) || (t.split('"').length % 2 === 0 && !/\{[^}"]*$/.test(t)); };

const hover = (extra: () => string[]) => hoverTooltip(async (v, pos): Promise<Tooltip | null> => {
  const w = wordAt(v.state, pos);
  if (!w || quiet(v.state, pos)) return null;
  const tip = (dom: HTMLElement): Tooltip => ({ pos: w.from, end: w.to, above: true, create: () => ({ dom }) });
  if (WORDS[w.text] && w.text !== 'var') return tip(info(w.text, WORDS[w.text], 'слово языка'));
  const h = await hoverCode([heal(v.state.doc.toString()), ...extra()], pos);
  if (!h) return null;
  if (h.k === 'var') return tip(info(`var → ${h.text}`, `Компилятор понял по значению справа: тип здесь ${code(h.text)}`));
  if (h.k === 'literal') return null;
  const own = h.mine ? { local: 'твоя переменная', param: 'параметр метода: значение приходит при вызове', field: 'поле объекта', prop: 'свойство', method: 'твой метод', class: 'твой класс', ctor: 'конструктор: срабатывает при new' }[h.k] : undefined;
  return tip(info(h.text, h.mine ? undefined : doc(h.owner || null, h.name), own ?? KIND[h.k] ?? ''));
}, { hoverTime: 350 });

// ---------- что писать в скобках ----------
const setSign = StateEffect.define<{ pos: number; s: Sign } | null>();
const signField = StateField.define<Tooltip | null>({
  create: () => null,
  update(t, tr) { for (const e of tr.effects) if (e.is(setSign)) return e.value && signTip(e.value.pos, e.value.s); return t && tr.docChanged ? { ...t, pos: tr.changes.mapPos(t.pos) } : t; },
  provide: f => showTooltip.from(f),
});
function signTip(pos: number, s: Sign): Tooltip {
  return { pos, above: true, create: () => {
    const box = el('div', 'tip'), fit = s.items.find(i => i.ps.length > s.active) ?? s.items[0];
    box.append(el('p', 'tip-code', `${esc(s.name)}(${fit.ps.map((p, i) => (i === s.active ? `<b>${esc(p)}</b>` : esc(p))).join(', ')})`));
    const d = doc(s.owner, s.name);
    if (d) box.append(el('p', '', rich(d)));
    if (s.items.length > 1) box.append(el('p', 'tip-kind', `способов вызвать: ${s.items.length}`));
    return { dom: box };
  } };
}
const signer = (extra: () => string[]) => ViewPlugin.fromClass(class {
  timer = 0; dead = false; shown = false; view: EditorView;
  constructor(view: EditorView) { this.view = view; }
  destroy() { this.dead = true; clearTimeout(this.timer); }
  update(u: ViewUpdate) { if (u.docChanged || (u.selectionSet && this.shown) || (u.focusChanged && !u.view.hasFocus)) { clearTimeout(this.timer); this.timer = window.setTimeout(() => void this.ask(), 120); } }
  async ask() {
    const v = this.view, pos = v.state.selection.main.head, src = v.state.doc.toString();
    // открытая скобка вызова левее курсора в этой же команде
    const left = src.slice(Math.max(0, pos - 400), pos).split(/[;{}]/).at(-1)!.replace(/"(?:[^"\\]|\\.)*"/g, m => '_'.repeat(m.length));
    const inCall = v.hasFocus && !quiet(v.state, pos) && [...left].reduce((n, c) => (c === '(' ? n + 1 : c === ')' ? Math.max(0, n - 1) : n), 0) > 0 && !/\b(?:if|for|foreach|while|switch|catch)\s*\([^()]*$/.test(left);
    const s = inCall ? await signCode([heal(src), ...extra()], pos) : null;
    if (this.dead || v.state.doc.toString() !== src || (!s && !this.shown)) return;
    this.shown = !!s;
    v.dispatch({ effects: setSign.of(s && s.items.length ? { pos, s } : null) });
  }
});

// ---------- выровнять код ----------
/** отступы по скобкам, как делает настоящая среда; сами строки не меняются */
export function tidy(src: string) {
  const bare = (l: string) => l.replace(/\$?@?"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""').replace(/\/\/.*/, '');
  let depth = 0, once = 0, block = false;
  const cases: number[] = []; // глубина switch, внутри которых команды стоят на шаг правее case
  return src.split('\n').map(raw => {
    const l = raw.trim();
    if (!l) return '';
    if (block) { if (l.includes('*/')) block = false; return raw.trimEnd(); }
    if (l.startsWith('/*') && !l.includes('*/')) { block = true; }
    const b = bare(l), shut = /^[}\])]+/.exec(b)?.[0].length ?? 0;
    depth = Math.max(0, depth);
    if (shut && cases.at(-1) === depth) cases.pop();
    const label = /^(case\b.*|default\s*):/.test(b);
    const inCase = cases.length && cases.at(-1)! <= depth - shut && !label ? cases.filter(c => c <= depth - shut).length : cases.filter(c => c < depth).length;
    const pad = Math.max(0, depth - shut + inCase + (once && !b.startsWith('{') ? once : 0));
    const open = (b.match(/[{[(]/g) ?? []).length - (b.match(/[}\])]/g) ?? []).length;
    depth += open;
    if (label && cases.at(-1) !== depth) cases.push(depth);
    once = /^(?:}?\s*else\b(?!\s*if)|do)\s*$/.test(b) || (/^(?:}?\s*else\s+)?(?:if|for|foreach|while|using)\b.*\)$/.test(b) && open === 0) ? (once && !b.startsWith('{') ? once + 1 : 1) : 0;
    return ' '.repeat(pad * 4) + l;
  }).join('\n');
}
export function format(v: EditorView) {
  const src = v.state.doc.toString(), out = tidy(src);
  if (out === src) return true;
  const line = v.state.doc.lineAt(v.state.selection.main.head), rest = line.to - v.state.selection.main.head;
  v.dispatch({ changes: { from: 0, to: src.length, insert: out } });
  const now = v.state.doc.line(Math.min(line.number, v.state.doc.lines));
  v.dispatch({ selection: EditorSelection.cursor(Math.max(now.from, now.to - rest)) });
  return true;
}

/** отступ новой строки — по тем же правилам, что и «Выровнять код» */
const indent = indentService.of((cx, pos) => {
  const l = cx.lineAt(pos, 1);
  return /^ */.exec(tidy(cx.state.sliceDoc(0, l.from).trimEnd() + '\n' + (l.text.trim() || 'x')).split('\n').at(-1)!)![0].length;
});

// ---------- сборка ----------
const phrases = { Find: 'Найти', Replace: 'Заменить на', next: 'дальше', previous: 'назад', all: 'все', 'match case': 'учитывать регистр', 'by word': 'слово целиком', regexp: 'шаблон', replace: 'заменить', 'replace all': 'заменить все', close: 'закрыть', 'Completions': 'Подсказки', 'No diagnostics': 'Ошибок нет', 'Diagnostics': 'Ошибки' };

export function smart(extra: () => string[], onProblems: (p: Problem[]) => void): Extension[] {
  const fine = matchMedia('(hover: hover)').matches;
  return [
    marksField, checker(extra, onProblems),
    autocompletion({ override: [source(extra)], icons: true, maxRenderedOptions: 60, activateOnTypingDelay: 60 }),
    ...(fine ? [hover(extra), signField, signer(extra)] : []),
    keymap.of([{ key: 'Tab', run: v => completionStatus(v.state) === 'active' && acceptCompletion(v) }, { key: 'Ctrl-j', run: startCompletion }]),
  ];
}
/** работает и на экзамене: удобство набора без подсказок */
export const comfort: Extension[] = [
  indent, closeBrackets(), search({ top: true }), highlightSelectionMatches(),
  keymap.of([...closeBracketsKeymap, ...searchKeymap, { key: 'Mod-/', run: toggleComment }, { key: 'Mod-d', run: copyLineDown, preventDefault: true }, { key: 'Shift-Alt-f', run: format, preventDefault: true }]),
];
export { phrases };
