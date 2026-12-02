import { HintButton, HintInput } from '../../components/ControlHint.tsx';
import { unavailable } from '../../components/unavailable.ts';
import type { RulesProps } from './RulesStep.tsx';
import type { InventoryItem } from '../../model/rule-types.ts';
import { useState } from 'react';
import { locations, market } from '../../market.ts';
import {
  amt,
  derived,
  itemNote,
  itemTitle,
  langIndex,
  removePurchase,
  wearBlock,
} from '../../rules.ts';
import { itemIcon } from '../../art/itemIcons.ts';
import { Metrics, Section } from './Controls.tsx';
import { MarketItem } from './MarketItem.tsx';

export function Loadout({ c, lang, t, update, itemArt = itemIcon }: RulesProps) {
  const [assign, setAssign] = useState<string | null>(null);
  const [open, setOpen] = useState<InventoryItem | null>(null);
  const items = c.inventory,
    d = derived(c),
    l = langIndex(lang);
  const decks = new Map<string, { label: string; capacity: number }>(),
    used = new Map<string, number>(),
    worn: number[] = [];
  items.forEach((item, index) => {
    const entry = market[item.key];
    if (entry?.capacity)
      decks.set(item.uid, {
        label: itemTitle(item, l) + ' #' + (index + 1),
        capacity: entry.capacity,
      });
    if (entry?.mu && item.deck) used.set(item.deck, (used.get(item.deck) || 0) + entry.mu);
    if (entry?.areas && item.worn) worn.push(index);
  });
  let maxRoom = 0;
  for (const [id, deck] of decks) maxRoom = Math.max(maxRoom, deck.capacity - (used.get(id) ?? 0));
  const armorOrder = new Map(worn.map((index, pos) => [index, pos]));
  function patch(uid: string, fields: Partial<InventoryItem>) {
    update({ inventory: items.map((item) => (item.uid === uid ? { ...item, ...fields } : item)) });
  }
  function moveLayer(index: number, direction: number) {
    const order = armorOrder.get(index);
    if (order === undefined) return;
    const other = worn[order + direction],
      next = items.slice();
    if (other == null) return;
    [next[index], next[other]] = [next[other], next[index]];
    update({ inventory: next });
  }
  return (
    <Section
      title={t('Equipped & carried', 'Dotazione personale')}
      reference={
        items.length + ' ' + (items.length === 1 ? t('item', 'articolo') : t('items', 'articoli'))
      }
    >
      <Metrics
        rows={[
          [t('Humanity', 'Umanità'), amt(d.humanity, lang)],
          ['EMP', d.emp],
          ['REF', d.ref],
          ['EV', d.armor.ev],
        ]}
      />
      {items.length === 0 ? (
        <p className="rules-empty">
          {t(
            'Your loadout is empty. Select an item in the catalog to add it.',
            'La dotazione è vuota. Seleziona un articolo nel catalogo per aggiungerlo.',
          )}
        </p>
      ) : (
        <ul className="loadout-list">
          {items.map((item, index) => {
            const entry = market[item.key],
              name = itemTitle(item, l),
              note = itemNote(item, t);
            return (
              <li key={item.uid}>
                <button
                  type="button"
                  className="market-owned-title"
                  aria-haspopup="dialog"
                  onClick={() => setOpen(item)}
                >
                  <span className="loadout-image">
                    <img
                      width="42"
                      height="42"
                      src={itemArt(
                        item.key === 'custom' && item.iconKey && Object.hasOwn(market, item.iconKey)
                          ? item.iconKey
                          : item.key,
                      )}
                      alt=""
                    />
                  </span>
                  <strong>{name}</strong>
                </button>
                <div className="loadout-item">
                  <span>
                    {amt(item.price, lang)} eb{note ? ' · ' + note : ''}
                  </span>

                  {entry?.capacity && (
                    <span>
                      {t('Memory used', 'Memoria occupata')} · {used.get(item.uid) || 0} /{' '}
                      {entry.capacity} MU
                    </span>
                  )}
                  {entry?.areas && (
                    <div className="loadout-options">
                      <label>
                        <HintInput
                          type="checkbox"
                          {...unavailable(!item.worn && wearBlock(d.armor.byArea, entry, lang))}
                          checked={!!item.worn}
                          onChange={(e) => patch(item.uid, { worn: e.target.checked })}
                        />
                        {t('Worn', 'Indossata')}
                      </label>
                      {item.worn && worn.length > 1 && (
                        <>
                          <HintButton
                            type="button"
                            {...unavailable(
                              armorOrder.get(index) === 0 &&
                                t('This is the innermost layer.', 'È già lo strato più interno.'),
                            )}
                            onClick={() => moveLayer(index, -1)}
                            aria-label={t('Move inward', 'Sposta verso l’interno') + ' ' + name}
                          >
                            ↑
                          </HintButton>
                          <HintButton
                            type="button"
                            {...unavailable(
                              armorOrder.get(index) === worn.length - 1 &&
                                t('This is the outermost layer.', 'È già lo strato più esterno.'),
                            )}
                            onClick={() => moveLayer(index, 1)}
                            aria-label={t('Move outward', 'Sposta verso l’esterno') + ' ' + name}
                          >
                            ↓
                          </HintButton>
                        </>
                      )}
                    </div>
                  )}
                  {entry?.mu &&
                    (assign === item.uid ? (
                      <label className="field">
                        {t('Stored on', 'Conservato su')}
                        <select
                          value={item.deck || ''}
                          onChange={(e) => {
                            patch(item.uid, { deck: e.target.value });
                            setAssign(null);
                          }}
                        >
                          <option value="">{t('Offline storage', 'Archivio offline')}</option>
                          {[...decks.entries()].map(([id, deck]) => {
                            const room = deck.capacity - (used.get(id) ?? 0);
                            const reason =
                              item.deck !== id &&
                              room < (entry.mu ?? 0) &&
                              t(
                                `Needs ${entry.mu} MU. ${Math.max(0, room)} MU free.`,
                                `Occorrono ${entry.mu} MU. Disponibili ${Math.max(0, room)} MU.`,
                              );
                            return (
                              <option value={id} key={id} {...unavailable(reason)}>
                                {deck.label}
                                {reason ? ' · ' + reason : ''}
                              </option>
                            );
                          })}
                        </select>
                      </label>
                    ) : (
                      <HintButton
                        className="rules-link"
                        type="button"
                        {...unavailable(
                          !item.deck &&
                            (decks.size === 0
                              ? t(
                                  'Acquire a cyberdeck to store this program on it.',
                                  'Acquista un cyberdeck per installarvi il programma.',
                                )
                              : maxRoom < entry.mu
                                ? t(
                                    `No owned deck has ${entry.mu} MU free.`,
                                    `Nessun deck posseduto ha ${entry.mu} MU libere.`,
                                  )
                                : undefined),
                        )}
                        onClick={() => setAssign(item.uid)}
                      >
                        {decks.get(item.deck ?? '')?.label ||
                          t('Offline storage', 'Archivio offline')}{' '}
                        · {t('Change', 'Cambia')}
                      </HintButton>
                    ))}
                </div>
                <button
                  type="button"
                  className="rules-remove"
                  aria-label={t('Remove', 'Rimuovi') + ' ' + name}
                  onClick={() => update({ inventory: removePurchase(items, item.uid) })}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {worn.length > 0 && (
        <div className="loadout-armor">
          <h4>{t('Armor by location', 'Protezione per zona')}</h4>
          <Metrics
            rows={Object.entries(locations).map(([id, label]) => [
              label[l],
              d.armor.sp[id] + ' SP',
            ])}
          />
          {worn.length > 1 && (
            <p className="rules-hint">
              {t(
                'Read worn armor from the inside out. Use the arrows to change the layers.',
                'Leggi le protezioni indossate dallo strato interno verso l’esterno. Usa le frecce per riordinarle.',
              )}
            </p>
          )}
        </div>
      )}
      {open && (
        <MarketItem owned item={open} {...{ t, lang, itemArt }} onClose={() => setOpen(null)} />
      )}
    </Section>
  );
}
