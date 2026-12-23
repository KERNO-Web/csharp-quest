import { useState } from 'react';
import { Check } from 'lucide-react';
import { STAGES, TIER, TOPICS } from '../course/course';
import type { Stage, Tier, Topic } from '../course/types';
import { EXAMS, topicHours, topicState, units } from '../state/plan';
import { useProgress, type Progress } from '../state/progress';
import { Brace } from '../ui/Brace';
import { clock, hours, plural, round5 } from '../ui/text';

type Group = { topics: Topic[]; stage?: Stage };
// темы собраны вокруг этапа игры, который из них получается; хвост ведёт к пробным экзаменам
const GROUPS: Group[] = (() => {
  const out: Group[] = [];
  let now: Topic[] = [];
  for (const t of TOPICS) {
    now.push(t);
    for (const stage of STAGES.filter(s => s.after === t.id)) { out.push({ topics: now, stage }); now = []; }
  }
  return [...out, { topics: now }];
})();

export function Topics() {
  const p = useProgress();
  const [tier, setTier] = useState<Tier | 0>(0);
  const st = TOPICS.map(t => topicState(p, t));
  const left = units(p).filter(u => u.kind === 'topic').reduce((s, u) => s + u.left, 0);
  const solid = st.filter(s => s.solid).length;
  return (
    <div className="page">
      <h1>Темы</h1>
      <p className="read lead">Чем крупнее название, тем важнее тема. Пройдено {st.filter(s => s.done).length} из {TOPICS.length}, закреплено {solid}{left > 0 && <>, осталось {hours(left)}</>}</p>
      <div className="seg" role="group" aria-label="Важность">
        {([0, 1, 2, 3] as const).map(n => <button key={n} aria-pressed={tier === n} onClick={() => setTier(n)}>{n ? TIER[n] : 'Все'}</button>)}
      </div>
      {tier ? <div className="group-flat">{TOPICS.filter(t => t.tier === tier).map(t => <Row key={t.id} t={t} p={p} />)}</div>
        : GROUPS.map((g, i) => (
          <section className={'group' + (g.topics.length ? '' : ' group-end')} key={i}>
            {g.topics.length > 0 && <><div>{g.topics.map(t => <Row key={t.id} t={t} p={p} />)}</div><Brace /></>}
            {g.stage ? <StageEnd s={g.stage} p={p} /> : <ExamEnd p={p} />}
          </section>
        ))}
    </div>
  );
}

function Row({ t, p }: { t: Topic; p: Progress }) {
  const s = topicState(p, t);
  const state = s.solid ? 'Закреплена' : s.done ? 'Пройдена' : s.started ? 'Начата' : '';
  const more = s.solid ? '' : s.done ? (s.fixed ? `закреплено ${s.fixed} из ${s.toFix}` : 'вернётся в повторении') : s.started ? `осталось ${plural(s.left, 'шаг', 'шага', 'шагов')}` : '';
  return (
    <a className={`topic tier-${t.tier}`} href={'#/t/' + t.id}>
      <span className="topic-name">{t.title}</span>
      <span className="topic-sub">{t.sub}</span>
      <span className="topic-state">
        {state ? <span className={s.done ? 'is-ok' : ''}>{s.solid && <Check size={18} strokeWidth={2.5} aria-hidden="true" />}{state}</span> : <span>{clock(round5(topicHours(t)))}</span>}
        {more && <span>{more}</span>}
      </span>
    </a>
  );
}

function StageEnd({ s, p }: { s: Stage; p: Progress }) {
  const done = !!p.tasks[s.id];
  return (
    <div className="end">
      <h2>Игра: {s.title}</h2>
      <p>{s.goal}</p>
      <a className="btn alt" href={'#/game/' + s.id}>{done ? 'Играть' : 'Собрать этап'}</a>
      {done && <p className="is-ok">Этап собран</p>}
    </div>
  );
}

function ExamEnd({ p }: { p: Progress }) {
  return (
    <div className="end">
      <h2>{plural(EXAMS, 'пробный экзамен', 'пробных экзамена', 'пробных экзаменов')}</h2>
      <p>{p.exams.length ? `Пройдено ${Math.min(p.exams.length, EXAMS)} из ${EXAMS}` : 'По часу каждый, вопросы из всех тем'}</p>
      <a className="btn alt" href="#/exam">К экзамену</a>
    </div>
  );
}
