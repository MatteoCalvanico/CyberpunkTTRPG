import type { StoryScreenProps } from '../../model/story-types.ts';
import { Identity } from './Identity.tsx';
import { Lifepath } from './Lifepath.tsx';
import { Portrait } from './Portrait.tsx';
import '../../story.css';

export function StoryStep({ step, ...props }: StoryScreenProps) {
  if (step === 'identity') return <Identity key={props.c.id} {...props} />;
  if (step === 'life') return <Lifepath key={props.c.id} {...props} />;
  if (step === 'portrait') return <Portrait key={props.c.id} {...props} />;
  return null;
}

export default StoryStep;
