import { useEffect, useState } from 'react';
import { CalendarCheck, ClipboardList, Code2, Gamepad2, List, Settings as Gear } from 'lucide-react';
import { warmUp } from './runner/runner';
import { useSync } from './state/progress';
import { Exam } from './screens/Exam';
import { Game } from './screens/Game';
import { How } from './screens/How';
import { Review } from './screens/Review';
import { Settings } from './screens/Settings';
import { Sheet } from './screens/Sheet';
import { Today } from './screens/Today';
import { TopicPage } from './screens/Topic';
import { Topics } from './screens/Topics';
import { Terms } from './ui/Terms';

function useHash() {
  const [h, setH] = useState(() => location.hash);
  useEffect(() => {
    const f = () => setH(location.hash);
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return h;
}

const TABS = [
  ['today', 'Сегодня', CalendarCheck],
  ['topics', 'Темы', List],
  ['sheet', 'Шпаргалка', ClipboardList],
  ['game', 'Игра', Gamepad2],
  ['exam', 'Экзамен', Code2],
] as const;

export default function App() {
  const [, route = 'today', a, b] = useHash().split('/');
  const sync = useSync();
  // компилятор грузится заранее, чтобы первый запуск не ждал
  useEffect(() => {
    const t = setTimeout(() => { warmUp()?.catch(() => { /* причину покажет экран с кодом */ }); }, 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => { scrollTo(0, 0); }, [route, a, b]);

  const tab = route === 't' ? 'topics' : route === 'review' ? 'today' : route;
  const screen =
    route === 'topics' ? <Topics /> :
    route === 't' && a ? <TopicPage key={a} id={a} step={b} /> :
    route === 'sheet' ? <Sheet /> :
    route === 'game' ? <Game id={a} /> :
    route === 'exam' ? <Exam /> :
    route === 'review' ? <Review /> :
    route === 'settings' ? <Settings /> :
    route === 'how' ? <How /> : <Today />;
  const known = ['topics', 'sheet', 'game', 'exam', 'review', 'settings', 'how'].includes(route) || (route === 't' && a);
  return (
    <>
      <header className="top">
        <a className="name" href="#/today">C# Quest</a>
        <nav className="tabs" aria-label="Разделы">
          {TABS.map(([r, label, Icon]) => (
            <a key={r} href={'#/' + r} aria-current={tab === r || (r === 'today' && !known) ? 'page' : undefined}>
              <Icon size={20} strokeWidth={1.75} aria-hidden="true" /><span>{label}</span>
            </a>
          ))}
        </nav>
        <a className="to-settings" href="#/settings" aria-current={tab === 'settings' || tab === 'how' ? 'page' : undefined}>
          <Gear size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{sync.status === 'error' ? 'Настройки, нет синхронизации' : 'Настройки'}</span>
        </a>
      </header>
      <main>{screen}</main>
      <Terms />
    </>
  );
}
