import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t03: Topic = {
  id: 't03', n: 3, tier: 2,
  title: 'static и enum',
  sub: 'Статичные классы, методы и поля, перечисления, замена строк на enum',
  core: [
    {
      h: 'Свой метод',
      t: 'Чтобы говорить про <code>static</code>, нужен метод. Метод — именованный кусок кода. Перед именем стоит тип результата, в скобках параметры. <code>return</code> отдаёт результат. Если отдавать нечего, пишут <code>void</code>',
      code: 'class Program\n{\n    static int Damage(int power, int armor)\n    {\n        return power - armor;\n    }\n\n    static void Main()\n    {\n        Console.WriteLine(Damage(20, 5));\n    }\n}',
      out: '15',
    },
    {
      h: 'Что значит static',
      t: 'Обычные поля и методы принадлежат конкретному объекту. Статические принадлежат самому классу и существуют в одном экземпляре на всю программу. К ним обращаются через имя класса: <code>Math.Max</code>, <code>Console.WriteLine</code>. Объект создавать не нужно<br><br>В примере <code>new Enemy()</code> создаёт объект, а <code>public</code> разрешает обращаться к полю снаружи класса. Подробно об этом в следующей теме',
      code: 'class Enemy\n{\n    public static int Count = 0;\n    public string Name;\n}\n\nclass Program\n{\n    static void Main()\n    {\n        Enemy a = new Enemy();\n        a.Name = "Орк";\n        Enemy.Count++;\n        Enemy b = new Enemy();\n        b.Name = "Волк";\n        Enemy.Count++;\n        Console.WriteLine($"{a.Name}, {b.Name}, всего {Enemy.Count}");\n    }\n}',
      out: 'Орк, Волк, всего 2',
    },
    {
      h: 'Статический метод не видит обычные поля',
      t: 'Обычное поле лежит в объекте, а статический метод вызывают без объекта. Поэтому он не знает, чьё поле брать. Именно поэтому <code>Main</code> может напрямую вызывать только статические методы своего класса',
      code: 'class Program\n{\n    int hp = 100;\n\n    static void Main()\n    {\n        Console.WriteLine(hp);\n    }\n}',
      err: 'CS0120',
    },
    {
      h: 'Статический класс',
      t: 'Класс со словом <code>static</code> содержит только статические члены, создать его объект нельзя, наследоваться от него тоже. Так делают наборы полезных функций, например <code>Math</code><br><br>Стрелка <code>=></code> — короткая запись метода из одной строки: справа то, что он вернёт',
      code: 'static class Dice\n{\n    public const int Sides = 6;\n    public static bool IsCrit(int roll) => roll == Sides;\n}\n\nclass Program\n{\n    static void Main()\n    {\n        Console.WriteLine(Dice.IsCrit(6));\n    }\n}',
      out: 'True',
    },
    {
      h: 'enum: свой список вариантов',
      t: '<code>enum</code>: тип, у которого несколько именованных значений. Внутри это целые числа, счёт с нуля. Это значимый тип<br><br>В примере выше была запись <code>=> выражение</code>. Это короткая форма метода с одним <code>return</code>',
      code: 'enum Weapon { Sword, Bow, Staff }\n\nclass Program\n{\n    static void Main()\n    {\n        Weapon w = Weapon.Bow;\n        Console.WriteLine(w);\n        Console.WriteLine((int)w);\n        Console.WriteLine((Weapon)2);\n    }\n}',
      out: 'Bow\n1\nStaff',
    },
    {
      h: 'Зачем менять строки на enum',
      t: 'Со строкой опечатку <code>"sowrd"</code> компилятор не заметит, программа просто поведёт себя неправильно. С <code>enum</code> опечатка не соберётся, редактор подсказывает варианты, а сравнение чисел быстрее сравнения текста. <code>enum</code> хорошо сочетается со <code>switch</code>',
      code: 'enum State { Idle, Run, Dead }\n\nclass Program\n{\n    static string Say(State s)\n    {\n        switch (s)\n        {\n            case State.Idle: return "стоит";\n            case State.Run: return "бежит";\n            default: return "лежит";\n        }\n    }\n\n    static void Main()\n    {\n        Console.WriteLine(Say(State.Run));\n    }\n}',
      out: 'бежит',
    },
  ],
  tasks: [
    {
      id: 't03-a', title: 'Метод Clamp',
      task: 'Допиши метод <code>Clamp</code>: он возвращает <code>value</code>, но не меньше <code>min</code> и не больше <code>max</code>. Должно вывести <code>100</code>, <code>0</code>, <code>55</code>',
      start: 'class Program\n{\n    static int Clamp(int value, int min, int max)\n    {\n        return value;\n    }\n\n    static void Main()\n    {\n        Console.WriteLine(Clamp(130, 0, 100));\n        Console.WriteLine(Clamp(-20, 0, 100));\n        Console.WriteLine(Clamp(55, 0, 100));\n    }\n}',
      check: { output: '100\n0\n55', contains: ['Clamp(130, 0, 100)', 'Clamp(-20, 0, 100)'], notContains: ['Math.Clamp'] },
      hint: 'Два if с return до последней строки',
      solution: 'class Program\n{\n    static int Clamp(int value, int min, int max)\n    {\n        if (value < min) return min;\n        if (value > max) return max;\n        return value;\n    }\n\n    static void Main()\n    {\n        Console.WriteLine(Clamp(130, 0, 100));\n        Console.WriteLine(Clamp(-20, 0, 100));\n        Console.WriteLine(Clamp(55, 0, 100));\n    }\n}',
    },
    {
      id: 't03-b', title: 'Строки в enum', again: true,
      task: 'Сейчас редкость предмета — строка. Создай <code>enum Rarity</code> со значениями <code>Common</code>, <code>Rare</code>, <code>Epic</code> и переделай метод <code>Price</code>, чтобы он принимал <code>Rarity</code>. Вывод не меняется: <code>10</code>, <code>50</code>, <code>200</code>',
      start: 'class Program\n{\n    static int Price(string rarity)\n    {\n        switch (rarity)\n        {\n            case "common": return 10;\n            case "rare": return 50;\n            default: return 200;\n        }\n    }\n\n    static void Main()\n    {\n        Console.WriteLine(Price("common"));\n        Console.WriteLine(Price("rare"));\n        Console.WriteLine(Price("epic"));\n    }\n}',
      check: { output: '10\n50\n200', contains: ['enum Rarity', 'Price(Rarity ', 'Rarity.Epic'], notContains: ['"common"', '"rare"', '"epic"'] },
      hint: 'enum объявляется вне класса Program. В case пиши Rarity.Common',
      solution: 'enum Rarity { Common, Rare, Epic }\n\nclass Program\n{\n    static int Price(Rarity rarity)\n    {\n        switch (rarity)\n        {\n            case Rarity.Common: return 10;\n            case Rarity.Rare: return 50;\n            default: return 200;\n        }\n    }\n\n    static void Main()\n    {\n        Console.WriteLine(Price(Rarity.Common));\n        Console.WriteLine(Price(Rarity.Rare));\n        Console.WriteLine(Price(Rarity.Epic));\n    }\n}',
    },
    {
      id: 't03-c', title: 'Счётчик на весь класс',
      task: 'Напиши статический класс <code>Score</code> со статическим полем <code>Total</code> и статическим методом <code>Add(int points)</code>, который прибавляет очки. Проверка вызовет его три раза и напечатает <code>60</code>',
      start: '',
      harness: 'Score.Add(10);\nScore.Add(20);\nScore.Add(30);\nConsole.WriteLine(Score.Total);',
      check: { output: '60', contains: ['static class Score', 'static void Add('] },
      hint: 'Всё внутри public static: public static int Total; public static void Add(int points) { ... }',
      solution: 'static class Score\n{\n    public static int Total = 0;\n\n    public static void Add(int points)\n    {\n        Total += points;\n    }\n}',
    },
  ],
  minor: [
    { h: 'Свои числа в enum', t: '<code>enum Hp { Low = 10, High = 100 }</code>. Если задать только первое, дальше пойдёт по порядку' },
    { h: 'Текст в enum', t: '<code>Enum.TryParse("Bow", out Weapon w)</code> превращает строку в значение, <code>Enum.GetValues</code> отдаёт все варианты' },
    { h: 'Статический конструктор', t: 'Метод <code>static Имя()</code> без параметров. Срабатывает один раз, перед первым обращением к классу' },
    { h: 'const и static', t: 'Константа и так принадлежит классу, слово <code>static</code> к ней не пишут' },
  ],
  recall: [
    { id: 't03-r1', name: 'Count и Name', q: 'Создали трёх врагов. Сколько в программе полей Count и сколько Name? Почему к Count обращаются Enemy.Count?', code: 'class Enemy\n{\n    public static int Count;\n    public string Name;\n}', points: ['Count одно, static принадлежит классу', 'Name три, по одному на объект', 'поэтому Count вызывают через имя класса, объект не нужен'] },
    { id: 't03-r2', name: 'static и поля объекта', q: 'Почему статический метод не может обратиться к обычному полю своего класса?', points: ['обычное поле лежит внутри объекта', 'статический метод вызывают без объекта', 'непонятно, у какого объекта брать поле'] },
    { id: 't03-r3', name: 'Строка или enum', q: 'Чем второй вариант надёжнее первого?', code: 'if (state == "runing") { }\nif (state == State.Run) { }', points: ['в строке опечатка, и компилятор её не заметит', 'с enum опечатка не соберётся', 'все варианты перечислены в одном месте'] },
    { id: 't03-r4', name: 'Статический класс', q: 'Что нельзя сделать со статическим классом?', points: ['создать объект через new', 'наследоваться от него', 'добавить в него обычные, нестатические члены'] },
  ],
  quiz: [
    { id: 't03-q1', q: 'Что напечатает программа?', code: 'Console.WriteLine((int)Day.Wed);\nenum Day { Mon, Tue, Wed }', options: ['3', '2', 'Wed', COMPILE], a: 1, why: 'Счёт с нуля: Mon 0, Tue 1, Wed 2', run: true },
    { id: 't03-q2', q: 'Сколько копий статического поля будет при 10 объектах класса?', options: ['10', '1', '11', '0'], a: 1, why: 'Статическое поле одно на класс, сколько бы объектов ни было' },
    { id: 't03-q3', q: 'Что из этого статический метод?', options: ['bag.Add("меч")', 'name.ToUpper()', 'Math.Max(1, 2)', 'list.Remove(5)'], a: 2, why: 'Math — имя класса, а не объекта' },
    { id: 't03-q4', q: 'enum — это какой тип?', options: ['Ссылочный', 'Значимый', 'Строковый', 'Статический класс'], a: 1, why: 'Внутри хранится целое число, по умолчанию int' },
    { id: 't03-q5', q: 'Что будет?', code: 'var m = new Tools();\nConsole.WriteLine("ок");\nstatic class Tools { }', options: ['ок', 'Пустая строка', COMPILE, 'NullReferenceException'], a: 2, why: 'Объект статического класса создать нельзя', run: true },
    { id: 't03-q6', q: 'Почему Main объявлен static?', options: ['Чтобы работал быстрее', 'Его вызывают до того, как создан хоть один объект', 'Иначе он не вернёт значение', 'Это просто традиция'], a: 1, why: 'В момент запуска объектов ещё нет, поэтому точка входа принадлежит классу' },
  ],
  flow: '1 a 2 3 r2 4 c r1 r4 5 6 b r3',
  sheet: [
    { t: '<b>static</b>: принадлежит классу, одна копия, вызов через имя класса', code: 'Enemy.Count++;\nMath.Max(a, b);' },
    { t: 'Статический метод не видит обычные поля: объекта нет' },
    { t: 'Статический класс: только статические члены, без new и без наследников' },
    { t: '<b>enum</b>: набор именованных чисел, счёт с нуля, значимый тип', code: 'enum State { Idle, Run, Dead }\nState s = State.Run;' },
  ],
};
