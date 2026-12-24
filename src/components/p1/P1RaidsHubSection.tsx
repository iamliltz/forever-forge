import React, { useEffect, useState } from 'react';
import {
  Faction,
  ItemRecord,
  P1RaidsOverviewFile,
  P1RaidsSubTab,
  SpecData,
} from '../../types';
import { handleIconError, qualityClass, resolveIconUrl } from '../../utils';
import { ItemPreviewModal } from '../ItemPreviewModal';

interface P1RaidsHubSectionProps {
  overview: P1RaidsOverviewFile;
  itemsDb: Record<string, ItemRecord>;
  faction: Faction;
  activeSpec: SpecData;
  subTab: P1RaidsSubTab;
  onChangeSubTab: (sub: P1RaidsSubTab) => void;
  onJumpToRaidLoot: (raidId: string) => void;
}

const ONYXIA_STORAGE_KEY = 'ff_onyxia_steps_v1';

function readOnyxiaChecked(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(ONYXIA_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function roleMatchRingColumn(spec: SpecData, roleCn: string): boolean {
  if (spec.role === 'tank') return roleCn.includes('坦克');
  if (spec.role === 'healer') return roleCn.includes('治疗');
  const isCaster = spec.stat_priority.weights.some(
    (w) => w.stat_key === 'spell_power' || w.stat_key === 'spell_hit'
  );
  if (isCaster) return roleCn.includes('法系');
  return roleCn.includes('物理');
}

export const P1RaidsHubSection: React.FC<P1RaidsHubSectionProps> = ({
  overview,
  itemsDb,
  faction,
  activeSpec,
  subTab,
  onChangeSubTab,
  onJumpToRaidLoot,
}) => {
  const [onyFaction, setOnyFaction] = useState<Faction>(faction);
  const [onyChecked, setOnyChecked] = useState<Record<string, boolean>>(() => readOnyxiaChecked());
  const [preview, setPreview] = useState<{ item: ItemRecord; note: string } | null>(null);

  useEffect(() => {
    setOnyFaction(faction);
  }, [faction]);

  const toggleOnyStep = (fac: Faction, step: number) => {
    const key = `${fac}_${step}`;
    setOnyChecked((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(ONYXIA_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const resetOnyFaction = (fac: Faction) => {
    setOnyChecked((prev) => {
      const next: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${fac}_`)) next[k] = v;
      }
      try {
        window.localStorage.setItem(ONYXIA_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const renderInlineItemPill = (itemId: number, fallbackLabel?: string, note?: string) => {
    const item = itemsDb[String(itemId)];
    if (!item) {
      return <span>{fallbackLabel || `#${itemId}`}</span>;
    }
    return (
      <button
        type="button"
        className="p1-inline-item-btn"
        onClick={() => setPreview({ item, note: note || `物品 ID：${item.id}` })}
      >
        <img
          src={resolveIconUrl(item.icon)}
          alt=""
          width={16}
          height={16}
          loading="lazy"
          decoding="async"
          onError={handleIconError}
        />
        <span className={qualityClass(item.quality)}>{item.name_cn}</span>
      </button>
    );
  };

  const onySteps =
    onyFaction === 'horde'
      ? overview.onyxia_attunement.horde_steps
      : overview.onyxia_attunement.alliance_steps;
  const onyDoneCount = onySteps.filter((s) => onyChecked[`${onyFaction}_${s.step}`]).length;
  const watchers = overview.watchers_reputation;

  return (
    <div className="p1-stack">
      <div className="panel" style={{ padding: '12px 16px' }}>
        <div className="p1-subnav-pills" role="tablist" aria-label="团本准备子页">
          {(
            [
              ['overview', '🏰 三团本总览'],
              ['onyxia', `🔑 奥妮克希亚开门 (${faction === 'horde' ? '部落12步' : '联盟10步'})`],
              ['watchers', '🦉 守望者声望与戒指'],
              ['weapons', '✨ 传说与隐藏武器线'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              className={`p1-subnav-btn ${subTab === id ? 'active' : ''}`}
              onClick={() => onChangeSubTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-tab 1: 3 Raids Overview */}
      {subTab === 'overview' && (
        <div className="p1-stack">
          <div className="two-col-grid">
            <div className="banner banner-info" style={{ margin: 0, alignItems: 'flex-start', flexDirection: 'column', gap: 4 }}>
              <b>⏰ 团本重置周期：{overview.reset_schedule.time_utc8}</b>
              <span style={{ fontSize: 12.5 }}>{overview.reset_schedule.note_cn}（开放日期：{overview.reset_schedule.opened_at_utc8}）</span>
            </div>
            <div className="banner banner-warn" style={{ margin: 0, alignItems: 'flex-start', flexDirection: 'column', gap: 4 }}>
              <b>⚠️ 世界增益进本自动移除且不生效</b>
              <span style={{ fontSize: 12.5 }}>{overview.world_buffs_rule.summary_cn}</span>
            </div>
          </div>

          <div className="p1-raid-grid">
            {overview.raids.map((raid) => (
              <section key={raid.id} className="panel p1-raid-card">
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: 18, color: 'var(--ink-primary)' }}>{raid.name_cn}</h3>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{raid.name_en}</div>
                  </div>
                  <span className="tag tag-raid">{raid.size} 人团本</span>
                </div>

                <div className="p1-raid-meta-list">
                  <div><b>首领数量：</b>{raid.boss_count_cn}</div>
                  <div><b>建议配置：</b>{raid.recommended_comp_cn}</div>
                  <div><b>声望关联：</b>{raid.reputation_cn || '无专属声望'}</div>
                  <div>
                    <b>开门 / 钥匙：</b>
                    <span className={raid.attunement_required ? 'tag tag-hidden-boss' : 'tag tag-diff-upgrade'} style={{ marginRight: 6 }}>
                      {raid.attunement_required ? '需开门' : '免开门'}
                    </span>
                    {raid.attunement_summary_cn}
                  </div>
                  {raid.legacy_achievement_cn && (
                    <div><b>传承成就：</b>{raid.legacy_achievement_cn}</div>
                  )}
                </div>

                <div className="p1-entrance-box">
                  <div style={{ fontWeight: 700, color: 'var(--accent-brass-bright)', fontSize: 12 }}>
                    副本入口与飞行点
                  </div>
                  {raid.entrances.map((ent, idx) => (
                    <div key={idx}>
                      <b>{ent.zone_cn}</b>
                      {ent.coords ? `（${ent.coords}）` : ''}：{ent.note_cn}
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onJumpToRaidLoot(raid.id)}
                  >
                    查看首领掉落 ({raid.bosses.length} 首领) →
                  </button>
                  {raid.id === 'onyxias_lair' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onChangeSubTab('onyxia')}
                    >
                      开门分步清单
                    </button>
                  )}
                  {raid.id === 'barrow_deeps' && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onChangeSubTab('watchers')}
                    >
                      胸针与守望者声望
                    </button>
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* Sub-tab 2: Onyxia Attunement Checklist */}
      {subTab === 'onyxia' && (
        <div className="p1-stack">
          <div className="banner banner-warn" style={{ margin: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <b>⚠️ 进本硬性提醒：</b>
              <span>{overview.onyxia_attunement.rule_note_cn}</span>
              {renderInlineItemPill(
                overview.onyxia_attunement.reward_item_id,
                overview.onyxia_attunement.reward_name_cn,
                '奥妮克希亚开门最终奖励：必须放在角色背包中，放入银行无法进入副本！'
              )}
            </div>
          </div>

          <div className="panel">
            <div className="panel-title">
              <span className="panel-title-bar">
                奥妮克希亚开门流程（{onyFaction === 'horde' ? '部落 12 步' : '联盟 10 步'}）
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div className="seg-group">
                  <button
                    type="button"
                    className={`seg-btn ${onyFaction === 'horde' ? 'active is-horde' : ''}`}
                    onClick={() => setOnyFaction('horde')}
                  >
                    部落 ({overview.onyxia_attunement.horde_steps.length} 步)
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${onyFaction === 'alliance' ? 'active is-alliance' : ''}`}
                    onClick={() => setOnyFaction('alliance')}
                  >
                    联盟 ({overview.onyxia_attunement.alliance_steps.length} 步)
                  </button>
                </div>
                <span className="mono" style={{ fontSize: 13, color: 'var(--accent-brass-bright)' }}>
                  已完成 {onyDoneCount} / {onySteps.length}
                </span>
                {onyDoneCount > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => resetOnyFaction(onyFaction)}
                  >
                    重置勾选
                  </button>
                )}
              </div>
            </div>

            <div className="p1-step-list">
              {onySteps.map((st) => {
                const done = Boolean(onyChecked[`${onyFaction}_${st.step}`]);
                return (
                  <div
                    key={`${onyFaction}-${st.step}`}
                    role="button"
                    tabIndex={0}
                    className={`p1-step-row ${done ? 'is-done' : ''}`}
                    onClick={() => toggleOnyStep(onyFaction, st.step)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleOnyStep(onyFaction, st.step);
                      }
                    }}
                  >
                    <span className="p1-step-num">{done ? '✓' : st.step}</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <b style={{ fontSize: 14, color: 'var(--ink-primary)' }}>{st.quest_cn}</b>
                        <span className="tag tag-vendor">{st.location_cn}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                        {st.detail_cn}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: 10, fontSize: 11.5, color: 'var(--ink-muted)' }}>
              提示：开门任务进度勾选缓存在当前浏览器本地，方便开荒对照。
            </div>
          </div>
        </div>
      )}

      {/* Sub-tab 3: Watchers Reputation & Signet Rings */}
      {subTab === 'watchers' && (
        <div className="p1-stack">
          <div className="two-col-grid">
            <section className="panel">
              <h3 className="panel-title">
                <span className="panel-title-bar">
                  {watchers.faction_cn}（{watchers.faction_en}）冲级指南
                </span>
              </h3>
              <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginBottom: 10 }}>
                <b style={{ color: 'var(--ink-primary)' }}>军需官：</b>
                {watchers.quartermaster_cn}
              </div>
              <ul className="p1-cons-list">
                {watchers.rep_tips_cn.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                {renderInlineItemPill(watchers.owl_statuette_item_id, '无暇的猫头鹰雕像', '深穴小怪掉落任务物品，交付 +1,500 声望')}
                {renderInlineItemPill(watchers.upgrade_reagent_item_id, '妮兰娜的附魔珠宝', '用于升级守望者印记戒指')}
                {renderInlineItemPill(watchers.exalted_mount_item_id, '影歌潜行者', '守望者崇拜奖励坐骑')}
              </div>
            </section>

            <section className="panel">
              <h3 className="panel-title">
                <span className="panel-title-bar">
                  {watchers.brooch_of_the_wardens.name_cn}（沃达纳尔牢狱钥匙）
                </span>
                {renderInlineItemPill(watchers.brooch_of_the_wardens.item_id, watchers.brooch_of_the_wardens.name_cn, '深穴后 3+1 首领开门钥匙')}
              </h3>
              <div className="banner banner-info" style={{ margin: '0 0 10px', padding: '8px 11px' }}>
                <span style={{ fontSize: 12.5 }}>{watchers.brooch_of_the_wardens.raid_requirement_cn}</span>
              </div>
              <ol className="p1-cons-list" style={{ marginBottom: 10 }}>
                {watchers.brooch_of_the_wardens.steps_cn.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <b style={{ color: 'var(--ink-primary)' }}>所需材料：</b>
                {watchers.brooch_of_the_wardens.materials.map((m, i) => (
                  <div key={i}>
                    • {m.item_id ? renderInlineItemPill(m.item_id, m.name_cn, m.source_cn) : <b>{m.name_cn}</b>}：{m.source_cn}
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="panel">
            <h3 className="panel-title">
              <span className="panel-title-bar">4 阶印记戒指升级路线（友善 → 尊敬 → 崇敬 → 崇拜，共 16 枚）</span>
              <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 400 }}>
                已高亮适配「{activeSpec.spec_cn}」的列
              </span>
            </h3>
            <div className="compact-table-wrap">
              <table className="data-table p1-ring-matrix">
                <thead>
                  <tr>
                    <th>声望档位</th>
                    <th>获取 / 升级消耗</th>
                    {watchers.signet_rings[0]?.rings.map((r) => (
                      <th
                        key={r.role_cn}
                        className={roleMatchRingColumn(activeSpec, r.role_cn) ? 'is-my-role' : ''}
                      >
                        {r.role_cn}
                        {roleMatchRingColumn(activeSpec, r.role_cn) && ' ★'}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {watchers.signet_rings.map((tier) => (
                    <tr key={tier.standing_en}>
                      <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                        {tier.standing_cn}
                      </td>
                      <td style={{ fontSize: 12, minWidth: 160 }}>{tier.cost_cn}</td>
                      {tier.rings.map((rg) => (
                        <td
                          key={rg.item_id}
                          className={roleMatchRingColumn(activeSpec, rg.role_cn) ? 'is-my-role' : ''}
                        >
                          {renderInlineItemPill(
                            rg.item_id,
                            `#${rg.item_id}`,
                            `${watchers.faction_cn} · ${tier.standing_cn} · ${rg.role_cn}`
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 10, fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.5 }}>
              注：当前客户端 1.60.1 中，崇敬档 4 枚史诗印记戒指（275976/275977/275979/275980）提示文本里的「物品等级」字段显示为 60（低于尊敬档 68 与崇拜档 70），但品质为史诗且实际属性高于尊敬档，此处保留客户端真实数据。
            </div>
          </section>
        </div>
      )}

      {/* Sub-tab 4: Legendary & Hidden Weapons */}
      {subTab === 'weapons' && (
        <div className="p1-weapon-grid">
          {overview.legendary_and_hidden_weapons.map((wpn) => {
            const mainItem = itemsDb[String(wpn.item_id)];
            return (
              <section
                key={wpn.id}
                className={`panel p1-weapon-card ${wpn.quality === 5 ? 'is-q5' : 'is-q4'}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {mainItem && (
                    <button
                      type="button"
                      className={`route-item-icon-btn ${qualityClass(mainItem.quality)}`}
                      style={{ width: 46, height: 46 }}
                      onClick={() => setPreview({ item: mainItem, note: `${wpn.raid_cn} · ${wpn.role_cn}` })}
                    >
                      <img
                        src={resolveIconUrl(mainItem.icon)}
                        alt=""
                        width={46}
                        height={46}
                        decoding="async"
                        onError={handleIconError}
                      />
                    </button>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <h3
                      className={qualityClass(wpn.quality)}
                      style={{ margin: 0, fontSize: 18, cursor: 'pointer' }}
                      onClick={() =>
                        mainItem && setPreview({ item: mainItem, note: `${wpn.raid_cn} · ${wpn.role_cn}` })
                      }
                    >
                      {wpn.name_cn}
                    </h3>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{wpn.name_en}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="tag tag-raid">{wpn.raid_cn}</span>
                  <span className="tag tag-vendor">{wpn.role_cn}</span>
                </div>

                <ol className="p1-cons-list">
                  {wpn.steps_cn.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>

                <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginTop: 4 }}>
                  <span style={{ fontSize: 12, color: 'var(--ink-muted)', alignSelf: 'center' }}>相关物品：</span>
                  {wpn.related_item_ids.map((rid) => (
                    <React.Fragment key={rid}>
                      {renderInlineItemPill(rid, undefined, `${wpn.name_cn} 任务线相关物品`)}
                    </React.Fragment>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <ItemPreviewModal
        item={preview?.item || null}
        contextNote={preview?.note}
        onClose={() => setPreview(null)}
      />
    </div>
  );
};
