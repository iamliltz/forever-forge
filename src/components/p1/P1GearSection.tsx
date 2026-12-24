import React, { useMemo, useState } from 'react';
import {
  BoeEntry,
  BoePriceSnapshot,
  Faction,
  ItemRecord,
  MarketKey,
  P1BoeEntry,
  P1SlotRow,
  Ruleset,
  UserPriceReportDoc,
} from '../../types';
import {
  handleIconError,
  obtainedKey,
  qualityClass,
  rankLabelCn,
  resolveIconUrl,
  slotShortTag,
  sourceTagClass,
} from '../../utils';
import { ItemTooltipCard } from '../ItemTooltipCard';
import { BoeMarketSection } from '../BoeMarketSection';

interface P1GearSectionProps {
  slots: P1SlotRow[];
  boeList: P1BoeEntry[];
  estimateNotice: string;
  itemsDb: Record<string, ItemRecord>;
  faction: Faction;
  ruleset: Ruleset;
  obtainedSet: Set<string>;
  sharedDualIds: Set<number>;
  dualSpecLabel: string;
  flashedSlot: string | null;
  baselinePrices: Record<string, BoePriceSnapshot>;
  userReports: UserPriceReportDoc[];
  onJumpToSlot: (slotKey: string) => void;
  onToggleObtained: (slot: string, itemId: number) => void;
  onSubmitPriceReport: (payload: {
    itemId: number;
    itemNameCn: string;
    market: MarketKey;
    minBuyoutCopper: number;
    medianCopper: number;
    units: number;
    scannedAtText: string;
    isPublic: boolean;
  }) => Promise<void>;
}

type P1SourceFilter =
  | 'all'
  | 'todo'
  | 'hyjal_summit'
  | 'barrow_deeps'
  | 'onyxias_lair'
  | 'reuse'
  | 'dual';

const FILTERS: { id: P1SourceFilter; label: string }[] = [
  { id: 'all', label: '全部来源' },
  { id: 'todo', label: '仅看未拿到' },
  { id: 'hyjal_summit', label: '海加尔峰' },
  { id: 'barrow_deeps', label: '深穴' },
  { id: 'onyxias_lair', label: '奥妮克希亚' },
  { id: 'reuse', label: '沿用团本前' },
  { id: 'dual', label: '双专精共用' },
];

export const P1GearSection: React.FC<P1GearSectionProps> = ({
  slots,
  boeList,
  estimateNotice,
  itemsDb,
  faction,
  ruleset,
  obtainedSet,
  sharedDualIds,
  dualSpecLabel,
  flashedSlot,
  baselinePrices,
  userReports,
  onJumpToSlot,
  onToggleObtained,
  onSubmitPriceReport,
}) => {
  const [viewMode, setViewMode] = useState<'bop' | 'boe'>('bop');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<P1SourceFilter>('all');
  const [density, setDensity] = useState<'cards' | 'compact'>('cards');
  const [mobileTabs, setMobileTabs] = useState<Record<string, string>>({});

  const normalizedQuery = search.trim().toLowerCase();

  const mappedBoeList = useMemo<BoeEntry[]>(
    () =>
      boeList.map((b) => ({
        item_id: b.item_id,
        slot: b.slot,
        slot_cn: b.slot_cn,
        reason: b.reason,
        source_text_cn: b.source_text_cn,
        prices: {},
      })),
    [boeList]
  );

  const filteredSlots = useMemo(() => {
    return slots
      .map((sr) => {
        const matchedChoices = sr.choices.filter((ch) => {
          const item = itemsDb[String(ch.item_id)];
          if (!item) return false;
          const done = obtainedSet.has(obtainedKey(sr.slot, ch.item_id));
          if (filter === 'todo' && done) return false;
          if (filter === 'dual' && !sharedDualIds.has(ch.item_id)) return false;
          if (filter === 'reuse' && !ch.reuse_preraid) return false;
          if (
            (filter === 'hyjal_summit' || filter === 'barrow_deeps' || filter === 'onyxias_lair') &&
            ch.raid_id !== filter
          ) {
            return false;
          }
          if (!normalizedQuery) return true;
          const haystack = [
            sr.slot_cn,
            item.name_cn,
            item.name_en,
            ch.source_text_cn,
            ch.boss_cn,
            ch.source_tag_cn,
            ch.note,
            item.green_effects.join(' '),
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
    <div className="p1-stack">
      <div className="banner banner-info" style={{ margin: 0 }}>
        <span>
          <b>数据口径提示：</b>
          {estimateNotice}
        </span>
      </div>

      <div className="panel" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
        <div className="p1-subnav-pills">
          <button
            type="button"
            className={`p1-subnav-btn ${viewMode === 'bop' ? 'active' : ''}`}
            onClick={() => setViewMode('bop')}
          >
            拾绑毕业主表（0 装绑）
          </button>
          <button
            type="button"
            className={`p1-subnav-btn ${viewMode === 'boe' ? 'active' : ''}`}
            onClick={() => setViewMode('boe')}
          >
            装绑与可交易制造备选（{boeList.length} 件）
          </button>
        </div>
        <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
          {faction === 'horde' ? '部落' : '联盟'} · {slots.length} 个部位 · 勾选「已拿到」与团本前及首领掉落双向同步
        </span>
      </div>

      {viewMode === 'boe' ? (
        <BoeMarketSection
          boeList={mappedBoeList}
          itemsDb={itemsDb}
          baselinePrices={baselinePrices}
          userReports={userReports}
          faction={faction}
          ruleset={ruleset}
          onSubmitPriceReport={onSubmitPriceReport}
        />
      ) : (
        <>
          {/* Paper Doll Quick Strip */}
          <div className="panel doll-strip" style={{ marginBottom: 0 }}>
            <div className="panel-title">
              <span className="panel-title-bar">P1 主选配装速览（点击跳转部位）</span>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 400 }}>
                角标：团=团本 · 任=任务 · 制=制造 · 本=五人本 · 商=声望/商人 · 前=团本前
              </span>
            </div>
            <div className="doll-grid">
              {slots.map((sr) => {
                const main = sr.choices[0];
                const item = main ? itemsDb[String(main.item_id)] : undefined;
                const isDone = main ? obtainedSet.has(obtainedKey(sr.slot, main.item_id)) : false;
                const isShared = main ? sharedDualIds.has(main.item_id) : false;
                const slotLabel = item
                  ? `${sr.slot_cn}：${item.name_cn} (${main.source_tag_cn})`
                  : sr.slot_cn;
                return (
                  <button
                    key={sr.slot}
                    type="button"
                    className={`doll-slot-btn ${isDone ? 'is-done' : ''}`}
                    onClick={() => onJumpToSlot(sr.slot)}
                    title={slotLabel}
                    aria-label={slotLabel}
                  >
                    <div className={`doll-icon-box ${item ? qualityClass(item.quality) : 'q1'}`}>
                      {item && (
                        <img
                          src={resolveIconUrl(item.icon)}
                          alt=""
                          width={38}
                          height={38}
                          decoding="async"
                          onError={handleIconError}
                        />
                      )}
                      {main && (
                        <span className="doll-src-badge">
                          {main.reuse_preraid ? '前' : slotShortTag(main.source_type)}
                        </span>
                      )}
                    </div>
                    {isDone && (
                      <span className="doll-done-check" aria-label="已拿到">
                        ✓
                      </span>
                    )}
                    {isShared && !isDone && (
                      <span className="doll-dual-dot" title="双专精共用" />
                    )}
                    <span className="doll-slot-lbl">{sr.slot_cn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="panel filter-toolbar no-print" style={{ marginBottom: 0 }}>
            <div className="filter-top-row">
              <input
                type="search"
                id="p1-gear-search"
                className="search-input"
                placeholder="搜索装备名、英文名、团本、首领或属性（如：海加尔峰、深穴、命中）..."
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
                    <th>级别</th>
                    <th>装备（中 / 英）</th>
                    <th>团本 / 来源</th>
                    <th>估算 EP</th>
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
                                  {ch.reuse_preraid && (
                                    <span className="tag tag-diff-keep" style={{ marginLeft: 6 }}>
                                      沿用团本前
                                    </span>
                                  )}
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
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className="p1-ep-pill">{ch.ep.toFixed(1)} EP</span>
                            {ch.ep_diff < 0 && (
                              <span className="p1-ep-pill is-neg" style={{ marginLeft: 4 }}>
                                {ch.ep_diff.toFixed(1)}
                              </span>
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
                const activeMobileRank = mobileTabs[sr.slot] || 'main';
                const choices = sr.matchedChoices;
                const diffBadge =
                  sr.preraid_comparison === 'upgrade'
                    ? { cls: 'tag-diff-upgrade', txt: '较团本前提升' }
                    : sr.preraid_comparison === 'keep'
                      ? { cls: 'tag-diff-keep', txt: '沿用团本前' }
                      : { cls: 'tag-diff-replace', txt: '配装调整' };
                return (
                  <section
                    key={sr.slot}
                    id={`p1-slot-${sr.slot}`}
                    className={`slot-group ${flashedSlot === sr.slot ? 'flash' : ''}`}
                  >
                    <div className="slot-group-head">
                      <div className="slot-title-left">
                        <span className="slot-name">{sr.slot_cn}</span>
                        <span className={`tag ${diffBadge.cls}`}>{diffBadge.txt}</span>
                      </div>
                      {sr.enchant && (
                        <span className="enchant-pill">推荐附魔：{sr.enchant}</span>
                      )}
                    </div>

                    {choices.length > 1 && (
                      <div className="mobile-slot-tabs">
                        {choices.map((ch) => (
                          <button
                            key={ch.rank}
                            type="button"
                            className={`mobile-slot-tab ${activeMobileRank === ch.rank ? 'active' : ''}`}
                            onClick={() => setMobileTabs((p) => ({ ...p, [sr.slot]: ch.rank }))}
                          >
                            {ch.rank === 'main' ? '主选' : rankLabelCn(ch.rank)}
                          </button>
                        ))}
                        <button
                          type="button"
                          className={`mobile-slot-tab ${activeMobileRank === 'all' ? 'active' : ''}`}
                          onClick={() => setMobileTabs((p) => ({ ...p, [sr.slot]: 'all' }))}
                        >
                          全部
                        </button>
                      </div>
                    )}

                    <div className={`p1-choice-grid choices-grid mobile-single`}>
                      {choices.map((ch) => {
                        const item = itemsDb[String(ch.item_id)];
                        if (!item) return null;
                        const done = obtainedSet.has(obtainedKey(sr.slot, ch.item_id));
                        const shared = sharedDualIds.has(ch.item_id);
                        const mobVisible = activeMobileRank === 'all' || activeMobileRank === ch.rank || choices.length === 1;
                        return (
                          <article
                            key={`${sr.slot}-${ch.item_id}-${ch.rank}`}
                            className={`choice-card ${ch.rank === 'main' ? 'is-main' : ''} ${done ? 'is-done' : ''} ${mobVisible ? 'mobile-visible' : ''}`}
                          >
                            <div className="choice-top">
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span className={`rank-label ${ch.rank === 'main' ? 'is-main' : ''}`}>
                                  {ch.rank === 'main' ? '★ 主选' : rankLabelCn(ch.rank)}
                                </span>
                                <span className="p1-ep-pill">{ch.ep.toFixed(1)} EP</span>
                                {ch.ep_diff < 0 && (
                                  <span className="p1-ep-pill is-neg">{ch.ep_diff.toFixed(1)}</span>
                                )}
                              </div>
                              <button
                                type="button"
                                className={`choice-check-btn ${done ? 'is-checked' : ''}`}
                                onClick={() => onToggleObtained(sr.slot, ch.item_id)}
                              >
                                <span className="check-box">{done ? '✓' : ''}</span>
                                <span>{done ? '已拿到' : '标记'}</span>
                              </button>
                            </div>

                            <ItemTooltipCard item={item} />

                            <div className="choice-meta">
                              <div className="meta-line">
                                <span className={sourceTagClass(ch.source_type)}>{ch.source_tag_cn}</span>
                                {ch.reuse_preraid && (
                                  <span className="tag tag-diff-keep">沿用团本前</span>
                                )}
                                {shared && (
                                  <span className="tag tag-dual">双专精共用</span>
                                )}
                                {item.cn_untranslated && (
                                  <span className="tag tag-vendor">暂用英文原名</span>
                                )}
                              </div>
                              <div className="meta-line">
                                <span>{ch.source_text_cn}</span>
                              </div>
                              {ch.note && (
                                <div className="meta-line" style={{ color: 'var(--ink-muted)', fontSize: 11.5 }}>
                                  {ch.note}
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
        </>
      )}
    </div>
  );
};
