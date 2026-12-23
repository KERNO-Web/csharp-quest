import { useState } from 'react';

/** Заход: что не вспомнил, возвращается в конец, пока не ответит верно */
export function useQueue<T extends { id: string }>(source: T[]) {
  const [queue, setQueue] = useState(source);
  const [at, setAt] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const done = (ok: boolean) => {
    const it = queue[at];
    if (!ok) { setQueue(q => [...q, it]); setMissed(m => (m.includes(it.id) ? m : [...m, it.id])); }
    setAt(a => a + 1);
  };
  const total = source.length;
  return { item: queue[at] as T | undefined, turn: at, left: queue.length - at, total, missed, first: total - missed.length, done };
}
