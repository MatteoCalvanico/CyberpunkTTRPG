import { Identity } from './Identity.jsx';
import { Lifepath } from './Lifepath.jsx';
import { Portrait } from './Portrait.jsx';
import '../../story.css';

export function StoryStep({ step, ...props }) {
  if (step === 'identity') return <Identity key={props.c.id} {...props} />;
  if (step === 'life') return <Lifepath key={props.c.id} {...props} />;
  if (step === 'portrait') return <Portrait key={props.c.id} {...props} />;
  return null;
}
