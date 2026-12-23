import { useState } from 'react';
import { defaultPlan, forecast } from '../state/plan';
import { connect, disconnect, getToken, pull, resetAll, setPlan, useProgress, useSync } from '../state/progress';
import { nodot } from '../ui/text';
import { PlanForm, words, type Draft } from './PlanForm';

export function Settings() {
  const p = useProgress();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sure, setSure] = useState(false);
  const plan: Draft = draft ?? p.plan ?? defaultPlan();
  const changed = !p.plan || p.plan.deadline !== plan.deadline || p.plan.pace !== plan.pace;
  const w = words(forecast(p, plan), plan.pace);
  return (
    <div className="page">
      <h1>Настройки</h1>
      <div className="rows">
        <section className="row">
          <h2>План</h2>
          <div className="stack">
            <PlanForm value={plan} onChange={d => setDraft({ start: p.plan?.start ?? d.start, deadline: d.deadline, pace: d.pace })} />
            <p className={w.ok ? '' : 'is-bad'}>{w.main}, {w.rest}</p>
            <div className="btns"><button className="btn" disabled={!changed} onClick={() => { setPlan({ start: plan.start, deadline: plan.deadline, pace: plan.pace }); setDraft(null); }}>{changed ? 'Сохранить план' : 'План сохранён'}</button></div>
          </div>
        </section>
        <Sync />
        <section className="row">
          <h2>Методика</h2>
          <div className="stack">
            <p>Почему шаги короткие, зачем угадывать вывод и когда возвращается пройденное</p>
            <div className="btns"><a className="btn alt" href="#/how">Как тут учиться</a></div>
          </div>
        </section>
        <section className="row">
          <h2>Сброс</h2>
          <div className="stack">
            <p>Сотрёт план, ответы и код на этом устройстве и в Gist, если он подключён</p>
            <div className="btns">
              {!sure ? <button className="btn alt" onClick={() => setSure(true)}>Стереть прогресс</button> : <>
                <button className="btn danger" onClick={() => { resetAll(); setSure(false); setDraft(null); }}>Да, стереть всё</button>
                <button className="btn alt" onClick={() => setSure(false)}>Оставить</button>
              </>}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Sync() {
  const sync = useSync();
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const on = !!getToken();
  const state = { off: 'Не подключена, прогресс хранится только на этом устройстве', syncing: 'Синхронизирую', ok: 'Подключена, прогресс сохраняется в секретный Gist на GitHub', error: nodot(sync.message ?? 'Не получилось связаться с GitHub') }[sync.status];
  return (
    <section className="row">
      <h2>Синхронизация</h2>
      <div className="stack">
        <p className={sync.status === 'error' ? 'is-bad' : ''} role="status">{state}</p>
        {on ? (
          <div className="btns">
            <button className="btn alt" onClick={() => void pull()}>Синхронизировать</button>
            <button className="btn alt" onClick={disconnect}>Отключить здесь</button>
          </div>
        ) : (
          <form className="stack" onSubmit={async e => { e.preventDefault(); setBusy(true); await connect(token); setBusy(false); setToken(''); }}>
            <p>Чтобы телефон и ПК видели один прогресс, <a href="https://github.com/settings/tokens/new?scopes=gist&description=C%23%20Quest" target="_blank" rel="noreferrer">создай ключ на GitHub</a> с правом gist и вставь его на обоих устройствах. Ключ остаётся в браузере и не даёт доступа к репозиториям</p>
            <label className="stack">
              <span className="label">Ключ GitHub</span>
              <input className="field" type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} />
            </label>
            <div className="btns"><button className="btn alt" type="submit" disabled={!token.trim() || busy}>{busy ? 'Подключаю' : 'Подключить'}</button></div>
          </form>
        )}
      </div>
    </section>
  );
}
