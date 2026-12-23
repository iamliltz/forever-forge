import React, { useState } from 'react';
import { ItemRecord } from '../types';
import { handleIconError, qualityClass, resolveIconUrl } from '../utils';

interface ItemTooltipCardProps {
  item: ItemRecord;
  defaultExpandSet?: boolean;
}

export const ItemTooltipCard: React.FC<ItemTooltipCardProps> = ({
  item,
  defaultExpandSet = false,
}) => {
  const [setExpanded, setSetExpanded] = useState(defaultExpandSet);
  const qCls = qualityClass(item.quality);

  return (
    <div className="tt-card" data-item-id={item.id}>
      <div className="tt-head">
        <div className={`tt-icon-wrap ${qCls}`}>
          <img
            className="tt-icon"
            src={resolveIconUrl(item.icon)}
            alt=""
            width={44}
            height={44}
            loading="lazy"
            decoding="async"
            onError={handleIconError}
          />
        </div>
        <div className="tt-title-block">
          <div className={`tt-name ${qCls}`}>{item.name_cn}</div>
          <div className="tt-en">{item.name_en}</div>
          {item.ilvl > 0 && <div className="tt-ilvl">物品等级 {item.ilvl}</div>}
        </div>
      </div>

      {item.bind_cn && <div className="tt-white">{item.bind_cn}</div>}
      {item.unique_text && <div className="tt-white">{item.unique_text}</div>}

      {(item.slot_left || item.type_right) && (
        <div className="tt-lr">
          <span>{item.slot_left}</span>
          <span>{item.type_right}</span>
        </div>
      )}

      {(item.weapon_dmg || item.weapon_speed) && (
        <div className="tt-lr">
          <span>{item.weapon_dmg}</span>
          <span>{item.weapon_speed}</span>
        </div>
      )}
      {item.weapon_dps && <div className="tt-white">{item.weapon_dps}</div>}
      {item.armor_text && <div className="tt-white">{item.armor_text}</div>}
      {item.block_text && <div className="tt-white">{item.block_text}</div>}

      {item.white_stats.map((st, idx) => (
        <div key={idx} className="tt-white">
          {st}
        </div>
      ))}

      {item.durability && <div className="tt-white">{item.durability}</div>}
      {item.classes_text && <div className="tt-white">{item.classes_text}</div>}
      {item.req_level > 0 && (
        <div className="tt-white">需要等级 {item.req_level}</div>
      )}
      {item.req_level === 0 && item.req_level_category === 'profession_boe' && (
        <div className="tt-white">需要工程学（270）</div>
      )}
      {item.extra_reqs &&
        item.extra_reqs.map((req, idx) => (
          <div key={idx} className="tt-white">
            {req}
          </div>
        ))}

      {item.green_effects.map((eff, idx) => (
        <div key={idx} className="tt-green">
          {eff}
        </div>
      ))}

      {item.flavor_text && (
        <div className="tt-flavor">“{item.flavor_text}”</div>
      )}

      {item.set_name && (
        <div className="tt-set-block">
          <div className="tt-set-head">
            <span>
              {item.set_name} ({item.set_pieces.length || 8}件套)
            </span>
            {item.set_pieces.length > 0 && (
              <button
                type="button"
                className="tt-set-toggle"
                onClick={() => setSetExpanded((v) => !v)}
              >
                {setExpanded ? '收起部件' : `查看部件 (${item.set_pieces.length})`}
              </button>
            )}
          </div>
          {setExpanded && item.set_pieces.length > 0 && (
            <div className="tt-set-pieces">
              {item.set_pieces.map((p) => (
                <span key={p.id}>{p.name}</span>
              ))}
            </div>
          )}
          {item.set_bonuses.length > 0 && (
            <div className="tt-set-bonuses">
              {item.set_bonuses.map((b, i) => (
                <div key={i}>
                  ({b.count}) 组合：{b.text}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
