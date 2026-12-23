import { COMPILE_ERR as COMPILE, type Topic } from './types';

export const t21: Topic = {
  id: 't21', n: 21, tier: 2,
  title: 'Исключения',
  sub: 'try, catch, finally, throw, стандартные исключения .NET',
  core: [
    {
      h: 'try и catch',
      t: 'Исключение — ошибка во время работы. Если её не поймать, программа упадёт. Опасный код кладут в <code>try</code>, реакцию на ошибку — в <code>catch</code>. Как только случилась ошибка, остаток <code>try</code> пропускается',
      code: 'try\n{\n    int n = int.Parse("абв");\n    Console.WriteLine("Сюда не дойдёт");\n}\ncatch (FormatException)\n{\n    Console.WriteLine("Это не число");\n}\nConsole.WriteLine("Работаем дальше");',
      out: 'Это не число\nРаботаем дальше',
    },
    {
      h: 'Несколько catch: от частного к общему',
      t: 'Проверяются сверху вниз, срабатывает первый подходящий. <code>Exception</code> — общий предок всех исключений, он ловит всё, поэтому стоит последним. Поставишь первым — не соберётся. Через переменную <code>e</code> доступен текст ошибки <code>e.Message</code><br><br>В примере номера 5 в массиве нет, поэтому сработает <code>IndexOutOfRangeException</code>, а <code>DivideByZeroException</code> пропускается',
      code: 'int[] a = { 1, 2 };\ntry\n{\n    Console.WriteLine(a[5]);\n}\ncatch (DivideByZeroException)\n{\n    Console.WriteLine("Деление на ноль");\n}\ncatch (IndexOutOfRangeException)\n{\n    Console.WriteLine("Нет такого номера");\n}\ncatch (Exception e)\n{\n    Console.WriteLine("Другое: " + e.Message);\n}',
      out: 'Нет такого номера',
    },
    {
      h: 'finally выполняется всегда',
      t: 'И после успеха, и после ошибки, и даже если внутри <code>try</code> был <code>return</code>. Там закрывают файлы и соединения',
      code: 'Console.WriteLine(Load());\n\nstatic string Load()\n{\n    try { return "готово"; }\n    finally { Console.WriteLine("Файл закрыт"); }\n}',
      out: 'Файл закрыт\nготово',
    },
    {
      h: 'throw: бросить самому',
      t: 'Если методу передали бессмысленные данные, честнее остановиться сразу. <code>throw new ArgumentException("текст")</code> прерывает метод, и ошибка летит вверх по вызовам, пока её кто-нибудь не поймает',
      code: 'try\n{\n    Heal(-5);\n}\ncatch (ArgumentException e)\n{\n    Console.WriteLine(e.Message);\n}\n\nstatic void Heal(int amount)\n{\n    if (amount < 0) throw new ArgumentException("Лечение не может быть отрицательным");\n    Console.WriteLine("Вылечен");\n}',
      out: 'Лечение не может быть отрицательным',
    },
    {
      h: 'Своё исключение',
      t: 'Класс-наследник <code>Exception</code>. Имя заканчивают на <code>Exception</code>. Нужно, чтобы ловить именно свою ситуацию отдельно от остальных',
      code: 'try { throw new NoGoldException(30); }\ncatch (NoGoldException e) { Console.WriteLine($"{e.Message}: {e.Missing}"); }\n\nclass NoGoldException : Exception\n{\n    public int Missing { get; }\n    public NoGoldException(int missing) : base("Не хватает золота") { Missing = missing; }\n}',
      out: 'Не хватает золота: 30',
    },
    {
      h: 'Стандартные исключения',
      t: 'С большинством ты уже встречался<br><code>NullReferenceException</code>: обратился к <code>null</code><br><code>IndexOutOfRangeException</code>: нет такого номера в массиве<br><code>FormatException</code>: текст не превращается в число<br><code>InvalidCastException</code>: неверное приведение типа<br><code>DivideByZeroException</code>: деление целого на ноль<br><code>KeyNotFoundException</code>: нет ключа в словаре<br><code>ArgumentException</code>: в метод передали плохое значение',
    },
  ],
  tasks: [
    {
      id: 't21-a', title: 'Не дай упасть',
      task: 'Программа падает на вводе <code>ноль</code>. Оберни опасное место, чтобы вместо падения печаталось <code>Введи число</code>, а последняя строка печаталась всегда',
      start: 'int n = int.Parse(Console.ReadLine());\nConsole.WriteLine(100 / n);\nConsole.WriteLine("Конец");', stdin: 'ноль',
      check: { output: 'Введи число\nКонец', contains: ['try', 'catch (FormatException', '100 / n'] },
      hint: 'В try первые две строки, в catch — сообщение, «Конец» после блока',
      solution: 'try\n{\n    int n = int.Parse(Console.ReadLine());\n    Console.WriteLine(100 / n);\n}\ncatch (FormatException)\n{\n    Console.WriteLine("Введи число");\n}\nConsole.WriteLine("Конец");',
    },
    {
      id: 't21-b', title: 'Делитель с тремя исходами', again: true,
      task: 'Напиши в <code>Tools</code> метод <code>string Divide(string a, string b)</code>: превращает строки в числа и возвращает результат деления текстом. Не число — <code>не число</code>, деление на ноль — <code>на ноль нельзя</code>. Через исключения, без <code>if</code>',
      start: 'static class Tools\n{\n\n}',
      harness: 'Console.WriteLine(Tools.Divide("10", "2"));\nConsole.WriteLine(Tools.Divide("10", "0"));\nConsole.WriteLine(Tools.Divide("десять", "2"));',
      check: { output: '5\nна ноль нельзя\nне число', contains: ['try', 'FormatException', 'DivideByZeroException'], notContains: ['if (', 'if('] },
      hint: 'В try: return (int.Parse(a) / int.Parse(b)).ToString(); и два catch с return',
      solution: 'static class Tools\n{\n    public static string Divide(string a, string b)\n    {\n        try\n        {\n            return (int.Parse(a) / int.Parse(b)).ToString();\n        }\n        catch (FormatException)\n        {\n            return "не число";\n        }\n        catch (DivideByZeroException)\n        {\n            return "на ноль нельзя";\n        }\n    }\n}',
    },
    {
      id: 't21-c', title: 'Магазин со своим исключением', again: true,
      task: 'Напиши <code>NoGoldException</code> и класс <code>Shop</code> с полем <code>Gold</code> = 100 и методом <code>Buy(int price)</code>. Цена меньше или равна нулю — <code>ArgumentException</code>, денег не хватает — <code>NoGoldException</code>, иначе деньги списываются',
      start: '',
      harness: 'var s = new Shop();\ns.Buy(60);\nConsole.WriteLine(s.Gold);\ntry { s.Buy(60); } catch (NoGoldException) { Console.WriteLine("нет денег"); }\ntry { s.Buy(-1); } catch (ArgumentException) { Console.WriteLine("плохая цена"); }\nConsole.WriteLine(s.Gold);',
      check: { output: '40\nнет денег\nплохая цена\n40', contains: ['class NoGoldException : Exception', 'throw new'] },
      hint: 'Сначала обе проверки с throw, списание последней строкой',
      solution: 'class NoGoldException : Exception\n{\n    public NoGoldException() : base("Не хватает золота") { }\n}\n\nclass Shop\n{\n    public int Gold = 100;\n\n    public void Buy(int price)\n    {\n        if (price <= 0) throw new ArgumentException("Цена должна быть больше нуля");\n        if (price > Gold) throw new NoGoldException();\n        Gold -= price;\n    }\n}',
    },
  ],
  minor: [
    { h: 'throw; и throw e;', t: 'Внутри <code>catch</code> пустой <code>throw;</code> пробрасывает ошибку дальше и сохраняет место, где она возникла. <code>throw e;</code> это место теряет' },
    { h: 'catch с условием', t: '<code>catch (Exception e) when (e.Message.Contains("сеть"))</code> сработает, только если условие верно' },
    { h: 'Не лови всё подряд', t: 'Пустой <code>catch { }</code> прячет ошибки, и искать их потом мучительно' },
    { h: 'double и ноль', t: '<code>5.0 / 0</code> не бросает исключение, а даёт бесконечность. <code>DivideByZeroException</code> только у целых и <code>decimal</code>' },
  ],
  recall: [
    { id: 't21-r1', name: 'Порядок вывода', q: 'Что напечатается и в каком порядке?', code: 'try\n{\n    Console.WriteLine("1");\n    int.Parse("x");\n    Console.WriteLine("2");\n}\ncatch (FormatException) { Console.WriteLine("3"); }\nfinally { Console.WriteLine("4"); }', points: ['1, 3, 4', 'после ошибки остаток try пропускается, двойки нет', 'finally выполняется всегда'] },
    { id: 't21-r2', name: 'Порядок catch', q: 'Почему так не соберётся и как исправить?', code: 'catch (Exception) { }\ncatch (FormatException) { }', points: ['Exception — предок всех исключений и поймает всё', 'до второго catch дело никогда не дойдёт', 'частные ставят выше, Exception последним'] },
    { id: 't21-r3', name: 'TryParse или try', q: 'Игрок вводит число. Что лучше: try с Parse или TryParse? А когда нужен throw?', points: ['для ввода лучше TryParse, ошибка пользователя — обычное дело', 'throw — когда методу передали недопустимые данные и продолжать нельзя'] },
  ],
  quiz: [
    { id: 't21-q1', q: 'Когда выполняется finally?', options: ['Только при ошибке', 'Только без ошибки', 'Всегда', 'Если нет catch'], a: 2, why: 'Даже при return внутри try' },
    { id: 't21-q2', q: 'Что напечатает программа?', code: 'try\n{\n    int[] a = new int[2];\n    a[2] = 1;\n    Console.Write("A");\n}\ncatch (IndexOutOfRangeException) { Console.Write("B"); }\nfinally { Console.Write("C"); }', options: ['ABC', 'BC', 'AC', 'B'], a: 1, why: 'Номера 2 нет, остаток try пропущен, сработали catch и finally', run: true },
    { id: 't21-q3', q: 'Общий предок всех исключений', options: ['Error', 'SystemException', 'Exception', 'object.Error'], a: 2, why: 'SystemException — один из его наследников' },
    { id: 't21-q4', q: 'Что будет?', code: 'try { int.Parse("a"); }\ncatch (Exception) { Console.Write("1"); }\ncatch (FormatException) { Console.Write("2"); }', options: ['1', '2', '12', COMPILE], a: 3, why: 'Первый catch уже ловит всё, второй недостижим', run: true },
    { id: 't21-q5', q: 'Как бросить исключение?', options: ['return new Exception()', 'throw new Exception("текст")', 'catch Exception', 'raise Exception'], a: 1, why: 'throw прерывает метод' },
    { id: 't21-q6', q: 'Что бросит (int)obj, если внутри строка?', options: ['FormatException', 'InvalidCastException', 'NullReferenceException', 'ArgumentException'], a: 1, why: 'FormatException — это про Parse, а здесь неверное приведение' },
  ],
  flow: '1 a 2 r2 3 r1 b 4 r3 5 c 6',
  sheet: [
    { t: 'Поймать ошибку, частные catch выше, Exception последним', code: 'try { }\ncatch (FormatException) { }\ncatch (Exception e) { }\nfinally { }' },
    { t: '<b>finally</b> выполняется всегда, даже при return' },
    { t: 'Бросить', code: 'throw new ArgumentException("Цена меньше нуля");' },
    { t: 'Своё исключение', code: 'class NoGoldException : Exception { }' },
    { t: 'NullReference — null, IndexOutOfRange — номер, Format — текст в число, InvalidCast — приведение, KeyNotFound — ключ словаря' },
  ],
};
