import React, { useMemo, useState } from 'react';
import { ItemRecord, SpecData, SpecFactionData } from '../types';

interface StatAndCapSectionProps {
  spec: SpecData;
  facData: SpecFactionData;
  itemsDb: Record<string, ItemRecord>;
}

const RANGED_HUNTER_SPECS = new Set([
  'hunter-beast-mastery',
  'hunter-marksmanship',
  'hunter-survival',
]);

export const StatAndCapSection: React.FC<StatAndCapSectionProps> = ({
  spec,
  facData,
  itemsDb,
}) => {
  // Interactive slot swap overrides for cap simulator: slot -> itemId
  const [swaps, setSwaps] = useState<Record<string, number>>({});
  const isRangedHunter = RANGED_HUNTER_SPECS.has(spec.id);

  const penHitInfo = useMemo(() => {
    const weights = spec.stat_priority.weights;
    const pen = weights.find(
      (w) => w.stat_key === 'spell_penetration' || w.stat_cn === '法术穿透'
    );
    const hit = weights.find((w) => w.stat_key === 'hit' || w.stat_cn === '命中');
    if (!pen || !hit || pen.value <= 0 || hit.value <= 0) return null;
    if (facData.cap_audit.hit_kind !== 'spell_hit') return null;
    return {
      penVal: pen.value,
      hitVal: hit.value,
      ratio: (hit.value / pen.value).toFixed(1),
    };
  }, [spec.stat_priority.weights, facData.cap_audit.hit_kind]);

  const simResult = useMemo(() => {
    const cap = facData.cap_audit;
    const isSpell = cap.hit_kind === 'spell_hit';
    let hit = 0;
    let exp = 0;
    let def = 0;
    const details: { slot: string; slot_cn: string; item: ItemRecord; hitVal: number; expVal: number; defVal: number; swapped: boolean }[] = [];

    for (const sr of facData.slots) {
      if (!sr.choices.length) continue;
      const chosenId = swaps[sr.slot] ?? sr.choices[0].item_id;
      const item = itemsDb[String(chosenId)];
      if (!item) continue;
      const ps = item.parsed_stats;
      const hv = isSpell
        ? ps.spell_hit
        : isRangedHunter
          ? (ps.ranged_hit ?? ps.melee_hit)
          : ps.melee_hit;
      hit += hv;
      exp += ps.expertise;
      def += ps.defense;
      if (hv > 0 || ps.expertise > 0 || ps.defense > 0 || swaps[sr.slot]) {
        details.push({
          slot: sr.slot,
          slot_cn: sr.slot_cn,
          item,
          hitVal: hv,
          expVal: ps.expertise,
          defVal: ps.defense,
          swapped: Boolean(swaps[sr.slot]),
        });
      }
    }

    return {
      hit: Number(hit.toFixed(1)),
      exp: Number(exp.toFixed(1)),
      def: Math.round(def),
      details,
    };
  }, [facData, itemsDb, swaps, isRangedHunter]);

  const pctWeights = spec.stat_priority.weights.filter((w) => w.unit === 'per_1_percent');
  const ptWeights = spec.stat_priority.weights.filter((w) => w.unit !== 'per_1_percent');
  const maxPct = Math.max(...pctWeights.map((w) => Math.abs(w.value)), 1);
  const maxPt = Math.max(...ptWeights.map((w) => Math.abs(w.value)), 1);

  const capTarget = facData.cap_audit.cap_target;
  const hitGap = Number((capTarget - simResult.hit).toFixed(1));
  const fillPct = capTarget > 0 ? Math.min(100, (simResult.hit / capTarget) * 100) : 100;

  const hasSwaps = Object.keys(swaps).length > 0;

  return (
    <div className="two-col-grid">
      <div className="panel">
        <div className="panel-title">
          <span className="panel-title-bar">属性优先级与 EP 权重</span>
          <span className="tag tag-t05">无限服数据 · {spec.stat_priority.source_updated}</span>
        </div>

        <div className="spec-priority-strip" style={{ marginBottom: 14 }}>
          <div>
            <b>优先级：</b>
            {spec.stat_priority.priority_text || '参考下方各项权重'}
          </div>
          {penHitInfo && (
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
              <b>实战配装提示（法穿 vs 命中）：</b>
              上方排序按「同词条预算性价比」得出，不是 1 点法穿等于 1% 命中。未满 17% 上限前，
              <b style={{ color: 'var(--accent-brass-bright)' }}>
                {' '}1% 命中（{penHitInfo.hitVal} EP）≈ {penHitInfo.ratio} 点法术穿透（{penHitInfo.penVal} EP/点）
              </b>
              ——选装时直接对比数值即可（例如 +1% 命中通常优于 +3~5 法穿，但 +8~10 法穿可能反超 +1% 命中）。
            </div>
          )}
        </div>

        {spec.stat_priority.talent_build && (
          <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 12 }}>
            <b>模拟天赋：</b>{spec.stat_priority.talent_build}
          </div>
        )}

        {ptWeights.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <h3 style={{ fontSize: 13, color: 'var(--ink-muted)', margin: '0 0 8px' }}>
              基础 / 强度属性（每 1 点 EP）
            </h3>
            <div className="weight-bars">
              {ptWeights.map((w, i) => (
                <div key={`${w.stat}-${i}`} className="weight-row-wrap">
                  <div className="weight-row">
                    <span style={{ color: 'var(--ink-primary)' }}>{w.stat_cn}</span>
                    <div className="weight-track">
                      <div
                        className="weight-fill"
                        style={{ width: `${Math.max(4, (Math.abs(w.value) / maxPt) * 100)}%` }}
                      />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', color: '#8ac6ff' }}>
                      {w.value.toFixed(2)}
                    </span>
                  </div>
                  {w.cap_note && (
                    <div className="weight-cap-note">{w.cap_note}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {pctWeights.length > 0 && (
          <div style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: 13, color: 'var(--ink-muted)', margin: '0 0 8px' }}>
              百分比属性（每 1% EP）
            </h3>
            <div className="weight-bars">
              {pctWeights.map((w, i) => (
                <div key={`${w.stat}-${i}`} className="weight-row-wrap">
                  <div className="weight-row">
                    <span style={{ color: 'var(--ink-primary)' }}>{w.stat_cn}</span>
                    <div className="weight-track">
                      <div
                        className="weight-fill is-pct"
                        style={{ width: `${Math.max(4, (Math.abs(w.value) / maxPct) * 100)}%` }}
                      />
                    </div>
                    <span className="mono" style={{ textAlign: 'right', color: 'var(--accent-brass-bright)' }}>
                      {w.value.toFixed(2)}
                    </span>
                  </div>
                  {w.cap_note && (
                    <div className="weight-cap-note">{w.cap_note}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.55, marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
          <div><b>口径说明：</b>{spec.stat_priority.basis}</div>
          <div><b>基准属性：</b>{spec.stat_priority.reference_stat}</div>
          {spec.stat_priority.wowhead_note && (
            <div style={{ marginTop: 4 }}><b>Wowhead 交叉核对：</b>{spec.stat_priority.wowhead_note}</div>
          )}
          <div style={{ marginTop: 4 }}>
            权重为 WoWSims Forever 模拟预估，采集日期 {spec.stat_priority.retrieved}。
            坦克与治疗请结合生存/护甲/回蓝综合判断。
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-title">
          <span className="panel-title-bar">命中 / 精准 / 防御实时核算与模拟</span>
          {hasSwaps && (
            <button type="button" className="btn btn-sm" onClick={() => setSwaps({})}>
              重置模拟
            </button>
          )}
        </div>

        <div className="cap-gauge-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
            <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
              {facData.cap_audit.hit_label}（仅装备提供）
            </span>
            <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent-brass-bright)' }}>
              {simResult.hit}% {capTarget > 0 ? `/ ${capTarget}%` : ''}
            </span>
          </div>
          {capTarget > 0 && (
            <div className="progress-bar-track" style={{ marginBottom: 8 }}>
              <div
                className={`progress-bar-fill ${hitGap <= 0 ? 'is-ok' : ''}`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
          )}
          <div style={{ fontSize: 12, color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
            {spec.stat_priority.hit_cap_text && (
              <div style={{ marginBottom: 4 }}>
                <b>上限说明：</b>{spec.stat_priority.hit_cap_text}
              </div>
            )}
            {capTarget > 0 && (
              <div>
                装备面板当前合计 <b>{simResult.hit}%</b>（未自动计入天赋/种族/附魔）；距离满命中{' '}
                {hitGap > 0 ? (
                  <span style={{ color: 'var(--status-warn)', fontWeight: 600 }}>
                    还差 {hitGap}%（请结合天赋命中与附魔补齐）
                  </span>
                ) : (
                  <span style={{ color: 'var(--status-ok)', fontWeight: 600 }}>已达到目标上限</span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="hero-quick-stats" style={{ marginBottom: 14 }}>
          <div className="mini-stat-box">
            <div className="mini-stat-label">装备命中</div>
            <div className="mini-stat-val gold">{simResult.hit}%</div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">装备精准</div>
            <div className="mini-stat-val">{simResult.exp}%</div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">装备防御技能</div>
            <div className="mini-stat-val">{simResult.def > 0 ? `+${simResult.def}` : '0'}</div>
          </div>
        </div>

        <h3 style={{ fontSize: 13.5, margin: '0 0 8px', color: 'var(--ink-primary)' }}>
          模拟替换备选（点击切换实时重算）
        </h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {facData.slots
            .filter((sr) => sr.choices.length > 1)
            .filter((sr) =>
              sr.choices.some((c) => {
                const it = itemsDb[String(c.item_id)];
                if (!it) return false;
                const ps = it.parsed_stats;
                return (
                  ps.melee_hit > 0 ||
                  (ps.ranged_hit || 0) > 0 ||
                  ps.spell_hit > 0 ||
                  ps.expertise > 0 ||
                  ps.defense > 0
                );
              })
            )
            .map((sr) => {
              const currentId = swaps[sr.slot] ?? sr.choices[0].item_id;
              return (
                <div key={sr.slot} className="cap-sim-row">
                  <span style={{ fontWeight: 600, minWidth: 56 }}>{sr.slot_cn}</span>
                  <select
                    className="dual-select"
                    style={{ flex: 1, minWidth: 0 }}
                    value={currentId}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSwaps((prev) => {
                        const next = { ...prev };
                        if (val === sr.choices[0].item_id) delete next[sr.slot];
                        else next[sr.slot] = val;
                        return next;
                      });
                    }}
                  >
                    {sr.choices.map((ch, idx) => {
                      const it = itemsDb[String(ch.item_id)];
                      if (!it) return null;
                      const ps = it.parsed_stats;
                      const hv =
                        facData.cap_audit.hit_kind === 'spell_hit'
                          ? ps.spell_hit
                          : isRangedHunter
                            ? (ps.ranged_hit ?? ps.melee_hit)
                            : ps.melee_hit;
                      const tags = [];
                      if (hv > 0) tags.push(`命中 ${hv}%`);
                      if (ps.expertise > 0) tags.push(`精准 ${ps.expertise}%`);
                      if (ps.defense > 0) tags.push(`防御 +${ps.defense}`);
                      return (
                        <option key={ch.item_id} value={ch.item_id}>
                          [{idx === 0 ? '主选' : `备选${idx}`}] {it.name_cn}
                          {tags.length ? ` (${tags.join(' · ')})` : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              );
            })}
        </div>

        {simResult.details.length === 0 && (
          <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 10 }}>
            当前主选装备暂无额外命中/精准/防御绿字，可通过备选或附魔/天赋补齐。
          </div>
        )}
      </div>
    </div>
  );
};
