import { useEffect, useState } from 'react';
import { COMPILE_ERR } from '../course/types';
import { nextStep, review, type ReviewItem } from '../state/plan';
import { answer, finishSprint, getProgress, leaveMark, useProgress } from '../state/progress';
import { Bench } from '../ui/Bench';
import { Choice, Explain, Typed } from '../ui/cards';
import { nextLabel, Switch } from '../ui/nav';
import { plural } from '../ui/text';
import { useQueue } from '../ui/useQueue';

export function Review() {
  const [round, setRound] = useState(0);
  return <Sprint key={round} again={() => { setRound(r => r + 1); scrollTo(0, 0); }} />;
}

function Sprint({ again }: { again: () => void }) {
  const [{ items, waiting }] = useState(() => review(getProgress()));
  const q = useQueue(items);
  const over = items.length > 0 && !q.item;
  useEffect(() => { if (items.length) leaveMark('#/review', 'Повторение'); }, [items]);
  useEffect(() => { if (over) finishSprint(); }, [over]);
  if (!items.length) return (
    <div className="page">
      <h1>Повторение</h1>
      <p className="read lead">Сейчас повторять нечего. Вопросы, объяснения и ключевые задачи приходят сюда на следующий день после темы</p>
      <Onward again={again} />
    </div>
  );
  return (
    <div className="page">
      <h1>{over ? `С первого раза ${q.first} из ${q.total}` : 'Повторение'}</h1>
      {q.item ? (
        <div className="cols">
          <div className="side">
            <h2>Осталось {q.left}</h2>
            <p>{q.turn >= q.total ? 'Это задание вернулось, попробуй ещё раз' : 'Темы вперемешку. Что не вспомнишь, вернётся в конце захода'}</p>
          </div>
          <div className="flow"><Item key={q.turn} it={q.item} done={q.done} /><div className="foot"><Switch now="#/review" /></div></div>
        </div>
      ) : <End missed={q.missed} items={items} waiting={waiting} again={again} />}
    </div>
  );
}

function Onward({ again }: { again: () => void }) {
  const n = nextStep(useProgress());
  if (!n) return <div className="foot"><a className="btn" href="#/today">К делам на сегодня</a></div>;
  return <div className="foot">{n.href === '#/review' ? <button className="btn" onClick={again}>{nextLabel(n)}</button> : <a className="btn" href={n.href}>{nextLabel(n)}</a>}<a className="btn alt" href="#/today">К делам на сегодня</a></div>;
}

function Item({ it, done }: { it: ReviewItem; done: (ok: boolean) => void }) {
  const [ok, setOk] = useState(false);
  const mark = (v: boolean) => { answer(it.id, v); setOk(v); };
  if (it.kind === 'recall') return <Explain r={it.r} onDone={v => { answer(it.id, v); done(v); }} />;
  if (it.kind === 'quiz') return it.q.run && it.q.options[it.q.a] !== COMPILE_ERR
    ? <Typed q={it.q} onAnswer={mark} onNext={() => done(ok)} />
    : <Choice q={it.q} onAnswer={mark} onNext={() => done(ok)} />;
  // прошлый код не показываем: задача решается заново
  return <Bench task={it.t} initial={it.t.start} onPass={honest => { if (honest) mark(true); }} onGiveUp={() => mark(false)}
    next={<button className="btn" onClick={() => done(ok)}>Дальше</button>} leave={<button className="btn" onClick={() => done(false)}>Дальше</button>} />;
}

function End({ missed, items, waiting, again }: { missed: string[]; items: ReviewItem[]; waiting: number; again: () => void }) {
  const weak = new Map<string, { title: string; n: number }>();
  for (const it of items) if (missed.includes(it.id)) weak.set(it.topic.id, { title: it.topic.title, n: (weak.get(it.topic.id)?.n ?? 0) + 1 });
  return (<>
    {weak.size > 0 ? (
      <section className="flow">
        <h2>Что перечитать</h2>
        <ul className="links">{[...weak].sort((a, b) => b[1].n - a[1].n).map(([id, w]) => (
          <li key={id}><a href={`#/t/${id}/1`}><span>{w.title}</span><span>{plural(w.n, 'ошибка', 'ошибки', 'ошибок')}</span></a></li>
        ))}</ul>
      </section>
    ) : <p className="read">Ошибок не было, следующие паузы станут длиннее</p>}
    {waiting > 0 && <p className="read">{waiting === 1 ? 'Ещё одно задание подождёт' : `Ещё ${plural(waiting, 'задание', 'задания', 'заданий')} подождут`} следующего захода</p>}
    <Onward again={again} />
  </>);
}
