# C# Quest

Личный тренажёр по C#: 21 тема первого семестра примерно за месяц. План по дням, короткие шаги, повторение по расписанию, своя консольная игра и пробные экзамены. Код пишется и запускается прямо в браузере настоящим компилятором.

- `web/` — приложение. Запуск: `npm --prefix web ci`, затем `npm --prefix web run dev` → http://localhost:5195
- `web/src/course/` — содержание: одна тема — один файл `tNN.ts`, порядок в `order.ts`, этапы игры в `game.ts`
- `runner/` — компилятор: .NET 10 и Roslyn в WebAssembly. Пересборка: `bash tools/runner.sh`, нужен .NET 10 SDK, где его искать — в начале скрипта
- Спека и правила: `docs/SPEC.md`

Публикация: push в `main` → GitHub Actions → https://kerno-web.github.io/csharp-quest/
