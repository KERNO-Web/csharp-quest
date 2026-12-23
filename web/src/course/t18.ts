import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t18: Topic = {
  id: 't18', n: 18, tier: 3,
  title: 'abstract, sealed и object',
  sub: 'Абстрактные и бесплодные классы, базовый класс object',
  core: [
    {
      h: 'abstract и sealed',
      t: 'Два слова с противоположным смыслом<br><code>abstract</code>: класс нужен только ради потомков, сам объект не создать<br><code>sealed</code>, «запечатанный»: наоборот, объекты создавать можно, а потомков нет. В некоторых методичках такой класс называют бесплодным',
      say: 'от sealed-класса нельзя наследоваться, у abstract-класса нельзя создать объект. Оба слова сразу поставить нельзя. Запечатан, например, string',
      walk: [
        ['sealed class FinalBoss', 'Дальше наследовать нельзя'],
        ['class SuperBoss : FinalBoss', 'Попытка. Программа не соберётся'],
      ],
      code: 'sealed class FinalBoss { }\nclass SuperBoss : FinalBoss { }\n\nclass Program { static void Main() { } }',
      err: 'CS0509',
    },
    {
      h: 'object: предок всех типов',
      t: 'Если у класса не указан родитель, им становится <code>object</code>. В итоге от него происходит всё, даже <code>int</code>. Поэтому у любого объекта есть четыре готовых метода<br><code>ToString()</code>: превратить в текст<br><code>Equals(o)</code>: равен ли другому<br><code>GetHashCode()</code>: число для быстрого поиска в словаре<br><code>GetType()</code>: какого он типа на самом деле',
      say: 'ToString, Equals и GetHashCode можно переопределить, GetType нельзя. Equals у классов по умолчанию сравнивает ссылки',
      walk: [
        ['object o = new Cat();', 'В переменную <code>object</code> можно положить что угодно, в том числе кота'],
        ['o.GetType().Name', 'Узнаём настоящий тип: внутри кот'],
        ['Console.WriteLine(o);', 'Печатается то, что вернёт <code>ToString()</code>. Его не переделывали, поэтому вышло просто имя типа'],
        ['5.Equals(5)', 'Методы есть даже у числа'],
      ],
      code: 'object o = new Cat();\nConsole.WriteLine(o.GetType().Name);\nConsole.WriteLine(o);\nConsole.WriteLine(5.Equals(5));\n\nclass Cat { }',
      out: 'Cat\nCat\nTrue',
    },
    {
      h: 'Равны по содержимому',
      t: 'Две монеты по 5 рублей для людей одинаковые. Для C# это два разных объекта, и <code>Equals</code> скажет «не равны». Чтобы сравнивались значения, <code>Equals</code> переделывают<br><br>Вместе с ним всегда переделывают <code>GetHashCode</code>. Это число словарь использует как номер полки: у равных вещей полка должна быть одна, иначе он их не найдёт',
      say: 'равные по Equals объекты обязаны давать одинаковый GetHashCode',
      walk: [
        ['public override bool Equals(object obj)', 'Переделываем сравнение. Сравнить могут с чем угодно, поэтому тип <code>object</code>'],
        ['obj is Coin c && c.Value == Value', 'Это монета? И номинал такой же? Тогда равны'],
        ['public override int GetHashCode()', 'Номер полки берём от номинала: одинаковые монеты попадут на одну'],
        ['a == b', 'А <code>==</code> мы не трогали, он по-прежнему сравнивает адреса'],
      ],
      code: 'var a = new Coin { Value = 5 };\nvar b = new Coin { Value = 5 };\nConsole.WriteLine(a.Equals(b));\nConsole.WriteLine(a == b);\n\nclass Coin\n{\n    public int Value;\n    public override bool Equals(object obj) { return obj is Coin c && c.Value == Value; }\n    public override int GetHashCode() { return Value.GetHashCode(); }\n}',
      out: 'True\nFalse',
    },
  ],
  tasks: [
    {
      id: 't18-a', title: 'Одинаковые карты',
      task: 'Запечатай класс <code>Card</code> и сделай так, чтобы две карты с одинаковыми мастью и номиналом были равны через <code>Equals</code> и находились в списке через <code>Contains</code>',
      start: 'class Card\n{\n    public string Suit;\n    public int Rank;\n\n}',
      harness: 'var a = new Card { Suit = "пики", Rank = 7 };\nvar b = new Card { Suit = "пики", Rank = 7 };\nvar c = new Card { Suit = "черви", Rank = 7 };\nConsole.WriteLine(a.Equals(b));\nConsole.WriteLine(a.Equals(c));\nConsole.WriteLine(new List<Card> { a }.Contains(b));',
      check: { output: 'True\nFalse\nTrue', contains: ['sealed class Card', 'override bool Equals(', 'override int GetHashCode()'] },
      hint: 'obj is Card c && c.Suit == Suit && c.Rank == Rank. Для хеша: HashCode.Combine(Suit, Rank)',
      solution: 'sealed class Card\n{\n    public string Suit;\n    public int Rank;\n\n    public override bool Equals(object obj)\n    {\n        return obj is Card c && c.Suit == Suit && c.Rank == Rank;\n    }\n\n    public override int GetHashCode()\n    {\n        return HashCode.Combine(Suit, Rank);\n    }\n}',
    },
  ],
  minor: [
    { h: 'sealed override', t: 'Можно запечатать не класс, а один метод: дальше по цепочке его не переопределят' },
    { h: 'static class', t: 'Компилятор делает его одновременно abstract и sealed: ни объекта, ни потомков' },
    { h: 'ReferenceEquals', t: '<code>object.ReferenceEquals(a, b)</code> всегда сравнивает ссылки, даже если <code>==</code> переопределён' },
  ],
  recall: [
    { id: 't18-r1', name: 'abstract и sealed', q: 'Что из этого не соберётся и почему?', code: 'var x = new A();\nvar y = new S();\n\nabstract class A { }\nsealed class S { }\nclass B : A { }\nclass C : S { }', points: ['new A() — объект абстрактного класса создать нельзя', 'class C : S — от sealed наследоваться нельзя', 'остальное в порядке'] },
    { id: 't18-r2', name: 'Печать объекта', q: 'Почему Console.WriteLine(cat) печатает имя класса и как это изменить?', points: ['WriteLine вызывает ToString()', 'он достался от object и по умолчанию возвращает имя типа', 'переопределить: override string ToString()'] },
  ],
  quiz: [
    { id: 't18-q1', q: 'Что запрещает sealed у класса?', options: ['Создавать объекты', 'Наследоваться от него', 'Менять поля', 'Реализовывать интерфейсы'], a: 1, why: 'Объекты создавать запрещает abstract' },
    { id: 't18-q2', q: 'Какой метод есть у любого объекта?', options: ['Show()', 'Clone()', 'ToString()', 'Dispose()'], a: 2, why: 'Он объявлен в object, предке всех типов' },
    { id: 't18-q3', q: 'Что будет?', code: 'Console.WriteLine("ок");\nabstract sealed class X { }', options: ['ок', COMPILE, 'X', 'null'], a: 1, why: 'Одно слово требует потомков, другое их запрещает', run: true },
    { id: 't18-q4', q: 'Что напечатает программа?', code: 'object o = "меч";\nConsole.WriteLine(o.GetType().Name);', options: ['object', 'Object', 'String', 'меч'], a: 2, why: 'GetType возвращает настоящий тип объекта, а не тип переменной', run: true },
  ],
  flow: '1 r1 2 r2 3 a',
  sheet: [
    { t: '<b>abstract class</b>: только для наследования, new нельзя. <b>sealed class</b> — new можно, наследоваться нельзя' },
    { t: '<b>object</b> — предок всех: ToString, Equals, GetHashCode, GetType' },
    { t: 'Переопределил Equals — переопредели и GetHashCode' },
  ],
};
