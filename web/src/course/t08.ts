import type { Topic } from './types';

export const t08: Topic = {
  id: 't08', n: 8, tier: 3,
  title: 'break, continue, goto, return',
  sub: 'Операторы безусловного перехода',
  core: [
    {
      h: 'break и continue',
      t: '<b>break</b> сразу выходит из цикла<br><b>continue</b> пропускает остаток текущего повтора и переходит к следующему<br>Оба действуют только на самый внутренний цикл',
      code: 'for (int i = 1; i <= 10; i++)\n{\n    if (i % 2 == 0) continue;\n    if (i > 7) break;\n    Console.WriteLine(i);\n}',
      out: '1\n3\n5\n7',
    },
    {
      h: 'return',
      t: 'Выходит из всего метода, даже если он внутри цикла. В методе с результатом заодно возвращает значение: <code>return 5;</code>. В <code>Main</code> завершает программу',
      code: 'for (int i = 0; i < 3; i++)\n{\n    Console.WriteLine(i);\n    if (i == 1) return;\n}\nConsole.WriteLine("Сюда не дойдёт");',
      out: '0\n1',
    },
    {
      h: 'goto',
      t: 'Прыгает на метку в том же методе. Метка — имя с двоеточием. На практике почти не используют: код становится трудно читать. Единственный приличный случай — выйти сразу из нескольких вложенных циклов',
      code: 'for (int y = 0; y < 3; y++)\n{\n    for (int x = 0; x < 3; x++)\n    {\n        if (x == 1 && y == 1) goto found;\n        Console.WriteLine($"{x},{y}");\n    }\n}\nfound:\nConsole.WriteLine("Нашёл");',
      out: '0,0\n1,0\n2,0\n0,1\nНашёл',
    },
  ],
  tasks: [
    {
      id: 't08-a', title: 'Первый на 7',
      task: 'Найди первое число больше 100, которое делится на 7 и на 5, выведи его и останови цикл через <code>break</code>',
      start: 'for (int i = 101; ; i++)\n{\n    \n}',
      check: { output: '105', contains: ['break', '%'] },
      hint: 'if (i % 7 == 0 && i % 5 == 0) — напечатать и break',
      solution: 'for (int i = 101; ; i++)\n{\n    if (i % 7 == 0 && i % 5 == 0)\n    {\n        Console.WriteLine(i);\n        break;\n    }\n}',
    },
    {
      id: 't08-b', title: 'Сумма без отрицательных',
      task: 'Сложи только положительные числа массива, отрицательные пропусти через <code>continue</code>. Ответ <code>18</code>',
      start: 'int[] loot = { 5, -2, 10, -7, 3 };\nint sum = 0;\n\n\nConsole.WriteLine(sum);',
      check: { output: '18', contains: ['continue'] },
      hint: 'foreach, внутри if (n < 0) continue; потом sum += n',
      solution: 'int[] loot = { 5, -2, 10, -7, 3 };\nint sum = 0;\nforeach (int n in loot)\n{\n    if (n < 0) continue;\n    sum += n;\n}\nConsole.WriteLine(sum);',
    },
  ],
  minor: [
    { h: 'goto case', t: 'Внутри <code>switch</code> можно написать <code>goto case 2;</code> и перейти в другую ветку' },
    { h: 'throw', t: 'Формально тоже безусловный переход: бросает исключение. Это тема «Исключения»' },
  ],
  recall: [
    { id: 't08-r1', name: 'Обход комнат', q: 'Герой обходит комнаты в цикле. Что написать, чтобы пропустить пустую комнату, прекратить обход, закончить весь метод?', points: ['пропустить комнату — continue', 'прекратить обход — break, выходит только из ближайшего цикла', 'закончить метод — return'] },
    { id: 't08-r2', name: 'goto', q: 'Что делает goto и почему его избегают?', points: ['прыгает на метку в том же методе', 'порядок выполнения становится трудно проследить', 'допустимо для выхода из нескольких вложенных циклов'] },
  ],
  quiz: [
    { id: 't08-q1', q: 'Что напечатает программа?', code: 'for (int i = 0; i < 5; i++)\n{\n    if (i == 2) continue;\n    if (i == 4) break;\n    Console.Write(i);\n}', options: ['0134', '013', '01', '0123'], a: 1, why: 'Двойку пропустили, на четвёрке вышли', run: true },
    { id: 't08-q2', q: 'break внутри вложенного цикла', options: ['Завершит оба цикла', 'Завершит только внутренний', 'Завершит метод', 'Не соберётся'], a: 1, why: 'break относится к ближайшему циклу или switch' },
    { id: 't08-q3', q: 'Чем return отличается от break?', options: ['Ничем', 'return выходит из метода целиком', 'return работает только в Main', 'break возвращает значение'], a: 1, why: 'break завершает только цикл, код после цикла продолжится' },
    { id: 't08-q4', q: 'Почему goto не советуют использовать?', options: ['Он медленный', 'Его нет в C#', 'Код с прыжками тяжело читать и проверять', 'Он работает только в циклах'], a: 2, why: 'Оператор есть и работает, но запутывает порядок выполнения' },
  ],
  flow: '1 b a 2 r1 3 r2',
  sheet: [
    { t: '<b>break</b>: выйти из цикла, <b>continue</b> — к следующему повтору, <b>return</b> — выйти из метода, <b>goto</b> — прыжок на метку' },
    { t: 'break и continue действуют на ближайший цикл' },
  ],
};
