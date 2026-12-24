import {
  BisCatalog,
  Faction,
  ModuleId,
  P1RaidsSubTab,
  P1Tab,
  PreRaidTab,
  Ruleset,
} from '../types';

export interface ModuleTabConfig {
  id: string;
  label: string;
  mobLabel: string;
  icon: string;
}

export interface AppModuleConfig {
  id: ModuleId;
  labelCn: string;
  shortLabelCn: string;
  icon: string;
  badgeCn?: string;
  subtitleCn: string;
  defaultTab: string;
  tabs: ModuleTabConfig[];
}

export const MODULE_ORDER: ModuleId[] = ['preraid', 'p1'];

export const MODULE_REGISTRY: Record<ModuleId, AppModuleConfig> = {
  preraid: {
    id: 'preraid',
    labelCn: '团本前',
    shortLabelCn: '团本前',
    icon: '🛡️',
    subtitleCn: '魔兽世界：无限（WoW: Forever）60级团本前毕业配装 · 含 60 前路线、T0.5 蓝装出处与双专精规划',
    defaultTab: 'gear',
    tabs: [
      { id: 'gear', label: '配装主表', mobLabel: '配装', icon: '⚔️' },
      { id: 'routes', label: '60 前副本路线', mobLabel: '路线', icon: '🗺️' },
      { id: 't05', label: 'T0 → T0.5 全景', mobLabel: 'T0.5', icon: '🛡️' },
      { id: 'stats', label: '属性与命中核算', mobLabel: '命中', icon: '📊' },
      { id: 'planner', label: '牌子与奥山花费', mobLabel: '牌子', icon: '🪙' },
      { id: 'boe', label: '装绑与拍卖参考', mobLabel: '拍卖', icon: '⚖️' },
    ],
  },
  p1: {
    id: 'p1',
    labelCn: 'P1 团本',
    shortLabelCn: 'P1 团本',
    icon: '🔥',
    badgeCn: '新',
    subtitleCn: '魔兽世界：无限（WoW: Forever）P1 团本毕业指南 · 深穴(10) / 海加尔峰(20) / 奥妮克希亚(40)',
    defaultTab: 'gear',
    tabs: [
      { id: 'gear', label: 'P1 配装主表', mobLabel: '配装', icon: '⚔️' },
      { id: 'diff', label: '团本前 → P1 对比', mobLabel: '对比', icon: '🔄' },
      { id: 'raids', label: '团本总览与开门', mobLabel: '团本', icon: '🏰' },
      { id: 'loot', label: '首领掉落速查', mobLabel: '掉落', icon: '💎' },
      { id: 't1', label: 'T1 套装与代币', mobLabel: 'T1', icon: '🛡️' },
      { id: 'consumables', label: 'P1 消耗品清单', mobLabel: '消耗品', icon: '🧪' },
    ],
  },
};

const PRERAID_TAB_IDS = new Set<string>(MODULE_REGISTRY.preraid.tabs.map((t) => t.id));
const P1_TAB_IDS = new Set<string>(MODULE_REGISTRY.p1.tabs.map((t) => t.id));
const P1_UNIQUE_TAB_IDS = new Set<string>(['diff', 'raids', 'loot', 't1', 'consumables']);
const P1_RAIDS_SUBTABS = new Set<string>(['overview', 'onyxia', 'watchers', 'weapons']);

export interface ParsedRouteState {
  classId: string;
  specId: string;
  secondarySpecId: string;
  faction: Faction;
  ruleset: Ruleset;
  moduleId: ModuleId;
  isNewsView: boolean;
  tabByModule: Record<ModuleId, string>;
  raidsSubTab: P1RaidsSubTab;
}

export function readRouteFromSearch(search: string, catalog: BisCatalog): ParsedRouteState {
  const params = new URLSearchParams(search);
  const def = catalog.default_state;

  const clsParam = params.get('class');
  const validClass = catalog.classes.find((c) => c.id === clsParam)
    ? (clsParam as string)
    : def.class_id;
  const clsInfo = catalog.classes.find((c) => c.id === validClass)!;

  const specParam = params.get('spec');
  const validSpec =
    specParam && clsInfo.spec_ids.includes(specParam)
      ? specParam
      : clsInfo.spec_ids.includes(def.spec_id)
        ? def.spec_id
        : clsInfo.spec_ids[0];

  const dualParam = params.get('dual');
  const validDual =
    dualParam && clsInfo.spec_ids.includes(dualParam) && dualParam !== validSpec
      ? dualParam
      : '';

  const facParam = params.get('faction');
  const validFac: Faction = facParam === 'alliance' ? 'alliance' : 'horde';

  const rsParam = params.get('ruleset');
  const validRs: Ruleset = rsParam === 'pve' ? 'pve' : 'pvp';

  const rawModule = params.get('module');
  const rawTab = (params.get('tab') || '').trim();
  const normalizedTab = rawTab.startsWith('p1-') ? rawTab.slice(3) : rawTab;

  let moduleId: ModuleId = rawModule === 'p1' ? 'p1' : 'preraid';
  let isNewsView = false;
  const tabByModule: Record<ModuleId, string> = {
    preraid: MODULE_REGISTRY.preraid.defaultTab,
    p1: MODULE_REGISTRY.p1.defaultTab,
  };

  if (rawTab === 'news') {
    isNewsView = true;
  } else if (rawModule === 'p1') {
    moduleId = 'p1';
    if (P1_TAB_IDS.has(normalizedTab)) {
      tabByModule.p1 = normalizedTab as P1Tab;
    }
  } else if (rawModule === 'preraid') {
    moduleId = 'preraid';
    if (PRERAID_TAB_IDS.has(rawTab)) {
      tabByModule.preraid = rawTab as PreRaidTab;
    }
  } else {
    // Legacy URLs without ?module= parameter
    if (rawTab.startsWith('p1-') || P1_UNIQUE_TAB_IDS.has(normalizedTab)) {
      moduleId = 'p1';
      tabByModule.p1 = P1_TAB_IDS.has(normalizedTab)
        ? (normalizedTab as P1Tab)
        : MODULE_REGISTRY.p1.defaultTab;
    } else if (PRERAID_TAB_IDS.has(rawTab)) {
      moduleId = 'preraid';
      tabByModule.preraid = rawTab as PreRaidTab;
    } else {
      moduleId = 'preraid';
    }
  }

  const rawSub = params.get('sub') || '';
  const raidsSubTab: P1RaidsSubTab = P1_RAIDS_SUBTABS.has(rawSub)
    ? (rawSub as P1RaidsSubTab)
    : 'overview';

  return {
    classId: validClass,
    specId: validSpec,
    secondarySpecId: validDual,
    faction: validFac,
    ruleset: validRs,
    moduleId,
    isNewsView,
    tabByModule,
    raidsSubTab,
  };
}

export function buildSearchParams(state: ParsedRouteState): URLSearchParams {
  const params = new URLSearchParams();
  params.set('class', state.classId);
  params.set('spec', state.specId);
  if (state.secondarySpecId) params.set('dual', state.secondarySpecId);
  params.set('faction', state.faction);
  params.set('ruleset', state.ruleset);
  if (state.moduleId !== 'preraid') {
    params.set('module', state.moduleId);
  }
  if (state.isNewsView) {
    params.set('tab', 'news');
  } else {
    const activeTab = state.tabByModule[state.moduleId] || MODULE_REGISTRY[state.moduleId].defaultTab;
    params.set('tab', activeTab);
    if (state.moduleId === 'p1' && activeTab === 'raids' && state.raidsSubTab !== 'overview') {
      params.set('sub', state.raidsSubTab);
    }
  }
  return params;
}
