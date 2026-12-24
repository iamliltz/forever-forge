import React, { useMemo, useState } from 'react';
import {
  BisCatalog,
  ItemRecord,
  P1BossLootEntry,
  P1RaidsOverviewFile,
  P1SlotRow,
  SlotRow,
} from '../../types';
import {
  handleIconError,
  obtainedKey,
  qualityClass,
  resolveCanonicalSlotForItem,
  resolveIconUrl,
} from '../../utils';
import { ItemPreviewModal } from '../ItemPreviewModal';

interface P1BossLootSectionProps {
  overview: P1RaidsOverviewFile;
  catalog: BisCatalog;
  itemsDb: Record<string, ItemRecord>;
  activeSpecId: string;
  activeSpecCn: string;
  dualSpecId?: string;
  dualSpecCn?: string;
  p1PrimarySlots: P1SlotRow[];
  preraidPrimarySlots: SlotRow[];
  p1DualSlots?: P1SlotRow[];
  obtainedSet: Set<string>;
  selectedRaidFilter: string;
  onChangeRaidFilter: (raidId: string) => void;
  onToggleObtained: (slot: string, itemId: number) => void;
}

export const P1BossLootSection: React.FC<P1BossLootSectionProps> = ({
  overview,
  catalog,
  itemsDb,
  activeSpecId,
  activeSpecCn,
  dualSpecId,
  dualSpecCn,
  p1PrimarySlots,
  preraidPrimarySlots,
  p1DualSlots,
  obtainedSet,
  selectedRaidFilter,
  onChangeRaidFilter,
  onToggleObtained,
}) => {
  const [search, setSearch] = useState('');
  const [onlyMySpec, setOnlyMySpec] = useState(false);
  const [includeDual, setIncludeDual] = useState(true);
  const [onlyTodo, setOnlyTodo] = useState(false);
  const [collapsedBosses, setCollapsedBosses] = useState<Record<string, boolean>>({});
  const [preview, setPreview] = useState<{ item: ItemRecord; slot: string | null; note: string } | null>(null);

  const specNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const [id, sp] of Object.entries(catalog.specs)) {
      map.set(id, sp.spec_cn);
    }
    return map;
  }, [catalog.specs]);

  const slotGroups = useMemo(() => {
    const arr: Array<Array<{ slot: string; choices: Array<{ item_id: number }> }>> = [
      p1PrimarySlots,
      preraidPrimarySlots,
    ];
    if (p1DualSlots) arr.push(p1DualSlots);
    return arr;
  }, [p1PrimarySlots, preraidPrimarySlots, p1DualSlots]);

  const normalizedQuery = search.trim().toLowerCase();

  const matchesLoot = (entry: P1BossLootEntry, bossNameCn: string): { ok: boolean; myStatus: 'main' | 'alt' | 'dual' | 'none'; resolvedSlot: string | null; isDone: boolean } => {
    const item = itemsDb[String(entry.item_id)];
    const resolvedSlot = resolveCanonicalSlotForItem(entry.item_id, item, obtainedSet, slotGroups);
    const isDone = resolvedSlot ? obtainedSet.has(obtainedKey(resolvedSlot, entry.item_id)) : false;

    const isMyMain = entry.bis_main_specs.includes(activeSpecId);
    const isMyAlt = !isMyMain && entry.bis_alt_specs.includes(activeSpecId);
    const isDualNeed =
      Boolean(dualSpecId) &&
      !isMyMain &&
      !isMyAlt &&
      (entry.bis_main_specs.includes(dualSpecId!) || entry.bis_alt_specs.includes(dualSpecId!));

    const myStatus: 'main' | 'alt' | 'dual' | 'none' = isMyMain
      ? 'main'
      : isMyAlt
        ? 'alt'
        : isDualNeed
          ? 'dual'
          : 'none';

    if (onlyMySpec) {
      const pass = isMyMain || isMyAlt || (includeDual && isDualNeed);
      if (!pass) return { ok: false, myStatus, resolvedSlot, isDone };
    }
    if (onlyTodo && isDone) return { ok: false, myStatus, resolvedSlot, isDone };

    if (normalizedQuery) {
      const hay = [
        entry.name_cn,
        entry.name_en,
        bossNameCn,
        entry.slot_left,
        entry.type_right,
        ...(item?.green_effects || []),
        ...entry.bis_main_specs.map((s) => specNameMap.get(s) || s),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(normalizedQuery)) return { ok: false, myStatus, resolvedSlot, isDone };
    }

    return { ok: true, myStatus, resolvedSlot, isDone };
  };

  const raidsToShow =
    selectedRaidFilter === 'all'
      ? overview.raids
      : overview.raids.filter((r) => r.id === selectedRaidFilter);

  const toggleAllCollapse = (collapse: boolean) => {
    const next: Record<string, boolean> = {};
    for (const r of overview.raids) {
      for (const b of r.bosses) {
        next[`${r.id}_${b.id}`] = collapse;
      }
      next[`${r.id}_other`] = collapse;
    }
    next['unassigned'] = collapse;
    setCollapsedBosses(next);
  };

  const renderLootRow = (entry: P1BossLootEntry, bossLabel: string, myStatus: 'main' | 'alt' | 'dual' | 'none', resolvedSlot: string | null, isDone: boolean) => {
    const item = itemsDb[String(entry.item_id)];
    const displayName = item?.name_cn || entry.name_cn;
    const iconUrl = resolveIconUrl(item?.icon);
    const qCls = qualityClass(item?.quality ?? entry.quality);
    return (
      <div
        key={`${bossLabel}-${entry.item_id}`}
        className={`route-item-row ${isDone ? 'is-done' : ''} ${myStatus === 'dual' ? 'is-dual-only' : ''}`}
      >
        <div className="route-item-main">
          <button
            type="button"
            className={`route-item-icon-btn ${qCls}`}
            onClick={() =>
              item &&
              setPreview({
                item,
                slot: resolvedSlot,
                note: `掉落出处：${bossLabel}`,
              })
            }
            aria-label={`查看 ${displayName}`}
          >
            <img
              src={iconUrl}
              alt=""
              width={38}
              height={38}
              loading="lazy"
              decoding="async"
              onError={handleIconError}
            />
          </button>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="route-item-title-row">
              <button
                type="button"
                className={`route-item-name-btn ${qCls}`}
                onClick={() =>
                  item &&
                  setPreview({
                    item,
                    slot: resolvedSlot,
                    note: `掉落出处：${bossLabel}`,
                  })
                }
              >
                {displayName}
              </button>
              <span className="route-item-en">{entry.name_en}</span>
              {entry.ilvl > 0 && <span className="route-req-pill">装等 {entry.ilvl}</span>}
              {(entry.slot_left || entry.type_right) && (
                <span className="route-req-pill">
                  {[entry.slot_left, entry.type_right].filter(Boolean).join(' · ')}
                </span>
              )}
              {myStatus === 'main' && <span className="tag tag-diff-upgrade">★ {activeSpecCn} 主选</span>}
              {myStatus === 'alt' && <span className="tag tag-quest">{activeSpecCn} 备选</span>}
              {myStatus === 'dual' && dualSpecCn && (
                <span className="tag tag-dual-need">副专精需求 · {dualSpecCn}</span>
              )}
            </div>

            {(entry.bis_main_specs.length > 0 || entry.bis_alt_specs.length > 0) && (
              <div className="p1-spec-chip-row">
                {entry.bis_main_specs.slice(0, 8).map((sid) => (
                  <span
                    key={`m-${sid}`}
                    className={`p1-mini-chip is-main ${sid === activeSpecId ? 'is-self' : ''}`}
                  >
                    主 · {specNameMap.get(sid) || sid}
                  </span>
                ))}
                {entry.bis_main_specs.length > 8 && (
                  <span className="p1-mini-chip is-main">+{entry.bis_main_specs.length - 8} 主选</span>
                )}
                {entry.bis_alt_specs.slice(0, 4).map((sid) => (
                  <span
                    key={`a-${sid}`}
                    className={`p1-mini-chip ${sid === activeSpecId ? 'is-self' : ''}`}
                  >
                    备 · {specNameMap.get(sid) || sid}
                  </span>
                ))}
                {entry.bis_alt_specs.length > 4 && (
                  <span className="p1-mini-chip">+{entry.bis_alt_specs.length - 4} 备选</span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="route-item-action">
          {resolvedSlot ? (
            <button
              type="button"
              className={`choice-check-btn ${isDone ? 'is-checked' : ''}`}
              onClick={() => onToggleObtained(resolvedSlot, entry.item_id)}
            >
              <span className="check-box">{isDone ? '✓' : ''}</span>
              <span>{isDone ? '已拿到' : '标记'}</span>
            </button>
          ) : (
            <span className="route-req-pill">任务/非装备</span>
          )}
        </div>
      </div>
    );
  };

  const unassignedMatches = useMemo(
    () =>
      overview.unassigned_p1_loot
        .map((e) => ({ entry: e, ...matchesLoot(e, '待确认首领归属') }))
        .filter((x) => x.ok),
    [overview.unassigned_p1_loot, itemsDb, obtainedSet, slotGroups, onlyMySpec, includeDual, onlyTodo, normalizedQuery, activeSpecId, dualSpecId]
  );

  return (
    <div className="p1-stack">
      <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="p1-subnav-pills">
          {overview.raids.map((r) => (
            <button
              key={r.id}
              type="button"
              className={`p1-subnav-btn ${selectedRaidFilter === r.id ? 'active' : ''}`}
              onClick={() => onChangeRaidFilter(r.id)}
            >
              {r.name_cn}（{r.bosses.length} 首领）
            </button>
          ))}
          <button
            type="button"
            className={`p1-subnav-btn ${selectedRaidFilter === 'all' ? 'active' : ''}`}
            onClick={() => onChangeRaidFilter('all')}
          >
            全部团本 & 待确认归属（{overview.unassigned_p1_loot.length} 件）
          </button>
        </div>

        <div className="filter-top-row">
          <input
            type="search"
            id="p1-loot-search"
            className="search-input"
            placeholder="搜索掉落物品、首领名、职业专精或绿字属性..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={() => toggleAllCollapse(false)}>
              全部展开
            </button>
            <button type="button" className="btn btn-sm" onClick={() => toggleAllCollapse(true)}>
              全部折叠
            </button>
          </div>
        </div>

        <div className="chip-row">
          <button
            type="button"
            className={`filter-chip ${onlyMySpec ? 'active' : ''}`}
            onClick={() => setOnlyMySpec((v) => !v)}
          >
            ★ 仅看当前专精需求（{activeSpecCn}）
          </button>
          {onlyMySpec && dualSpecId && dualSpecCn && (
            <button
              type="button"
              className={`filter-chip ${includeDual ? 'active' : ''}`}
              onClick={() => setIncludeDual((v) => !v)}
            >
              含副专精需求（{dualSpecCn}）
            </button>
          )}
          <button
            type="button"
            className={`filter-chip ${onlyTodo ? 'active' : ''}`}
            onClick={() => setOnlyTodo((v) => !v)}
          >
            仅看未拿到
          </button>
        </div>
      </div>

      {raidsToShow.map((raid) => {
        const renderedBosses = raid.bosses
          .map((b) => {
            const matched = b.loot
              .map((e) => ({ entry: e, ...matchesLoot(e, `${raid.name_cn} · ${b.name_cn}`) }))
              .filter((x) => x.ok);
            return { boss: b, matched };
          })
          .filter((x) => x.matched.length > 0 || (!onlyMySpec && !onlyTodo && !normalizedQuery));

        const otherMatched = (raid.other_loot || [])
          .map((e) => ({ entry: e, ...matchesLoot(e, `${raid.name_cn} · 副本小怪/宝箱`) }))
          .filter((x) => x.ok);

        if (renderedBosses.length === 0 && otherMatched.length === 0) return null;

        return (
          <div key={raid.id} className="p1-stack" style={{ gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px' }}>
              <h3 style={{ margin: 0, fontSize: 17, color: 'var(--accent-brass-bright)' }}>
                {raid.name_cn}
              </h3>
              <span className="tag tag-raid">{raid.size} 人</span>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{raid.boss_count_cn}</span>
            </div>

            {renderedBosses.map(({ boss, matched }) => {
              const key = `${raid.id}_${boss.id}`;
              const isCollapsed = Boolean(collapsedBosses[key]);
              return (
                <section key={key} className="panel route-stop-card">
                  <div
                    className="route-stop-head"
                    role="button"
                    tabIndex={0}
                    onClick={() => setCollapsedBosses((p) => ({ ...p, [key]: !p[key] }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setCollapsedBosses((p) => ({ ...p, [key]: !p[key] }));
                      }
                    }}
                  >
                    <div className="route-stop-head-left">
                      <span className="route-order-badge">{boss.order}</span>
                      <div style={{ minWidth: 0 }}>
                        <div className="route-stop-title-row">
                          <h4 className="route-stop-title">{boss.name_cn}</h4>
                          <span className="route-stop-en">{boss.name_en}</span>
                          {boss.section_cn && <span className="tag tag-vendor">{boss.section_cn}</span>}
                          {boss.is_hidden && <span className="tag tag-hidden-boss">隐藏首领</span>}
                          {boss.drops_t1_token_slot && (
                            <span className="tag tag-token-drop">掉落 T1 {boss.drops_t1_token_slot} 代币</span>
                          )}
                        </div>
                        {boss.key_drop_cn && (
                          <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
                            关键掉落：{boss.key_drop_cn}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="route-stop-head-right">
                      <span className="tab-badge">{matched.length} 件</span>
                      <span className="route-chevron">{isCollapsed ? '展开 ▾' : '收起 ▴'}</span>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="route-stop-body">
                      {matched.length === 0 ? (
                        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                          该首领暂无已收录的装备掉落。
                        </div>
                      ) : (
                        <div className="route-items-list">
                          {matched.map((m) =>
                            renderLootRow(m.entry, `${raid.name_cn} · ${boss.name_cn}`, m.myStatus, m.resolvedSlot, m.isDone)
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              );
            })}

            {otherMatched.length > 0 && (
              <section className="panel route-stop-card">
                <div
                  className="route-stop-head"
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setCollapsedBosses((p) => ({ ...p, [`${raid.id}_other`]: !p[`${raid.id}_other`] }))
                  }
                >
                  <div className="route-stop-head-left">
                    <span className="route-order-badge">✦</span>
                    <div>
                      <h4 className="route-stop-title">{raid.name_cn} · 其他本内掉落（小怪 / 宝箱）</h4>
                    </div>
                  </div>
                  <div className="route-stop-head-right">
                    <span className="tab-badge">{otherMatched.length} 件</span>
                    <span className="route-chevron">
                      {collapsedBosses[`${raid.id}_other`] ? '展开 ▾' : '收起 ▴'}
                    </span>
                  </div>
                </div>
                {!collapsedBosses[`${raid.id}_other`] && (
                  <div className="route-stop-body">
                    <div className="route-items-list">
                      {otherMatched.map((m) =>
                        renderLootRow(m.entry, `${raid.name_cn} · 小怪/宝箱`, m.myStatus, m.resolvedSlot, m.isDone)
                      )}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        );
      })}

      {selectedRaidFilter === 'all' && unassignedMatches.length > 0 && (
        <section className="panel route-stop-card">
          <div
            className="route-stop-head"
            role="button"
            tabIndex={0}
            onClick={() => setCollapsedBosses((p) => ({ ...p, unassigned: !p.unassigned }))}
          >
            <div className="route-stop-head-left">
              <span className="route-order-badge">?</span>
              <div>
                <h4 className="route-stop-title">待确认首领归属的 P1 团本掉落</h4>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                  以下装备确认为 P1 阶段新增掉落，待社区进一步补全具体首领来源
                </div>
              </div>
            </div>
            <div className="route-stop-head-right">
              <span className="tab-badge">{unassignedMatches.length} 件</span>
              <span className="route-chevron">{collapsedBosses['unassigned'] ? '展开 ▾' : '收起 ▴'}</span>
            </div>
          </div>
          {!collapsedBosses['unassigned'] && (
            <div className="route-stop-body">
              <div className="route-items-list">
                {unassignedMatches.map((m) =>
                  renderLootRow(m.entry, 'P1 团本（待确认首领）', m.myStatus, m.resolvedSlot, m.isDone)
                )}
              </div>
            </div>
          )}
        </section>
      )}

      <ItemPreviewModal
        item={preview?.item || null}
        contextNote={preview?.note}
        obtainState={
          preview?.slot
            ? {
                checked: obtainedSet.has(obtainedKey(preview.slot, preview.item.id)),
                onToggle: () => onToggleObtained(preview.slot!, preview.item.id),
              }
            : undefined
        }
        onClose={() => setPreview(null)}
      />
    </div>
  );
};
