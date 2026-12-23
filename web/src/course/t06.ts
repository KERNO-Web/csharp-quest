import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t06: Topic = {
  id: 't06', n: 6, tier: 2,
  title: 'Преобразование типов, boxing, const',
  sub: 'Явные и неявные преобразования, boxing и unboxing, const, readonly',
  core: [
    {
      h: 'Неявное и явное преобразование',
      t: 'Из меньшего типа в больший компилятор переводит сам: <code>int</code> → <code>long</code> → <code>double</code>. Данные не теряются, поэтому писать ничего не надо. Это неявное преобразование<br><br>Обратно нужно явное: тип в скобках перед значением. Так ты подтверждаешь, что согласен на потерю. <code>(int)</code> отбрасывает дробную часть, а не округляет',
      code: 'int hp = 10;\ndouble d = hp;\nint back = (int)9.99;\nConsole.WriteLine(d / 4);\nConsole.WriteLine(back);',
      out: '2.5\n9',
    },
    {
      h: 'Без скобок не соберётся',
      t: 'Попытка положить <code>double</code> в <code>int</code> без явного преобразования — ошибка компиляции, даже если число целое',
      code: 'double d = 5.0;\nint x = d;\nConsole.WriteLine(x);',
      err: 'CS0266',
    },
    {
      h: 'Текст в число',
      t: 'Скобками текст в число не превратить. Есть два способа<br><code>int.Parse(s)</code> возвращает число, а на плохом тексте роняет программу с <code>FormatException</code><br><code>int.TryParse(s, out int n)</code> возвращает <code>true</code> или <code>false</code> и не падает. Число кладёт в <code>n</code>. Слово <code>out</code> значит, что метод сам запишет значение в эту переменную, подробно в теме «Методы и параметры»<br><br>Для ввода от пользователя бери <code>TryParse</code>',
      code: 'bool ok = int.TryParse("12a", out int n);\nConsole.WriteLine(ok);\nConsole.WriteLine(n);\nConsole.WriteLine(int.Parse("40") + 2);',
      out: 'False\n0\n42',
    },
    {
      h: 'Boxing и unboxing',
      t: '<b>Boxing</b> (упаковка): значимый тип кладут в переменную типа <code>object</code>. В куче создаётся объект, в него копируется значение. Происходит неявно<br><b>Unboxing</b> (распаковка): значение достают обратно. Только явно и только в тот же самый тип, иначе <code>InvalidCastException</code><br><br>Упаковка создаёт лишние объекты и замедляет программу, поэтому её избегают. Пример на экзамене почти всегда такой',
      code: 'int a = 5;\nobject box = a;\na = 100;\nint b = (int)box;\nConsole.WriteLine(b);',
      out: '5',
    },
    {
      h: 'Распаковка не в тот тип',
      t: 'Внутри лежит <code>int</code>, и достать можно только <code>int</code>. Хотя обычный <code>int</code> в <code>long</code> переводится свободно, при распаковке это не работает',
      code: 'object box = 5;\nlong x = (long)box;\nConsole.WriteLine(x);',
      crash: 'InvalidCastException',
    },
    {
      h: 'const и readonly',
      t: '<b>const</b>: значение известно при компиляции и не меняется никогда. Задаётся сразу<br><b>readonly</b>: поле класса, которому можно присвоить значение при объявлении или в конструкторе, а потом нельзя. Значение вычисляется при запуске, у разных объектов может быть разным<br><br>Конструктор — метод, который срабатывает при создании объекта, это тема «Конструкторы»',
      code: 'const int MaxHp = 100;\nMaxHp = 200;',
      err: 'CS0131',
    },
  ],
  tasks: [
    {
      id: 't06-a', title: 'Процент здоровья',
      task: 'Посчитай, сколько процентов здоровья осталось, и выведи целое число с отброшенной дробью и знаком процента: <code>66%</code>. Типы <code>hp</code> и <code>max</code> не меняй',
      start: 'int hp = 2;\nint max = 3;\n\n',
      check: { output: '66%', contains: ['int hp = 2', 'int max = 3', '(int)'] },
      hint: 'hp / max даст 0. Сделай (double)hp / max * 100, потом результат целиком приведи к int',
      solution: 'int hp = 2;\nint max = 3;\n\nint percent = (int)((double)hp / max * 100);\nConsole.WriteLine($"{percent}%");',
    },
    {
      id: 't06-b', title: 'Безопасный ввод', again: true,
      task: 'С клавиатуры приходит текст <code>сорок</code>. Прочитай строку, попробуй превратить в число через <code>TryParse</code> и выведи сначала результат попытки, потом число. Должно получиться <code>False</code> и <code>0</code>',
      start: 'string input = Console.ReadLine();\n\n', stdin: 'сорок',
      check: { output: 'False\n0', contains: ['int.TryParse(input'] },
      hint: 'bool ok = int.TryParse(input, out int n); потом два WriteLine',
      solution: 'string input = Console.ReadLine();\nbool ok = int.TryParse(input, out int n);\nConsole.WriteLine(ok);\nConsole.WriteLine(n);',
    },
    {
      id: 't06-c', title: 'Упакуй и распакуй', again: true,
      task: 'Упакуй <code>score</code> в переменную <code>box</code> типа <code>object</code>, потом распакуй в новую переменную <code>copy</code> и выведи <code>copy + 1</code>',
      start: 'int score = 41;\n\n',
      check: { output: '42', contains: ['object box = score', '(int)box', 'copy + 1'] },
      hint: 'object box = score; int copy = (int)box;',
      solution: 'int score = 41;\nobject box = score;\nint copy = (int)box;\nConsole.WriteLine(copy + 1);',
    },
  ],
  minor: [
    { h: 'Convert', t: '<code>Convert.ToInt32("5")</code> работает как <code>Parse</code>, но <code>null</code> превращает в 0. А <code>Convert.ToInt32(2.7)</code> округляет до 3, в отличие от <code>(int)2.7</code>' },
    { h: 'is и as', t: '<code>box is int</code> проверяет тип, <code>obj as Hero</code> пробует привести и даёт <code>null</code> при неудаче. Понадобятся в теме «Наследование»' },
    { h: 'char и int', t: '<code>char</code> неявно превращается в свой код: <code>\'A\' + 1</code> равно 66. Обратно: <code>(char)66</code> даст <code>B</code>' },
  ],
  recall: [
    { id: 't06-r1', name: 'boxing и unboxing', q: 'Что происходит в строках 2 и 3, как это называется и почему строка 4 уронит программу?', code: 'int a = 5;\nobject o = a;\nint b = (int)o;\nlong c = (long)o;', points: ['строка 2 — boxing, значение копируется в объект в куче', 'строка 3 — unboxing, нужен тип в скобках', 'внутри лежит int, распаковать можно только в int', 'будет InvalidCastException'] },
    { id: 't06-r2', name: 'const и readonly', q: 'Максимум игроков в игре всегда 4, а имя сервера задаётся при запуске. Что из этого const, что readonly и почему?', points: ['4 — const, значение известно при компиляции', 'имя сервера — readonly, оно станет известно только при запуске', 'readonly задаётся при объявлении или в конструкторе, потом не меняется'] },
    { id: 't06-r3', name: 'Преобразования', q: 'Когда преобразование неявное, а когда нужны скобки? Что теряется?', points: ['из меньшего типа в больший неявно', 'из большего в меньший явно, тип в скобках', 'при (int) дробная часть отбрасывается'] },
    { id: 't06-r4', name: 'Parse и TryParse', q: 'Чем int.Parse отличается от int.TryParse и что брать для ввода от пользователя?', points: ['Parse на плохом тексте бросает FormatException', 'TryParse возвращает bool, число кладёт в out', 'для ввода пользователя TryParse'] },
  ],
  quiz: [
    { id: 't06-q1', q: 'Что напечатает программа?', code: 'double d = 7.9;\nint x = (int)d;\nConsole.WriteLine(x);', options: ['8', '7', '7.9', COMPILE], a: 1, why: 'Приведение к int отбрасывает дробную часть, округления нет', run: true },
    { id: 't06-q2', q: 'Что такое boxing?', options: ['Превращение строки в число', 'Помещение значимого типа в object с созданием объекта в куче', 'Копирование массива', 'Запрет менять переменную'], a: 1, why: 'Обратная операция — unboxing, она требует явного приведения к исходному типу' },
    { id: 't06-q3', q: 'Что будет?', code: 'object o = 3;\ndouble d = (double)o;\nConsole.WriteLine(d);', options: ['3', '3.0', 'InvalidCastException', COMPILE], a: 2, why: 'Внутри int, распаковать можно только в int. Компилятор этого не видит, падает уже во время работы' },
    { id: 't06-q4', q: 'Чем readonly отличается от const?', options: ['Ничем', 'readonly можно задать в конструкторе, const только сразу при объявлении', 'const можно менять в методах', 'readonly работает только с числами'], a: 1, why: 'const известна при компиляции, readonly получает значение при создании объекта' },
    { id: 't06-q5', q: 'Какое преобразование неявное?', options: ['double в int', 'long в int', 'int в double', 'string в int'], a: 2, why: 'Из меньшего типа в больший без потерь — автоматически' },
    { id: 't06-q6', q: 'Что сделает int.TryParse("abc", out int n)?', options: ['Уронит программу', 'Вернёт false, n станет 0', 'Вернёт null', 'Вернёт -1'], a: 1, why: 'Падает Parse, а TryParse сообщает о неудаче через false' },
  ],
  flow: '1 2 a 3 b r3 r4 4 5 c r1 6 r2',
  sheet: [
    { t: 'Меньший тип в больший сам, обратно через скобки, дробь отбрасывается', code: 'double d = 5;\nint x = (int)9.99; // 9' },
    { t: 'Parse падает на плохом тексте, TryParse возвращает false', code: 'if (int.TryParse(s, out int n)) { }' },
    { t: '<b>Boxing</b>: значение в object, неявно, объект в куче. <b>Unboxing</b>: обратно, явно, только в тот же тип', code: 'object o = 5;\nint x = (int)o;' },
    { t: '<b>const</b>: при компиляции, навсегда. <b>readonly</b> — поле, задаётся при объявлении или в конструкторе' },
  ],
};
