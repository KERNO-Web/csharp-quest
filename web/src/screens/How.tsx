import { METHOD, SOURCES } from '../course/method';
import { nb } from '../ui/text';

export function How() {
  return (
    <div className="page">
      <h1>Как тут учиться</h1>
      <div className="rows">
        {METHOD.map(m => (
          <section className="row" key={m.h}>
            <h2>{nb(m.h)}</h2>
            <div>
              <p className="read">{nb(m.t)}</p>
              <p className="dim">{m.src.length > 1 ? 'Источники: ' : 'Источник: '}
                {m.src.map((s, i) => <span key={s}>{i > 0 && ', '}<a href={SOURCES[s].url} target="_blank" rel="noreferrer">{SOURCES[s].name}</a></span>)}
              </p>
            </div>
          </section>
        ))}
      </div>
      <div className="btns"><a className="btn" href="#/today">К делам на сегодня</a></div>
    </div>
  );
}
