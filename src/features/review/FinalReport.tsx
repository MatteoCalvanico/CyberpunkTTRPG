import { useState, type ReactNode } from 'react';
import type { Artwork } from '../../art/useArtwork.ts';
import type { BuilderProps } from '../../model/types.ts';
import type { InventoryItem } from '../../model/rule-types.ts';
import { MarketItem } from '../rules/MarketItem.tsx';
import { itemTitle, langIndex, rulesSummary } from '../../rules.ts';
import { storySummary } from '../../story.ts';
import { roleFor } from '../../model/character.ts';

export interface ReportProps extends Pick<BuilderProps, 'c' | 'lang' | 't'> {
  art: Artwork;
  portraitUrl: string;
  onExport?: () => void;
}
export function ReportRows({ items }: { items: ReadonlyArray<ReadonlyArray<string>> }) {
  return (
    <dl className="report-rows">
      {items.map(([name, value], index) => (
        <div key={name + index}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type Inspect = (item: InventoryItem) => void;

export function EvidenceButton({
  item,
  art,
  lang,
  inspect,
}: Pick<ReportProps, 'art' | 'lang'> & {
  item: InventoryItem;
  inspect: Inspect;
}) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => inspect(item)}>
      <img src={art.item(item.iconKey || item.key)} alt="" />
      {itemTitle(item, langIndex(lang))}
    </button>
  );
}

export function ReportFrame({
  c,
  lang,
  t,
  art,
  portraitUrl,
  onExport,
  heading,
  rank,
  children,
}: ReportProps & {
  heading?: string;
  rank?: number;
  children: (inspect: Inspect) => ReactNode;
}) {
  const role = roleFor(c.role);
  const [detail, setDetail] = useState<InventoryItem | null>(null);
  return (
    <>
      <article className="report" aria-label={heading}>
        <header className="report-header">
          {(portraitUrl || role) && (
            <img
              src={portraitUrl || art.role(c.role)}
              srcSet={portraitUrl ? undefined : art.posterSrcSet(c.role)}
              sizes="70px"
              width={70}
              height={88}
              alt=""
            />
          )}
          <div>
            <small>{heading || t('Subject', 'Soggetto')}</small>
            <h2>{c.handle || '—'}</h2>
            <p>
              {role?.name[langIndex(lang)]} · {role?.special[langIndex(lang)]}
              {rank !== undefined && ' +' + rank}
            </p>
          </div>
        </header>
        {children(setDetail)}
        <h3>{t('Personal record', 'Fascicolo personale')}</h3>
        <ReportRows items={storySummary(c, lang)} />
        {onExport && (
          <button className="button secondary" onClick={onExport}>
            {t('Export dossier ZIP', 'Esporta dossier ZIP')}
          </button>
        )}
      </article>
      {detail && (
        <MarketItem
          item={detail}
          owned
          lang={lang}
          t={t}
          itemArt={art.item}
          onClose={() => setDetail(null)}
        />
      )}
    </>
  );
}

export default function FinalReport(props: ReportProps & { heading?: string; rank?: number }) {
  const { c, lang, t, art } = props;
  return (
    <ReportFrame {...props}>
      {(inspect) => (
        <>
          <h3>{t('Field assessment', 'Valutazione operativa')}</h3>
          <ReportRows items={rulesSummary(c, lang)} />
          {c.inventory.length > 0 && (
            <div className="evidence-strip">
              {c.inventory.map((item) => (
                <EvidenceButton key={item.uid} {...{ item, art, lang, inspect }} />
              ))}
            </div>
          )}
        </>
      )}
    </ReportFrame>
  );
}
