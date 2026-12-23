import { useEffect, useRef, useState } from 'react';
import { term } from '../course/glossary';
import { doc, WORDS } from '../runner/docs';

type Card = { title: string; text: string; mono: boolean; box: DOMRect; el: HTMLElement };

function find(t: EventTarget | null): Card | null {
  const el = (t as HTMLElement | null)?.closest?.<HTMLElement>('[data-term],[data-w]');
  if (!el || (el.dataset.w && el.closest('button'))) return null;
  const box = el.getClientRects()[0] ?? el.getBoundingClientRect();
  if (el.dataset.term) { const x = term(+el.dataset.term); return x && { ...x, mono: false, box, el }; }
  const w = el.dataset.w!, text = WORDS[w] ?? doc(null, w);
  return text ? { title: w, text, mono: true, box, el } : null;
}

/** объяснение слова по нажатию: на подчёркнутом слове в тексте и на любом слове языка в коде */
export function Terms() {
  const [c, setC] = useState<Card | null>(null);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = (e: Event) => { if (card.current?.contains(e.target as Node)) return; const x = find(e.target); setC(old => (x && old?.el === x.el ? null : x)); };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setC(null);
      else if ((e.key === 'Enter' || e.key === ' ') && (e.target as HTMLElement).dataset?.term) { e.preventDefault(); open(e); }
    };
    const shut = () => setC(null);
    document.addEventListener('click', open);
    document.addEventListener('keydown', key);
    // закрываем, только если слово правда уехало: событие прокрутки может прийти и после нажатия
    const moved = () => setC(old => (old && Math.abs((old.el.getClientRects()[0]?.top ?? -1e4) - old.box.top) > 8 ? null : old));
    addEventListener('scroll', moved, true);
    addEventListener('resize', shut);
    addEventListener('hashchange', shut);
    return () => { document.removeEventListener('click', open); document.removeEventListener('keydown', key); removeEventListener('scroll', moved, true); removeEventListener('resize', shut); removeEventListener('hashchange', shut); };
  }, []);
  if (!c) return null;
  const w = Math.min(340, innerWidth - 24), left = Math.max(12, Math.min(c.box.left - 14, innerWidth - w - 12)), up = c.box.bottom > innerHeight - 230;
  return (
    <div className="word" role="status" ref={card} style={{ width: w, left, ...(up ? { bottom: innerHeight - c.box.top + 8 } : { top: c.box.bottom + 8 }) }}>
      <p className={c.mono ? 'tip-code' : 'word-t'}>{c.title}</p>
      <p>{c.text}</p>
    </div>
  );
}
