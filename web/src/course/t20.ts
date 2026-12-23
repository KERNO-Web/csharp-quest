import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t20: Topic = {
  id: 't20', n: 20, tier: 3,
  title: 'Множественная и явная реализация',
  sub: 'Несколько интерфейсов, конфликт имён, явная реализация',
  core: [
    {
      h: 'Несколько интерфейсов сразу',
      t: 'Через запятую. Один объект подходит под разные роли, и каждая роль видит только свои методы',
      code: 'var m = new Paladin();\nIFighter f = m;\nIHealer h = m;\nf.Hit();\nh.Heal();\n\ninterface IFighter { void Hit(); }\ninterface IHealer { void Heal(); }\n\nclass Paladin : IFighter, IHealer\n{\n    public void Hit() { Console.WriteLine("Бьёт"); }\n    public void Heal() { Console.WriteLine("Лечит"); }\n}',
      out: 'Бьёт\nЛечит',
    },
    {
      h: 'Одинаковые имена: одна реализация на двоих',
      t: 'Если в обоих интерфейсах метод с одинаковым именем и параметрами, обычный <code>public</code> метод закроет сразу оба. Но что, если вести себя они должны по-разному',
      code: 'IGun g = new Robot();\nICamera c = new Robot();\ng.Shoot();\nc.Shoot();\n\ninterface IGun { void Shoot(); }\ninterface ICamera { void Shoot(); }\n\nclass Robot : IGun, ICamera\n{\n    public void Shoot() { Console.WriteLine("Что-то делает"); }\n}',
      out: 'Что-то делает\nЧто-то делает',
    },
    {
      h: 'Явная реализация',
      t: 'Перед именем метода пишут имя интерфейса, а <code>public</code> не пишут. Теперь у каждого интерфейса своя версия. Вызвать её можно <b>только через переменную типа интерфейса</b>, у самого объекта такого метода не видно',
      code: 'var r = new Robot();\n((IGun)r).Shoot();\n((ICamera)r).Shoot();\n\ninterface IGun { void Shoot(); }\ninterface ICamera { void Shoot(); }\n\nclass Robot : IGun, ICamera\n{\n    void IGun.Shoot() { Console.WriteLine("Стреляет"); }\n    void ICamera.Shoot() { Console.WriteLine("Снимает"); }\n}',
      out: 'Стреляет\nСнимает',
    },
    {
      h: 'Через сам объект не вызвать',
      t: 'Компилятор не понял бы, какую из двух версий ты хочешь, поэтому метод скрыт',
      code: 'var r = new Robot();\nr.Shoot();\n\ninterface IGun { void Shoot(); }\nclass Robot : IGun { void IGun.Shoot() { } }',
      err: 'CS1061',
    },
  ],
  tasks: [
    {
      id: 't20-a', title: 'Два языка',
      task: 'Класс <code>Guide</code> реализует <code>IRussian</code> и <code>IEnglish</code>, у обоих метод <code>string Hello()</code>. Сделай явную реализацию: по-русски <code>Привет</code>, по-английски <code>Hello</code>',
      start: 'interface IRussian { string Hello(); }\ninterface IEnglish { string Hello(); }\n\n',
      harness: 'var g = new Guide();\nIRussian r = g;\nIEnglish e = g;\nConsole.WriteLine(r.Hello());\nConsole.WriteLine(e.Hello());',
      check: { output: 'Привет\nHello', contains: ['string IRussian.Hello()', 'string IEnglish.Hello()'] },
      hint: 'string IRussian.Hello() { return "Привет"; } — без public',
      solution: 'interface IRussian { string Hello(); }\ninterface IEnglish { string Hello(); }\n\nclass Guide : IRussian, IEnglish\n{\n    string IRussian.Hello() { return "Привет"; }\n    string IEnglish.Hello() { return "Hello"; }\n}',
    },
  ],
  minor: [
    { h: 'Скрыть лишнее', t: 'Явную реализацию берут и без конфликта, когда метод нужен интерфейсу, но в списке методов объекта только мешает' },
  ],
  recall: [
    { id: 't20-r1', name: 'Робот с двумя Shoot', q: 'У IGun и ICamera есть Shoot(). Как сделать, чтобы робот стрелял и снимал по-разному, и как потом это вызвать?', points: ['явная реализация: void IGun.Shoot() и void ICamera.Shoot()', 'public не пишут', 'вызывать через переменную типа интерфейса или приведение'] },
    { id: 't20-r2', name: 'Ромб интерфейсов', q: 'Почему ромб с интерфейсами не ломает программу так, как ломал бы с классами?', points: ['интерфейс не хранит полей и обычно не имеет кода', 'реализацию пишет сам класс, выбирать не из чего', 'при совпадении имён помогает явная реализация'] },
  ],
  quiz: [
    { id: 't20-q1', q: 'Как вызвать явно реализованный метод?', options: ['obj.Method()', 'Через переменную типа интерфейса', 'Через base', 'Никак'], a: 1, why: 'У самого объекта он не виден' },
    { id: 't20-q2', q: 'Какой модификатор пишут у явной реализации?', options: ['public', 'private', 'Никакого', 'override'], a: 2, why: 'С public не соберётся: CS0106' },
    { id: 't20-q3', q: 'Что напечатает программа?', code: 'X x = new X();\nConsole.WriteLine(x.F());\nConsole.WriteLine(((IA)x).F());\ninterface IA { int F(); }\nclass X : IA\n{\n    public int F() { return 1; }\n    int IA.F() { return 2; }\n}', options: ['1\n1', '1\n2', '2\n2', COMPILE], a: 1, why: 'Через объект обычный метод, через интерфейс — явная реализация', run: true },
    { id: 't20-q4', q: 'Два интерфейса требуют void Go(). В классе один public void Go(). Что будет?', options: ['Не соберётся', 'Метод закроет оба интерфейса', 'Закроет только первый', 'Вызовется дважды'], a: 1, why: 'Подпись совпала, одной реализации достаточно' },
  ],
  flow: '1 2 3 r1 a 4 r2',
  sheet: [
    { t: 'Интерфейсов может быть несколько', code: 'class Paladin : IFighter, IHealer { }' },
    { t: '<b>Явная реализация</b>: своя версия для каждого интерфейса, без public', code: 'void IGun.Shoot() { }\nvoid ICamera.Shoot() { }' },
    { t: 'Вызвать её можно только через интерфейс', code: '((IGun)robot).Shoot();' },
  ],
};
