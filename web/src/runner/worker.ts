// Поток компилятора: получает имя функции раннера и отвечает её результатом
import { boot, call } from './engine';

// .NET считает любой поток своим служебным и ждёт команд, пока не увидит эту метку
(self as any).dotnetSidecar = true;

let exp: Promise<any> | null = null;
self.onmessage = async (e: MessageEvent<{ id: number; base: string; name: string; args: unknown[] }>) => {
  const { id, base, name, args } = e.data;
  try {
    const x = await (exp ??= boot(base));
    postMessage({ id, res: name === 'warm' ? true : call(x, name, ...args) });
  } catch (err: any) { postMessage({ id, err: String(err?.message ?? err) }); }
};
