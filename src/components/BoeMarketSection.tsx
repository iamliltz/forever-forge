import React, { useState } from 'react';
import {
  BoeEntry,
  BoePriceSnapshot,
  Faction,
  ItemRecord,
  MarketKey,
  Ruleset,
  UserPriceReportDoc,
} from '../types';
import { formatCopper, formatNowUtc8, makeMarketKey, marketLabelCn } from '../utils';
import { ItemTooltipCard } from './ItemTooltipCard';

interface BoeMarketSectionProps {
  boeList: BoeEntry[];
  itemsDb: Record<string, ItemRecord>;
  baselinePrices: Record<string, BoePriceSnapshot>;
  userReports: UserPriceReportDoc[];
  faction: Faction;
  ruleset: Ruleset;
  onSubmitPriceReport: (payload: {
    itemId: number;
    itemNameCn: string;
    market: MarketKey;
    minBuyoutCopper: number;
    medianCopper: number;
    units: number;
    scannedAtText: string;
    isPublic: boolean;
  }) => Promise<void>;
}

const MARKETS: MarketKey[] = [
  'cn_pvp_horde',
  'cn_pvp_alliance',
  'cn_pve_horde',
  'cn_pve_alliance',
];

export const BoeMarketSection: React.FC<BoeMarketSectionProps> = ({
  boeList,
  itemsDb,
  baselinePrices,
  userReports,
  faction,
  ruleset,
  onSubmitPriceReport,
}) => {
  const [selectedMarket, setSelectedMarket] = useState<MarketKey>(
    makeMarketKey(ruleset, faction)
  );
  const [editingEntry, setEditingEntry] = useState<{ item: ItemRecord } | null>(null);
  const [minGold, setMinGold] = useState('');
  const [minSilver, setMinSilver] = useState('0');
  const [medGold, setMedGold] = useState('');
  const [medSilver, setMedSilver] = useState('0');
  const [units, setUnits] = useState('1');
  const [isPublic, setIsPublic] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const resolvePrice = (itemId: number): BoePriceSnapshot | null => {
    // Sort by server updatedAtMs descending so client-supplied text cannot hijack display order
    const userMatch = userReports
      .filter((r) => r.itemId === itemId && r.market === selectedMarket)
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
    if (base && base.market === selectedMarket) {
      return base;
    }
    return null;
  };

  const openEditor = (item: ItemRecord) => {
    const cur = resolvePrice(item.id);
    if (cur) {
      setMinGold(String(Math.floor(cur.min_buyout_copper / 10000)));
      setMinSilver(String(Math.floor((cur.min_buyout_copper % 10000) / 100)));
      setMedGold(String(Math.floor(cur.median_copper / 10000)));
      setMedSilver(String(Math.floor((cur.median_copper % 10000) / 100)));
      setUnits(String(cur.units));
    } else {
      setMinGold('');
      setMinSilver('0');
      setMedGold('');
      setMedSilver('0');
      setUnits('1');
    }
    setFormErr(null);
    setEditingEntry({ item });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    const minC = (Number(minGold) || 0) * 10000 + (Number(minSilver) || 0) * 100;
    const medC = (Number(medGold) || 0) * 10000 + (Number(medSilver) || 0) * 100;
    const unitNum = Math.max(0, Math.min(10000, Math.floor(Number(units) || 0)));

    if (minC < 1 || medC < 1) {
      setFormErr('请填写大于 0 的最低一口价与中位价');
      return;
    }
    if (medC < minC) {
      setFormErr('中位价不能低于最低一口价');
      return;
    }
    setSubmitting(true);
    setFormErr(null);
    try {
      await onSubmitPriceReport({
        itemId: editingEntry.item.id,
        itemNameCn: editingEntry.item.name_cn,
        market: selectedMarket,
        minBuyoutCopper: Math.floor(minC),
        medianCopper: Math.floor(medC),
        units: unitNum,
        scannedAtText: formatNowUtc8(),
        isPublic,
      });
      setEditingEntry(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setFormErr(msg && !msg.startsWith('{') ? msg : '提交失败，请确认已登录后重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-title">
        <span className="panel-title-bar">装绑与可交易制造参考（单独列表，不计入主表）</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <label htmlFor="boe-market-select" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
            拍卖市场：
          </label>
          <select
            id="boe-market-select"
            className="dual-select"
            value={selectedMarket}
            onChange={(e) => setSelectedMarket(e.target.value as MarketKey)}
          >
            {MARKETS.map((m) => (
              <option key={m} value={m}>
                {marketLabelCn(m)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p style={{ margin: '0 0 14px', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
        本列表仅展示当前专精相关的装备后绑定（BoE）武器/护甲/制造件与 T0 装绑前置件。基线价格来自 AHledger（UTC+8 扫描时间）；缺少快照或无人挂单时显示「暂无在售」，绝不显示为 0。登录后点击卡片可提交本服最新实测拍卖价。
      </p>

      {boeList.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 30, color: 'var(--ink-muted)' }}>
          当前专精暂无额外装绑推荐项。
        </div>
      ) : (
        <div className="boe-grid">
          {boeList.map((entry) => {
            const item = itemsDb[String(entry.item_id)];
            if (!item) return null;
            const snap = resolvePrice(entry.item_id);

            return (
              <article key={entry.item_id} className="choice-card">
                <div className="choice-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="tag tag-boe">装绑</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-primary)' }}>
                      {entry.slot_cn}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => openEditor(item)}
                  >
                    更新价格
                  </button>
                </div>

                <ItemTooltipCard item={item} />

                <div className="boe-price-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5 }}>
                    <span style={{ color: 'var(--ink-muted)' }}>
                      {marketLabelCn(selectedMarket)}
                    </span>
                    {snap?.is_user_report && (
                      <span className="tag tag-dual" style={{ fontSize: 10 }}>玩家更新</span>
                    )}
                    {snap && !snap.is_user_report && (
                      <span className="tag tag-vendor" style={{ fontSize: 10 }}>{snap.source}</span>
                    )}
                  </div>

                  {snap ? (
                    <>
                      <div className="mono" style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent-brass-bright)' }}>
                        最低 {formatCopper(snap.min_buyout_copper)}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                        中位 {formatCopper(snap.median_copper)} · 在售{' '}
                        <span className="mono">{snap.units}</span> 件
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        扫描时间（UTC+8）：{snap.scanned_at_utc8}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', padding: '6px 0' }}>
                      暂无在售 / 暂未收录该市场扫描快照
                    </div>
                  )}
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', lineHeight: 1.4 }}>
                  <div>{entry.reason}</div>
                  <div>{entry.source_text_cn}</div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editingEntry && (
        <div className="modal-backdrop" onClick={() => setEditingEntry(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 6px', fontSize: 16 }}>
              更新拍卖价：{editingEntry.item.name_cn}
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: 12, color: 'var(--ink-muted)' }}>
              市场：{marketLabelCn(selectedMarket)} · 如未登录将弹出 Google 登录窗口
            </p>
            <form onSubmit={handleSubmit}>
              <div className="form-row-2">
                <div className="form-field">
                  <label>最低一口价（金）</label>
                  <input
                    type="number"
                    min="0"
                    max="99999"
                    required
                    value={minGold}
                    onChange={(e) => setMinGold(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label>最低一口价（银）</label>
                  <input
                    type="number"
                    min="0"
                    max="99"
                    value={minSilver}
                    onChange={(e) => setMinSilver(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-row-2">
                <div className="form-field">
                  <label>中位价（金）</label>
                  <input
                    type="number"
                    min="0"
                    max="99999"
                    required
                    value={medGold}
                    onChange={(e) => setMedGold(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label>中位价（银）</label>
                  <input
                    type="number"
                    min="0"
                    max="99"
                    value={medSilver}
                    onChange={(e) => setMedSilver(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-field">
                <label>在售数量</label>
                <input
                  type="number"
                  min="0"
                  max="10000"
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                />
              </div>
              <div className="form-field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  id="boe-public-cb"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <label htmlFor="boe-public-cb" style={{ margin: 0 }}>
                  公开共享该快照，方便同服其他玩家参考
                </label>
              </div>
              {formErr && (
                <div className="banner banner-danger" style={{ margin: '0 0 12px' }}>
                  {formErr}
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setEditingEntry(null)}>
                  取消
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? '保存中…' : '保存价格'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
