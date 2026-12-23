// Содержание курса. Тема = одна страница: главное (core) → задачи (tasks) → проверка (quiz), второстепенное (minor) свёрнуто.
// Правила текста: читатель видит код впервые. Ни одно слово, знак или команда не появляются без объяснения:
// сначала простыми словами, потом в коде. На «ты», одно короткое сравнение из жизни на раздел, без точки в конце фразы, без знака «·».
export type Sample = {
  code: string;
  out?: string;     // что напечатает (сверяется настоящим компилятором)
  err?: string;     // пример специально не компилируется: код ошибки, например CS0029
  crash?: string;   // пример специально падает: имя исключения
};
// walk — разбор кода по кусочкам: [кусок кода, что он значит]. Куски идут по порядку и подсвечиваются по одному.
// say — то же самое словами учебника, чтобы сказать на экзамене. В самом тексте раздела слова простые.
export type Section = Partial<Sample> & { h: string; t: string; walk?: [string, string][]; say?: string };
export type Question = {
  id: string; q: string; code?: string; options: string[]; a: number; why: string;
  run?: boolean;    // options[a] — точный вывод code; если это COMPILE_ERR, код обязан не собраться
};
// «Объясни сам»: ответ по памяти, потом сверка по пунктам. points — что обязательно должно прозвучать.
export type Recall = { id: string; name: string; q: string; code?: string; points: string[] };
export const COMPILE_ERR = 'Ошибка компиляции';
export type Check = {
  output?: string;          // точный вывод
  match?: string;           // регулярка на весь вывод
  contains?: string[];      // в коде должно быть
  notContains?: string[];   // в коде не должно быть
};
export type Task = {
  id: string; title: string; task: string; start: string; check: Check;
  hint: string; solution: string; stdin?: string;
  harness?: string;         // второй файл с кодом проверки (ученик пишет только классы)
  hard?: boolean;           // дополнительная, для зачёта темы не нужна
  again?: boolean;          // ключевой шаблон: вернётся в повторении, решать заново с чистого листа
};
export type Tier = 1 | 2 | 3; // 1 главное, 2 среднее, 3 быстро
export type Topic = {
  id: string; n: number; tier: Tier; title: string; sub: string;
  core: Section[]; tasks: Task[]; minor: Section[]; recall: Recall[]; quiz: Question[];
  // Порядок шагов темы, чтобы чтение чередовалось с делом: число — кусок «Главного» (с 1), буква — задача, r1 — «объясни сам»
  flow: string;
  sheet: { t: string; code?: string }[]; // строки шпаргалки
};
// Этап игры: одна программа, которая растёт. Код прошлого этапа переезжает в следующий.
export type Stage = {
  id: string; n: number; after: string; hours: number; title: string; goal: string; todo: string[];
  start?: string;           // только у первого этапа
  runs: { stdin: string[]; expect: string[]; name: string }[]; // expect: регулярки, которые должны найтись в выводе
  contains?: string[];
  hint: string; solution: string;
};
