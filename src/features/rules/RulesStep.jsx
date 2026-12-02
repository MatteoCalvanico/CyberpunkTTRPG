import React from 'react';
import { StatsDesk } from './StatsDesk.jsx';
import { SkillsDesk } from './SkillsDesk.jsx';
import { GearDesk } from './GearDesk.jsx';
import '../../rules.css';

const workbenches = { stats: StatsDesk, skills: SkillsDesk, gear: GearDesk };

export function RulesStep({ step, ...props }) {
  const Workbench = workbenches[step];
  return Workbench ? <Workbench key={props.c.id + ':' + step} {...props} /> : null;
}
