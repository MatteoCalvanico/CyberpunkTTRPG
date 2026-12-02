import {
  advancementFor,
  advancementFailure,
  availableFor,
  getPlaySkills,
  skillKey,
  teacherLimit,
  trainingPrice,
} from './advancement.ts';
import { skillTotals } from '../rules.ts';
import type { Character, Translate } from '../model/types.ts';

type Action = Parameters<typeof advancementFailure>[1];

// The preview uses the same decisions as a committed advance, including corrections.
export function advancementBlock(c: Character, action: Action, t: Translate, busy = false) {
  if (busy)
    return t('Wait for the current save to finish.', 'Attendi il completamento del salvataggio.');
  const error = advancementFailure(c, action);
  if (!error) return undefined;
  if (action.kind === 'reserve')
    return t(
      'Enter a positive whole award that fits in the reserve.',
      'Inserisci un’assegnazione intera positiva che possa essere aggiunta alla riserva.',
    );
  if (action.kind === 'correctGeneral')
    return t(
      'Enter a whole reserve balance of zero or more.',
      'Inserisci un saldo di riserva intero, da zero in su.',
    );
  const key = skillKey(c, action.key);
  const external = key.startsWith('special:') ? 'special' : key;
  if (error === 'skill')
    return t(
      'Select a skill available to this role.',
      'Seleziona un’abilità disponibile per questo ruolo.',
    );
  if (action.kind === 'correctSkill') {
    const maximum = Math.max(0, 10 - (skillTotals(c)[external] ?? 0));
    if (!Number.isSafeInteger(action.gained) || action.gained < 0 || action.gained > maximum)
      return t(
        `Enter between 0 and ${maximum} increases above the creation rank.`,
        `Inserisci da 0 a ${maximum} aumenti rispetto al grado di creazione.`,
      );
    return t(
      'Enter a whole, nonnegative balance that fits in this skill’s account.',
      'Inserisci un saldo intero, da zero in su, compatibile con il conto dell’abilità.',
    );
  }
  if (action.kind === 'award') {
    if (error === 'amount')
      return t(
        'Enter a positive whole number of points that fits in this skill’s account.',
        'Inserisci un numero intero positivo di punti che possa essere aggiunto a questa abilità.',
      );
    if (error === 'teacher') {
      if (!Number.isInteger(action.teacherRank) || !Number.isInteger(action.teaching))
        return t(
          'Enter both instructor ranks to calculate the teaching limit.',
          'Inserisci entrambi i gradi dell’insegnante per calcolare il limite delle lezioni.',
        );
      const cap = teacherLimit(action.teacherRank ?? 0, action.teaching ?? 0);
      if (!cap || (action.teacherRank ?? 0) > 10 || (action.teaching ?? 0) > 10)
        return t(
          'Use subject rank 1–10 and Teaching 0–10. Their average must reach the next rank.',
          'Indica un grado 1–10 nella materia e 0–10 in Insegnare. La media deve raggiungere il prossimo grado.',
        );
      return t(
        `This instructor can teach up to +${cap}. Choose another instructor or source.`,
        `L’insegnante può trasmettere fino a +${cap}. Scegli un altro insegnante o un’altra fonte.`,
      );
    }
    if (action.source === 'study' && error === 'cap')
      return t(
        'Independent study only teaches ranks +1 and +2. Choose another source.',
        'Lo studio individuale permette solo i gradi +1 e +2. Scegli un’altra fonte.',
      );
    if (action.source === 'general' && error === 'credit') {
      const n = advancementFor(c).general;
      return t(
        `Only ${n} IP remain in the general reserve.`,
        `Nella riserva generale rimangono ${n} PI.`,
      );
    }
  }
  if (action.kind === 'raise') {
    if (error === 'prerequisite')
      return key === 'physics'
        ? t('Physics requires Mathematics +4.', 'Fisica richiede Matematica +4.')
        : t('Pharmaceuticals requires Chemistry +4.', 'Farmacologia richiede Chimica +4.');
    if (error === 'cost')
      return t(
        'Set a positive whole IP cost with the referee.',
        'Concorda con l’arbitro un costo intero positivo in PI.',
      );
    if (error === 'credit') {
      const skills = getPlaySkills(c);
      const n =
        (action.refereeCost ?? trainingPrice(key, skills).cost ?? 0) -
        availableFor(advancementFor(c).tracks[key], (skills[external] ?? 0) + 1);
      return t(
        `Assign ${n} more eligible IP to this skill for the next rank.`,
        `Assegna altri ${n} PI utilizzabili a questa abilità per raggiungere il prossimo grado.`,
      );
    }
  }
  return t('The maximum skill rank is +10.', 'Il grado massimo di un’abilità è +10.');
}
