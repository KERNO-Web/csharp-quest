// Подпись к шагу программы простыми словами: что сейчас сделал компьютер
import type { TStep, TVal } from '../runner/runner';

const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
const c = (s: string | null | undefined) => `<code>${esc(s ?? '')}</code>`;
const show = (v: TVal): string => (v.items ? '{ ' + v.items.map(x => `${x.n} = ${show(x)}`).join(', ') + ' }' : v.v ?? '');
const same = (a: TVal | undefined, b: TVal): boolean => !!a && a.v === b.v && a.r === b.r && (a.items ?? []).length === (b.items ?? []).length && (b.items ?? []).every((x, i) => same(a.items![i], x));
const top = (s?: TStep) => s?.frames.at(-1)?.vars ?? [];

/** условие с подставленными значениями: hp < 50 → 35 < 50 */
function filled(x: string, vars: TVal[]) {
  const out = x.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|(?<![.\p{L}\p{N}_])[\p{L}_][\p{L}\p{N}_]*(?![\p{L}\p{N}_]|\s*[.([])/gu, m => { const v = vars.find(y => y.n === m); return v && !v.r && !v.items && v.v ? v.v : m; });
  return out === x ? '' : out;
}
function check(s: TStep, yes: string, no: string) {
  const x = s.x ?? '', f = filled(x, top(s)), ok = s.val ? s.val.v === 'true' : s.k === 'yes';
  return `Проверяем ${c(x)}${f ? `, то есть ${c(f)}` : ''}. ${ok ? yes : no}`;
}

function put(v: TVal, s: TStep, prev?: TStep) {
  if (!v.r) return `кладём туда ${c(show(v))}`;
  if (!prev?.heap.some(h => h.id === v.r)) return `${v.v?.endsWith(']') ? 'в памяти появился массив' : v.v?.startsWith('List') ? 'в памяти появился список' : 'в памяти появился объект'} ${c(v.v)}, переменная показывает на него`;
  const twin = top(s).find(x => x.r === v.r && x.n !== v.n);
  return twin ? `она показывает на тот же самый объект, что и ${c(twin.n)}. Объект один, копии нет` : `она показывает на ${c(v.v)}`;
}

/** что изменилось по сравнению с прошлым шагом: переменные, поля объектов, общее */
function changes(s: TStep, prev?: TStep): string[] {
  const out: string[] = [];
  if (!prev) return out;
  const was = s.frames.length === prev.frames.length ? top(prev) : prev.frames[s.frames.length - 1]?.vars ?? [];
  for (const v of top(s)) {
    const o = was.find(x => x.n === v.n);
    if (o && !same(o, v)) out.push(v.r ? `${c(v.n)} теперь показывает на ${prev.heap.some(h => h.id === v.r) ? 'другой объект' : 'новый объект'} ${c(v.v)}` : v.v === 'null' ? `${c(v.n)} теперь ни на что не показывает` : `В ${c(v.n)} теперь ${c(show(v))}, было ${c(show(o))}`);
    else if (!o && !v.r) out.push(`В ${c(v.n)} теперь ${c(show(v))}`);
  }
  for (const h of s.heap) {
    const o = prev.heap.find(x => x.id === h.id);
    if (!o) continue;
    const who = h.k === 'obj' ? 'У объекта' : h.k === 'dict' ? 'В словаре' : h.t.endsWith(']') ? 'В массиве' : 'В списке';
    if (h.items.length > o.items.length && h.k !== 'obj') { out.push(`${who} прибавилось: ${h.items.slice(o.items.length).map(x => c(show(x))).join(', ')}`); continue; }
    if (h.items.length < o.items.length && h.k !== 'obj') { out.push(`${who} стало меньше: ${h.items.length} вместо ${o.items.length}`); continue; }
    h.items.forEach((v, i) => { const w = o.items[i]; if (w && !same(w, v)) out.push(`${who} ${c(h.t)} ${h.k === 'obj' ? (v.n ? `поле ${c(v.n)}` : 'внутри') : `место ${c(v.n)}`}: теперь ${c(show(v))}, было ${c(show(w))}`); });
  }
  for (const v of s.stat) { const o = prev.stat.find(x => x.n === v.n); if (o && !same(o, v)) out.push(`Общее поле ${c(v.n)}: теперь ${c(show(v))}, было ${c(show(o))}`); }
  return out.slice(0, 3);
}
const printed = (s: TStep, prev: TStep | undefined, output: string) => output.slice(prev?.o ?? 0, s.o).replace(/\n+$/, '');

export function say(s: TStep, prev: TStep | undefined, output: string): string {
  const vars = top(s), x = s.x ?? '', given = vars.filter(v => v.n !== 'this');
  switch (s.k) {
    case 'decl': {
      const names = x.split(', ');
      const t = names.map(n => { const v = vars.find(y => y.n === n); return v ? `Создаём переменную ${c(n)}: ${put(v, s, prev)}` : `Запоминаем постоянное значение ${c(n)}`; }).join('<br>');
      const p = printed(s, prev, output);
      return p ? `${t}<br>Напечатано ${c(p)}` : t;
    }
    case 'decl0': return `Создаём переменную ${c(x)}. Значения в ней пока нет`;
    case 'expr': {
      const p = printed(s, prev, output), ch = changes(s, prev);
      if (s.o > (prev?.o ?? 0)) return [p ? `Печатаем ${c(p.length > 80 ? p.slice(0, 80) + '…' : p)}` : 'Печатаем пустую строку', ...ch].join('<br>');
      return ch.length ? ch.join('<br>') : 'Команда выполнена, в переменных ничего не поменялось';
    }
    case 'call': return x.startsWith('new ') ? `Нужен новый объект ${c(x.slice(4))}. Идём в его конструктор` : `Вызываем метод ${c(x)}. Программа уходит внутрь него и потом вернётся сюда`;
    case 'enter': {
      const got = given.length ? `. Пришло: ${given.map(v => `${c(v.n)} = ${c(show(v))}`).join(', ')}` : '';
      const n = s.frames.at(-1)?.n ?? '', p = n.split('.');
      if (n === 'Main') return `Программа начинается отсюда, с ${c('Main')}`;
      if (n.startsWith('new ')) return `Работает конструктор ${c(n.slice(4))}${got}`;
      if (p.length === 3) return p[2] === 'set' ? `В свойство ${c(p[1])} записывают, сработал ${c('set')}${got}` : `Свойство ${c(p[1])} читают, сработал ${c(p[2])}`;
      return `Мы внутри метода ${c(p.at(-1))}${got}`;
    }
    case 'ret': return `Метод заканчивается и отдаёт ${s.val?.r ? 'объект ' : ''}${c(s.val ? show(s.val) : '')}`;
    case 'ret0': return 'Выходим из метода, остальное в нём пропускаем';
    case 'if': case 'yes': case 'no': return check(s, 'Да, заходим внутрь скобок', 'Нет, это место пропускаем');
    case 'loop': return check(s, 'Да, повторяем', 'Нет, цикл закончен');
    case 'init': return `Начинаем цикл: ${c(x)} = ${c(s.val ? show(s.val) : '')}`;
    case 'step': { const ch = changes(s, prev); return `Шаг цикла. ${ch.length ? ch.join('<br>') : ''}`.trim().replace(/\.$/, ''); }
    case 'each': { const v = vars.find(y => y.n === x); return `Берём следующий элемент: ${c(x)} = ${c(v ? show(v) : '')}`; }
    case 'switch': return `Смотрим, что лежит в ${c(x)}: ${c(s.val ? show(s.val) : '')}. Ищем такой же вариант`;
    case 'case': return x === 'default' ? `Ни один вариант не подошёл, поэтому работает ${c('default')}` : 'Этот вариант подошёл';
    case 'break': return x === 'switch' ? `${c('break')}: с этим вариантом закончили, выходим из ${c('switch')}` : `${c('break')}: сразу выходим из цикла`;
    case 'continue': return `${c('continue')}: этот повтор бросаем и переходим к следующему`;
    case 'goto': return 'Прыгаем к метке';
    case 'throw': return `Сообщаем об ошибке. Программа бросает всё и ищет ближайший ${c('catch')}`;
    case 'catch': return `Ошибка поймана: работает ${c('catch')} для ${c(x)}`;
    case 'finally': return `${c('finally')} выполняется в любом случае`;
    default: return '';
  }
}
