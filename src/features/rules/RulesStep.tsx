import type { BuilderProps } from '../../model/types.ts';
import { StatsDesk } from './StatsDesk.tsx';
import { SkillsDesk } from './SkillsDesk.tsx';
import { GearDesk } from './GearDesk.tsx';
import '../../rules.css';

export interface RulesProps extends BuilderProps {
  itemArt?: (key: string) => string;
}
const workbenches = { stats: StatsDesk, skills: SkillsDesk, gear: GearDesk };

export function RulesStep({ step, ...props }: RulesProps) {
  const Workbench =
    step === 'stats' || step === 'skills' || step === 'gear' ? workbenches[step] : null;
  return Workbench ? <Workbench step={step} key={props.c.id + ':' + step} {...props} /> : null;
}

export default RulesStep;
