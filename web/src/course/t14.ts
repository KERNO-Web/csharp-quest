import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t14: Topic = {
  id: 't14', n: 14, tier: 2,
  title: 'Виртуальные методы',
  sub: 'virtual, override, new, base.Method()',
  core: [
    {
      h: 'virtual разрешает, override заменяет',
      t: '<code>virtual</code> у метода родителя значит «потомок может переделать». <code>override</code> у потомка — собственно переделка. Имя, параметры и тип результата должны совпадать<br><br>Кто не переопределил, пользуется версией родителя',
      code: 'class Monster\n{\n    public virtual void Attack() { Console.WriteLine("Бьёт лапой"); }\n}\nclass Dragon : Monster\n{\n    public override void Attack() { Console.WriteLine("Дышит огнём"); }\n}\nclass Rat : Monster { }\n\nclass Program\n{\n    static void Main()\n    {\n        Monster[] all = { new Dragon(), new Rat() };\n        foreach (Monster m in all) m.Attack();\n    }\n}',
      out: 'Дышит огнём\nБьёт лапой',
    },
    {
      h: 'Без virtual переопределить нельзя',
      t: 'Если родитель не разрешил, <code>override</code> не соберётся',
      code: 'class Monster { public void Attack() { } }\nclass Dragon : Monster { public override void Attack() { } }\n\nclass Program { static void Main() { } }',
      err: 'CS0506',
    },
    {
      h: 'base.Метод(): дополнить, а не заменить',
      t: 'Внутри <code>override</code> можно вызвать версию родителя через <code>base</code> и добавить своё. Так не приходится копировать код',
      code: 'class Monster\n{\n    public virtual int Damage() { return 10; }\n}\nclass Boss : Monster\n{\n    public override int Damage() { return base.Damage() * 3; }\n}\n\nclass Program\n{\n    static void Main()\n    {\n        Monster m = new Boss();\n        Console.WriteLine(m.Damage());\n    }\n}',
      out: '30',
    },
    {
      h: 'override против new',
      t: '<code>new</code> не переопределяет, а прячет: у потомка появляется другой метод с тем же именем. Какой сработает, зависит от типа переменной. С <code>override</code> всегда работает версия настоящего объекта. Это любимый вопрос на экзамене',
      code: 'class A { public virtual string Hi() { return "A"; } }\nclass B : A { public override string Hi() { return "B"; } }\nclass C : A { public new string Hi() { return "C"; } }\n\nclass Program\n{\n    static void Main()\n    {\n        A b = new B();\n        A c = new C();\n        C real = new C();\n        Console.WriteLine($"{b.Hi()} {c.Hi()} {real.Hi()}");\n    }\n}',
      out: 'B A C',
    },
  ],
  tasks: [
    {
      id: 't14-a', title: 'Оживи слизь',
      task: 'Оба монстра говорят одно и то же. Добавь два слова, чтобы слизь отвечала по-своему. Вывод:<br><code>Рррр</code><br><code>Буль</code>',
      start: 'class Monster\n{\n    public string Voice() { return "Рррр"; }\n}\nclass Slime : Monster\n{\n    public string Voice() { return "Буль"; }\n}\n\nclass Program\n{\n    static void Main()\n    {\n        Monster[] all = { new Monster(), new Slime() };\n        foreach (Monster m in all) Console.WriteLine(m.Voice());\n    }\n}',
      check: { output: 'Рррр\nБуль', contains: ['virtual', 'override', 'Monster[] all'] },
      hint: 'virtual у родителя, override у потомка, оба после public',
      solution: 'class Monster\n{\n    public virtual string Voice() { return "Рррр"; }\n}\nclass Slime : Monster\n{\n    public override string Voice() { return "Буль"; }\n}\n\nclass Program\n{\n    static void Main()\n    {\n        Monster[] all = { new Monster(), new Slime() };\n        foreach (Monster m in all) Console.WriteLine(m.Voice());\n    }\n}',
    },
    {
      id: 't14-b', title: 'Броня', again: true,
      task: 'Допиши класс <code>Armored</code>: он получает урон на 5 меньше, но не меньше нуля. Само вычитание здоровья не повторяй, вызови версию родителя через <code>base</code>',
      start: 'class Unit\n{\n    public int Hp = 100;\n    public virtual void TakeDamage(int d) { Hp -= d; }\n}\n\nclass Armored : Unit\n{\n\n}',
      harness: 'Unit u = new Armored();\nu.TakeDamage(20);\nConsole.WriteLine(u.Hp);\nu.TakeDamage(3);\nConsole.WriteLine(u.Hp);',
      check: { output: '85\n85', contains: ['override void TakeDamage(', 'base.TakeDamage('] },
      hint: 'Посчитай уменьшенный урон, если меньше нуля — 0, потом base.TakeDamage(урон)',
      solution: 'class Unit\n{\n    public int Hp = 100;\n    public virtual void TakeDamage(int d) { Hp -= d; }\n}\n\nclass Armored : Unit\n{\n    public override void TakeDamage(int d)\n    {\n        int left = d - 5;\n        if (left < 0) left = 0;\n        base.TakeDamage(left);\n    }\n}',
    },
    {
      id: 't14-c', title: 'Своё ToString', again: true,
      task: 'У любого класса есть виртуальный метод <code>ToString()</code>, его вызывает <code>Console.WriteLine(объект)</code>. Напиши класс <code>Hero</code> с конструктором <code>(string name, int hp)</code>, который печатается как <code>Тор (100 HP)</code>',
      start: '',
      harness: 'Console.WriteLine(new Hero("Тор", 100));\nobject o = new Hero("Лара", 80);\nConsole.WriteLine(o);',
      check: { output: 'Тор (100 HP)\nЛара (80 HP)', contains: ['override string ToString()'] },
      hint: 'public override string ToString() { return $"..."; }',
      solution: 'class Hero\n{\n    string name;\n    int hp;\n\n    public Hero(string name, int hp)\n    {\n        this.name = name;\n        this.hp = hp;\n    }\n\n    public override string ToString()\n    {\n        return $"{name} ({hp} HP)";\n    }\n}',
    },
  ],
  minor: [
    { h: 'sealed override', t: 'Запрещает следующим потомкам переопределять метод дальше' },
    { h: 'Виртуальные свойства', t: '<code>public virtual int Power => 5;</code> переопределяются так же, как методы' },
    { h: 'Что нельзя сделать virtual', t: 'Статические и приватные методы, поля, конструкторы' },
    { h: 'Забыл override', t: 'Компилятор только предупредит и молча спрячет метод, как при <code>new</code>. Вызов через переменную родителя даст старую версию' },
  ],
  recall: [
    { id: 't14-r1', name: 'override и new', q: 'Что напечатает каждая строка и почему? В B стоит override, в C стоит new', code: 'A x = new B(); x.Hi();\nA y = new C(); y.Hi();', points: ['x.Hi() вызовет версию B, override смотрит на объект', 'y.Hi() вызовет версию A, new только прячет метод', 'с new решает тип переменной'] },
    { id: 't14-r2', name: 'base в override', q: 'Зачем внутри override вызывать base.TakeDamage(...)?', points: ['выполнить поведение родителя и добавить своё', 'не копировать его код', 'если родитель изменится, потомок получит изменения'] },
    { id: 't14-r3', name: 'Обычный метод', q: 'Почему override не соберётся, если у родителя обычный метод?', points: ['родитель должен разрешить замену словом virtual или abstract', 'обычный метод связывается рано, подменить его нельзя'] },
  ],
  quiz: [
    { id: 't14-q1', q: 'Что напечатает программа?', code: 'A a = new C();\nConsole.WriteLine(a.F());\nclass A { public virtual int F() { return 1; } }\nclass B : A { public override int F() { return 2; } }\nclass C : B { }', options: ['1', '2', '3', COMPILE], a: 1, why: 'У C своей версии нет, берётся ближайшая вверх по цепочке — из B', run: true },
    { id: 't14-q2', q: 'Чем new отличается от override?', options: ['Ничем', 'new прячет метод, и выбор идёт по типу переменной', 'new работает быстрее', 'override создаёт новый метод'], a: 1, why: 'override заменяет поведение для объекта целиком' },
    { id: 't14-q3', q: 'Что делает base.Attack()?', options: ['Вызывает метод текущего класса', 'Вызывает версию метода из родителя', 'Создаёт объект родителя', 'Вызывает конструктор'], a: 1, why: 'Конструктор родителя — это : base(...)' },
    { id: 't14-q4', q: 'Что напечатает программа?', code: 'A a = new B();\nConsole.WriteLine(a.F());\nclass A { public virtual int F() { return 10; } }\nclass B : A { public override int F() { return base.F() + 1; } }', options: ['10', '11', '1', COMPILE], a: 1, why: 'Версия B взяла 10 у родителя и прибавила 1', run: true },
    { id: 't14-q5', q: 'Обязан ли потомок переопределять virtual-метод?', options: ['Да', 'Нет, останется версия родителя', 'Только если класс abstract', 'Только один раз'], a: 1, why: 'Обязателен к переопределению только abstract-метод' },
  ],
  flow: '1 a 2 r3 3 b r2 4 r1 c',
  sheet: [
    { t: '<b>virtual</b> у родителя разрешает, <b>override</b> у потомка заменяет', code: 'public virtual void Attack() { }\npublic override void Attack() { }' },
    { t: 'Дополнить версию родителя', code: 'base.TakeDamage(d - 5);' },
    { t: '<b>override</b>: решает объект. <b>new</b> прячет — решает тип переменной' },
    { t: 'Свой текст для объекта', code: 'public override string ToString() { return Name; }' },
  ],
};
