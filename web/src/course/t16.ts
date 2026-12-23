import type { Topic } from './types';

export const t16: Topic = {
  id: 't16', n: 16, tier: 3,
  title: 'Отношения между классами',
  sub: 'Наследование, реализация, ассоциация, композиция, агрегация',
  core: [
    {
      h: 'Композиция: часть живёт вместе с целым',
      t: 'Объект создаёт часть внутри себя, и отдельно она не нужна. Удалили героя — исчезло и его здоровье. Проверка: <b>часть создаётся внутри</b>',
      code: 'var h = new Hero();\nh.Hurt(30);\nConsole.WriteLine(h.HpText());\n\nclass Health { public int Value = 100; }\n\nclass Hero\n{\n    private Health health = new Health();\n    public void Hurt(int d) { health.Value -= d; }\n    public string HpText() { return $"HP {health.Value}"; }\n}',
      out: 'HP 70',
    },
    {
      h: 'Агрегация: часть приходит снаружи',
      t: 'Объект получает готовую часть и только хранит ссылку. Часть может существовать сама и перейти к другому. Проверка: <b>часть передали через конструктор или метод</b>',
      code: 'var sword = new Weapon { Name = "Меч" };\nvar thor = new Hero(sword);\nthor = null;\nvar lara = new Hero(sword);\nConsole.WriteLine(lara.Weapon.Name);\n\nclass Weapon { public string Name; }\n\nclass Hero\n{\n    public Weapon Weapon;\n    public Hero(Weapon weapon) { Weapon = weapon; }\n}',
      out: 'Меч',
    },
    {
      h: 'Все отношения одной таблицей',
      t: '<b>Наследование</b> — «является»: гоблин — это монстр, <code>: Monster</code><br><b>Реализация</b> — «умеет»: класс выполняет интерфейс, <code>: IDamageable</code>, тема «Интерфейсы»<br><b>Композиция</b>: «состоит из», часть создана внутри<br><b>Агрегация</b>: «содержит», часть пришла снаружи<br><b>Ассоциация</b>: просто знает о другом объекте. Композиция и агрегация — её частные случаи<br><br>Общий совет: если сомневаешься между наследованием и композицией, бери композицию. Её проще менять',
    },
  ],
  tasks: [
    {
      id: 't16-a', title: 'Машина и водитель',
      task: 'Напиши <code>Car</code>. Двигатель <code>Engine</code> она создаёт сама (композиция), водителя <code>Driver</code> получает через метод <code>Sit(Driver d)</code> (агрегация). Метод <code>Info()</code> возвращает строку <code>Аня, 150 л.с.</code>',
      start: 'class Engine { public int Power = 150; }\nclass Driver { public string Name; }\n\nclass Car\n{\n\n}',
      harness: 'var d = new Driver { Name = "Аня" };\nvar c = new Car();\nc.Sit(d);\nConsole.WriteLine(c.Info());',
      check: { output: 'Аня, 150 л.с.', contains: ['new Engine()', 'void Sit(Driver '] },
      hint: 'Поле engine = new Engine(); поле driver без значения, его заполнит Sit',
      solution: 'class Engine { public int Power = 150; }\nclass Driver { public string Name; }\n\nclass Car\n{\n    Engine engine = new Engine();\n    Driver driver;\n\n    public void Sit(Driver d) { driver = d; }\n    public string Info() { return $"{driver.Name}, {engine.Power} л.с."; }\n}',
    },
  ],
  minor: [
    { h: 'Как рисуют на схемах UML', t: 'Наследование — линия с пустым треугольником, реализация — то же пунктиром, композиция — закрашенный ромб, агрегация — пустой ромб, ассоциация — простая стрелка' },
  ],
  recall: [
    { id: 't16-r1', name: 'Меч и здоровье', q: 'Где композиция, где агрегация и по какому признаку ты это понял?', code: 'class Hero\n{\n    Health hp = new Health();\n    Weapon weapon;\n    public Hero(Weapon w) { weapon = w; }\n}', points: ['Health — композиция, создаётся внутри и живёт вместе с героем', 'Weapon — агрегация, пришло снаружи и может жить отдельно'] },
    { id: 't16-r2', name: 'Три пары', q: 'Комната и дом, игрок и команда, кот и животное. Какое отношение в каждой паре?', points: ['дом и комната — композиция, без дома комнаты нет', 'команда и игрок — агрегация, игрок может уйти', 'кот и животное — наследование'] },
  ],
  quiz: [
    { id: 't16-q1', q: 'Класс House в конструкторе пишет rooms = new Room[3]. Что это?', options: ['Агрегация', 'Композиция', 'Наследование', 'Реализация'], a: 1, why: 'Комнаты создаются внутри дома и отдельно не живут' },
    { id: 't16-q2', q: 'Отношение «является» — это', options: ['Композиция', 'Агрегация', 'Наследование', 'Ассоциация'], a: 2, why: 'Гоблин является монстром' },
    { id: 't16-q3', q: 'Чем агрегация отличается от композиции?', options: ['Часть может существовать отдельно от целого', 'Часть всегда одна', 'Это одно и то же', 'Часть статическая'], a: 0, why: 'При агрегации часть приходит снаружи и переживает целое' },
    { id: 't16-q4', q: 'class Mage : ICaster, где ICaster — интерфейс. Какое это отношение?', options: ['Наследование', 'Реализация', 'Композиция', 'Агрегация'], a: 1, why: 'Интерфейс реализуют, класс наследуют' },
  ],
  flow: '1 2 r1 a 3 r2',
  sheet: [
    { t: '<b>Наследование</b>: является. <b>Реализация</b> — умеет, через интерфейс' },
    { t: '<b>Композиция</b>: часть создана внутри, живёт вместе с целым', code: 'Health hp = new Health();' },
    { t: '<b>Агрегация</b>: часть пришла снаружи, живёт отдельно', code: 'public Hero(Weapon w) { weapon = w; }' },
  ],
};
