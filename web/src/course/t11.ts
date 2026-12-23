import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t11: Topic = {
  id: 't11', n: 11, tier: 2,
  title: 'Конструкторы',
  sub: 'Конструктор, this, base, порядок вызова при наследовании',
  core: [
    {
      h: 'Конструктор задаёт начальное состояние',
      t: 'Это метод, который срабатывает при <code>new</code>. Имя совпадает с именем класса, тип результата не пишут, даже <code>void</code>. Через параметры он требует нужные данные сразу, и забыть их нельзя',
      code: 'class Monster\n{\n    public string Name;\n    public int Hp;\n\n    public Monster(string name, int hp)\n    {\n        Name = name;\n        Hp = hp;\n    }\n}\n\nclass Program\n{\n    static void Main()\n    {\n        var m = new Monster("Орк", 50);\n        Console.WriteLine($"{m.Name} {m.Hp}");\n    }\n}',
      out: 'Орк 50',
    },
    {
      h: 'Пустой конструктор пропадает',
      t: 'Пока конструкторов нет, компилятор сам добавляет пустой, поэтому <code>new Monster()</code> работает. Как только написал свой с параметрами, пустого больше нет. Нужны оба — напиши оба',
      code: 'var m = new Monster();\nConsole.WriteLine("ок");\n\nclass Monster\n{\n    public int Hp;\n    public Monster(int hp) { Hp = hp; }\n}',
      err: 'CS7036',
    },
    {
      h: 'this: два смысла',
      t: 'Первый: <code>this.hp = hp;</code> слева поле объекта, справа параметр. Нужно, когда имена совпали<br>Второй: <code>: this(...)</code> после скобок вызывает другой конструктор этого же класса, чтобы не повторять код',
      code: 'class Monster\n{\n    string name;\n    int hp;\n\n    public Monster(string name, int hp)\n    {\n        this.name = name;\n        this.hp = hp;\n    }\n\n    public Monster(string name) : this(name, 10) { }\n\n    public void Show() { Console.WriteLine($"{name} {hp}"); }\n}\n\nclass Program\n{\n    static void Main()\n    {\n        new Monster("Орк", 50).Show();\n        new Monster("Слизь").Show();\n    }\n}',
      out: 'Орк 50\nСлизь 10',
    },
    {
      h: 'base: конструктор родителя',
      t: 'Запись <code>class Boss : Monster</code> значит, что <code>Boss</code> получает всё от <code>Monster</code>. Это наследование, оно подробно в теме «Наследование». Конструкторы не наследуются, поэтому потомок вызывает конструктор родителя через <code>: base(...)</code><br><br>Порядок всегда один: сначала родитель, потом потомок',
      code: 'class Monster\n{\n    public int Hp;\n    public Monster(int hp)\n    {\n        Hp = hp;\n        Console.WriteLine("Monster");\n    }\n}\n\nclass Boss : Monster\n{\n    public Boss() : base(500)\n    {\n        Console.WriteLine("Boss");\n    }\n}\n\nclass Program\n{\n    static void Main()\n    {\n        var b = new Boss();\n        Console.WriteLine(b.Hp);\n    }\n}',
      out: 'Monster\nBoss\n500',
    },
  ],
  tasks: [
    {
      id: 't11-a', title: 'Добавь конструктор',
      task: 'Сейчас объект заполняют по полям. Добавь конструктор и создай меч одной строкой <code>new Weapon("Меч", 12)</code>. Вывод прежний: <code>Меч 12</code>',
      start: 'class Weapon\n{\n    public string Name;\n    public int Power;\n}\n\nclass Program\n{\n    static void Main()\n    {\n        var w = new Weapon();\n        w.Name = "Меч";\n        w.Power = 12;\n        Console.WriteLine($"{w.Name} {w.Power}");\n    }\n}',
      check: { output: 'Меч 12', contains: ['public Weapon(string ', 'new Weapon("Меч", 12)'], notContains: ['w.Name =', 'w.Power ='] },
      hint: 'public Weapon(string name, int power) { Name = name; Power = power; }',
      solution: 'class Weapon\n{\n    public string Name;\n    public int Power;\n\n    public Weapon(string name, int power)\n    {\n        Name = name;\n        Power = power;\n    }\n}\n\nclass Program\n{\n    static void Main()\n    {\n        var w = new Weapon("Меч", 12);\n        Console.WriteLine($"{w.Name} {w.Power}");\n    }\n}',
    },
    {
      id: 't11-b', title: 'Три способа создать героя', again: true,
      task: 'Напиши класс <code>Hero</code> с полями <code>Name</code>, <code>Hp</code>, <code>Level</code> и тремя конструкторами: все три параметра; имя и здоровье (уровень 1); только имя (здоровье 100, уровень 1). Два коротких должны вызывать другой через <code>this</code>',
      start: '',
      harness: 'foreach (var h in new[] { new Hero("Тор", 200, 5), new Hero("Лара", 80), new Hero("Гость") })\n    Console.WriteLine($"{h.Name} {h.Hp} {h.Level}");',
      check: { output: 'Тор 200 5\nЛара 80 1\nГость 100 1', contains: [': this('] },
      hint: 'public Hero(string name, int hp) : this(name, hp, 1) { }',
      solution: 'class Hero\n{\n    public string Name;\n    public int Hp;\n    public int Level;\n\n    public Hero(string name, int hp, int level)\n    {\n        Name = name;\n        Hp = hp;\n        Level = level;\n    }\n\n    public Hero(string name, int hp) : this(name, hp, 1) { }\n\n    public Hero(string name) : this(name, 100, 1) { }\n}',
    },
    {
      id: 't11-c', title: 'Маг через base', again: true,
      task: 'Допиши класс <code>Mage</code>, наследника <code>Hero</code>. У него есть поле <code>Mana</code>, а конструктор принимает имя и ману. Здоровье мага всегда 60, его передай в конструктор родителя',
      start: 'class Hero\n{\n    public string Name;\n    public int Hp;\n    public Hero(string name, int hp) { Name = name; Hp = hp; }\n}\n\nclass Mage : Hero\n{\n\n}',
      harness: 'var m = new Mage("Мерлин", 150);\nConsole.WriteLine($"{m.Name} {m.Hp} {m.Mana}");',
      check: { output: 'Мерлин 60 150', contains: [': base('] },
      hint: 'public Mage(string name, int mana) : base(name, 60) { Mana = mana; }',
      solution: 'class Hero\n{\n    public string Name;\n    public int Hp;\n    public Hero(string name, int hp) { Name = name; Hp = hp; }\n}\n\nclass Mage : Hero\n{\n    public int Mana;\n\n    public Mage(string name, int mana) : base(name, 60)\n    {\n        Mana = mana;\n    }\n}',
    },
  ],
  minor: [
    { h: 'Основной конструктор', t: 'Новая короткая форма: <code>class Point(int x, int y) { }</code>. Параметры видны во всём классе. В учебниках встречается редко' },
    { h: 'Приватный конструктор', t: 'Запрещает создавать объекты снаружи. Так делают классы, у которых должен быть ровно один объект' },
    { h: 'Порядок инициализации', t: 'Сначала значения полей при объявлении, потом тело конструктора' },
    { h: 'Финализатор', t: '<code>~Monster()</code> вызывается сборщиком мусора перед удалением. Самому писать почти никогда не нужно' },
  ],
  recall: [
    { id: 't11-r1', name: 'Пропавший new', q: 'Почему раньше new Monster() работал, а после добавления конструктора с параметром перестал?', points: ['пустой конструктор компилятор добавляет сам, только если своих нет', 'написал свой — пустой пропал', 'если нужен, его надо написать явно'] },
    { id: 't11-r2', name: 'Порядок конструкторов', q: 'Что напечатается при new C() и почему в таком порядке?', code: 'class A { public A() { Console.Write("A"); } }\nclass B : A { public B() { Console.Write("B"); } }\nclass C : B { public C() { Console.Write("C"); } }', points: ['напечатает ABC', 'сначала работает конструктор родителя, потом потомка'] },
    { id: 't11-r3', name: 'this и base', q: 'Чем : this(...) отличается от : base(...)?', points: ['this вызывает другой конструктор этого же класса', 'base вызывает конструктор родителя'] },
  ],
  quiz: [
    { id: 't11-q1', q: 'Какой тип результата у конструктора?', options: ['void', 'Имя класса', 'Его не пишут вообще', 'object'], a: 2, why: 'Если написать void, получится обычный метод и ошибка компиляции' },
    { id: 't11-q2', q: 'Что напечатает программа?', code: 'new B();\nclass A { public A() { Console.Write("1"); } }\nclass B : A { public B() { Console.Write("2"); } }', options: ['2', '21', '12', '1'], a: 2, why: 'Конструктор родителя вызывается первым, даже если base не написан', run: true },
    { id: 't11-q3', q: 'Что будет?', code: 'new Dog();\nclass Animal { public Animal(string name) { } }\nclass Dog : Animal { }', options: ['Объект с name = null', COMPILE, 'Пустая строка', 'NullReferenceException'], a: 1, why: 'У Animal нет пустого конструктора, значит, Dog обязан вызвать base(...) с именем', run: true },
    { id: 't11-q4', q: 'Наследуются ли конструкторы?', options: ['Да, все', 'Нет, потомок пишет свои и вызывает base', 'Только пустой', 'Только public'], a: 1, why: 'Поля и методы наследуются, конструкторы нет' },
    { id: 't11-q5', q: 'Зачем this в строке this.hp = hp?', options: ['Создаёт новый объект', 'Отличает поле от параметра с тем же именем', 'Делает поле статическим', 'Вызывает конструктор'], a: 1, why: 'Без this параметр присвоился бы сам себе, а поле осталось бы нулевым' },
  ],
  flow: '1 a 2 r1 3 b 4 r2 c r3',
  sheet: [
    { t: 'Конструктор: имя как у класса, без типа результата, вызывается при new', code: 'public Hero(string name) { Name = name; }' },
    { t: 'Написал свой — пустой конструктор пропал' },
    { t: '<code>: this(...)</code>: другой конструктор этого класса, <code>: base(...)</code> — конструктор родителя', code: 'public Mage(string n) : base(n, 60) { }' },
    { t: 'Порядок: сначала родитель, потом потомок. Конструкторы не наследуются' },
  ],
};
