import { rich } from './text';

type Props = { html: string; as?: 'p' | 'div' | 'span'; className?: string };
export function Rich({ html, as: Tag = 'span', className }: Props) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: rich(html) }} />;
}
