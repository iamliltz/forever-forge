import React, { useMemo, useState } from 'react';
import { Faction, ItemRecord, SlotRow } from '../types';
import {
  handleIconError,
  obtainedKey,
  qualityClass,
  rankLabelCn,
  resolveIconUrl,
  sourceTagClass,
} from '../utils';
import { ItemTooltipCard } from './ItemTooltipCard';

interface GearSectionProps {
  slots: SlotRow[];
  itemsDb: Record<string, ItemRecord>;
  faction: Faction;
  obtainedSet: Set<string>;
  sharedDualIds: Set<number>;
  dualSpecLabel: string;
  flashedSlot: string | null;
  onToggleObtained: (slot: string, itemId: number) => void;
}

type SourceFilter = 'all' | 'todo' | 'pix' | 'dungeon' | 'quest' | 'av' | 't05' | 'dual';
type MobileChoiceTab = 'main' | 'alt1' | 'alt2' | 'all';

const FILTERS: { id: SourceFilter; label: string }[] = [
  { id: 'all', label: '全部来源' },
  { id: 'todo', label: '仅看未拿到' },
  { id: 'pix', label: '牌子' },
  { id: 'dungeon', label: '副本' },
  { id: 'quest', label: '任务' },
  { id: 'av', label: '奥山' },
  { id: 't05', label: 'T0.5 套装' },
  { id: 'dual', label: '双专精共用' },
];

export const GearSection: React.FC<GearSectionProps> = ({
  slots,
  itemsDb,
  faction,
  obtainedSet,
  sharedDualIds,
  dualSpecLabel,
  flashedSlot,
  onToggleObtained,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SourceFilter>('all');
  const [density, setDensity] = useState<'cards' | 'compact'>('cards');
  const [mobileTabs, setMobileTabs] = useState<Record<string, MobileChoiceTab>>({});

  const normalizedQuery = search.trim().toLowerCase();

  const filteredSlots = useMemo(() => {
    return slots
      .map((sr) => {
        const matchedChoices = sr.choices.filter((ch) => {
          const item = itemsDb[String(ch.item_id)];
          if (!item) return false;
          const isDone = obtainedSet.has(obtainedKey(sr.slot, ch.item_id));
          if (filter === 'todo' && isDone) return false;
          if (filter === 'dual' && !sharedDualIds.has(ch.item_id)) return false;
          if (
            filter !== 'all' &&
            filter !== 'todo' &&
            filter !== 'dual' &&
            ch.source_type !== filter
          ) {
            return false;
          }
          if (!normalizedQuery) return true;
          const haystack = [
            sr.slot_cn,
            item.name_cn,
            item.name_en,
            ch.source_text_cn,
            ch.note,
            item.green_effects.join(' '),
            item.t0_origin?.t0_name_cn || '',
            item.t0_origin?.drop_text_cn || '',
            item.t0_origin?.boss_cn || '',
            item.t0_origin?.dungeon_cn || '',
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(normalizedQuery);
        });
        return { ...sr, matchedChoices };
      })
      .filter((sr) => sr.matchedChoices.length > 0);
  }, [slots, itemsDb, obtainedSet, filter, sharedDualIds, normalizedQuery]);

  return (
    <div>
      <div className="panel filter-toolbar no-print">
        <div className="filter-top-row">
          <input
            type="search"
            id="gear-search-input"
            className="search-input"
            placeholder="搜索装备名、英文名、副本、首领、前置 T0 或属性（如：通灵、命中、光铸）..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="seg-group" role="group" aria-label="视图切换">
            <button
              type="button"
              className={`seg-btn ${density === 'cards' ? 'active' : ''}`}
              onClick={() => setDensity('cards')}
            >
              详细卡片
            </button>
            <button
              type="button"
              className={`seg-btn ${density === 'compact' ? 'active' : ''}`}
              onClick={() => setDensity('compact')}
            >
              紧凑速览
            </button>
          </div>
        </div>

        <div className="chip-row">
          {FILTERS.map((f) => {
            if (f.id === 'dual' && !dualSpecLabel) return null;
            return (
              <button
                key={f.id}
                type="button"
                className={`filter-chip ${filter === f.id ? 'active' : ''}`}
                onClick={() => setFilter(f.id)}
              >
                {f.label}
              </button>
            );
          })}
          {(search || filter !== 'all') && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              重置筛选
            </button>
          )}
        </div>
      </div>

      {filteredSlots.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--ink-muted)' }}>
          当前筛选条件下没有匹配装备，请尝试清除搜索词或切换来源标签。
        </div>
      ) : density === 'compact' ? (
        <div className="panel compact-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>部位</th>
                <th>推荐级别</th>
                <th>装备（中 / 英）</th>
                <th>来源与价格</th>
                <th>前置蓝装 T0 / 备注</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredSlots.map((sr) =>
                sr.matchedChoices.map((ch) => {
                  const item = itemsDb[String(ch.item_id)];
                  if (!item) return null;
                  const done = obtainedSet.has(obtainedKey(sr.slot, ch.item_id));
                  const shared = sharedDualIds.has(ch.item_id);
                  return (
                    <tr key={`${sr.slot}-${ch.item_id}`} className={done ? 'row-done' : ''}>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{sr.slot_cn}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className={`rank-label ${ch.rank === 'main' ? 'is-main' : ''}`}>
                          {ch.rank === 'main' ? '★ 主选' : rankLabelCn(ch.rank)}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <img
                            src={resolveIconUrl(item.icon)}
                            alt=""
                            width={28}
                            height={28}
                            loading="lazy"
                            decoding="async"
                            onError={handleIconError}
                            style={{ width: 28, height: 28, borderRadius: 4, flexShrink: 0 }}
                          />
                          <div>
                            <div className={`tt-name ${qualityClass(item.quality)}`} style={{ fontSize: 13 }}>
                              {item.name_cn}
                              {shared && (
                                <span className="tag tag-dual" style={{ marginLeft: 6 }}>
                                  双专精共用
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{item.name_en}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={sourceTagClass(ch.source_type)}>{ch.source_tag_cn}</span>{' '}
                        <span style={{ fontSize: 12 }}>{ch.source_text_cn}</span>
                        {ch.cost_text_cn && (
                          <div className="cost-highlight">{ch.cost_text_cn}</div>
                        )}
                      </td>
                      <td style={{ maxWidth: 280, fontSize: 12 }}>
                        {item.t0_origin ? (
                          <div style={{ color: '#8ac6ff' }}>
                            前置 {item.t0_origin.t0_name_cn}：{item.t0_origin.drop_text_cn}
                          </div>
                        ) : (
                          ch.note || '—'
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className={`choice-check-btn ${done ? 'is-checked' : ''}`}
                          onClick={() => onToggleObtained(sr.slot, ch.item_id)}
                        >
                          <span className="check-box">{done ? '✓' : ''}</span>
                          <span>{done ? '已拿到' : '标记'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="slot-list">
          {filteredSlots.map((sr) => {
            const isUnfiltered = filter === 'all' && !normalizedQuery;
            const mTab: MobileChoiceTab = mobileTabs[sr.slot] || 'main';
            const paddedChoices: (typeof sr.choices[0] | null)[] = isUnfiltered
              ? [0, 1, 2].map((idx) => sr.choices[idx] ?? null)
              : sr.matchedChoices;

            return (
              <section
                key={sr.slot}
                id={`slot-${sr.slot}`}
                className={`slot-group ${flashedSlot === sr.slot ? 'flash' : ''}`}
              >
                <div className="slot-group-head">
                  <div className="slot-title-left">
                    <span className="slot-name">{sr.slot_cn}</span>
                    {sr.choices[0] &&
                      obtainedSet.has(obtainedKey(sr.slot, sr.choices[0].item_id)) && (
                        <span className="tag" style={{ background: 'var(--status-ok-wash)', color: '#7eeeb0' }}>
                          主选已拿到
                        </span>
                      )}
                  </div>
                  {sr.enchant && (
                    <span className="enchant-pill" title="推荐附魔">
                      推荐附魔：{sr.enchant}
                    </span>
                  )}
                </div>

                {isUnfiltered && (
                  <div className="mobile-slot-tabs no-print" role="tablist">
                    {(['main', 'alt1', 'alt2', 'all'] as MobileChoiceTab[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`mobile-slot-tab ${mTab === t ? 'active' : ''}`}
                        onClick={() =>
                          setMobileTabs((prev) => ({ ...prev, [sr.slot]: t }))
                        }
                      >
                        {t === 'main'
                          ? '主选 ★'
                          : t === 'alt1'
                            ? '备选 1'
                            : t === 'alt2'
                              ? '备选 2'
                              : '全部'}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  className={`choices-grid ${isUnfiltered && mTab !== 'all' ? 'mobile-single' : ''}`}
                >
                  {paddedChoices.map((ch, idx) => {
                    const rankKey = idx === 0 ? 'main' : idx === 1 ? 'alt1' : 'alt2';
                    const isMobVisible = !isUnfiltered || mTab === 'all' || mTab === rankKey;

                    if (!ch) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className={`empty-alt-card ${isMobVisible ? 'mobile-visible' : ''}`}
                        >
                          <div style={{ fontWeight: 600, marginBottom: 4 }}>
                            {rankLabelCn(rankKey)}
                          </div>
                          <div>暂无合适备选（已严格过滤装绑与团本掉落）</div>
                        </div>
                      );
                    }

                    const item = itemsDb[String(ch.item_id)];
                    if (!item) return null;
                    const done = obtainedSet.has(obtainedKey(sr.slot, ch.item_id));
                    const isShared = sharedDualIds.has(ch.item_id);

                    return (
                      <article
                        key={`${sr.slot}-${ch.item_id}`}
                        className={`choice-card ${ch.rank === 'main' ? 'is-main' : ''} ${done ? 'is-done' : ''} ${isMobVisible ? 'mobile-visible' : ''}`}
                      >
                        <div className="choice-top">
                          <button
                            type="button"
                            className={`choice-check-btn ${done ? 'is-checked' : ''}`}
                            onClick={() => onToggleObtained(sr.slot, ch.item_id)}
                          >
                            <span className="check-box">{done ? '✓' : ''}</span>
                            <span>{done ? '已拿到' : '已拿到'}</span>
                          </button>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {isShared && (
                              <span className="tag tag-dual" title={`与 ${dualSpecLabel} 共用`}>
                                双专精共用
                              </span>
                            )}
                            <span className={`rank-label ${ch.rank === 'main' ? 'is-main' : ''}`}>
                              {ch.rank === 'main' ? '★ 主选' : rankLabelCn(ch.rank)}
                            </span>
                          </div>
                        </div>

                        <ItemTooltipCard item={item} />

                        <div className="choice-meta">
                          <div className="meta-line">
                            <span className={sourceTagClass(ch.source_type)}>
                              {ch.source_tag_cn}
                            </span>
                            {ch.cost_text_cn && (
                              <span className="cost-highlight">{ch.cost_text_cn}</span>
                            )}
                          </div>
                          <div className="meta-line" style={{ color: 'var(--ink-primary)' }}>
                            {ch.source_text_cn}
                          </div>
                          {ch.note && (
                            <div className="meta-line" style={{ color: 'var(--ink-muted)' }}>
                              {ch.note}
                            </div>
                          )}

                          {item.t0_origin && (
                            <div className="t0-origin-box">
                              <div className="t0-origin-head">
                                <img
                                  className="t0-mini-icon"
                                  src={resolveIconUrl(item.t0_origin.t0_icon)}
                                  alt=""
                                  width={26}
                                  height={26}
                                  loading="lazy"
                                  decoding="async"
                                  onError={handleIconError}
                                />
                                <div style={{ minWidth: 0 }}>
                                  <div className="t0-origin-title">
                                    前置蓝装 T0：{item.t0_origin.t0_name_cn}
                                  </div>
                                  <div className="t0-origin-sub">
                                    {item.t0_origin.t0_name_en} ·{' '}
                                    {item.t0_origin.t0_is_boe ? (
                                      <span style={{ color: '#ffb978', fontWeight: 600 }}>
                                        装绑（可拍卖行买）
                                      </span>
                                    ) : (
                                      <span style={{ color: '#9cd0ff' }}>拾绑（需刷本）</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="t0-origin-detail">
                                <b>出处：</b>
                                {item.t0_origin.drop_text_cn}
                              </div>
                              <div className="t0-origin-sub">
                                {item.t0_origin.t05_stage_cn} ·{' '}
                                {faction === 'horde'
                                  ? item.t0_origin.vendor_horde
                                  : item.t0_origin.vendor_alliance}
                              </div>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
