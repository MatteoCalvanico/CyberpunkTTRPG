import { HintButton } from '../../components/ControlHint.tsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import type { Lang, Translate } from '../../model/types.ts';
import type { TableKey } from '../../model/story-types.ts';

interface FieldProps {
  label: string;
  id: string;
  wide?: boolean;
  children: ReactNode;
}
interface TableChoiceProps {
  table: TableKey;
  value: number | undefined;
  onChange: (choice: number) => void;
  scope?: 'profile' | 'sibling' | 'event';
  index?: number | string;
  lang: Lang;
  t: Translate;
}
import { tables } from '../../story-data.ts';
import { local } from '../../story.ts';

export function Field({ label, id, wide = false, children }: FieldProps) {
  return (
    <label htmlFor={id} className={'story-field' + (wide ? ' story-wide' : '')}>
      <span>{label}</span>
      {children}
    </label>
  );
}
export function TableChoice({
  table,
  value,
  onChange,
  scope = 'profile',
  index = '',
  lang,
  t,
}: TableChoiceProps) {
  const data = tables[table],
    id = 'story-' + scope + '-' + index + table;
  return (
    <Field label={local(data.title, lang)} id={id}>
      <select
        id={id}
        data-scope={scope}
        data-choice={table}
        value={value || ''}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        <option value="">{t('Choose…', 'Scegli…')}</option>
        {data.rows.map((pair, i) => {
          const faces = data.faces.flatMap((outcome, face) =>
            outcome === i + 1 ? [face + 1] : [],
          );
          const range =
            faces.length === 1
              ? String(faces[0])
              : faces[faces.length - 1] - faces[0] === faces.length - 1
                ? faces[0] + '–' + faces.at(-1)
                : faces.join('/');
          return (
            <option key={i} value={i + 1}>
              {range} · {local(pair, lang)}
            </option>
          );
        })}
      </select>
    </Field>
  );
}
export function Action({
  id,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { id: string }) {
  return (
    <HintButton type="button" id={'story-btn-' + id} className="story-action" {...props}>
      {children}
    </HintButton>
  );
}
