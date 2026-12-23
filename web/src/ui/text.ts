// Подготовка текста к показу: безопасные теги, неразрывные пробелы, числа и склонения

const SHORT = /(^|[\s(«„])((?:в|во|к|ко|с|со|и|а|о|об|у|на|по|от|до|не|ни|из|за|но|для|без|или|что|как)) (?=\S)/giu;
/** короткое слово не остаётся одно в конце строки */
export const nb = (s: string) => s.replace(SHORT, '$1$2\u00a0').replace(SHORT, '$1$2\u00a0').replace(/ — /g, '\u00a0— ');

/** оставляет b, i, code, br; всё остальное, например List<int>, показывает буквально */
export function rich(s: string) {
  const safe = s
    .replace(/&(?!(?:[a-z]+|#\d+);)/gi, '&amp;')
    .replace(/<(?!\/?(?:b|i|code)>|br\s*\/?>)/gi, '&lt;')
    .replace(/(^|[^bie/])>/gi, (m, ch: string, at: number, all: string) => /<\/?(?:b|i|code|br\s*\/?)$/i.test(all.slice(0, at + ch.length)) ? m : ch + '&gt;');
  return safe.split(/(<code>[\s\S]*?<\/code>|<[^>]+>)/).map((part, i) => (i % 2 ? part : nb(part))).join('');
}

/** фразы интерфейса без точки в конце */
export const nodot = (s: string) => s.trim().replace(/\.(?=(?:<\/b>)?$)/, '');

export const num = (n: number) => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
export const hours = (n: number) => (n > 0 && n < .95 ? `${Math.max(5, Math.round(n * 12) * 5)}\u00a0мин` : `${num(Math.round(n * 2) / 2)}\u00a0ч`);

/** точное время дела: до 5 минут, «1 ч 40 мин». Итог складывай из round5, тогда строки и сумма сходятся */
export const round5 = (h: number) => (h > 0 ? Math.max(5, Math.round(h * 12) * 5) : 0);
export const clock = (min: number) => (min < 60 ? `${min}\u00a0мин` : `${Math.floor(min / 60)}\u00a0ч` + (min % 60 ? ` ${min % 60}\u00a0мин` : ''));

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100, b = a % 10;
  return `${n}\u00a0${a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many}`;
}
export const days = (n: number) => plural(n, 'день', 'дня', 'дней');
export const questions = (n: number) => plural(n, 'вопрос', 'вопроса', 'вопросов');
export const tasks = (n: number) => plural(n, 'задача', 'задачи', 'задач');

/** регулярку из проверки этапа переводит в понятный вид */
export const readable = (re: string) => re
  .replace(/\\d\+?/g, 'число').replace(/\.[*+]\??/g, ' … ').replace(/\\s[*+]?/g, ' ').replace(/\\(.)/g, '$1').replace(/[()^$]/g, m => (m === '^' || m === '$' ? '' : m)).trim();
