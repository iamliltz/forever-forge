import React, { useMemo, useState } from 'react';
import {
  BisCatalog,
  BoePriceSnapshot,
  ClassInfo,
  Faction,
  ItemRecord,
  MarketKey,
  P1RaidsSubTab,
  P1Tab,
  Ruleset,
  SpecData,
  SpecFactionData,
  UserPriceReportDoc,
} from '../../types';
import { P1LoadedBundle } from '../../modules/p1Loader';
import { P1GearSection } from './P1GearSection';
import { P1UpgradeDiffSection } from './P1UpgradeDiffSection';
import { P1RaidsHubSection } from './P1RaidsHubSection';
import { P1BossLootSection } from './P1BossLootSection';
import { P1T1SetsSection } from './P1T1SetsSection';
import { P1ConsumablesSection } from './P1ConsumablesSection';

interface P1ModuleViewProps {
  bundle: P1LoadedBundle;
  catalog: BisCatalog;
  activeClass: ClassInfo;
  activeSpec: SpecData;
  dualSpec?: SpecData;
  preraidFacData: SpecFactionData;
  faction: Faction;
  ruleset: Ruleset;
  activeTab: P1Tab;
  raidsSubTab: P1RaidsSubTab;
  itemsDb: Record<string, ItemRecord>;
  baselinePrices: Record<string, BoePriceSnapshot>;
  userReports: UserPriceReportDoc[];
  obtainedSet: Set<string>;
  onSelectTab: (tab: P1Tab) => void;
  onChangeRaidsSubTab: (sub: P1RaidsSubTab) => void;
  onToggleObtained: (slot: string, itemId: number) => void;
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

export const P1ModuleView: React.FC<P1ModuleViewProps> = ({
  bundle,
  catalog,
  activeClass,
  activeSpec,
  dualSpec,
  preraidFacData,
  faction,
  ruleset,
  activeTab,
  raidsSubTab,
  itemsDb,
  baselinePrices,
  userReports,
  obtainedSet,
  onSelectTab,
  onChangeRaidsSubTab,
  onToggleObtained,
  onSubmitPriceReport,
}) => {
  const [flashedSlot, setFlashedSlot] = useState<string | null>(null);
  const [lootRaidFilter, setLootRaidFilter] = useState<string>('barrow_deeps');

  const p1Spec = bundle.p1Catalog.specs[activeSpec.id];
  const p1Fac = p1Spec?.factions[faction];
  const p1DualFac = dualSpec ? bundle.p1Catalog.specs[dualSpec.id]?.factions[faction] : undefined;

  const sharedDualIds = useMemo(() => {
    const s = new Set<number>();
    if (!p1Fac || !p1DualFac) return s;
    const dualSet = new Set<number>();
    for (const sr of p1DualFac.slots) {
      for (const ch of sr.choices) dualSet.add(ch.item_id);
    }
    for (const sr of p1Fac.slots) {
      for (const ch of sr.choices) {
        if (dualSet.has(ch.item_id)) s.add(ch.item_id);
      }
    }
    return s;
  }, [p1Fac, p1DualFac]);

  const handleJumpToSlot = (slotKey: string) => {
    onSelectTab('gear');
    window.setTimeout(() => {
      const el = document.getElementById(`p1-slot-${slotKey}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setFlashedSlot(slotKey);
        window.setTimeout(() => setFlashedSlot((c) => (c === slotKey ? null : c)), 1400);
      }
    }, 60);
  };

  if (!p1Spec || !p1Fac) {
    return (
      <div className="panel" style={{ padding: 32, textAlign: 'center', color: 'var(--ink-muted)' }}>
        未找到「{activeSpec.spec_cn}」的 P1 团本配装数据。
      </div>
    );
  }

  return (
    <>
      {activeTab === 'gear' && (
        <P1GearSection
          slots={p1Fac.slots}
          boeList={p1Fac.boe_list}
          estimateNotice={bundle.p1Catalog.estimate_notice_cn}
          itemsDb={itemsDb}
          faction={faction}
          ruleset={ruleset}
          obtainedSet={obtainedSet}
          sharedDualIds={sharedDualIds}
          dualSpecLabel={dualSpec?.spec_cn || ''}
          flashedSlot={flashedSlot}
          baselinePrices={baselinePrices}
          userReports={userReports}
          onJumpToSlot={handleJumpToSlot}
          onToggleObtained={onToggleObtained}
          onSubmitPriceReport={onSubmitPriceReport}
        />
      )}

      {activeTab === 'diff' && (
        <P1UpgradeDiffSection
          p1Slots={p1Fac.slots}
          diffSummary={p1Fac.preraid_diff_summary}
          preraidFacData={preraidFacData}
          itemsDb={itemsDb}
          obtainedSet={obtainedSet}
          onToggleObtained={onToggleObtained}
        />
      )}

      {activeTab === 'raids' && (
        <P1RaidsHubSection
          overview={bundle.p1RaidsOverview}
          itemsDb={itemsDb}
          faction={faction}
          activeSpec={activeSpec}
          subTab={raidsSubTab}
          onChangeSubTab={onChangeRaidsSubTab}
          onJumpToRaidLoot={(raidId) => {
            setLootRaidFilter(raidId);
            onSelectTab('loot');
          }}
        />
      )}

      {activeTab === 'loot' && (
        <P1BossLootSection
          overview={bundle.p1RaidsOverview}
          catalog={catalog}
          itemsDb={itemsDb}
          activeSpecId={activeSpec.id}
          activeSpecCn={activeSpec.spec_cn}
          dualSpecId={dualSpec?.id}
          dualSpecCn={dualSpec?.spec_cn}
          p1PrimarySlots={p1Fac.slots}
          preraidPrimarySlots={preraidFacData.slots}
          p1DualSlots={p1DualFac?.slots}
          obtainedSet={obtainedSet}
          selectedRaidFilter={lootRaidFilter}
          onChangeRaidFilter={setLootRaidFilter}
          onToggleObtained={onToggleObtained}
        />
      )}

      {activeTab === 't1' && (
        <P1T1SetsSection
          t1Sets={bundle.p1T1Sets}
          itemsDb={itemsDb}
          activeClass={activeClass}
          activeSpec={activeSpec}
        />
      )}

      {activeTab === 'consumables' && (
        <P1ConsumablesSection
          consumables={bundle.p1Consumables}
          itemsDb={itemsDb}
          activeSpec={activeSpec}
        />
      )}
    </>
  );
};

export default P1ModuleView;
