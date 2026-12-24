import React, { useMemo, useState } from 'react';
import {
  ItemRecord,
  P1DiffSummary,
  P1SlotRow,
  SpecFactionData,
} from '../../types';
import {
  handleIconError,
  obtainedKey,
  qualityClass,
  resolveIconUrl,
  sourceTagClass,
} from '../../utils';
import { ItemPreviewModal } from '../ItemPreviewModal';

interface P1UpgradeDiffSectionProps {
  p1Slots: P1SlotRow[];
  diffSummary: P1DiffSummary;
  preraidFacData: SpecFactionData;
  itemsDb: Record<string, ItemRecord>;
  obtainedSet: Set<string>;
  onToggleObtained: (slot: string, itemId: number) => void;
}

type DiffFilter = 'all' | 'need_change' | 'todo_p1' | 'keep';

export const P1UpgradeDiffSection: React.FC<P1UpgradeDiffSectionProps> = ({
  p1Slots,
  diffSummary,
  preraidFacData,
  itemsDb,
  obtainedSet,
  onToggleObtained,
}) => {
  const [filter, setFilter] = useState<DiffFilter>('all');
  const [preview, setPreview] = useState<{ item: ItemRecord; slot: string; note: string } | null>(null);

  const preraidSourceBySlotAndItem = useMemo(() => {
    const map = new Map<string, string>();
    for (const sr of preraidFacData.slots) {
      for (const ch of sr.choices) {
        map.set(`${sr.slot}_${ch.item_id}`, ch.source_text_cn);
      }
    }
    return map;
  }, [preraidFacData]);

  const stats = useMemo(() => {
    const needChangeSlots = p1Slots.filter((s) => s.preraid_comparison !== 'keep');
    const remainNeedChange = needChangeSlots.filter(
      (s) => s.choices[0] && !obtainedSet.has(obtainedKey(s.slot, s.choices[0].item_id))
    ).length;
    const upgradeRemain = p1Slots.filter(
      (s) =>
        s.preraid_comparison === 'upgrade' &&
        s.choices[0] &&
        !obtainedSet.has(obtainedKey(s.slot, s.choices[0].item_id))
    ).length;
    return {
      needChangeTotal: needChangeSlots.length,
      remainNeedChange,
      upgradeRemain,
    };
  }, [p1Slots, obtainedSet]);

  const filteredSlots = useMemo(() => {
    return p1Slots.filter((sr) => {
      const p1Main = sr.choices[0];
      const p1Done = p1Main ? obtainedSet.has(obtainedKey(sr.slot, p1Main.item_id)) : false;
      if (filter === 'need_change') return sr.preraid_comparison !== 'keep';
      if (filter === 'keep') return sr.preraid_comparison === 'keep';
      if (filter === 'todo_p1') return sr.preraid_comparison !== 'keep' && !p1Done;
      return true;
    });
  }, [p1Slots, obtainedSet, filter]);

  return (
    <div className="p1-stack">
      <div className="p1-kpi-grid">
        <div className="p1-kpi-card">
          <span className="p1-kpi-label">对比总部位</span>
          <span className="p1-kpi-val gold">{diffSummary.total_slots}</span>
          <span className="p1-kpi-sub">含全部有效团本槽位</span>
        </div>
        <div className="p1-kpi-card">
          <span className="p1-kpi-label">P1 团本直接提升</span>
          <span className="p1-kpi-val ok">{diffSummary.upgrade_count} 件</span>
          <span className="p1-kpi-sub">还差 {stats.upgradeRemain} 件未拿到</span>
        </div>
        <div className="p1-kpi-card">
          <span className="p1-kpi-label">直接沿用团本前</span>
          <span className="p1-kpi-val info">{diffSummary.keep_count} 件</span>
          <span className="p1-kpi-sub">无需重复刷取</span>
        </div>
        <div className="p1-kpi-card">
          <span className="p1-kpi-label">配装平替调整</span>
          <span className="p1-kpi-val warn">{diffSummary.replace_count} 件</span>
          <span className="p1-kpi-sub">总计还需换装 {stats.remainNeedChange} / {stats.needChangeTotal} 件</span>
        </div>
      </div>

      <div className="panel" style={{ padding: '12px 16px' }}>
        <div className="chip-row">
          {(
            [
              ['all', `全部部位 (${p1Slots.length})`],
              ['need_change', `仅看需换装 (${stats.needChangeTotal})`],
              ['todo_p1', `仅看未拿到 P1 主选 (${stats.remainNeedChange})`],
              ['keep', `沿用团本前 (${diffSummary.keep_count})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`filter-chip ${filter === id ? 'active' : ''}`}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredSlots.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--ink-muted)' }}>
          当前筛选下没有需要换装的部位，你的 P1 配装进度已经非常出色！
        </div>
      ) : (
        <div className="p1-stack" style={{ gap: 12 }}>
          {filteredSlots.map((sr) => {
            const preId = sr.preraid_main_item_id;
            const preItem = preId ? itemsDb[String(preId)] : undefined;
            const preDone = preId ? obtainedSet.has(obtainedKey(sr.slot, preId)) : false;
            const preSrc = preId
              ? preraidSourceBySlotAndItem.get(`${sr.slot}_${preId}`) || preItem?.dropped_by_cn || '团本前获取'
              : '团本前无主选';

            const p1Main = sr.choices[0];
            const p1Item = p1Main ? itemsDb[String(p1Main.item_id)] : undefined;
            const p1Done = p1Main ? obtainedSet.has(obtainedKey(sr.slot, p1Main.item_id)) : false;

            const badge =
              sr.preraid_comparison === 'upgrade'
                ? { cls: 'tag-diff-upgrade', text: '提升 ↑', cardCls: 'is-upgrade' }
                : sr.preraid_comparison === 'keep'
                  ? { cls: 'tag-diff-keep', text: '沿用 =', cardCls: 'is-keep' }
                  : { cls: 'tag-diff-replace', text: '替换 ⇄', cardCls: 'is-replace' };

            return (
              <div key={sr.slot} className={`p1-diff-card ${badge.cardCls}`}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span className="slot-name" style={{ fontSize: 15 }}>
                    {sr.slot_cn}
                  </span>
                  {sr.enchant && (
                    <span className="enchant-pill">附魔：{sr.enchant}</span>
                  )}
                </div>

                <div className="p1-diff-flow">
                  {/* Left: Pre-Raid Main */}
                  <div className={`p1-diff-node ${preDone ? 'is-done' : ''}`}>
                    {preItem && preId ? (
                      <>
                        <div className="route-item-main">
                          <button
                            type="button"
                            className={`route-item-icon-btn ${qualityClass(preItem.quality)}`}
                            onClick={() =>
                              setPreview({
                                item: preItem,
                                slot: sr.slot,
                                note: `团本前主选 · ${preSrc}`,
                              })
                            }
                            aria-label={`查看 ${preItem.name_cn}`}
                          >
                            <img
                              src={resolveIconUrl(preItem.icon)}
                              alt=""
                              width={38}
                              height={38}
                              loading="lazy"
                              decoding="async"
                              onError={handleIconError}
                            />
                          </button>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>团本前主选</div>
                            <button
                              type="button"
                              className={`route-item-name-btn ${qualityClass(preItem.quality)}`}
                              onClick={() =>
                                setPreview({
                                  item: preItem,
                                  slot: sr.slot,
                                  note: `团本前主选 · ${preSrc}`,
                                })
                              }
                            >
                              {preItem.name_cn}
                            </button>
                            <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                              {preSrc}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className={`choice-check-btn ${preDone ? 'is-checked' : ''}`}
                          onClick={() => onToggleObtained(sr.slot, preId)}
                          style={{ flexShrink: 0 }}
                        >
                          <span className="check-box">{preDone ? '✓' : ''}</span>
                          <span>{preDone ? '已拿到' : '标记'}</span>
                        </button>
                      </>
                    ) : (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>团本前无对应主选</div>
                    )}
                  </div>

                  {/* Center badge */}
                  <div className="p1-diff-center">
                    <span className={`tag ${badge.cls}`}>{badge.text}</span>
                    {p1Main && (
                      <span className="p1-ep-pill">{p1Main.ep.toFixed(1)} EP</span>
                    )}
                  </div>

                  {/* Right: P1 Main */}
                  <div className={`p1-diff-node ${p1Done ? 'is-done' : ''}`}>
                    {p1Item && p1Main ? (
                      <>
                        <div className="route-item-main">
                          <button
                            type="button"
                            className={`route-item-icon-btn ${qualityClass(p1Item.quality)}`}
                            onClick={() =>
                              setPreview({
                                item: p1Item,
                                slot: sr.slot,
                                note: `P1 团本主选 · ${p1Main.source_text_cn}（${p1Main.ep.toFixed(1)} EP）`,
                              })
                            }
                            aria-label={`查看 ${p1Item.name_cn}`}
                          >
                            <img
                              src={resolveIconUrl(p1Item.icon)}
                              alt=""
                              width={38}
                              height={38}
                              loading="lazy"
                              decoding="async"
                              onError={handleIconError}
                            />
                          </button>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 11, color: 'var(--accent-brass-bright)' }}>P1 团本主选</div>
                            <button
                              type="button"
                              className={`route-item-name-btn ${qualityClass(p1Item.quality)}`}
                              onClick={() =>
                                setPreview({
                                  item: p1Item,
                                  slot: sr.slot,
                                  note: `P1 团本主选 · ${p1Main.source_text_cn}（${p1Main.ep.toFixed(1)} EP）`,
                                })
                              }
                            >
                              {p1Item.name_cn}
                            </button>
                            <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                              <span className={sourceTagClass(p1Main.source_type)}>{p1Main.source_tag_cn}</span>
                              <span>{p1Main.source_text_cn}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className={`choice-check-btn ${p1Done ? 'is-checked' : ''}`}
                          onClick={() => onToggleObtained(sr.slot, p1Main.item_id)}
                          style={{ flexShrink: 0 }}
                        >
                          <span className="check-box">{p1Done ? '✓' : ''}</span>
                          <span>{p1Done ? '已拿到' : '标记'}</span>
                        </button>
                      </>
                    ) : (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>暂无 P1 主选</div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ItemPreviewModal
        item={preview?.item || null}
        contextNote={preview?.note}
        obtainState={
          preview
            ? {
                checked: obtainedSet.has(obtainedKey(preview.slot, preview.item.id)),
                onToggle: () => onToggleObtained(preview.slot, preview.item.id),
              }
            : undefined
        }
        onClose={() => setPreview(null)}
      />
    </div>
  );
};
