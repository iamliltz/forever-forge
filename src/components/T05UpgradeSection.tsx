import React, { useState } from 'react';
import { ClassInfo, Faction, ItemRecord } from '../types';
import { handleIconError, obtainedKey, qualityClass, resolveIconUrl } from '../utils';
import { ItemTooltipCard } from './ItemTooltipCard';

interface T05UpgradeSectionProps {
  classInfo: ClassInfo;
  activeT05VersionEn: string;
  faction: Faction;
  itemsDb: Record<string, ItemRecord>;
  obtainedSet: Set<string>;
  onToggleObtained: (slot: string, itemId: number) => void;
}

export const T05UpgradeSection: React.FC<T05UpgradeSectionProps> = ({
  classInfo,
  activeT05VersionEn,
  faction,
  itemsDb,
  obtainedSet,
  onToggleObtained,
}) => {
  const overview = classInfo.t05_overview;
  const defaultVer =
    overview.variants.find((v) => v.version_en === activeT05VersionEn)?.version_en ||
    overview.variants[0]?.version_en ||
    '';
  const [selectedVer, setSelectedVer] = useState<string>(defaultVer);
  const [previewItem, setPreviewItem] = useState<ItemRecord | null>(null);

  const activeVariant =
    overview.variants.find((v) => v.version_en === selectedVer) ||
    overview.variants.find((v) => v.version_en === defaultVer) ||
    overview.variants[0];

  const boeCount = activeVariant
    ? activeVariant.pieces.filter((p) => itemsDb[String(p.t0_id)]?.is_boe).length
    : 0;
  const bopCount = activeVariant ? activeVariant.pieces.length - boeCount : 0;

  return (
    <div className="panel">
      <div className="panel-title">
        <span className="panel-title-bar">
          {classInfo.name_cn} · T0（{overview.t0_set_cn}）→ T0.5（{overview.t05_set_cn}）升级与原始蓝装出处全景
        </span>
        <span className="tag tag-t05">
          {overview.variants.length} 个专精版本
        </span>
      </div>

      <div className="banner banner-info" style={{ marginTop: 0 }}>
        <div>
          <b>任务链费用与商人：</b>{overview.quest_chain_note}{' '}
          <b>{faction === 'horde' ? '部落商人：奥格瑞玛 · 莫克瓦尔' : '联盟商人：铁炉堡 · 德莉亚娜'}</b>。
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <span className="tag" style={{ background: 'var(--tag-av-bg)', color: '#ffb978' }}>
            可拍卖行购入 T0：{boeCount} 件
          </span>
          <span className="tag" style={{ background: 'var(--tag-pix-bg)', color: '#7cb9ff' }}>
            必刷副本拾绑 T0：{bopCount} 件
          </span>
        </div>
      </div>

      {overview.variants.length > 1 && (
        <div className="chip-row" style={{ marginBottom: 14 }}>
          {overview.variants.map((v) => (
            <button
              key={v.version_en}
              type="button"
              className={`filter-chip ${activeVariant?.version_en === v.version_en ? 'active' : ''}`}
              onClick={() => setSelectedVer(v.version_en)}
            >
              {v.version_cn}专精版
            </button>
          ))}
        </div>
      )}

      {activeVariant && (
        <div className="t05-grid">
          {activeVariant.pieces.map((p) => {
            const t0 = itemsDb[String(p.t0_id)];
            const t05 = itemsDb[String(p.t05_id)];
            if (!t0 || !t05) return null;
            const origin = t05.t0_origin;
            const doneT05 = obtainedSet.has(obtainedKey(p.slot, p.t05_id));
            const doneT0 = obtainedSet.has(obtainedKey(`t0_${p.slot}`, p.t0_id));

            return (
              <div key={`${p.slot}-${p.t05_id}`} className="t05-pair-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{p.slot_cn}</span>
                    {origin && (
                      <span className="tag tag-t05">{origin.t05_stage_cn}</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className={`choice-check-btn ${doneT0 ? 'is-checked' : ''}`}
                      style={{ fontSize: 11, padding: '2px 8px 2px 5px' }}
                      onClick={() => onToggleObtained(`t0_${p.slot}`, p.t0_id)}
                    >
                      <span className="check-box" style={{ width: 13, height: 13 }}>
                        {doneT0 ? '✓' : ''}
                      </span>
                      <span>T0</span>
                    </button>
                    <button
                      type="button"
                      className={`choice-check-btn ${doneT05 ? 'is-checked' : ''}`}
                      style={{ fontSize: 11, padding: '2px 8px 2px 5px' }}
                      onClick={() => onToggleObtained(p.slot, p.t05_id)}
                    >
                      <span className="check-box" style={{ width: 13, height: 13 }}>
                        {doneT05 ? '✓' : ''}
                      </span>
                      <span>T0.5</span>
                    </button>
                  </div>
                </div>

                <div className="t05-pair-flow">
                  <div
                    className="t05-node"
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewItem(t0)}
                    onKeyDown={(e) => e.key === 'Enter' && setPreviewItem(t0)}
                  >
                    <img
                      src={resolveIconUrl(t0.icon)}
                      alt=""
                      width={38}
                      height={38}
                      loading="lazy"
                      decoding="async"
                      onError={handleIconError}
                      style={{ border: '1.5px solid rgba(44,150,255,0.75)' }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className={`tt-name ${qualityClass(t0.quality)}`} style={{ fontSize: 12.5 }}>
                        {t0.name_cn}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t0.name_en}
                      </div>
                      <div style={{ fontSize: 10.5, marginTop: 2, color: t0.is_boe ? '#ffb978' : '#9cd0ff', fontWeight: 600 }}>
                        {t0.is_boe ? '装绑 · 可拍卖行购买' : '拾绑 · 副本掉落'}
                      </div>
                    </div>
                  </div>

                  <div className="t05-arrow" aria-hidden="true">
                    →
                  </div>

                  <div
                    className="t05-node"
                    role="button"
                    tabIndex={0}
                    onClick={() => setPreviewItem(t05)}
                    onKeyDown={(e) => e.key === 'Enter' && setPreviewItem(t05)}
                  >
                    <img
                      src={resolveIconUrl(t05.icon)}
                      alt=""
                      width={38}
                      height={38}
                      loading="lazy"
                      decoding="async"
                      onError={handleIconError}
                      style={{
                        border:
                          t05.quality >= 4
                            ? '1.5px solid rgba(185,102,255,0.85)'
                            : '1.5px solid rgba(44,150,255,0.8)',
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className={`tt-name ${qualityClass(t05.quality)}`} style={{ fontSize: 12.5 }}>
                        {t05.name_cn}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t05.name_en}
                      </div>
                      <div style={{ fontSize: 10.5, marginTop: 2, color: 'var(--accent-brass-bright)' }}>
                        点击查看完整属性
                      </div>
                    </div>
                  </div>
                </div>

                {origin && (
                  <div style={{ fontSize: 12, color: 'var(--ink-secondary)', background: 'var(--bg-inset)', padding: '7px 10px', borderRadius: 6, lineHeight: 1.45 }}>
                    <div>
                      <b style={{ color: '#7cc0ff' }}>原始蓝装 T0 出处：</b>
                      {origin.drop_text_cn}
                    </div>
                    <div style={{ color: 'var(--ink-muted)', marginTop: 2, fontSize: 11.5 }}>
                      <b>任务材料提示：</b>{origin.t05_cost_cn}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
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
