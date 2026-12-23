import React, { useEffect, useMemo, useState } from 'react';
import { BisCatalog, Faction, ItemRecord, SpecData, SpecFactionData } from '../types';
import { handleIconError, obtainedKey, qualityClass, resolveIconUrl } from '../utils';

interface PurchasePlannerSectionProps {
  catalog: BisCatalog;
  spec: SpecData;
  facData: SpecFactionData;
  secondarySpecId: string;
  faction: Faction;
  itemsDb: Record<string, ItemRecord>;
  obtainedSet: Set<string>;
  onToggleObtained: (slot: string, itemId: number) => void;
}

export const PurchasePlannerSection: React.FC<PurchasePlannerSectionProps> = ({
  catalog,
  spec,
  facData,
  secondarySpecId,
  faction,
  itemsDb,
  obtainedSet,
  onToggleObtained,
}) => {
  const [mergeDual, setMergeDual] = useState(Boolean(secondarySpecId));
  useEffect(() => {
    if (secondarySpecId) setMergeDual(true);
  }, [secondarySpecId]);
  const dualSpec = secondarySpecId ? catalog.specs[secondarySpecId] : undefined;
  const dualFac = dualSpec ? dualSpec.factions[faction] : undefined;

  const realRows = useMemo(() => {
    const map = new Map<
      number,
      {
        item_id: number;
        name_cn: string;
        name_en: string;
        slot: string;
        slot_cn: string;
        cost_reals: number;
        is_main: boolean;
        is_trinket: boolean;
        uses: string[];
        reason: string;
      }
    >();

    for (const r of facData.real_priority) {
      map.set(r.item_id, {
        item_id: r.item_id,
        name_cn: r.name_cn,
        name_en: r.name_en,
        slot: r.slot,
        slot_cn: r.slot_cn,
        cost_reals: r.cost_reals,
        is_main: r.is_main,
        is_trinket: r.is_trinket,
        uses: [spec.spec_cn.replace(spec.class_cn, '').trim() || spec.spec_cn],
        reason: r.reason,
      });
    }

    if (mergeDual && dualSpec && dualFac) {
      const dualName = dualSpec.spec_cn.replace(dualSpec.class_cn, '').trim() || dualSpec.spec_cn;
      for (const r of dualFac.real_priority) {
        const existing = map.get(r.item_id);
        if (existing) {
          if (!existing.uses.includes(dualName)) existing.uses.push(dualName);
          existing.is_main = existing.is_main || r.is_main;
        } else {
          map.set(r.item_id, {
            item_id: r.item_id,
            name_cn: r.name_cn,
            name_en: r.name_en,
            slot: r.slot,
            slot_cn: r.slot_cn,
            cost_reals: r.cost_reals,
            is_main: r.is_main,
            is_trinket: r.is_trinket,
            uses: [dualName],
            reason: r.reason,
          });
        }
      }
    }

    const list = Array.from(map.values()).sort((a, b) => {
      const score = (x: typeof a) =>
        (x.uses.length > 1 ? -6 : 0) +
        (x.is_main ? 0 : 12) +
        (x.is_trinket ? 3 : 0) +
        (x.cost_reals <= 50 ? -4 : 0);
      return score(a) - score(b) || a.cost_reals - b.cost_reals;
    });

    let cum = 0;
    return list.map((r, i) => {
      if (r.is_main) cum += r.cost_reals;
      return { ...r, order: i + 1, cumulative_main: cum };
    });
  }, [facData.real_priority, mergeDual, dualSpec, dualFac, spec]);

  const totalMainReals = realRows.filter((r) => r.is_main).reduce((s, r) => s + r.cost_reals, 0);
  const ownedReals = realRows
    .filter((r) => r.is_main && obtainedSet.has(obtainedKey(r.slot, r.item_id)))
    .reduce((s, r) => s + r.cost_reals, 0);
  const remainReals = Math.max(0, totalMainReals - ownedReals);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="panel">
        <div className="panel-title">
          <span className="panel-title-bar">藏宝海湾牌子兑换顺序（皮克斯·希吉克斯 · 28.4, 75.8）</span>
          {dualSpec && (
            <div className="seg-group">
              <button
                type="button"
                className={`seg-btn ${!mergeDual ? 'active' : ''}`}
                onClick={() => setMergeDual(false)}
              >
                仅当前专精
              </button>
              <button
                type="button"
                className={`seg-btn ${mergeDual ? 'active' : ''}`}
                onClick={() => setMergeDual(true)}
              >
                双专精合并规划
              </button>
            </div>
          )}
        </div>

        <div className="hero-quick-stats" style={{ marginBottom: 12 }}>
          <div className="mini-stat-box">
            <div className="mini-stat-label">主选共需牌子</div>
            <div className="mini-stat-val gold">{totalMainReals}</div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">已拿省下</div>
            <div className="mini-stat-val ok">{ownedReals}</div>
          </div>
          <div className="mini-stat-box">
            <div className="mini-stat-label">剩余需刷牌子</div>
            <div className="mini-stat-val">{remainReals}</div>
          </div>
        </div>

        <div className="banner banner-warn" style={{ marginTop: 0, marginBottom: 14 }}>
          <span>
            55 级以上副本首领 100% 掉落 1 个（每日每首领一次，首次下本前先接任务 <b>「亮出你的钱！」</b>）。
            持有上限：正式服说明 250 / 测试期 165（以游戏内为准）。<b>四个牌子饰品唯一限带 1 个。</b>
          </span>
        </div>

        {realRows.length === 0 ? (
          <div style={{ color: 'var(--ink-muted)', padding: '14px 0' }}>
            当前专精主备选均不依赖藏宝海湾牌子兑换。
          </div>
        ) : (
          <div className="compact-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>顺序</th>
                  <th>装备</th>
                  <th>牌子价格</th>
                  <th>用途</th>
                  <th>推荐理由</th>
                  <th>主选累计</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {realRows.map((r) => {
                  const item = itemsDb[String(r.item_id)];
                  const done = obtainedSet.has(obtainedKey(r.slot, r.item_id));
                  return (
                    <tr key={r.item_id} className={done ? 'row-done' : ''}>
                      <td className="mono">{r.order}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {item && (
                            <img
                              src={resolveIconUrl(item.icon)}
                              alt=""
                              width={26}
                              height={26}
                              loading="lazy"
                              decoding="async"
                              onError={handleIconError}
                              style={{ width: 26, height: 26, borderRadius: 4 }}
                            />
                          )}
                          <div>
                            <div className={`tt-name ${item ? qualityClass(item.quality) : 'q3'}`} style={{ fontSize: 13 }}>
                              {r.name_cn}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                              {r.slot_cn} · {r.name_en}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="mono cost-highlight">{r.cost_reals} 牌子</td>
                      <td>
                        {r.uses.length > 1 ? (
                          <span className="tag tag-dual">{r.uses.join(' + ')}</span>
                        ) : (
                          <span className={r.is_main ? 'tag tag-t05' : 'tag tag-vendor'}>
                            {r.uses[0]}{r.is_main ? '' : '（过渡）'}
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: 12 }}>{r.reason}</td>
                      <td className="mono" style={{ color: 'var(--ink-secondary)' }}>
                        {r.is_main ? r.cumulative_main : '—'}
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`choice-check-btn ${done ? 'is-checked' : ''}`}
                          onClick={() => onToggleObtained(r.slot, r.item_id)}
                        >
                          <span className="check-box">{done ? '✓' : ''}</span>
                          <span>{done ? '已换' : '标记'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="two-col-grid">
        <div className="panel">
          <div className="panel-title">
            <span className="panel-title-bar">奥特兰克山谷声望奖励顺序</span>
            <span className={`tag ${faction === 'horde' ? 'tag-boe' : 'tag-pix'}`}>
              {faction === 'horde' ? '部落 · 霜狼氏族' : '联盟 · 雷矛卫队'}
            </span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginBottom: 10 }}>
            <b>声望商人：</b>{facData.av_vendor}（标价未计声望折扣）
          </div>
          {facData.av_priority.length === 0 ? (
            <div style={{ color: 'var(--ink-muted)', fontSize: 13 }}>
              当前专精主备选暂无必须购买的奥山声望装备。
            </div>
          ) : (
            <div className="compact-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>装备</th>
                    <th>所需声望</th>
                    <th>标价</th>
                    <th>说明</th>
                  </tr>
                </thead>
                <tbody>
                  {facData.av_priority.map((av) => {
                    const item = itemsDb[String(av.item_id)];
                    return (
                      <tr key={av.item_id}>
                        <td>
                          <div className={`tt-name ${item ? qualityClass(item.quality) : 'q4'}`} style={{ fontSize: 13 }}>
                            {av.name_cn}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                            {av.slot_cn} · {av.name_en}
                          </div>
                        </td>
                        <td><span className="tag tag-av">{av.rep}</span></td>
                        <td className="mono cost-highlight">{av.price_text}</td>
                        <td style={{ fontSize: 12 }}>{av.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-title">
            <span className="panel-title-bar">其他固定金币花费参考</span>
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--ink-secondary)', lineHeight: 1.85, fontSize: 13 }}>
            <li>
              <b style={{ color: 'var(--ink-primary)' }}>T0.5 任务链固定花费：</b>约 <span className="mono cost-highlight">220 金</span>（材料如精密奥金转换器、黑铁锭、强效魔精、希利苏斯毒液/血液样本等另算）。
            </li>
            <li>
              <b style={{ color: 'var(--ink-primary)' }}>同部位其他专精版 T0.5：</b>解锁对应部位后可在 <b>{facData.t05_vendor}</b> 购买，单件约 <span className="mono cost-highlight">5–25 金</span>（以游戏内实际报价为准）。
            </li>
            <li>
              <b style={{ color: 'var(--ink-primary)' }}>T0 装绑前置蓝装（护腕/腰带/手套）：</b>推荐直接拍卖行购买，跳过刷本（具体见「装绑与拍卖参考」页）。
            </li>
            <li>
              <b style={{ color: 'var(--ink-primary)' }}>附魔与消耗品：</b>建议优先给主手武器、头部、腿部与胸部附魔；12 月 23 日热修后龙息辣椒、暗影/冰霜之油不再享受法伤加成。
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
