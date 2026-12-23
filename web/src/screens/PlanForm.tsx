import { dayKey } from '../state/progress';
import { addDays, forecast, human } from '../state/plan';
import { days, num } from '../ui/text';

export type Draft = { start: string; deadline: string; pace: number };
const PACES = [2, 3, 4, 5, 6, 7, 8];

export function PlanForm({ value, onChange }: { value: Draft; onChange: (d: Draft) => void }) {
  return (
    <div className="plan-form">
      <label className="stack">
        <span className="label">К какому числу успеть</span>
        <input className="field" type="date" value={value.deadline} min={addDays(dayKey(), 1)} onChange={e => { if (e.target.value > dayKey()) onChange({ ...value, deadline: e.target.value }); }} />
      </label>
      <fieldset className="stack">
        <legend className="label">Часов в день</legend>
        <div className="seg">
          {PACES.map(n => <button key={n} type="button" aria-pressed={value.pace === n} onClick={() => onChange({ ...value, pace: n })}>{n}</button>)}
          {!PACES.includes(value.pace) && <button type="button" aria-pressed="true">{num(value.pace)}</button>}
        </div>
      </fieldset>
    </div>
  );
}

/** прогноз словами */
export function words(f: ReturnType<typeof forecast>, pace: number) {
  if (f.done) return { ok: true, main: 'Всё пройдено', rest: `до срока ${days(f.daysLeft)}` };
  if (f.spare >= 0) return { ok: true, main: `Закончишь ${human(f.finish)}`, rest: f.spare === 0 ? 'это последний день срока' : `в запасе ${days(f.spare)}${f.spare < 4 ? ', это впритык' : ''}` };
  const late = `Не успеваешь на ${days(-f.spare)}`;
  if (!f.possible) return { ok: false, main: late, rest: 'нужна дата попозже' };
  return { ok: false, main: late, rest: f.paceNeeded > pace ? `нужно ${num(f.paceNeeded)} ч в день` : 'нужна дата попозже' };
}
