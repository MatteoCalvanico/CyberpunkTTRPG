import type { BuilderProps } from '../../model/types.ts';
import type { reportSkills } from '../../play/report.ts';

export default function SkillTable({
  rows,
  t,
  withPoints = false,
}: Pick<BuilderProps, 't'> & {
  rows: ReturnType<typeof reportSkills>;
  withPoints?: boolean;
}) {
  return (
    <>
      <p>
        {t(
          'Base = current attribute + skill rank, before the die roll and situational modifiers.',
          'Base = attributo corrente + grado dell’abilità, prima del tiro e dei modificatori di situazione.',
        )}
      </p>
      <table className="skill-ranks">
        <thead>
          <tr>
            {[
              t('Skill', 'Abilità'),
              t('Rank', 'Grado'),
              t('Stat', 'Attr.'),
              t('Base', 'Base'),
              ...(withPoints ? [t('IP', 'PI')] : []),
            ].map((title) => (
              <th key={title} scope="col">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows
            .filter((row) => withPoints || row.rank > 0)
            .map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td>{row.rank}</td>
                <td>{row.stat ?? '—'}</td>
                <td>{row.base ?? '—'}</td>
                {withPoints && <td>{row.credit}</td>}
              </tr>
            ))}
        </tbody>
      </table>
    </>
  );
}
