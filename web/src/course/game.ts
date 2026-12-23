import type { Stage } from './types';

export const STAGES: Stage[] = [
  {
    id: 'g1', n: 1, after: 't06', hours: 1,
    title: 'Герой',
    goal: 'Программа спрашивает имя и показывает характеристики',
    todo: [
      'Напечатай <code>Имя героя?</code> и прочитай ответ через <code>Console.ReadLine()</code>',
      'Заведи переменные <code>hp</code> = 100, <code>gold</code> = 20 и константу <code>MaxHp</code> = 100',
      'Напечатай строку вида <code>Тор: HP 100/100, золото 20</code> с тем именем, которое ввели',
    ],
    start: 'using System;\n\nnamespace Dungeon\n{\n    class Program\n    {\n        static void Main()\n        {\n            \n        }\n    }\n}',
    runs: [
      { name: 'Имя Тор', stdin: ['Тор'], expect: ['Имя', 'Тор: HP 100/100, золото 20'] },
      { name: 'Имя Лара', stdin: ['Лара'], expect: ['Лара: HP 100/100, золото 20'] },
    ],
    contains: ['const int MaxHp'],
    hint: 'string name = Console.ReadLine(); дальше одна строка с $ и подстановкой name, hp, MaxHp, gold',
    solution: 'using System;\n\nnamespace Dungeon\n{\n    class Program\n    {\n        static void Main()\n        {\n            const int MaxHp = 100;\n            int hp = 100;\n            int gold = 20;\n\n            Console.WriteLine("Имя героя?");\n            string name = Console.ReadLine();\n            Console.WriteLine($"{name}: HP {hp}/{MaxHp}, золото {gold}");\n        }\n    }\n}',
  },
  {
    id: 'g2', n: 2, after: 't08', hours: 1.5,
    title: 'Бой',
    goal: 'Меню, удары по очереди, победа или гибель',
    todo: [
      'После строки с характеристиками появляется слизь: 30 HP, бьёт на 8',
      'Пока оба живы, печатай меню <code>1 ударить, 2 лечиться, 0 уйти</code> и читай выбор',
      'Удар снимает у слизи 12. Лечение даёт 15 HP, но не выше MaxHp. После удара или лечения слизь, если жива, бьёт в ответ',
      'После каждого хода печатай строку вида <code>Ты 92, слизь 18</code>. Здоровье не уходит ниже нуля',
      'Слизь побеждена — <code>Победа</code>, герой погиб — <code>Ты погиб</code>, выбрал 0 — <code>Ты ушёл</code>',
    ],
    runs: [
      { name: 'Три удара', stdin: ['Тор', '1', '1', '1'], expect: ['Ты 92, слизь 18', 'Ты 84, слизь 6', 'Ты 84, слизь 0', 'Победа'] },
      { name: 'Удар, лечение, уход', stdin: ['Тор', '1', '2', '0'], expect: ['Ты 92, слизь 18[\\s\\S]*Ты 92, слизь 18', 'Ты ушёл'] },
      { name: 'Лечение не выше максимума', stdin: ['Тор', '2', '2', '1', '1', '1'], expect: ['Ты 92, слизь 30', 'Победа'] },
    ],
    contains: ['while'],
    hint: 'while (hp > 0 && slime > 0). Внутри: меню, чтение, if по выбору, при 0 — break. Ответный удар после if (slime > 0)',
    solution: `using System;

namespace Dungeon
{
    class Program
    {
        static void Main()
        {
            const int MaxHp = 100;
            int hp = 100;
            int gold = 20;

            Console.WriteLine("Имя героя?");
            string name = Console.ReadLine();
            Console.WriteLine($"{name}: HP {hp}/{MaxHp}, золото {gold}");

            int slime = 30;
            while (hp > 0 && slime > 0)
            {
                Console.WriteLine("1 ударить, 2 лечиться, 0 уйти");
                string choice = Console.ReadLine();

                if (choice == "0")
                {
                    Console.WriteLine("Ты ушёл");
                    break;
                }
                if (choice == "1") slime = Math.Max(0, slime - 12);
                else if (choice == "2") hp = Math.Min(MaxHp, hp + 15);
                else continue;

                if (slime > 0) hp = Math.Max(0, hp - 8);
                Console.WriteLine($"Ты {hp}, слизь {slime}");
            }

            if (slime == 0) Console.WriteLine("Победа");
            else if (hp == 0) Console.WriteLine("Ты погиб");
        }
    }
}`,
  },
  {
    id: 'g3', n: 3, after: 't03', hours: 1.5,
    title: 'Лавка и рюкзак',
    goal: 'Перед боем можно купить вещи, и они меняют бой',
    todo: [
      'Перед боем открывается лавка. Цены храни в <code>Dictionary</code>: меч 15, зелье 10',
      'Печатай <code>Лавка: меч 15, зелье 10. Что берёшь?</code> и читай название, пока не введут <code>бой</code>',
      'Хватает золота — списать и положить в <code>List</code>, напечатать <code>Куплено: меч, осталось 5</code>. Не хватает — <code>Не хватает золота</code>. Нет такого товара — <code>Такого нет</code>',
      'С мечом удар снимает 20 вместо 12. Лечиться можно, только если в рюкзаке есть зелье, оно тратится. Нет зелья — <code>Нет зелий</code>, ход не тратится',
      'Урон посчитай в отдельном методе <code>static int Damage(List&lt;string&gt; bag)</code>',
    ],
    runs: [
      { name: 'Меч и два удара', stdin: ['Тор', 'меч', 'бой', '1', '1'], expect: ['Куплено: меч, осталось 5', 'Ты 92, слизь 10', 'Победа'] },
      { name: 'Без меча, лечиться нечем', stdin: ['Тор', 'бой', '2', '1', '1', '1'], expect: ['Нет зелий', 'Ты 92, слизь 18', 'Победа'] },
      { name: 'Лишние покупки', stdin: ['Тор', 'дракон', 'меч', 'зелье', 'бой', '0'], expect: ['Такого нет', 'Не хватает золота', 'Ты ушёл'] },
      { name: 'Зелье тратится', stdin: ['Тор', 'зелье', 'бой', '1', '2', '2', '0'], expect: ['Куплено: зелье, осталось 10', 'Нет зелий'] },
    ],
    contains: ['Dictionary<string, int>', 'List<string>', 'int Damage(List<string>'],
    hint: 'Лавка — отдельный while (true) с break на слове «бой». Damage: return bag.Contains("меч") ? 20 : 12;',
    solution: `using System;
using System.Collections.Generic;

namespace Dungeon
{
    class Program
    {
        static int Damage(List<string> bag)
        {
            return bag.Contains("меч") ? 20 : 12;
        }

        static void Main()
        {
            const int MaxHp = 100;
            int hp = 100;
            int gold = 20;
            var bag = new List<string>();
            var prices = new Dictionary<string, int> { ["меч"] = 15, ["зелье"] = 10 };

            Console.WriteLine("Имя героя?");
            string name = Console.ReadLine();
            Console.WriteLine($"{name}: HP {hp}/{MaxHp}, золото {gold}");

            while (true)
            {
                Console.WriteLine("Лавка: меч 15, зелье 10. Что берёшь?");
                string item = Console.ReadLine();
                if (item == "бой") break;
                if (!prices.TryGetValue(item, out int price)) Console.WriteLine("Такого нет");
                else if (price > gold) Console.WriteLine("Не хватает золота");
                else
                {
                    gold -= price;
                    bag.Add(item);
                    Console.WriteLine($"Куплено: {item}, осталось {gold}");
                }
            }

            int slime = 30;
            while (hp > 0 && slime > 0)
            {
                Console.WriteLine("1 ударить, 2 лечиться, 0 уйти");
                string choice = Console.ReadLine();

                if (choice == "0")
                {
                    Console.WriteLine("Ты ушёл");
                    break;
                }
                if (choice == "1") slime = Math.Max(0, slime - Damage(bag));
                else if (choice == "2")
                {
                    if (!bag.Remove("зелье"))
                    {
                        Console.WriteLine("Нет зелий");
                        continue;
                    }
                    hp = Math.Min(MaxHp, hp + 15);
                }
                else continue;

                if (slime > 0) hp = Math.Max(0, hp - 8);
                Console.WriteLine($"Ты {hp}, слизь {slime}");
            }

            if (slime == 0) Console.WriteLine("Победа");
            else if (hp == 0) Console.WriteLine("Ты погиб");
        }
    }
}`,
  },
  {
    id: 'g4', n: 4, after: 't12', hours: 1.5,
    title: 'Всё в классы',
    goal: 'Игра работает как раньше, но герой и монстр стали объектами',
    todo: [
      'Класс <code>Hero</code>: имя, <code>Hp</code>, <code>Gold</code>, рюкзак. Снаружи здоровье и золото только читаются (<code>private set</code>)',
      'Методы героя: <code>TakeDamage</code>, <code>Heal</code>, <code>Buy</code>. Урон героя — свойство или метод',
      'Класс <code>Monster</code> с конструктором: имя, здоровье, урон. Метод <code>TakeDamage</code>',
      'После слизи приходит орк: 45 HP, бьёт на 12. Бой вынеси в метод, который принимает героя и монстра',
      'Строка хода теперь с именем монстра: <code>Ты 92, слизь 10</code>, потом <code>Ты 80, орк 25</code>. <code>Победа</code> печатается, когда побеждены оба, после каждого монстра — <code>Повержен: слизь</code>',
    ],
    runs: [
      { name: 'Пройти обоих с мечом', stdin: ['Тор', 'меч', 'бой', '1', '1', '1', '1', '1'], expect: ['Ты 92, слизь 10', 'Повержен: слизь', 'Ты 80, орк 25', 'Повержен: орк[\\s\\S]*Победа'] },
      { name: 'Уйти от орка', stdin: ['Тор', 'меч', 'бой', '1', '1', '0'], expect: ['Повержен: слизь', 'Ты ушёл'] },
    ],
    contains: ['class Hero', 'class Monster', 'private set'],
    hint: 'Переноси по одному: сначала Monster, проверь, что игра работает, потом Hero. Метод боя пусть возвращает bool: победил или нет',
    solution: `using System;
using System.Collections.Generic;

namespace Dungeon
{
    class Hero
    {
        public const int MaxHp = 100;
        private readonly List<string> bag = new List<string>();

        public string Name { get; }
        public int Hp { get; private set; } = MaxHp;
        public int Gold { get; private set; } = 20;
        public int Damage => bag.Contains("меч") ? 20 : 12;

        public Hero(string name) { Name = name; }

        public void TakeDamage(int d) { Hp = Math.Max(0, Hp - d); }

        public bool Heal()
        {
            if (!bag.Remove("зелье")) return false;
            Hp = Math.Min(MaxHp, Hp + 15);
            return true;
        }

        public bool Buy(string item, int price)
        {
            if (price > Gold) return false;
            Gold -= price;
            bag.Add(item);
            return true;
        }
    }

    class Monster
    {
        public string Name { get; }
        public int Hp { get; private set; }
        public int Damage { get; }

        public Monster(string name, int hp, int damage)
        {
            Name = name;
            Hp = hp;
            Damage = damage;
        }

        public void TakeDamage(int d) { Hp = Math.Max(0, Hp - d); }
    }

    class Program
    {
        static void Shop(Hero hero)
        {
            var prices = new Dictionary<string, int> { ["меч"] = 15, ["зелье"] = 10 };
            while (true)
            {
                Console.WriteLine("Лавка: меч 15, зелье 10. Что берёшь?");
                string item = Console.ReadLine();
                if (item == "бой") return;
                if (!prices.TryGetValue(item, out int price)) Console.WriteLine("Такого нет");
                else if (hero.Buy(item, price)) Console.WriteLine($"Куплено: {item}, осталось {hero.Gold}");
                else Console.WriteLine("Не хватает золота");
            }
        }

        static bool Fight(Hero hero, Monster m)
        {
            while (hero.Hp > 0 && m.Hp > 0)
            {
                Console.WriteLine("1 ударить, 2 лечиться, 0 уйти");
                string choice = Console.ReadLine();
                if (choice == "0")
                {
                    Console.WriteLine("Ты ушёл");
                    return false;
                }
                if (choice == "1") m.TakeDamage(hero.Damage);
                else if (choice == "2")
                {
                    if (!hero.Heal())
                    {
                        Console.WriteLine("Нет зелий");
                        continue;
                    }
                }
                else continue;

                if (m.Hp > 0) hero.TakeDamage(m.Damage);
                Console.WriteLine($"Ты {hero.Hp}, {m.Name} {m.Hp}");
            }
            if (hero.Hp == 0)
            {
                Console.WriteLine("Ты погиб");
                return false;
            }
            Console.WriteLine($"Повержен: {m.Name}");
            return true;
        }

        static void Main()
        {
            Console.WriteLine("Имя героя?");
            var hero = new Hero(Console.ReadLine());
            Console.WriteLine($"{hero.Name}: HP {hero.Hp}/{Hero.MaxHp}, золото {hero.Gold}");

            Shop(hero);
            var monsters = new List<Monster> { new Monster("слизь", 30, 8), new Monster("орк", 45, 12) };
            foreach (var m in monsters)
            {
                if (!Fight(hero, m)) return;
            }
            Console.WriteLine("Победа");
        }
    }
}`,
  },
  {
    id: 'g5', n: 5, after: 't18', hours: 2,
    title: 'Враги с характером',
    goal: 'Абстрактный монстр, у каждого вида своё поведение, в конце босс',
    todo: [
      '<code>Monster</code> становится абстрактным с абстрактным методом <code>int Attack()</code>, который возвращает урон этого хода',
      '<code>Slime</code>: 30 HP, всегда 8. <code>Orc</code>: 45 HP, 12, а когда у него меньше половины здоровья — 18',
      '<code>Dragon</code>, запечатанный класс, 60 HP: обычный удар 10, каждый третий — 30',
      '<code>TakeDamage</code> сделай виртуальным. Дракон получает на 5 меньше',
      'Герой после каждого побеждённого монстра восстанавливает 40 HP, но не выше максимума. Метод боя при этом менять не нужно, только список врагов',
    ],
    runs: [
      { name: 'Полное прохождение', stdin: ['Тор', 'меч', 'бой', ...Array(20).fill('1')], expect: ['Ты 92, слизь 10', 'Ты 88, орк 25', 'Ты 70, орк 5', 'Ты 90, дракон 45', 'Ты 80, дракон 30', 'Ты 50, дракон 15', 'Повержен: дракон[\\s\\S]*Победа'] },
      { name: 'Уйти сразу', stdin: ['Тор', 'бой', '0'], expect: ['Ты ушёл'] },
    ],
    contains: ['abstract class Monster', 'abstract int Attack()', 'override int Attack()', 'sealed class Dragon', 'virtual void TakeDamage('],
    hint: 'У дракона поле turn, в Attack: turn++; return turn % 3 == 0 ? 30 : 10; Лечение: hero.Rest(40) после победы',
    solution: `using System;
using System.Collections.Generic;

namespace Dungeon
{
    class Hero
    {
        public const int MaxHp = 100;
        private readonly List<string> bag = new List<string>();

        public string Name { get; }
        public int Hp { get; private set; } = MaxHp;
        public int Gold { get; private set; } = 20;
        public int Damage => bag.Contains("меч") ? 20 : 12;

        public Hero(string name) { Name = name; }

        public void TakeDamage(int d) { Hp = Math.Max(0, Hp - d); }

        public bool Heal()
        {
            if (!bag.Remove("зелье")) return false;
            Hp = Math.Min(MaxHp, Hp + 15);
            return true;
        }

        public void Rest(int amount) { Hp = Math.Min(MaxHp, Hp + amount); }

        public bool Buy(string item, int price)
        {
            if (price > Gold) return false;
            Gold -= price;
            bag.Add(item);
            return true;
        }
    }

    abstract class Monster
    {
        public string Name { get; }
        public int MaxHp { get; }
        public int Hp { get; protected set; }

        protected Monster(string name, int hp)
        {
            Name = name;
            Hp = MaxHp = hp;
        }

        public abstract int Attack();
        public virtual void TakeDamage(int d) { Hp = Math.Max(0, Hp - d); }
    }

    class Slime : Monster
    {
        public Slime() : base("слизь", 30) { }
        public override int Attack() { return 8; }
    }

    class Orc : Monster
    {
        public Orc() : base("орк", 45) { }
        public override int Attack() { return Hp * 2 < MaxHp ? 18 : 12; }
    }

    sealed class Dragon : Monster
    {
        private int turn;
        public Dragon() : base("дракон", 60) { }

        public override int Attack()
        {
            turn++;
            return turn % 3 == 0 ? 30 : 10;
        }

        public override void TakeDamage(int d) { base.TakeDamage(Math.Max(0, d - 5)); }
    }

    class Program
    {
        static void Shop(Hero hero)
        {
            var prices = new Dictionary<string, int> { ["меч"] = 15, ["зелье"] = 10 };
            while (true)
            {
                Console.WriteLine("Лавка: меч 15, зелье 10. Что берёшь?");
                string item = Console.ReadLine();
                if (item == "бой") return;
                if (!prices.TryGetValue(item, out int price)) Console.WriteLine("Такого нет");
                else if (hero.Buy(item, price)) Console.WriteLine($"Куплено: {item}, осталось {hero.Gold}");
                else Console.WriteLine("Не хватает золота");
            }
        }

        static bool Fight(Hero hero, Monster m)
        {
            while (hero.Hp > 0 && m.Hp > 0)
            {
                Console.WriteLine("1 ударить, 2 лечиться, 0 уйти");
                string choice = Console.ReadLine();
                if (choice == "0")
                {
                    Console.WriteLine("Ты ушёл");
                    return false;
                }
                if (choice == "1") m.TakeDamage(hero.Damage);
                else if (choice == "2")
                {
                    if (!hero.Heal())
                    {
                        Console.WriteLine("Нет зелий");
                        continue;
                    }
                }
                else continue;

                if (m.Hp > 0) hero.TakeDamage(m.Attack());
                Console.WriteLine($"Ты {hero.Hp}, {m.Name} {m.Hp}");
            }
            if (hero.Hp == 0)
            {
                Console.WriteLine("Ты погиб");
                return false;
            }
            Console.WriteLine($"Повержен: {m.Name}");
            return true;
        }

        static void Main()
        {
            Console.WriteLine("Имя героя?");
            var hero = new Hero(Console.ReadLine());
            Console.WriteLine($"{hero.Name}: HP {hero.Hp}/{Hero.MaxHp}, золото {hero.Gold}");

            Shop(hero);
            var monsters = new List<Monster> { new Slime(), new Orc(), new Dragon() };
            foreach (var m in monsters)
            {
                if (!Fight(hero, m)) return;
                hero.Rest(40);
            }
            Console.WriteLine("Победа");
        }
    }
}`,
  },
  {
    id: 'g6', n: 6, after: 't21', hours: 2,
    title: 'Финал',
    goal: 'Предметы через интерфейс, ошибки не роняют игру, рекорд в конце',
    todo: [
      'Интерфейс <code>IItem</code>: <code>Name</code>, <code>Price</code>, <code>void Use(Hero hero)</code>. Его реализуют <code>Sword</code>, <code>Potion</code> и новый <code>Shield</code> за 20',
      'Меч и щит действуют сразу при покупке: меч делает урон 20, щит снижает получаемый урон на 3. Зелье ложится в рюкзак и лечит на 15 в бою',
      '<code>NoGoldException</code>: <code>Buy</code> бросает его, лавка ловит и печатает <code>Не хватает золота</code>',
      'Неизвестная команда в бою не тратит ход и печатает <code>Не понял</code>',
      'В конце, чем бы ни кончилось, строка <code>Итог: побеждено 3, HP 50, золото 5</code> со своими числами. Напечатай её через <code>finally</code>',
    ],
    runs: [
      { name: 'Прохождение с мечом', stdin: ['Тор', 'меч', 'бой', ...Array(20).fill('1')], expect: ['Куплено: меч, осталось 5', 'Победа', 'Итог: побеждено 3, HP \\d+, золото 5'] },
      { name: 'Щит снижает урон', stdin: ['Тор', 'щит', 'бой', '1', '0'], expect: ['Куплено: щит, осталось 0', 'Ты 95, слизь 18', 'Итог: побеждено 0, HP 95, золото 0'] },
      { name: 'Плохой ввод', stdin: ['Тор', 'меч', 'зелье', 'бой', 'абв', '', '0'], expect: ['Не хватает золота', 'Не понял', 'Ты ушёл', 'Итог: побеждено 0, HP 100, золото 5'] },
    ],
    contains: ['interface IItem', 'class Shield : IItem', 'class NoGoldException : Exception', 'finally'],
    hint: 'Начни с IItem и лавки: Dictionary<string, IItem>. Итог: try { вся игра } finally { строка итога }',
    solution: `using System;
using System.Collections.Generic;

namespace Dungeon
{
    class NoGoldException : Exception
    {
        public NoGoldException() : base("Не хватает золота") { }
    }

    interface IItem
    {
        string Name { get; }
        int Price { get; }
        void Use(Hero hero);
    }

    class Sword : IItem
    {
        public string Name => "меч";
        public int Price => 15;
        public void Use(Hero hero) { hero.Damage = 20; }
    }

    class Shield : IItem
    {
        public string Name => "щит";
        public int Price => 20;
        public void Use(Hero hero) { hero.Armor = 3; }
    }

    class Potion : IItem
    {
        public string Name => "зелье";
        public int Price => 10;
        public void Use(Hero hero) { hero.Rest(15); }
    }

    class Hero
    {
        public const int MaxHp = 100;
        private readonly List<Potion> potions = new List<Potion>();

        public string Name { get; }
        public int Hp { get; private set; } = MaxHp;
        public int Gold { get; private set; } = 20;
        public int Damage { get; set; } = 12;
        public int Armor { get; set; }

        public Hero(string name) { Name = name; }

        public void TakeDamage(int d) { Hp = Math.Max(0, Hp - Math.Max(0, d - Armor)); }
        public void Rest(int amount) { Hp = Math.Min(MaxHp, Hp + amount); }

        public bool Heal()
        {
            if (potions.Count == 0) return false;
            potions[0].Use(this);
            potions.RemoveAt(0);
            return true;
        }

        public void Buy(IItem item)
        {
            if (item.Price > Gold) throw new NoGoldException();
            Gold -= item.Price;
            if (item is Potion p) potions.Add(p);
            else item.Use(this);
        }
    }

    abstract class Monster
    {
        public string Name { get; }
        public int MaxHp { get; }
        public int Hp { get; protected set; }

        protected Monster(string name, int hp)
        {
            Name = name;
            Hp = MaxHp = hp;
        }

        public abstract int Attack();
        public virtual void TakeDamage(int d) { Hp = Math.Max(0, Hp - d); }
    }

    class Slime : Monster
    {
        public Slime() : base("слизь", 30) { }
        public override int Attack() { return 8; }
    }

    class Orc : Monster
    {
        public Orc() : base("орк", 45) { }
        public override int Attack() { return Hp * 2 < MaxHp ? 18 : 12; }
    }

    sealed class Dragon : Monster
    {
        private int turn;
        public Dragon() : base("дракон", 60) { }

        public override int Attack()
        {
            turn++;
            return turn % 3 == 0 ? 30 : 10;
        }

        public override void TakeDamage(int d) { base.TakeDamage(Math.Max(0, d - 5)); }
    }

    class Program
    {
        static void Shop(Hero hero)
        {
            var goods = new Dictionary<string, IItem>();
            foreach (IItem i in new IItem[] { new Sword(), new Potion(), new Shield() }) goods[i.Name] = i;

            while (true)
            {
                Console.WriteLine("Лавка: меч 15, зелье 10, щит 20. Что берёшь?");
                string name = Console.ReadLine();
                if (name == "бой") return;
                if (!goods.TryGetValue(name, out IItem item))
                {
                    Console.WriteLine("Такого нет");
                    continue;
                }
                try
                {
                    hero.Buy(item);
                    Console.WriteLine($"Куплено: {item.Name}, осталось {hero.Gold}");
                }
                catch (NoGoldException e)
                {
                    Console.WriteLine(e.Message);
                }
            }
        }

        static bool Fight(Hero hero, Monster m)
        {
            while (hero.Hp > 0 && m.Hp > 0)
            {
                Console.WriteLine("1 ударить, 2 лечиться, 0 уйти");
                string choice = Console.ReadLine();
                if (choice == "0")
                {
                    Console.WriteLine("Ты ушёл");
                    return false;
                }
                if (choice == "1") m.TakeDamage(hero.Damage);
                else if (choice == "2")
                {
                    if (!hero.Heal())
                    {
                        Console.WriteLine("Нет зелий");
                        continue;
                    }
                }
                else
                {
                    Console.WriteLine("Не понял");
                    continue;
                }

                if (m.Hp > 0) hero.TakeDamage(m.Attack());
                Console.WriteLine($"Ты {hero.Hp}, {m.Name} {m.Hp}");
            }
            if (hero.Hp == 0)
            {
                Console.WriteLine("Ты погиб");
                return false;
            }
            Console.WriteLine($"Повержен: {m.Name}");
            return true;
        }

        static void Main()
        {
            Console.WriteLine("Имя героя?");
            var hero = new Hero(Console.ReadLine());
            Console.WriteLine($"{hero.Name}: HP {hero.Hp}/{Hero.MaxHp}, золото {hero.Gold}");

            int beaten = 0;
            try
            {
                Shop(hero);
                foreach (var m in new Monster[] { new Slime(), new Orc(), new Dragon() })
                {
                    if (!Fight(hero, m)) return;
                    beaten++;
                    hero.Rest(40);
                }
                Console.WriteLine("Победа");
            }
            finally
            {
                Console.WriteLine($"Итог: побеждено {beaten}, HP {hero.Hp}, золото {hero.Gold}");
            }
        }
    }
}`,
  },
];
