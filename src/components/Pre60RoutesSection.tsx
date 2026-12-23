import React, { useEffect, useMemo, useState } from 'react';
import rawDungeonsMeta from '../data/dungeons_meta.json';
import {
  BoePriceSnapshot,
  ClassInfo,
  DungeonMeta,
  DungeonRouteItem,
  DungeonsMetaFile,
  Faction,
  ItemRecord,
  Pre60DungeonRoutesFile,
  RouteKind,
  Ruleset,
  SpecData,
  UserPriceReportDoc,
} from '../types';
import {
  formatCopper,
  makeMarketKey,
  marketLabelCn,
  obtainedKey,
  qualityClass,
  rankLabelCn,
} from '../utils';
import { ItemTooltipCard } from './ItemTooltipCard';

const dungeonsMetaFile = rawDungeonsMeta as unknown as DungeonsMetaFile;

let cachedRoutesPromise: Promise<Pre60DungeonRoutesFile> | null = null;
function loadRoutesData(): Promise<Pre60DungeonRoutesFile> {
  if (!cachedRoutesPromise) {
    cachedRoutesPromise = import('../data/pre60_dungeon_routes.json').then(
      (mod) => (mod.default || mod) as unknown as Pre60DungeonRoutesFile
    );
  }
  return cachedRoutesPromise;
}

interface Pre60RoutesSectionProps {
  activeClass: ClassInfo;
  activeSpec: SpecData;
  faction: Faction;
  ruleset: Ruleset;
  itemsDb: Record<string, ItemRecord>;
  baselinePrices: Record<string, BoePriceSnapshot>;
  userReports: UserPriceReportDoc[];
  obtainedSet: Set<string>;
  onToggleObtained: (slot: string, itemId: number) => void;
  onJumpToBoeTab: () => void;
}

const ROUTE_KIND_CLASS: Record<RouteKind, string> = {
  preraid: 'tag-route-preraid',
  transition: 'tag-route-transition',
  t0: 'tag-route-t0',
};

const ROUTE_KIND_LABEL: Record<RouteKind, string> = {
  preraid: '团本前装备',
  transition: '过渡装',
  t0: 'T0 蓝装前置',
};

function itemSortWeight(it: DungeonRouteItem): number {
  if (it.route_kind !== 't0') {
    if (it.bis_rank === 'main') return 0;
    if (it.bis_rank === 'alt1') return 1;
    if (it.bis_rank === 'alt2') return 2;
    return 3;
  }
  return 4;
}

export const Pre60RoutesSection: React.FC<Pre60RoutesSectionProps> = ({
  activeClass,
  activeSpec,
  faction,
  ruleset,
  itemsDb,
  baselinePrices,
  userReports,
  obtainedSet,
  onToggleObtained,
  onJumpToBoeTab,
}) => {
  const [routesFile, setRoutesFile] = useState<Pre60DungeonRoutesFile | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [hideObtained, setHideObtained] = useState(false);
  const [onlyMainAndT0, setOnlyMainAndT0] = useState(false);
  const [showEarlyException, setShowEarlyException] = useState(true);
  const [kindFilter, setKindFilter] = useState<'all' | RouteKind>('all');
  const [collapsedStops, setCollapsedStops] = useState<Record<string, boolean>>({});
  const [openPrereqs, setOpenPrereqs] = useState<Record<string, boolean>>({});
  const [showBoeShortcuts, setShowBoeShortcuts] = useState(true);
  const [showExcluded, setShowExcluded] = useState(false);
  const [previewItem, setPreviewItem] = useState<ItemRecord | null>(null);

  useEffect(() => {
    let alive = true;
    loadRoutesData()
      .then((data) => {
        if (alive) setRoutesFile(data);
      })
      .catch((err) => {
        if (alive) setLoadErr(String(err?.message || err));
      });
    return () => {
      alive = false;
    };
  }, []);

  const metaById = useMemo(() => {
    const map = new Map<string, DungeonMeta>();
    for (const d of dungeonsMetaFile.dungeons) map.set(d.id, d);
    return map;
  }, []);

  const route = routesFile?.routes[activeSpec.id]?.[faction] || null;
  const activeMarket = makeMarketKey(ruleset, faction);

  const resolveBoePrice = (itemId: number): BoePriceSnapshot | null => {
    const userMatch = userReports
      .filter((r) => r.itemId === itemId && r.market === activeMarket)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)[0];
    if (userMatch) {
      return {
        market: userMatch.market,
        min_buyout_copper: userMatch.minBuyoutCopper,
        median_copper: userMatch.medianCopper,
        units: userMatch.units,
        scanned_at_utc8: userMatch.scannedAtText,
        source: '玩家实测更新',
        is_user_report: true,
      };
    }
    const base = baselinePrices[String(itemId)];
    if (base && base.market === activeMarket) return base;
    return null;
  };

  const isRouteItemDone = (it: DungeonRouteItem) => {
    if (it.route_kind === 't0') {
      const t0Done = obtainedSet.has(obtainedKey(`t0_${it.slot}`, it.item_id));
      const t05Done = obtainedSet.has(obtainedKey(it.slot, it.obtained_sync_item_id));
      return { t0Done, t05Done, done: t0Done || t05Done };
    }
    const done = obtainedSet.has(obtainedKey(it.slot, it.obtained_sync_item_id));
    return { t0Done: false, t05Done: false, done };
  };

  const summary = useMemo(() => {
    if (!route) return { stops: 0, targets: 0, done: 0, shortcuts: 0 };
    const seenKeys = new Set<string>();
    let done = 0;
    for (const st of route.stops) {
      for (const it of st.items) {
        if (it.route_kind !== 't0' && it.bis_rank !== 'main') continue;
        const k = `${it.route_kind}_${it.slot}_${it.item_id}`;
        if (seenKeys.has(k)) continue;
        seenKeys.add(k);
        if (isRouteItemDone(it).done) done += 1;
      }
    }
    return {
      stops: route.stops.length,
      targets: seenKeys.size,
      done,
      shortcuts: route.boe_t0_shortcuts.length,
    };
  }, [route, obtainedSet]);

  const visibleStops = useMemo(() => {
    if (!route) return [];
    const sorted = [...route.stops].sort((a, b) => a.order - b.order);
    return sorted
      .filter((st) => showEarlyException || !st.is_early_exception)
      .map((st) => {
        const items = [...st.items]
          .sort((a, b) => itemSortWeight(a) - itemSortWeight(b))
          .filter((it) => {
            if (kindFilter !== 'all' && it.route_kind !== kindFilter) return false;
            if (onlyMainAndT0 && it.route_kind !== 't0' && it.bis_rank !== 'main') return false;
            if (hideObtained && isRouteItemDone(it).done) return false;
            return true;
          });
        return { ...st, visibleItems: items };
      })
      .filter((st) => st.visibleItems.length > 0);
  }, [route, showEarlyException, kindFilter, onlyMainAndT0, hideObtained, obtainedSet]);

  const allCollapsed =
    visibleStops.length > 0 && visibleStops.every((s) => Boolean(collapsedStops[s.dungeon_id]));

  const toggleAllStops = () => {
    if (allCollapsed) {
      setCollapsedStops({});
    } else {
      const next: Record<string, boolean> = {};
      for (const s of visibleStops) next[s.dungeon_id] = true;
      setCollapsedStops(next);
    }
  };

  if (loadErr) {
    return (
      <div className="banner banner-danger">
        <span>加载 60 前副本路线失败：{loadErr}</span>
      </div>
    );
  }

  if (!routesFile || !route) {
    return (
      <div className="panel" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--ink-muted)' }}>
        正在加载 {activeSpec.spec_cn} 副本收装路线…
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel">
        <div className="panel-title">
          <span className="panel-title-bar">
            {activeClass.name_cn} · {activeSpec.spec_cn} — 60 前副本收装路线（{faction === 'horde' ? '部落' : '联盟'}）
          </span>
          <button type="button" className="btn btn-sm" onClick={toggleAllStops}>
            {allCollapsed ? '全部展开' : '全部折叠'}
          </button>
        </div>

        <div className="hero-quick-stats" style={{ marginBottom: 12 }}>
          <div className="mini-stat-box">
            <div className="mini-stat-label">路线副本站点</div>
            <div className="mini-stat-val">{summary.stops} 本</div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">主选 + T0 前置进度</div>
            <div className="mini-stat-val gold">
              {summary.done} / {summary.targets}
            </div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">可拍卖直购 T0</div>
            <div className="mini-stat-val">{summary.shortcuts} 件</div>
          </div>
        </div>

        <div className="filter-toolbar" style={{ marginBottom: 0 }}>
          <div className="chip-row">
            {(['all', 'preraid', 'transition', 't0'] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`filter-chip ${kindFilter === k ? 'active' : ''}`}
                onClick={() => setKindFilter(k)}
              >
                {k === 'all' ? '全部类型' : ROUTE_KIND_LABEL[k]}
              </button>
            ))}

            <button
              type="button"
              className={`filter-chip ${hideObtained ? 'active' : ''}`}
              onClick={() => setHideObtained((v) => !v)}
            >
              隐藏已拿到
            </button>

            <button
              type="button"
              className={`filter-chip ${onlyMainAndT0 ? 'active' : ''}`}
              onClick={() => setOnlyMainAndT0((v) => !v)}
            >
              仅看主选 + T0 前置
            </button>

            <button
              type="button"
              className={`filter-chip ${showEarlyException ? 'active' : ''}`}
              onClick={() => setShowEarlyException((v) => !v)}
            >
              {showEarlyException ? '显示前置例外（玛拉顿）' : '已折叠前置例外（玛拉顿）'}
            </button>
          </div>
        </div>
      </div>

      {visibleStops.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--ink-muted)' }}>
          当前筛选条件下没有剩余副本掉落条目，请尝试关闭「隐藏已拿到」或切换筛选标签。
        </div>
      ) : (
        <div className="route-timeline">
          {visibleStops.map((stop, idx) => {
            const meta = metaById.get(stop.dungeon_id);
            const isCollapsed = Boolean(collapsedStops[stop.dungeon_id]);
            const prereqOpen = Boolean(openPrereqs[stop.dungeon_id]);
            const doneCount = stop.visibleItems.filter((it) => isRouteItemDone(it).done).length;

            return (
              <section key={stop.dungeon_id} className="panel route-stop-card">
                <div
                  className="route-stop-head"
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setCollapsedStops((prev) => ({
                      ...prev,
                      [stop.dungeon_id]: !prev[stop.dungeon_id],
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setCollapsedStops((prev) => ({
                        ...prev,
                        [stop.dungeon_id]: !prev[stop.dungeon_id],
                      }));
                    }
                  }}
                >
                  <div className="route-stop-head-left">
                    <span className="route-order-badge">{idx + 1}</span>
                    <div style={{ minWidth: 0 }}>
                      <div className="route-stop-title-row">
                        <h3 className="route-stop-title">{stop.dungeon_cn}</h3>
                        <span className="route-stop-en">{stop.dungeon_en}</span>
                        <span className="tag tag-vendor">推荐 {stop.recommended_level} 级</span>
                        {stop.is_forever_new && (
                          <span className="tag tag-forever-new">无限新本</span>
                        )}
                        {stop.is_early_exception && (
                          <span className="tag tag-early-exc">前置单件例外</span>
                        )}
                        {meta && (
                          <span className="tag tag-pix">{meta.party_size}人本</span>
                        )}
                      </div>
                      {meta && (
                        <div className="route-stop-sub">
                          <span>
                            {meta.zone_cn} · {meta.location_cn}
                          </span>
                          <span className="route-entry-note">
                            {meta.min_entry_level_status === 'classic_fallback' && meta.min_entry_level
                              ? `最低进本 ${meta.min_entry_level} 级（怀旧服数据）`
                              : meta.min_entry_level_status === 'verified_forever' && meta.min_entry_level
                                ? `最低进本 ${meta.min_entry_level} 级`
                                : '最低进本等级未核实'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="route-stop-head-right">
                    <span className="mono" style={{ fontSize: 12, color: doneCount === stop.visibleItems.length ? 'var(--status-ok)' : 'var(--accent-brass-bright)' }}>
                      {doneCount}/{stop.visibleItems.length}
                    </span>
                    <span className="route-chevron" aria-hidden="true">
                      {isCollapsed ? '▸ 展开' : '▾ 收起'}
                    </span>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="route-stop-body">
                    {meta && (meta.prerequisites.length > 0 || meta.sources.length > 0) && (
                      <div className="route-prereq-wrap">
                        <button
                          type="button"
                          className="route-prereq-toggle"
                          onClick={() =>
                            setOpenPrereqs((prev) => ({
                              ...prev,
                              [stop.dungeon_id]: !prev[stop.dungeon_id],
                            }))
                          }
                        >
                          {prereqOpen ? '▾ 收起钥匙 / 前置任务与来源' : '▸ 查看钥匙 / 前置任务与来源'}
                        </button>
                        {prereqOpen && (
                          <div className="route-prereq-body">
                            {meta.prerequisites.map((p, i) => (
                              <div key={i}>• {p}</div>
                            ))}
                            {meta.sources.length > 0 && (
                              <div className="route-source-links">
                                来源：
                                {meta.sources.map((s, i) => (
                                  <a
                                    key={i}
                                    href={s.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    {s.name} ({s.date})
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="route-items-list">
                      {stop.visibleItems.map((it) => {
                        const rec = itemsDb[String(it.item_id)];
                        const { t0Done, t05Done, done } = isRouteItemDone(it);
                        const toggleSlot = it.route_kind === 't0' ? `t0_${it.slot}` : it.slot;
                        const toggleId =
                          it.route_kind === 't0' ? it.item_id : it.obtained_sync_item_id;
                        const checked = it.route_kind === 't0' ? t0Done : done;

                        return (
                          <div
                            key={`${stop.dungeon_id}-${it.route_kind}-${it.slot}-${it.item_id}`}
                            className={`route-item-row ${done ? 'is-done' : ''}`}
                          >
                            <div className="route-item-main">
                              {rec && (
                                <button
                                  type="button"
                                  className={`route-item-icon-btn ${qualityClass(rec.quality)}`}
                                  onClick={() => setPreviewItem(rec)}
                                  title="点击查看完整属性"
                                >
                                  <img src={rec.icon} alt={it.name_cn} loading="lazy" />
                                </button>
                              )}

                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div className="route-item-title-row">
                                  <button
                                    type="button"
                                    className={`route-item-name-btn ${rec ? qualityClass(rec.quality) : 'q3'}`}
                                    onClick={() => rec && setPreviewItem(rec)}
                                  >
                                    {it.name_cn}
                                  </button>
                                  <span className="route-item-en">{it.name_en}</span>
                                  <span className="tag tag-vendor">{it.slot_cn}</span>
                                  <span className={`tag ${ROUTE_KIND_CLASS[it.route_kind]}`}>
                                    {ROUTE_KIND_LABEL[it.route_kind]}
                                    {it.route_kind === 't0' && it.t05_target_name_cn
                                      ? ` → ${it.t05_target_name_cn}`
                                      : ''}
                                  </span>
                                  {it.route_kind !== 't0' && (
                                    <span
                                      className={`rank-label ${it.bis_rank === 'main' ? 'is-main' : ''}`}
                                    >
                                      {it.bis_rank === 'main' ? '★ 主选' : rankLabelCn(it.bis_rank)}
                                    </span>
                                  )}
                                  {it.is_dungeon_quest && (
                                    <span className="tag tag-quest">副本任务</span>
                                  )}
                                  {it.route_kind === 't0' && t05Done && (
                                    <span
                                      className="tag"
                                      style={{ background: 'var(--status-ok-wash)', color: '#7eeeb0' }}
                                    >
                                      对应 T0.5 已拿到
                                    </span>
                                  )}
                                </div>

                                <div className="route-item-meta">
                                  <span>{it.source_text_cn}</span>
                                  <span className="route-req-pill">
                                    {it.req_level && it.req_level > 0
                                      ? `需 ${it.req_level} 级`
                                      : it.req_level_note || '任务等级限制（待核验）'}
                                  </span>
                                </div>

                                {it.note && (
                                  <div className="route-item-note">{it.note}</div>
                                )}
                              </div>
                            </div>

                            <div className="route-item-action">
                              <button
                                type="button"
                                className={`choice-check-btn ${checked ? 'is-checked' : ''}`}
                                onClick={() => onToggleObtained(toggleSlot, toggleId)}
                              >
                                <span className="check-box">{checked ? '✓' : ''}</span>
                                <span>
                                  {it.route_kind === 't0'
                                    ? checked
                                      ? 'T0 已拿'
                                      : 'T0 已拿到'
                                    : checked
                                      ? '已拿到'
                                      : '已拿到'}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Independent BoE T0 Shortcuts */}
      {route.boe_t0_shortcuts.length > 0 && (
        <div className="panel">
          <div className="panel-title" style={{ marginBottom: showBoeShortcuts ? 12 : 0 }}>
            <button
              type="button"
              className="route-section-toggle"
              onClick={() => setShowBoeShortcuts((v) => !v)}
            >
              <span className="panel-title-bar">
                可拍卖行直购的 T0 装绑前置（不进主路线 · {route.boe_t0_shortcuts.length} 件）
              </span>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                {showBoeShortcuts ? '▾ 收起' : '▸ 展开'}
              </span>
            </button>
            <button type="button" className="btn btn-sm" onClick={onJumpToBoeTab}>
              前往装绑与拍卖参考 →
            </button>
          </div>

          {showBoeShortcuts && (
            <div className="route-shortcuts-grid">
              {route.boe_t0_shortcuts.map((sc) => {
                const t0Item = itemsDb[String(sc.t0_id)];
                const t05Item = itemsDb[String(sc.t05_target_id)];
                const snap = resolveBoePrice(sc.t0_id);
                const priceText = snap
                  ? formatCopper(snap.min_buyout_copper)
                  : sc.price_text_cn && sc.price_text_cn !== '0'
                    ? sc.price_text_cn
                    : '暂无在售';
                const t0Done = obtainedSet.has(obtainedKey(`t0_${sc.slot}`, sc.t0_id));

                return (
                  <div key={`${sc.slot}-${sc.t0_id}`} className="route-shortcut-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        {t0Item && (
                          <img
                            src={t0Item.icon}
                            alt=""
                            style={{ width: 32, height: 32, borderRadius: 5, cursor: 'pointer', flexShrink: 0 }}
                            onClick={() => setPreviewItem(t0Item)}
                          />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div className={`tt-name ${t0Item ? qualityClass(t0Item.quality) : 'q3'}`} style={{ fontSize: 13 }}>
                            {sc.t0_name_cn}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                            {sc.slot_cn} · 升级为{' '}
                            <button
                              type="button"
                              className="route-inline-link"
                              onClick={() => t05Item && setPreviewItem(t05Item)}
                            >
                              {sc.t05_target_name_cn}
                            </button>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`choice-check-btn ${t0Done ? 'is-checked' : ''}`}
                        onClick={() => onToggleObtained(`t0_${sc.slot}`, sc.t0_id)}
                      >
                        <span className="check-box">{t0Done ? '✓' : ''}</span>
                        <span>{t0Done ? '已备齐' : 'T0 已备'}</span>
                      </button>
                    </div>

                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
                      <div>
                        <b style={{ color: '#ffb978' }}>{marketLabelCn(activeMarket)}最低价：</b>
                        <span className="mono" style={{ color: snap ? 'var(--accent-brass-bright)' : 'var(--ink-muted)' }}>
                          {priceText}
                        </span>
                      </div>
                      <div style={{ color: 'var(--ink-muted)', marginTop: 2 }}>{sc.drop_text_cn}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Excluded Non-Dungeon Items & Unverified Notes */}
      {(route.excluded_non_dungeon_items.length > 0 || route.unverified.length > 0) && (
        <div className="panel">
          <button
            type="button"
            className="route-section-toggle"
            style={{ width: '100%' }}
            onClick={() => setShowExcluded((v) => !v)}
          >
            <span className="panel-title-bar" style={{ fontSize: 14 }}>
              未纳入 5 人本路线的野外/战场/箱子来源与未核验说明
            </span>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              {showExcluded ? '▾ 收起' : `▸ 展开（${route.excluded_non_dungeon_items.length} 条）`}
            </span>
          </button>

          {showExcluded && (
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              {route.excluded_non_dungeon_items.length > 0 && (
                <div>
                  <b style={{ color: 'var(--ink-primary)' }}>已排除的非 5 人副本来源：</b>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.7 }}>
                    {route.excluded_non_dungeon_items.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              )}
              {route.unverified.length > 0 && (
                <div>
                  <b style={{ color: 'var(--ink-primary)' }}>未核验说明：</b>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.7 }}>
                    {route.unverified.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {previewItem && (
        <div className="modal-backdrop" onClick={() => setPreviewItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontWeight: 700, fontSize: 15 }}>物品详情预览（ID: {previewItem.id}）</span>
              <button type="button" className="btn btn-sm" onClick={() => setPreviewItem(null)}>
                关闭
              </button>
            </div>
            <ItemTooltipCard item={previewItem} defaultExpandSet={true} />
          </div>
        </div>
      )}
    </div>
  );
};
