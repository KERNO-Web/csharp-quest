// Проходит приложение кликами как человек: план, тема целиком, перезагрузка, повторение назавтра, игра, экзамен, настройки
// node tools/e2e.mjs [ширина=1440] [адрес=http://localhost:5196/] [start|sweep|states]: start — только первый вход, sweep — все адреса на вылеты и пустоту, states — редкие состояния
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const W = Number(process.argv[2] || 1440), URL0 = process.argv[3] || 'http://localhost:5196/', phone = W < 700;
const src = new URL('../web/src/course/', import.meta.url), tmp = mkdtempSync(join(tmpdir(), 'csq-e2e-'));
for (const f of readdirSync(src).filter(f => /^(t\d\d|types|game)\.ts$/.test(f))) writeFileSync(join(tmp, f), readFileSync(new URL(f, src), 'utf8').replace("'./types'", "'./types.ts'"));
const T = {}; for (const f of readdirSync(tmp).filter(f => /^t\d/.test(f))) { const id = f.slice(0, 3); T[id] = (await import(pathToFileURL(join(tmp, f)).href))[id]; }
const { STAGES } = await import(pathToFileURL(join(tmp, 'game.ts')).href);
const shots = new URL(`../.work/e2e-${W}/`, import.meta.url); mkdirSync(shots, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9850 + Math.floor(Math.random() * 99);
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(tmp, 'prof')}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let ws; for (let i = 0; i < 100 && !ws; i++) { await sleep(150); try { const l = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); const t = l.find(x => x.type === 'page'); if (t) ws = new WebSocket(t.webSocketDebuggerUrl); } catch {} }
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const wait = new Map(), errors = [], log = [];
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m.result ?? m); wait.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.slice(0, 200)); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200)); });
const send = (method, params = {}) => new Promise(r => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.slice(0, 300) + ' <- ' + x.slice(0, 100)); return r.result?.value; };
const J = JSON.stringify;
const until = async (x, ms = 12000, what = x) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await ev(`(v => v instanceof Element ? true : v)(${x})`); if (v) return v; await sleep(60); } await shot('FAIL'); throw new Error('не дождался: ' + what + ' на ' + await ev('location.hash') + '\n' + (await ev('(document.querySelector("main") ?? document.body).innerText')).slice(0, 160)); };
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 }); writeFileSync(new URL(name + '.jpg', shots), Buffer.from(r.data, 'base64')); };
const B = t => `[...document.querySelectorAll('main button, main a.btn, main a.deal, main .option')].find(b => b.offsetParent && !b.disabled && b.innerText.trim().startsWith(${J(t)}))`;
// клик настоящей мышью: заодно видно, не перекрыта ли кнопка
const click = async (x, what) => {
  await until(`!!(${x})`, 12000, what ?? x);
  const p = await ev(`(() => { const e = ${x}; e.scrollIntoView({ block: 'center' }); const r = e.getClientRects()[0], X = r.x + r.width / 2, Y = r.y + r.height / 2, h = document.elementFromPoint(X, Y); return { X, Y, ok: !!h && (e.contains(h) || h.contains(e)), over: h?.className } })()`);
  if (!p.ok) errors.push('перекрыто: ' + (what ?? x).slice(0, 80) + ' чем ' + p.over);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: p.X, y: p.Y, button: 'left', clickCount: 1 });
  await sleep(40);
};
const btn = t => click(B(t), 'кнопка ' + t);
const type = async (sel, text) => { await click(`document.querySelector(${J(sel)})`, sel); await send('Input.insertText', { text }); await sleep(40); };
const code = async text => {
  await click(`document.querySelector('main .cm-content')`, 'редактор');
  for (const t of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type: t, key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65, modifiers: 2 });
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 }); await sleep(30);
  await send('Input.insertText', { text }); await sleep(120);
};
const hash = () => ev('location.hash'), textOf = () => ev('(document.querySelector("main") ?? document.body).innerText');
const plain = s => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const optionBy = t => `[...document.querySelectorAll('main .option')].find(o => (o.querySelector('span:last-child').innerText).replace(/\\s+/g, ' ').trim() === ${J(plain(t))})`;
const allQ = Object.values(T).flatMap(t => t.quiz);
const findQ = async () => { const v = await ev(`({ q: document.querySelector('.question')?.innerText.replace(/\\s+/g, ' ').trim(), o: [...document.querySelectorAll('main .option')].map(o => o.querySelector('span:last-child').innerText.replace(/\\s+/g, ' ').trim()).sort().join('|'), c: [...document.querySelectorAll('main .card-q .code-view code')].map(c => c.innerText).join('').replace(/\\s+/g, '') })`);
  const m = allQ.filter(q => (v.o ? q.options.map(plain).sort().join('|') === v.o : true) && (v.o && !v.c ? plain(q.q) === v.q : (q.code ?? '').replace(/\s+/g, '') === v.c)); if (!m.length) throw new Error('не узнал вопрос ' + J(v)); return m[0]; };
const wide = async () => { const v = await ev(`document.documentElement.scrollWidth - innerWidth`); if (v > 1) errors.push(`страница шире экрана на ${v} у ${await hash()}`); };

async function answerQ(right = true) { const q = await findQ(); const i = right ? q.a : (q.a + 1) % q.options.length; await click(optionBy(q.options[i]), 'вариант ' + q.options[i]); return q; }
async function step() { // один шаг темы, возвращает его адрес
  const h = await hash(), [, , tid, key] = h.split('/'), t = T[tid]; await until(`document.querySelector('.step h1')`); await wide();
  if (/^\d+$/.test(key)) { const c = t.core[key - 1];
    if (c.code && c.walk) { // разбор по кусочкам: каждый кусок подсвечен и объяснён
      for (let i = 0; i < c.walk.length; i++) { const v = await until(`(() => { const d = document.querySelector('.deck-n'), m = [...document.querySelectorAll('.stage mark')].map(x => x.innerText).join(''); return d && d.innerText.startsWith('${i + 1} ') && { m, t: document.querySelector('.steps-say').innerText } })()`, 4000, 'кусок разбора ' + (i + 1));
        if (v.m.replace(/\s/g, '') !== c.walk[i][0].replace(/\s/g, '')) errors.push(`${h}: подсвечено ${J(v.m)} вместо ${J(c.walk[i][0])}`);
        if (!v.t.trim()) errors.push(`${h}: пустое объяснение ${i + 1}`);
        if (phone && i) { await sleep(450); const c = await ev(`(() => { const m = document.querySelector('.stage mark').getBoundingClientRect(), t = document.querySelector('.steps-say').getBoundingClientRect(), d = document.querySelector('.deck').getBoundingClientRect(); return m.bottom <= d.top + 1 && t.top >= -1; })()`); if (!c) { errors.push(`${h}: кусок ${i + 1} не виден на телефоне`); await shot('20-hidden'); } if (tid === 't01' && key === '6' && i === 2) await shot('21-walk'); }
        if (i < c.walk.length - 1) await click(`[...document.querySelectorAll('.deck .btn')].find(b => b.innerText.trim() === 'Дальше')`, 'дальше в разборе'); }
      if (key === '1') await shot('15-walk');
      await click(`document.querySelectorAll('.deck .btn')[1]`, 'конец разбора');
      if (c.err || c.crash) await until(c.err ? `/Строка/.test(document.querySelector('.result').innerText)` : `/упала|Строка/.test(document.querySelector('.result').innerText)`, 30000); }
    if (c.code && !(c.walk && (c.err || c.crash))) { if (c.err) await btn('Не соберётся'); else if (c.crash) await btn('Упадёт'); else if (/Console\.ReadLine\(/.test(c.code)) { await btn('Запустить'); for (let i = 0; i < 6; i++) { const w = await until(`document.querySelector('.live-form input') ? 'in' : /закончила/.test(document.querySelector('.live').innerText) ? 'end' : ''`); if (w === 'end') break; await type('.live-form input', String(20 + i)); await btn('Ввести'); await sleep(250); } }
      else { await type('.result textarea', c.out); await btn('Запустить и сравнить'); await until(`/Совпало/.test(document.querySelector('.result').innerText)`); }
      if (c.err || c.crash) await until(`/Угадал/.test(document.querySelector('.result').innerText)`); }
    if (c.code && c.out !== undefined) { // те же команды по шагам, вывод в конце обязан совпасть
      await btn('Показать по шагам'); const n = await until(`+(document.querySelector('.deck-n')?.innerText.split(' ')[2] ?? 0)`, 30000, 'показ по шагам');
      for (let i = 1; i < n; i++) { const t = await ev(`document.querySelector('.steps-say').innerText`); if (!t.trim() || /undefined|NaN/.test(t)) errors.push(`${h}: подпись шага ${i} ${J(t)}`); await wide(); await click(`[...document.querySelectorAll('.deck .btn')].find(b => b.innerText.trim() === 'Дальше')`, 'дальше по шагам'); if (i === 3 && key === '2') await shot('16-steps'); }
      const o = await ev(`document.querySelector('.steps-out .output')?.innerText ?? ''`); if (o.trim() !== c.out.trim()) errors.push(`${h}: по шагам вышло ${J(o)}`);
      await btn('Вернуться к коду'); await until(`document.querySelector('.cm-content')`); } }
  else if (key[0] === 'r') { await type('.card-q textarea', 'потому что так'); await btn('Сверить'); for (let i = 0; i < t.recall[key[1] - 1].points.length; i++) await click(`document.querySelectorAll('.point input')[${i}]`); }
  else if (key === 'quiz') { await btn('Начать проверку'); for (const _ of t.quiz) { await answerQ(); await click(`${B('Следующий вопрос')} ?? ${B('Показать итог')}`, 'дальше в проверке'); } await until(`/100%/.test(document.querySelector('.step').innerText)`); }
  else { const x = t.tasks.find(x => x.id === `${tid}-${key}`); await code(x.solution); await btn('Запустить'); await until(`/Верно|Почти|не совпал|Строка/.test(document.querySelector('.result').innerText)`); if (!/Верно/.test(await ev(`document.querySelector('.result').innerText`))) { errors.push(x.id + ' не засчитана: ' + await ev(`document.querySelector('.result').innerText`)); } }
  return h; }

const S = {
  async start() { await send('Page.navigate', { url: URL0 }); await until(B('Составить план'), 40000); await ev('document.fonts.ready.then(() => 1)'); await shot('01-first'); await wide(); await btn('Составить план'); await until(B('Начать')); await shot('02-today'); await wide(); await btn('Начать'); return 'план составлен, первый шаг ' + await hash(); },
  async topic() { const seen = []; for (let i = 0; i < 40; i++) { const h = await step(); if (seen.includes(h)) throw new Error('шаг повторился ' + h); seen.push(h); if (i === 1) await shot('03-core'); if (/\/a$/.test(h)) await shot('04-task'); if (/quiz/.test(h)) await shot('05-quiz'); await click(`document.querySelector('.foot .btn')`); await until(`location.hash !== ${J(h)}`); if (/quiz/.test(h)) break; } return `t01: ${seen.length} шагов подряд, дальше ${await hash()}`; },
  async resume() { for (let i = 0; i < 3; i++) { await step(); await click(`document.querySelector('.foot .btn')`); } const h = await hash(); await until(`document.querySelector('.step h1')`); await sleep(200); await send('Page.navigate', { url: URL0 + '?r=1' }); await until(`document.querySelector('.start h1')`); await shot('06-resume'); await btn('Продолжить'); const h2 = await hash(); if (h !== h2) errors.push(`вернулся не туда: был ${h}, стал ${h2}`); return 'после перезагрузки вернулся на ' + h2; },
  async editor() { // опечатка подчёркнута и чинится кнопкой, подсказка принимается, незнакомое слово объясняется
    const was = await hash(); await ev(`location.hash = '#/t/t01/a'`); await until(`document.querySelector('main .cm-content')`); await code('int hp = 100\nConsole.WritLine(hp);');
    const strip = `document.querySelector('.strip')?.innerText ?? ''`, src = `[...document.querySelectorAll('main .cm-line')].map(l => l.innerText).join('|')`;
    await until(`/точк/.test(${strip})`, 20000, 'ошибка на лету'); if (!await ev(`!!document.querySelector('.cm-lintRange-error')`)) errors.push('редактор: ошибка не подчёркнута'); await shot('17-editor');
    await click(`document.querySelector('.strip-fix')`, 'поставить ;'); await until(`/WriteLine/.test(document.querySelector('.strip-fix')?.innerText ?? '')`, 9000, 'исправление опечатки'); await click(`document.querySelector('.strip-fix')`, 'заменить');
    await until(`!document.querySelector('.strip.is-bad')`, 9000, 'ошибок нет'); const a = await ev(src); if (a !== 'int hp = 100;|Console.WriteLine(hp);') errors.push('редактор: после исправлений ' + a);
    await code('int gold = 5;\n'); for (const ch of 'gol') { await send('Input.insertText', { text: ch }); await sleep(60); } await until(`/gold/.test(document.querySelector('.cm-tooltip-autocomplete')?.innerText ?? '')`, 9000, 'подсказка'); await sleep(120); await shot('18-hint');
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await sleep(150); const b = await ev(src); if (!b.endsWith('|gold')) errors.push('редактор: подсказка не вставилась ' + b);
    await ev(`location.hash = '#/t/t02/6'`); await click(`document.querySelector('.term')`, 'незнакомое слово'); await until(`document.querySelector('.word')`); await wide(); await shot('19-word'); const w = await ev(`document.querySelector('.word').innerText`); await click(`document.querySelector('h1')`); if (await ev(`!!document.querySelector('.word')`)) errors.push('объяснение слова не закрылось');
    await ev(`location.hash = ${J(was)}`); await until(`document.querySelector('.step h1')`); return 'ошибки, исправления, подсказка и словарик: ' + w.split('\n')[0]; },
  async switch() { await btn('Не идёт'); await sleep(150); await shot('07-switch'); const n = await ev(`document.querySelectorAll('.foot a:not(.btn)').length`); return 'вариантов «дай другое»: ' + n; },
  async review() { await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const R = Date, D = 86400000; window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + D); } static now() { return R.now() + D; } }; }` });
    await send('Page.navigate', { url: URL0 + '?d=2' }); await until(`document.querySelector('.start h1')`); const h1 = await ev(`document.querySelector('.start h1').innerText`); if (h1 !== 'Повторение') errors.push('назавтра первым идёт не повторение, а ' + h1); await shot('08-day2'); await btn('Начать'); await until(`document.querySelector('main .flow')`); await shot('09-review');
    let n = 0, wrong = 0; for (; n < 30; n++) { await sleep(80); const k = await ev(`document.querySelector('.point, .card-q textarea.field:not(.mono)') ? 'recall' : document.querySelector('.card-q textarea.mono') ? 'typed' : document.querySelector('.card-q .option') ? 'choice' : document.querySelector('.bench') ? 'task' : 'end'`); if (k === 'end') break; await wide();
      if (k === 'recall') { await btn('Сверить'); const m = await ev(`document.querySelectorAll('.point input').length`); for (let i = 0; i < m; i++) await click(`document.querySelectorAll('.point input')[${i}]`); await btn('Засчитать'); }
      else if (k === 'typed') { const q = await findQ(); const bad = wrong++ === 0; await type('.card-q textarea', bad ? 'не знаю' : q.options[q.a]); await btn('Сверить'); await until(bad ? `/Неверно/.test(document.querySelector('.card-q').innerText)` : `/Верно/.test(document.querySelector('.card-q').innerText)`); await btn('Дальше'); }
      else if (k === 'choice') { await answerQ(); await btn('Следующий вопрос'); }
      else { const name = await ev(`document.querySelector('.bench h2').innerText`), x = Object.values(T).flatMap(t => t.tasks).find(x => plain(x.title) === name.replace(/\s+/g, ' ')); await code(x.solution); await btn('Запустить'); await until(`/Верно/.test(document.querySelector('.result').innerText)`); await btn('Дальше'); } }
    await shot('10-review-end'); return `повторение: ${n} карточек, итог «${await ev(`document.querySelector('h1').innerText`)}»`; },
  async game() { await ev(`location.hash = '#/game/g1'`); await until(`document.querySelector('.pair-game .cm-content')`); await code(STAGES[0].solution); await btn('Запустить игру'); await until(`document.querySelector('.live-form input')`); await type('.live-form input', 'Тор'); await btn('Ввести'); await until(`/закончила/.test(document.querySelector('.live').innerText)`); await shot('11-game'); await btn('Проверить этап'); await until(`/Этап собран|Пока не всё/.test(document.querySelector('main').innerText)`); const ok = /Этап собран/.test(await textOf()); if (!ok) errors.push('этап 1 не собран'); await wide();
    await ev(`location.hash = '#/game/g2'`); await until(`/Меню|меню/.test(document.querySelector('.ask').innerText)`); const c = await ev(`document.querySelector('.cm-content').innerText`); if (!c.includes('Имя героя')) errors.push('код этапа 1 не переехал в этап 2'); return 'этап 1 собран и сыгран, код переехал в этап 2'; },
  async exam() { await ev(`location.hash = '#/exam'`); await btn('Начать экзамен'); await until(`document.querySelector('.cells')`); for (let i = 0; i < 30; i++) { await answerQ(i % 5 !== 0); if (i === 1) await shot('12-exam'); await btn('Дальше'); }
    for (let i = 0; i < 2; i++) { await until(`document.querySelector('.bench')`); await wide(); if (i === 0) { const name = (await ev(`document.querySelector('.bench h2').innerText`)).replace(/\s+/g, ' '), x = Object.values(T).flatMap(t => t.tasks).find(x => plain(x.title) === name); await code(x.solution); await sleep(700); await btn('Дальше'); } }
    await btn('Сдать экзамен'); if (await ev(`!!(${B('Точно сдать')})`)) await btn('Точно сдать'); await until(`/Экзамен: /.test(document.querySelector('h1').innerText)`, 40000); await shot('13-exam-end'); await wide(); const r = await ev(`document.querySelector('h1').innerText + ', ' + document.querySelector('.lead').innerText.slice(0, 30)`); if (!/24 из 30/.test(r) || !/1 из 2/.test(r.replace(/\s/g, ' '))) errors.push('экзамен посчитан неверно: ' + r); return r; },
  async settings() { await ev(`location.hash = '#/settings'`); await click(`[...document.querySelectorAll('.seg button')].find(b => b.innerText === '6')`); await btn('Сохранить план'); await until(`/План сохранён/.test(document.querySelector('main').innerText)`); await shot('14-settings'); await btn('Стереть прогресс'); await btn('Да, стереть всё'); await ev(`location.hash = '#/today'`); await until(B('Составить план'), 40000); return 'темп меняется, сброс работает'; },
};
await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setDeviceMetricsOverride', { width: W, height: phone ? 760 : 900, deviceScaleFactor: 1, mobile: phone });
const only = process.argv[4], t0 = Date.now(); let ok = true;
const X = {
  async sweep() {
    await send('Page.navigate', { url: URL0 }); await until(B('Составить план'), 40000); await ev('document.fonts.ready.then(() => 1)'); await btn('Составить план'); await until(B('Начать'));
    const key = await ev(`Object.keys(localStorage).find(k => (localStorage[k] ?? '').includes('"tasks"'))`), base = JSON.parse(await ev(`localStorage[${J(key)}]`));
    const look = async at => { await sleep(phone ? 45 : 35); if (!await ev(`!!document.querySelector('main')`)) { await shot('FAIL'); errors.push(at + ' экран пропал: ' + await ev('document.body.innerText.slice(0, 200) + document.readyState')); return; } const v = await ev(`(() => { const w = innerWidth, out = []; for (const e of document.querySelectorAll('main *')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('svg, .cm-editor, .week')) continue; if (r.right > w + 1 || r.left < -1) { let p = e.parentElement, cut = false; while (p) { if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) { cut = true; break; } p = p.parentElement; } if (!cut) out.push(e.tagName + '.' + String(e.className).slice(0, 30) + ' ' + Math.round(r.right - w) + ' px: ' + e.innerText?.slice(0, 40)); } } return { out: out.slice(0, 2), n: document.querySelector('main').innerText.trim().length, wide: document.documentElement.scrollWidth - w }; })()`); const small = phone ? await ev(`[...document.querySelectorAll('main button, main a.btn, .bar a, nav a')].filter(b => b.offsetParent && !b.closest('.cm-editor') && (b.offsetWidth < 38 || b.offsetHeight < 38)).slice(0, 2).map(b => b.className + ' ' + b.innerText.slice(0, 20) + ' ' + b.offsetWidth + 'x' + b.offsetHeight).join(' | ')`) : ''; if (small) errors.push(at + ' мелкая кнопка ' + small); if (v.out.length) errors.push(at + ' вылез ' + v.out.join(' | ')); if (v.wide > 1) errors.push(at + ' страница шире на ' + v.wide); if (v.n < 30) errors.push(at + ' пусто'); };
    const urls = ['#/today', '#/topics', '#/sheet', '#/how', '#/settings', '#/exam', '#/game', '#/review', ...STAGES.map(g => '#/game/' + g.id), ...Object.values(T).flatMap(t => [...t.flow.split(' '), 'quiz', 'minor', ...t.tasks.filter(x => x.hard).map(x => x.id.split('-')[1])].map(k => `#/t/${t.id}/${k}`))];
    if (only === 'sweep') { for (const u of urls) { await ev(`location.hash = ${J(u)}`); await look(u); } return urls.length + ' адресов'; }
    const full = async name => { await ev('document.fonts.ready.then(() => 1)'); await sleep(150); const h = await ev('document.documentElement.scrollHeight'); await send('Emulation.setDeviceMetricsOverride', { width: W, height: Math.min(h, 4000), deviceScaleFactor: 1, mobile: phone }); await sleep(120); await shot(name); await send('Emulation.setDeviceMetricsOverride', { width: W, height: phone ? 760 : 900, deviceScaleFactor: 1, mobile: phone }); };
    const day = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
    const state = async (name, p, u, must) => { await ev(`(localStorage[${J(key)}] = ${J(JSON.stringify({ ...base, ...p, updatedAt: Date.now() }))}, 1)`); await send('Page.navigate', { url: URL0 + '?s=' + name + u }); await until(`location.search === '?s=' + ${J(name)} && !!document.querySelector('main h1')`); if (must) await until(`new RegExp(${J(must)}).test(document.querySelector('main').innerText)`, 5000, name + ': ' + must); await look(name); await full(name); };
    const doneT = ids => ({ best: Object.fromEntries(ids.map(i => [i, 100])), tasks: Object.fromEntries(ids.flatMap(i => (T[i] ?? { tasks: [{ id: i }] }).tasks.map(x => [x.id, 1]))), steps: {} });
    const plan = (n, pace, from = 0) => ({ ...base.plan, start: day(from), deadline: day(n), pace });
    await state('20-alldone-today', { ...doneT(base.today.items), plan: plan(31, 4) }, '#/today', 'На сегодня всё');
    await state('21-late', { plan: plan(9, 3), today: null }, '#/today', 'Не успеваешь');
    await state('22-hopeless', { plan: plan(1, 8), today: null }, '#/today', 'Не успеваешь');
    await state('23-tight', { plan: plan(31, 2), today: null }, '#/today');
    await state('24-all', { ...doneT([...Object.keys(T), ...STAGES.map(g => g.id)]), exams: [1, 2, 3].map(() => ({ at: 1, right: 28, total: 30, tasks: 2, tasksTotal: 2, byTopic: {} })), today: null }, '#/today', 'закрыты');
    await state('25-topics', { ...doneT(['t01', 't02']), steps: { 't06:1': 1 } }, '#/topics'); await state('26-how', {}, '#/how'); await state('27-settings', {}, '#/settings'); await state('28-sheet', {}, '#/sheet'); await state('29-game', { ...doneT(['t01', 't02', 't06', 'g1']) }, '#/game'); await state('30-exam', {}, '#/exam'); await state('31-review-empty', {}, '#/review'); await state('32-minor', {}, '#/t/t02/minor'); await state('33-g3', {}, '#/game/g3');
    return '14 состояний';
  },
};
const run = only === 'sweep' || only === 'states' ? X : only === 'start' ? { start: S.start } : S;
for (const [n, f] of Object.entries(run)) { try { log.push(`${n}: ${await f()} (${Math.round((Date.now() - t0) / 1000)} с)`); } catch (e) { ok = false; log.push(`${n}: СЛОМАЛОСЬ ${e.message}`); if (n === 'start') break; } }
console.log(`ширина ${W}\n` + log.join('\n') + `\nошибок ${errors.length}\n` + [...new Set(errors)].join('\n'));
edge.kill(); await sleep(400); try { rmSync(tmp, { recursive: true, force: true }); } catch {}
process.exit(ok && !errors.length ? 0 : 1);
