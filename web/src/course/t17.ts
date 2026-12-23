import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t17: Topic = {
  id: 't17', n: 17, tier: 3,
  title: 'Структуры',
  sub: 'struct и отличия от class',
  core: [
    {
      h: 'struct копируется целиком',
      t: 'Структура похожа на класс: поля, методы, конструкторы. Главное отличие: это значимый тип. При присваивании и передаче в метод копируются все данные, поэтому копии независимы. Сравни с классом в теме «Класс и объект»',
      code: 'Point a = new Point(1, 2);\nPoint b = a;\nb.X = 99;\nConsole.WriteLine($"{a.X} {b.X}");\n\nstruct Point\n{\n    public int X;\n    public int Y;\n    public Point(int x, int y) { X = x; Y = y; }\n}',
      out: '1 99',
    },
    {
      h: 'Чем отличается от класса',
      t: 'Значимый тип, а класс ссылочный<br>Не может быть <code>null</code><br>Не наследуется от других структур и классов и сам не может быть родителем. Интерфейсы реализовывать может<br>Локальная переменная лежит в стеке, без нагрузки на сборщик мусора',
      code: 'struct A { }\nstruct B : A { }\n\nclass Program { static void Main() { } }',
      err: 'CS0527',
    },
    {
      h: 'Когда брать struct',
      t: 'Маленький набор данных, который ведёт себя как одно значение: координаты, цвет, размер. В Unity такие <code>Vector3</code> и <code>Color</code>. Если данных много, нужны наследники или объект меняют из разных мест — бери класс. По умолчанию класс',
    },
  ],
  tasks: [
    {
      id: 't17-a', title: 'Вектор',
      task: 'Напиши структуру <code>Vec</code> с полями <code>X</code>, <code>Y</code>, конструктором и методом <code>Add(Vec other)</code>, который возвращает новый вектор-сумму и не меняет исходный',
      start: '',
      harness: 'var a = new Vec(1, 2);\nvar b = new Vec(10, 20);\nvar c = a.Add(b);\nConsole.WriteLine($"{c.X} {c.Y} {a.X}");',
      check: { output: '11 22 1', contains: ['struct Vec'] },
      hint: 'return new Vec(X + other.X, Y + other.Y);',
      solution: 'struct Vec\n{\n    public int X;\n    public int Y;\n\n    public Vec(int x, int y)\n    {\n        X = x;\n        Y = y;\n    }\n\n    public Vec Add(Vec other)\n    {\n        return new Vec(X + other.X, Y + other.Y);\n    }\n}',
    },
  ],
  minor: [
    { h: 'readonly struct', t: 'Структура, поля которой нельзя менять после создания. Рекомендуемый вид' },
    { h: 'record', t: '<code>record Point(int X, int Y);</code>: класс, который сравнивается по содержимому, а не по ссылке. В программе первого семестра встречается редко' },
  ],
  recall: [
    { id: 't17-r1', name: 'struct и class', q: 'Что напечатается, если Point — struct, и что, если class? Почему?', code: 'Point a = new Point { X = 1 };\nPoint b = a;\nb.X = 5;\nConsole.WriteLine(a.X);', points: ['struct: 1, скопировались сами данные', 'class: 5, скопировалась ссылка на тот же объект'] },
    { id: 't17-r2', name: 'Точка и босс', q: 'Координаты точки и босс игры. Что сделать struct, что class и почему?', points: ['координаты — struct, маленький набор данных как одно значение', 'босс — class: много данных, есть наследование, его меняют из разных мест'] },
  ],
  quiz: [
    { id: 't17-q1', q: 'struct — это тип', options: ['Ссылочный', 'Значимый', 'Абстрактный', 'Статический'], a: 1, why: 'Поэтому при присваивании копируются данные' },
    { id: 't17-q2', q: 'Что напечатает программа?', code: 'var p = new P { X = 1 };\nMove(p);\nConsole.WriteLine(p.X);\nstatic void Move(P q) { q.X = 7; }\nstruct P { public int X; }', options: ['7', '1', '0', COMPILE], a: 1, why: 'В метод ушла копия структуры', run: true },
    { id: 't17-q3', q: 'Что структура может?', options: ['Наследоваться от класса', 'Быть родителем класса', 'Реализовать интерфейс', 'Быть null'], a: 2, why: 'Наследования у структур нет, интерфейсы разрешены' },
    { id: 't17-q4', q: 'Что лучше сделать структурой?', options: ['Игрока с инвентарём', 'Базовый класс врагов', 'Цвет из трёх чисел', 'Подключение к серверу'], a: 2, why: 'Мало данных, ведёт себя как одно значение' },
  ],
  flow: '1 r1 2 a 3 r2',
  sheet: [
    { t: '<b>struct</b>: значимый тип, копируется целиком. <b>class</b> — ссылочный' },
    { t: 'У struct нет наследования и null, интерфейсы можно' },
    { t: 'Брать для маленьких наборов данных: координаты, цвет', code: 'struct Point { public int X; public int Y; }' },
  ],
};
