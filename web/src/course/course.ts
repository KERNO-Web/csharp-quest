import type { Question, Recall, Stage, Task, Topic } from './types';
import { ORDER } from './order';

// Порядок в массиве = порядок изучения (номер темы в программе вуза может отличаться).
const mods = import.meta.glob<Record<string, unknown>>('./t[0-9][0-9].ts', { eager: true });
export const TOPICS: Topic[] = ORDER.flatMap(id => { const m = mods[`./${id}.ts`]; return m ? [m[id] as Topic] : []; });
export const topicById = (id: string) => TOPICS.find(t => t.id === id);

const st = import.meta.glob<{ STAGES: Stage[] }>('./game.ts', { eager: true });
export const STAGES: Stage[] = st['./game.ts']?.STAGES ?? [];

export type CourseQuestion = Question & { topic: Topic };
export const QUESTIONS: CourseQuestion[] = TOPICS.flatMap(t => t.quiz.map(q => ({ ...q, topic: t })));
export const TIER: Record<number, string> = { 1: 'Главное', 2: 'Среднее', 3: 'Быстро' };
export type CourseRecall = Recall & { topic: Topic };
export const RECALLS: CourseRecall[] = TOPICS.flatMap(t => t.recall.map(r => ({ ...r, topic: t })));
export type CourseTask = Task & { topic: Topic };
export const TASKS: CourseTask[] = TOPICS.flatMap(t => t.tasks.map(x => ({ ...x, topic: t })));
