import React from 'react';
import { ItemRecord, SlotRow } from '../types';
import { handleIconError, obtainedKey, qualityClass, resolveIconUrl, slotShortTag } from '../utils';

interface PaperDollStripProps {
  slots: SlotRow[];
  itemsDb: Record<string, ItemRecord>;
  obtainedSet: Set<string>;
  sharedDualIds: Set<number>;
  onJumpToSlot: (slotKey: string) => void;
}

export const PaperDollStrip: React.FC<PaperDollStripProps> = ({
  slots,
  itemsDb,
  obtainedSet,
  sharedDualIds,
  onJumpToSlot,
}) => {
  return (
    <div className="panel doll-strip">
      <div className="panel-title">
        <span className="panel-title-bar">主选配装速览（点击跳转部位）</span>
        <span style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 400 }}>
          角标：牌=牌子 · 本=副本 · 任=任务 · 奥=奥山 · T=T0.5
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
                    {slotShortTag(main.source_type)}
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
  );
};
