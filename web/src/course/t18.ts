import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t18: Topic = {
  id: 't18', n: 18, tier: 3,
  title: 'abstract, sealed и object',
  sub: 'Абстрактные и бесплодные классы, базовый класс object',
  core: [
    {
      h: 'abstract и sealed — противоположности',
      t: '<b>abstract class</b> существует ради потомков, создать его объект нельзя<br><b>sealed class</b> — запечатанный, в некоторых методичках «бесплодный»: объекты создавать можно, наследоваться нельзя. Так закрыт, например, <code>string</code>. Оба слова сразу поставить нельзя',
      code: 'sealed class FinalBoss { }\nclass SuperBoss : FinalBoss { }\n\nclass Program { static void Main() { } }',
      err: 'CS0509',
    },
    {
      h: 'object — предок всех типов',
      t: 'Любой класс, структура и даже <code>int</code> в итоге происходят от <code>object</code>. Поэтому у всего есть четыре метода<br><code>ToString()</code>: текст, по умолчанию имя типа<br><code>Equals(o)</code>: сравнение, у классов по умолчанию по ссылке<br><code>GetHashCode()</code>: число для быстрого поиска в словаре<br><code>GetType()</code>: настоящий тип объекта, переопределить нельзя',
      code: 'object o = new Cat();\nConsole.WriteLine(o.GetType().Name);\nConsole.WriteLine(o);\nConsole.WriteLine(5.Equals(5));\n\nclass Cat { }',
      out: 'Cat\nCat\nTrue',
    },
    {
      h: 'Переопределил Equals — переопредели GetHashCode',
      t: 'Чтобы два объекта с одинаковыми данными считались равными, переопределяют <code>Equals</code>. Вместе с ним обязательно <code>GetHashCode</code>: равные объекты должны давать одно число, иначе словарь их не найдёт',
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
