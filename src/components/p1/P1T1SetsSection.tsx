import React, { useState } from 'react';
import { ClassInfo, ItemRecord, P1T1SetsFile, SpecData } from '../../types';
import { handleIconError, qualityClass, resolveIconUrl } from '../../utils';
import { ItemPreviewModal } from '../ItemPreviewModal';

interface P1T1SetsSectionProps {
  t1Sets: P1T1SetsFile;
  itemsDb: Record<string, ItemRecord>;
  activeClass: ClassInfo;
  activeSpec: SpecData;
}

export const P1T1SetsSection: React.FC<P1T1SetsSectionProps> = ({
  t1Sets,
  itemsDb,
  activeClass,
  activeSpec,
}) => {
  const [classFilter, setClassFilter] = useState<string>(activeClass.id);
  const [showAllTokens, setShowAllTokens] = useState(false);
  const [preview, setPreview] = useState<{ item: ItemRecord; note: string } | null>(null);

  const activeGroup = t1Sets.token_groups.find((g) => g.classes.includes(activeClass.id));
  const effectiveClassFilter = classFilter === '__sync__' ? activeClass.id : classFilter;

  const renderItemPill = (itemId: number, note?: string) => {
    const item = itemsDb[String(itemId)];
    if (!item) return <span className="route-req-pill">#{itemId}</span>;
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

  const shownClassSets =
    effectiveClassFilter === 'all'
      ? t1Sets.class_sets
      : t1Sets.class_sets.filter((c) => c.class_id === effectiveClassFilter);

  return (
    <div className="p1-stack">
      {/* Turn-in NPC Banner */}
      <div className="banner banner-info" style={{ margin: 0, alignItems: 'flex-start', flexDirection: 'column', gap: 4 }}>
        <b>
          📍 T1 腐化代币兑换 NPC：{t1Sets.turn_in_npc.name_cn}（{t1Sets.turn_in_npc.name_en}） · {t1Sets.turn_in_npc.zone_cn}（{t1Sets.turn_in_npc.coords}）
        </b>
        <span style={{ fontSize: 12.5 }}>{t1Sets.turn_in_npc.note_cn}</span>
      </div>

      {/* 3 Token Groups */}
      <section className="panel">
        <h3 className="panel-title">
          <span className="panel-title-bar">三大 T1 代币分组（已高亮「{activeClass.name_cn}」所属分组）</span>
        </h3>
        <div className="p1-t1-group-grid">
          {t1Sets.token_groups.map((grp) => {
            const isMine = grp.classes.includes(activeClass.id);
            return (
              <div key={grp.id} className={`p1-t1-group-card ${isMine ? 'is-active' : ''}`}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <b style={{ fontSize: 15, color: isMine ? 'var(--accent-brass-bright)' : 'var(--ink-primary)' }}>
                    {grp.name_cn}（{grp.name_en}）
                  </b>
                  {isMine && <span className="tag tag-token-drop">当前职业</span>}
                </div>
                <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  包含职业：{grp.classes_cn.join('、')}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 6-Slot Token & 5-Man Quest Table */}
      <section className="panel">
        <div className="panel-title">
          <span className="panel-title-bar">6 部位腐化代币与 60 级五人本兑换任务</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowAllTokens((v) => !v)}
          >
            {showAllTokens ? '仅显示本职业代币' : '展开全部 18 枚代币 ID'}
          </button>
        </div>
        <div className="compact-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>部位</th>
                <th>掉落团本与首领</th>
                <th>腐化代币</th>
                <th>五人本兑换任务</th>
                <th>任务目标与说明</th>
              </tr>
            </thead>
            <tbody>
              {t1Sets.slot_tokens.map((st) => {
                const myTokenId = activeGroup ? st.token_ids[activeGroup.id] : undefined;
                return (
                  <tr key={st.slot}>
                    <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>
                      {st.slot_cn}
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 400 }}>
                        兑换装等 {st.reward_ilvl}
                      </div>
                    </td>
                    <td style={{ minWidth: 160 }}>
                      <div style={{ fontWeight: 600 }}>{st.boss_cn}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{st.raid_cn}</div>
                    </td>
                    <td style={{ minWidth: 180 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-start' }}>
                        {showAllTokens
                          ? t1Sets.token_groups.map((grp) => (
                              <div key={grp.id} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                <span style={{ fontSize: 11, color: grp.id === activeGroup?.id ? 'var(--accent-brass-bright)' : 'var(--ink-muted)' }}>
                                  {grp.name_cn}:
                                </span>
                                {renderItemPill(st.token_ids[grp.id], `${st.slot_cn} · ${grp.name_cn}组代币（${grp.classes_cn.join('/')}）`)}
                              </div>
                            ))
                          : myTokenId && renderItemPill(myTokenId, `${st.slot_cn} · ${activeGroup?.name_cn}组代币`)}
                      </div>
                    </td>
                    <td style={{ minWidth: 150 }}>
                      <div style={{ fontWeight: 600, color: '#9ecbff' }}>
                        {st.quest_cn || st.quest_en}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{st.quest_en}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {st.dungeon_cn}
                      </div>
                    </td>
                    <td style={{ fontSize: 12, lineHeight: 1.5, minWidth: 220 }}>
                      {st.objective_cn}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Crafted T1 Route */}
      <section className="panel" style={{ borderLeft: '3px solid var(--accent-brass)' }}>
        <div className="panel-title">
          <span className="panel-title-bar">制造业 T1 路线：{t1Sets.crafted_t1_route.reagent_name_cn}</span>
          {renderItemPill(t1Sets.crafted_t1_route.reagent_item_id, '分解海加尔峰或深穴掉落的团队副本装备获得')}
        </div>
        <div className="p1-raid-meta-list">
          <div><b>核心材料来源：</b>{t1Sets.crafted_t1_route.reagent_source_cn}</div>
          <div><b>可制造部位：</b>{t1Sets.crafted_t1_route.craftable_slots_cn.join(' / ')}（不可制造：{t1Sets.crafted_t1_route.non_craftable_slots_cn.join(' / ')}）</div>
          <div><b>材料消耗：</b>{t1Sets.crafted_t1_route.essence_cost_cn}</div>
          <div><b>相关专业与配方：</b>{t1Sets.crafted_t1_route.professions_cn.join('、')} · {t1Sets.crafted_t1_route.recipe_source_cn}</div>
          <div style={{ color: 'var(--accent-brass-bright)', fontWeight: 600 }}>
            ⚠️ 穿戴限制：{t1Sets.crafted_t1_route.equip_limit_cn}
          </div>
        </div>
      </section>

      {/* 18 Spec T1 Sets */}
      <section className="panel">
        <div className="panel-title">
          <span className="panel-title-bar">全职业 18 套 T1 专精套装效果（2 / 3 / 4 / 5 件套）</span>
          <div className="chip-row">
            <button
              type="button"
              className={`filter-chip ${effectiveClassFilter === activeClass.id ? 'active' : ''}`}
              onClick={() => setClassFilter(activeClass.id)}
            >
              仅看当前职业（{activeClass.name_cn}）
            </button>
            <button
              type="button"
              className={`filter-chip ${effectiveClassFilter === 'all' ? 'active' : ''}`}
              onClick={() => setClassFilter('all')}
            >
              全部 9 职业（18 套）
            </button>
          </div>
        </div>

        <div className="chip-row" style={{ marginBottom: 12 }}>
          {t1Sets.class_sets.map((cs) => (
            <button
              key={cs.class_id}
              type="button"
              className={`filter-chip ${effectiveClassFilter === cs.class_id ? 'active' : ''}`}
              onClick={() => setClassFilter(cs.class_id)}
            >
              {cs.class_cn}（{cs.sets.length}套）
            </button>
          ))}
        </div>

        <div className="p1-stack" style={{ gap: 16 }}>
          {shownClassSets.map((cs) => (
            <div key={cs.class_id}>
              <h4 style={{ margin: '0 0 8px', fontSize: 15, color: 'var(--ink-primary)' }}>
                {cs.class_cn}
              </h4>
              <div className="p1-t1-sets-grid">
                {cs.sets.map((s) => {
                  const isMySpec = s.spec_ids.includes(activeSpec.id);
                  return (
                    <article key={s.set_en} className={`p1-t1-set-card ${isMySpec ? 'is-my-spec' : ''}`}>
                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <div>
                          <b style={{ fontSize: 14.5, color: isMySpec ? 'var(--accent-brass-bright)' : 'var(--ink-primary)' }}>
                            {s.set_cn}
                          </b>
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{s.set_en}</div>
                        </div>
                        {isMySpec && <span className="tag tag-diff-upgrade">当前专精推荐</span>}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {s.bonuses.map((b) => (
                          <div key={b.count} className="p1-bonus-row">
                            <b>({b.count})</b>
                            <span>{b.text_cn}</span>
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <ItemPreviewModal
        item={preview?.item || null}
        contextNote={preview?.note}
        onClose={() => setPreview(null)}
      />
    </div>
  );
};
