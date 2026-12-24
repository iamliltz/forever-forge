import React, { useState } from 'react';
import { ItemRecord, P1ConsumablesFile, SpecData } from '../../types';
import { handleIconError, qualityClass, resolveIconUrl } from '../../utils';
import { ItemPreviewModal } from '../ItemPreviewModal';

interface P1ConsumablesSectionProps {
  consumables: P1ConsumablesFile;
  itemsDb: Record<string, ItemRecord>;
  activeSpec: SpecData;
}

const INLINE_ID_RE = /[（(](\d{4,6})[）)]/g;

export const P1ConsumablesSection: React.FC<P1ConsumablesSectionProps> = ({
  consumables,
  itemsDb,
  activeSpec,
}) => {
  const [preview, setPreview] = useState<{ item: ItemRecord; note: string } | null>(null);
  const specRec = consumables.spec_recommendations[activeSpec.id];

  const renderItemPill = (itemId: number, fallback?: string, note?: string) => {
    const item = itemsDb[String(itemId)];
    if (!item) return <span>{fallback || `#${itemId}`}</span>;
    return (
      <button
        type="button"
        className="p1-inline-item-btn"
        onClick={() => setPreview({ item, note: note || `消耗品 ID：${item.id}` })}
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

  const renderRichLine = (text: string) => {
    const ids: number[] = [];
    let m: RegExpExecArray | null;
    INLINE_ID_RE.lastIndex = 0;
    while ((m = INLINE_ID_RE.exec(text)) !== null) {
      const id = Number(m[1]);
      if (itemsDb[String(id)] && !ids.includes(id)) ids.push(id);
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span>{text}</span>
        {ids.length > 0 && (
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {ids.map((id) => (
              <React.Fragment key={id}>{renderItemPill(id, undefined, text)}</React.Fragment>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p1-stack">
      {/* Hotfix & World Buff Reminders */}
      <div className="banner banner-warn" style={{ margin: 0, alignItems: 'flex-start', flexDirection: 'column', gap: 6 }}>
        <b>⚠️ 无限服消耗品与增益热修提醒</b>
        <ul className="p1-cons-list" style={{ color: '#f6d591' }}>
          {consumables.hotfix_notes_cn.map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ul>
      </div>

      {/* Active Spec Recommendations */}
      {specRec && (
        <section className="panel">
          <h3 className="panel-title">
            <span className="panel-title-bar">「{specRec.spec_cn}」P1 团本推荐消耗品清单</span>
            <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 400 }}>
              随上方职业/专精自动切换
            </span>
          </h3>

          <div className="p1-cons-grid">
            <div className="p1-cons-box">
              <h4>🧪 推荐合剂（Flasks · 仅生效 1 种）</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {specRec.flasks.map((fl) => (
                  <div key={fl.item_id} style={{ fontSize: 12.5, lineHeight: 1.5 }}>
                    <div style={{ marginBottom: 2 }}>
                      {renderItemPill(fl.item_id, fl.name_cn, fl.note_cn)}
                    </div>
                    <div style={{ color: 'var(--ink-secondary)', paddingLeft: 4 }}>{fl.note_cn}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p1-cons-box">
              <h4>✨ 推荐药剂（Elixirs · 60 分钟）</h4>
              <ul className="p1-cons-list">
                {specRec.elixirs.map((line, i) => (
                  <li key={i}>{renderRichLine(line)}</li>
                ))}
              </ul>
            </div>

            <div className="p1-cons-box">
              <h4>🍲 进食充分食物（Well Fed）</h4>
              <ul className="p1-cons-list">
                {specRec.food.map((line, i) => (
                  <li key={i}>{renderRichLine(line)}</li>
                ))}
              </ul>
            </div>

            <div className="p1-cons-box">
              <h4>⚡ 爆发 / 保命药水（Potions）</h4>
              <ul className="p1-cons-list">
                {specRec.potions.map((line, i) => (
                  <li key={i}>{renderRichLine(line)}</li>
                ))}
              </ul>
            </div>
          </div>

          {specRec.weapon.length > 0 && (
            <div className="p1-cons-box" style={{ marginTop: 12 }}>
              <h4>🗡️ 武器涂油 / 磨刀石</h4>
              <ul className="p1-cons-list">
                {specRec.weapon.map((line, i) => (
                  <li key={i}>{renderRichLine(line)}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 4 New Natural Flasks */}
      <section className="panel">
        <h3 className="panel-title">
          <span className="panel-title-bar">4 种无限服新增「自然合剂」与区域生效限制</span>
          <span className="tag tag-hidden-boss">奥妮克希亚巢穴不触发第二条效果</span>
        </h3>
        <div className="p1-flask-grid">
          {consumables.natural_flasks.map((nf) => (
            <article key={nf.item_id} className="p1-flask-card">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                {renderItemPill(nf.item_id, nf.name_cn, `${nf.base_effect_cn}；${nf.raid_bonus_cn}`)}
                <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>{nf.name_en}</span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-primary)' }}>
                <b>基础效果：</b>{nf.base_effect_cn}
              </div>
              <div style={{ fontSize: 12.5, color: '#6ee7a8' }}>
                <b>区域额外效果：</b>{nf.raid_bonus_cn}
              </div>
              <div style={{ fontSize: 12, color: '#f6d591' }}>
                <b>生效范围：</b>{nf.active_zones_cn}
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                适用人群：{nf.best_for_cn}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Stacking Rules Table */}
      <section className="panel">
        <h3 className="panel-title">
          <span className="panel-title-bar">无限服消耗品叠加与冲突规则速查</span>
        </h3>
        <div className="compact-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>类别</th>
                <th>同时上限</th>
                <th>可叠加项</th>
                <th>互斥 / 覆盖规则</th>
              </tr>
            </thead>
            <tbody>
              {consumables.stacking_rules.map((rule, idx) => (
                <tr key={idx}>
                  <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{rule.category_cn}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{rule.limit_cn}</td>
                  <td style={{ fontSize: 12 }}>{rule.stacks_with_cn}</td>
                  <td style={{ fontSize: 12, color: '#ffb8b0' }}>{rule.conflicts_cn}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
