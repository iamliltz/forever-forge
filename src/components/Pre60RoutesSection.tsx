import React, { useEffect, useMemo, useState } from 'react';
import rawDungeonsMeta from '../data/dungeons_meta.json';
import {
  BoePriceSnapshot,
  BoeT0Shortcut,
  ClassInfo,
  DungeonMeta,
  DungeonRouteItem,
  DungeonRouteStop,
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
  handleIconError,
  makeMarketKey,
  marketLabelCn,
  obtainedKey,
  qualityClass,
  rankLabelCn,
  resolveIconUrl,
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

type SpecOwner = 'primary' | 'shared' | 'dual';

interface MergedRouteItem extends DungeonRouteItem {
  specOwner: SpecOwner;
  dualSlot?: string;
  dualSlotCn?: string;
  dualBisRank?: string;
  dualSyncItemId?: number;
  dualT05TargetId?: number | null;
  dualT05TargetNameCn?: string;
}

interface MergedRouteStop extends Omit<DungeonRouteStop, 'items'> {
  items: MergedRouteItem[];
}

interface MergedBoeT0Shortcut extends BoeT0Shortcut {
  specOwner: SpecOwner;
  dualSlot?: string;
  dualT05TargetId?: number;
  dualT05TargetNameCn?: string;
}

interface Pre60RoutesSectionProps {
  activeClass: ClassInfo;
  activeSpec: SpecData;
  dualSpec?: SpecData;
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

function rankSortWeight(it: DungeonRouteItem): number {
  if (it.route_kind !== 't0') {
    if (it.bis_rank === 'main') return 0;
    if (it.bis_rank === 'alt1') return 1;
    if (it.bis_rank === 'alt2') return 2;
    return 3;
  }
  return 4;
}

function compareMergedItems(a: MergedRouteItem, b: MergedRouteItem): number {
  const groupA = a.specOwner === 'dual' ? 1 : 0;
  const groupB = b.specOwner === 'dual' ? 1 : 0;
  if (groupA !== groupB) return groupA - groupB;

  const rw = rankSortWeight(a) - rankSortWeight(b);
  if (rw !== 0) return rw;

  if (a.specOwner !== b.specOwner) {
    if (a.specOwner === 'shared') return -1;
    if (b.specOwner === 'shared') return 1;
  }
  return a.item_id - b.item_id;
}

export const Pre60RoutesSection: React.FC<Pre60RoutesSectionProps> = ({
  activeClass,
  activeSpec,
  dualSpec,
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

  const [mergeDual, setMergeDual] = useState(true);
  const [ownerFilter, setOwnerFilter] = useState<'all' | 'shared' | 'dual'>('all');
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
    if (dualSpec) setMergeDual(true);
  }, [dualSpec?.id]);

  const isDualMerged = Boolean(dualSpec) && mergeDual;

  useEffect(() => {
    if (!isDualMerged) setOwnerFilter('all');
  }, [isDualMerged]);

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
  const dualRoute =
    isDualMerged && dualSpec ? routesFile?.routes[dualSpec.id]?.[faction] || null : null;
  const dualShortName = dualSpec
    ? dualSpec.spec_cn.replace(activeClass.name_cn, '').trim() || dualSpec.spec_cn
    : '';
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

  const isMergedItemDone = (it: MergedRouteItem) => {
    if (it.route_kind === 't0') {
      const primaryT0Done = obtainedSet.has(obtainedKey(`t0_${it.slot}`, it.item_id));
      const dualT0Done = Boolean(
        it.dualSlot && obtainedSet.has(obtainedKey(`t0_${it.dualSlot}`, it.item_id))
      );
      const t0Done = primaryT0Done || dualT0Done;
      const t05Done =
        obtainedSet.has(obtainedKey(it.slot, it.obtained_sync_item_id)) ||
        Boolean(
          it.dualSlot &&
            it.dualSyncItemId &&
            obtainedSet.has(obtainedKey(it.dualSlot, it.dualSyncItemId))
        );
      return {
        t0Done,
        primaryT0Done,
        dualT0Done,
        t05Done,
        primaryDone: false,
        dualDone: false,
        done: t0Done || t05Done,
      };
    }
    const primaryDone = obtainedSet.has(obtainedKey(it.slot, it.obtained_sync_item_id));
    const dualDone = Boolean(
      it.dualSlot &&
        it.dualSyncItemId &&
        obtainedSet.has(obtainedKey(it.dualSlot, it.dualSyncItemId))
    );
    return {
      t0Done: false,
      primaryT0Done: false,
      dualT0Done: false,
      t05Done: false,
      primaryDone,
      dualDone,
      done: primaryDone || dualDone,
    };
  };

  const getToggleTarget = (it: MergedRouteItem): { slot: string; id: number } => {
    if (it.route_kind === 't0') {
      const { primaryT0Done, dualT0Done } = isMergedItemDone(it);
      if (it.dualSlot && it.dualSlot !== it.slot && !primaryT0Done && dualT0Done) {
        return { slot: `t0_${it.dualSlot}`, id: it.item_id };
      }
      return { slot: `t0_${it.slot}`, id: it.item_id };
    }
    const { primaryDone, dualDone } = isMergedItemDone(it);
    if (
      it.specOwner === 'shared' &&
      it.dualSlot &&
      it.dualSlot !== it.slot &&
      !primaryDone &&
      dualDone &&
      it.dualSyncItemId
    ) {
      return { slot: it.dualSlot, id: it.dualSyncItemId };
    }
    return { slot: it.slot, id: it.obtained_sync_item_id };
  };

  const mergedStops = useMemo<MergedRouteStop[]>(() => {
    if (!route) return [];
    const stopMap = new Map<string, { stop: Omit<DungeonRouteStop, 'items'>; itemMap: Map<string, MergedRouteItem> }>();

    for (const st of route.stops) {
      const itemMap = new Map<string, MergedRouteItem>();
      for (const it of st.items) {
        const key = `${it.route_kind === 't0' ? 't0' : 'drop'}_${it.item_id}`;
        if (!itemMap.has(key)) {
          itemMap.set(key, { ...it, specOwner: 'primary' });
        }
      }
      const { items: _ignored, ...rest } = st;
      stopMap.set(st.dungeon_id, { stop: rest, itemMap });
    }

    if (dualRoute) {
      for (const dst of dualRoute.stops) {
        let entry = stopMap.get(dst.dungeon_id);
        if (!entry) {
          const { items: _ignored, ...rest } = dst;
          entry = { stop: rest, itemMap: new Map<string, MergedRouteItem>() };
          stopMap.set(dst.dungeon_id, entry);
        }
        for (const dit of dst.items) {
          const key = `${dit.route_kind === 't0' ? 't0' : 'drop'}_${dit.item_id}`;
          const existing = entry.itemMap.get(key);
          if (existing) {
            existing.specOwner = 'shared';
            existing.dualSlot = dit.slot;
            existing.dualSlotCn = dit.slot_cn;
            existing.dualBisRank = dit.bis_rank;
            existing.dualSyncItemId = dit.obtained_sync_item_id;
            existing.dualT05TargetId = dit.t05_target_id;
            existing.dualT05TargetNameCn = dit.t05_target_name_cn;
          } else {
            entry.itemMap.set(key, { ...dit, specOwner: 'dual' });
          }
        }
      }
    }

    return Array.from(stopMap.values())
      .sort((a, b) => a.stop.order - b.stop.order)
      .map(({ stop, itemMap }) => ({
        ...stop,
        items: Array.from(itemMap.values()).sort(compareMergedItems),
      }));
  }, [route, dualRoute]);

  const mergedShortcuts = useMemo<MergedBoeT0Shortcut[]>(() => {
    if (!route) return [];
    const map = new Map<number, MergedBoeT0Shortcut>();
    for (const sc of route.boe_t0_shortcuts) {
      map.set(sc.t0_id, { ...sc, specOwner: 'primary' });
    }
    if (dualRoute) {
      for (const dsc of dualRoute.boe_t0_shortcuts) {
        const existing = map.get(dsc.t0_id);
        if (existing) {
          existing.specOwner = 'shared';
          existing.dualSlot = dsc.slot;
          existing.dualT05TargetId = dsc.t05_target_id;
          existing.dualT05TargetNameCn = dsc.t05_target_name_cn;
        } else {
          map.set(dsc.t0_id, { ...dsc, specOwner: 'dual' });
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const rank = (o: SpecOwner) => (o === 'shared' ? 0 : o === 'primary' ? 1 : 2);
      return rank(a.specOwner) - rank(b.specOwner) || a.t0_id - b.t0_id;
    });
  }, [route, dualRoute]);

  const mergedExcluded = useMemo(() => {
    if (!route) return [];
    return Array.from(
      new Set([
        ...route.excluded_non_dungeon_items,
        ...(dualRoute?.excluded_non_dungeon_items || []),
      ])
    );
  }, [route, dualRoute]);

  const mergedUnverified = useMemo(() => {
    if (!route) return [];
    return Array.from(new Set([...route.unverified, ...(dualRoute?.unverified || [])]));
  }, [route, dualRoute]);

  const summary = useMemo(() => {
    const activeStops = mergedStops.filter((st) => showEarlyException || !st.is_early_exception);
    const seenTargets = new Set<string>();
    const seenShared = new Set<string>();
    const seenDualOnly = new Set<string>();
    let done = 0;

    for (const st of activeStops) {
      for (const it of st.items) {
        const idKey = `${it.route_kind === 't0' ? 't0' : 'drop'}_${it.item_id}`;
        if (it.specOwner === 'shared') seenShared.add(idKey);
        if (it.specOwner === 'dual') seenDualOnly.add(idKey);

        const isMainOrT0 =
          it.route_kind === 't0' || it.bis_rank === 'main' || it.dualBisRank === 'main';
        if (!isMainOrT0) continue;
        if (seenTargets.has(idKey)) continue;
        seenTargets.add(idKey);
        if (isMergedItemDone(it).done) done += 1;
      }
    }

    return {
      stops: activeStops.length,
      targets: seenTargets.size,
      done,
      shortcuts: mergedShortcuts.length,
      sharedCount: seenShared.size,
      dualOnlyCount: seenDualOnly.size,
    };
  }, [mergedStops, mergedShortcuts, showEarlyException, obtainedSet]);

  const visibleStops = useMemo(() => {
    return mergedStops
      .filter((st) => showEarlyException || !st.is_early_exception)
      .map((st) => {
        const items = st.items.filter((it) => {
          if (kindFilter !== 'all' && it.route_kind !== kindFilter) return false;
          if (
            onlyMainAndT0 &&
            it.route_kind !== 't0' &&
            it.bis_rank !== 'main' &&
            it.dualBisRank !== 'main'
          ) {
            return false;
          }
          if (ownerFilter !== 'all' && it.specOwner !== ownerFilter) return false;
          if (hideObtained && isMergedItemDone(it).done) return false;
          return true;
        });
        return { ...st, visibleItems: items };
      })
      .filter((st) => st.visibleItems.length > 0);
  }, [mergedStops, showEarlyException, kindFilter, onlyMainAndT0, ownerFilter, hideObtained, obtainedSet]);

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
            {activeClass.name_cn} · {activeSpec.spec_cn}
            {isDualMerged && dualShortName ? ` + ${dualShortName}（双专精合刷）` : ''}
            {' '}— 60 前副本收装路线（{faction === 'horde' ? '部落' : '联盟'}）
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {dualSpec && (
              <div className="seg-group" role="group" aria-label="双专精路线合并开关">
                <button
                  type="button"
                  className={`seg-btn ${mergeDual ? 'active' : ''}`}
                  onClick={() => setMergeDual(true)}
                >
                  双专精合刷
                </button>
                <button
                  type="button"
                  className={`seg-btn ${!mergeDual ? 'active' : ''}`}
                  onClick={() => setMergeDual(false)}
                >
                  仅当前专精
                </button>
              </div>
            )}
            <button type="button" className="btn btn-sm" onClick={toggleAllStops}>
              {allCollapsed ? '全部展开' : '全部折叠'}
            </button>
          </div>
        </div>

        <div className="hero-quick-stats" style={{ marginBottom: 12 }}>
          <div className="mini-stat-box">
            <div className="mini-stat-label">路线副本站点</div>
            <div className="mini-stat-val">{summary.stops} 本</div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">
              {isDualMerged ? '主+副 主选与T0进度' : '主选 + T0 前置进度'}
            </div>
            <div className="mini-stat-val gold">
              {summary.done} / {summary.targets}
            </div>
          </div>
          <div className="mini-stat-box">
            {isDualMerged ? (
              <>
                <div className="mini-stat-label">双专精兼顾</div>
                <div className="mini-stat-val" style={{ fontSize: 14, color: '#7dd3fc' }}>
                  共用 {summary.sharedCount} · 顺路 +{summary.dualOnlyCount}
                </div>
              </>
            ) : (
              <>
                <div className="mini-stat-label">可拍卖直购 T0</div>
                <div className="mini-stat-val">{summary.shortcuts} 件</div>
              </>
            )}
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

            {isDualMerged && (
              <>
                <button
                  type="button"
                  className={`filter-chip ${ownerFilter === 'shared' ? 'active' : ''}`}
                  onClick={() =>
                    setOwnerFilter((cur) => (cur === 'shared' ? 'all' : 'shared'))
                  }
                >
                  双专精共用 ({summary.sharedCount})
                </button>
                <button
                  type="button"
                  className={`filter-chip ${ownerFilter === 'dual' ? 'active' : ''}`}
                  onClick={() =>
                    setOwnerFilter((cur) => (cur === 'dual' ? 'all' : 'dual'))
                  }
                >
                  副专精需求 ({summary.dualOnlyCount})
                </button>
              </>
            )}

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

          {!dualSpec && activeClass.spec_ids.length > 1 && (
            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              提示：在顶部「双专精对比」选择第二专精，可将该专精顺路掉落合并进同一副本清单（标出「副专精需求」）。
            </div>
          )}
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
            const doneCount = stop.visibleItems.filter((it) => isMergedItemDone(it).done).length;
            const dualOnlyInStop = stop.visibleItems.filter((it) => it.specOwner === 'dual').length;
            const primaryOrSharedInStop = stop.visibleItems.length - dualOnlyInStop;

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
                        {isDualMerged && dualOnlyInStop > 0 && (
                          <span className="tag tag-dual-need">
                            {primaryOrSharedInStop === 0
                              ? `副专精站点 · ${dualShortName}`
                              : `+${dualOnlyInStop} 件副专精顺路`}
                          </span>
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
                        const { t0Done, t05Done, done } = isMergedItemDone(it);
                        const toggleTarget = getToggleTarget(it);
                        const checked = it.route_kind === 't0' ? t0Done : done;

                        const showDistinctDualTarget =
                          it.route_kind === 't0' &&
                          it.specOwner === 'shared' &&
                          it.dualT05TargetNameCn &&
                          it.dualT05TargetNameCn !== it.t05_target_name_cn;

                        return (
                          <div
                            key={`${stop.dungeon_id}-${it.route_kind}-${it.slot}-${it.item_id}`}
                            className={`route-item-row ${done ? 'is-done' : ''} ${it.specOwner === 'dual' ? 'is-dual-only' : ''}`}
                          >
                            <div className="route-item-main">
                              {rec && (
                                <button
                                  type="button"
                                  className={`route-item-icon-btn ${qualityClass(rec.quality)}`}
                                  onClick={() => setPreviewItem(rec)}
                                  title="点击查看完整属性"
                                >
                                  <img
                                    src={resolveIconUrl(rec.icon)}
                                    alt=""
                                    width={38}
                                    height={38}
                                    loading="lazy"
                                    decoding="async"
                                    onError={handleIconError}
                                  />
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
                                  {it.specOwner === 'shared' && (
                                    <span className="tag tag-dual">双专精共用</span>
                                  )}
                                  {it.specOwner === 'dual' && (
                                    <span className="tag tag-dual-need">
                                      副专精需求 · {dualShortName}
                                    </span>
                                  )}
                                  <span className={`tag ${ROUTE_KIND_CLASS[it.route_kind]}`}>
                                    {ROUTE_KIND_LABEL[it.route_kind]}
                                    {it.route_kind === 't0' && it.t05_target_name_cn
                                      ? showDistinctDualTarget
                                        ? ` → ${it.t05_target_name_cn} / ${it.dualT05TargetNameCn}`
                                        : ` → ${it.t05_target_name_cn}`
                                      : ''}
                                  </span>
                                  {it.route_kind !== 't0' && (
                                    <span
                                      className={`rank-label ${it.bis_rank === 'main' ? 'is-main' : ''}`}
                                    >
                                      {it.bis_rank === 'main' ? '★ 主选' : rankLabelCn(it.bis_rank)}
                                      {it.specOwner === 'shared' && it.dualBisRank && (
                                        <span style={{ fontWeight: 500, color: '#7eeeb0' }}>
                                          （{dualShortName}：
                                          {it.dualBisRank === 'main'
                                            ? '主选'
                                            : rankLabelCn(it.dualBisRank)}
                                          ）
                                        </span>
                                      )}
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
                                onClick={() => onToggleObtained(toggleTarget.slot, toggleTarget.id)}
                              >
                                <span className="check-box">{checked ? '✓' : ''}</span>
                                <span>
                                  {it.route_kind === 't0'
                                    ? checked
                                      ? 'T0 已拿'
                                      : 'T0 已拿到'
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
      {mergedShortcuts.length > 0 && (
        <div className="panel">
          <div className="panel-title" style={{ marginBottom: showBoeShortcuts ? 12 : 0 }}>
            <button
              type="button"
              className="route-section-toggle"
              onClick={() => setShowBoeShortcuts((v) => !v)}
            >
              <span className="panel-title-bar">
                可拍卖行直购的 T0 装绑前置（不进主路线 · {mergedShortcuts.length} 件）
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
              {mergedShortcuts.map((sc) => {
                const t0Item = itemsDb[String(sc.t0_id)];
                const t05Item = itemsDb[String(sc.t05_target_id)];
                const dualT05Item = sc.dualT05TargetId
                  ? itemsDb[String(sc.dualT05TargetId)]
                  : undefined;
                const snap = resolveBoePrice(sc.t0_id);
                const priceText = snap
                  ? formatCopper(snap.min_buyout_copper)
                  : sc.price_text_cn && sc.price_text_cn !== '0'
                    ? sc.price_text_cn
                    : '暂无在售';
                const t0Done =
                  obtainedSet.has(obtainedKey(`t0_${sc.slot}`, sc.t0_id)) ||
                  Boolean(sc.dualSlot && obtainedSet.has(obtainedKey(`t0_${sc.dualSlot}`, sc.t0_id)));
                const showDualTarget =
                  sc.specOwner === 'shared' &&
                  sc.dualT05TargetNameCn &&
                  sc.dualT05TargetNameCn !== sc.t05_target_name_cn;

                return (
                  <div
                    key={`${sc.slot}-${sc.t0_id}`}
                    className={`route-shortcut-card ${sc.specOwner === 'dual' ? 'is-dual-only' : ''}`}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        {t0Item && (
                          <img
                            src={resolveIconUrl(t0Item.icon)}
                            alt=""
                            width={32}
                            height={32}
                            loading="lazy"
                            decoding="async"
                            onError={handleIconError}
                            style={{ width: 32, height: 32, borderRadius: 5, cursor: 'pointer', flexShrink: 0 }}
                            onClick={() => setPreviewItem(t0Item)}
                          />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span className={`tt-name ${t0Item ? qualityClass(t0Item.quality) : 'q3'}`} style={{ fontSize: 13 }}>
                              {sc.t0_name_cn}
                            </span>
                            {sc.specOwner === 'shared' && (
                              <span className="tag tag-dual">双专精共用</span>
                            )}
                            {sc.specOwner === 'dual' && (
                              <span className="tag tag-dual-need">副专精需求</span>
                            )}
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
                            {showDualTarget && (
                              <>
                                {' / '}
                                <button
                                  type="button"
                                  className="route-inline-link"
                                  onClick={() => dualT05Item && setPreviewItem(dualT05Item)}
                                >
                                  {sc.dualT05TargetNameCn}
                                </button>
                              </>
                            )}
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
      {(mergedExcluded.length > 0 || mergedUnverified.length > 0) && (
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
              {showExcluded ? '▾ 收起' : `▸ 展开（${mergedExcluded.length} 条）`}
            </span>
          </button>

          {showExcluded && (
            <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
              {mergedExcluded.length > 0 && (
                <div>
                  <b style={{ color: 'var(--ink-primary)' }}>已排除的非 5 人副本来源：</b>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.7 }}>
                    {mergedExcluded.map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              )}
              {mergedUnverified.length > 0 && (
                <div>
                  <b style={{ color: 'var(--ink-primary)' }}>未核验说明：</b>
                  <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.7 }}>
                    {mergedUnverified.map((x, i) => (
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
