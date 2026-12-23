import { createContext, useContext } from 'react';
import { markTerms } from '../course/glossary';
import { rich } from './text';

/** тема, которую сейчас читают: от неё зависит, какие слова уже знакомы */
export const TopicNow = createContext('');

// terms — подчеркнуть незнакомые слова, объяснение откроется по нажатию (внутри кнопок не ставить)
type Props = { html: string; as?: 'p' | 'div' | 'span'; className?: string; terms?: boolean };
export function Rich({ html, as: Tag = 'span', className, terms }: Props) {
  const at = useContext(TopicNow), out = rich(html);
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: terms ? markTerms(out, at) : out }} />;
}
