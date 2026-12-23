export type Faction = 'horde' | 'alliance';
export type Ruleset = 'pvp' | 'pve';
export type Region = 'cn' | 'us' | 'eu';
export type MarketKey = 'cn_pvp_horde' | 'cn_pvp_alliance' | 'cn_pve_horde' | 'cn_pve_alliance';
export type AppTab = 'gear' | 'stats' | 't05' | 'planner' | 'boe';

export interface T0Origin {
  t0_id: number;
  t0_name_cn: string;
  t0_name_en: string;
  t0_icon: string;
  t0_is_boe: boolean;
  t0_bind_cn: string;
  dungeon_cn: string;
  boss_cn: string;
  drop_chance: string;
  drop_text_cn: string;
  t05_stage: number;
  t05_stage_cn: string;
  t05_cost_cn: string;
  t05_spec_version: string;
  t05_spec_version_cn: string;
  vendor_horde: string;
  vendor_alliance: string;
}

export interface ParsedStats {
  melee_hit: number;
  spell_hit: number;
  all_hit: number;
  crit: number;
  spell_crit: number;
  expertise: number;
  defense: number;
  spell_power: number;
  healing_power: number;
  ap: number;
  haste: number;
  str: number;
  agi: number;
  sta: number;
  int: number;
  spi: number;
}

export interface ItemRecord {
  id: number;
  name_cn: string;
  name_en: string;
  quality: number;
  icon: string;
  ilvl: number;
  bind_cn: string;
  is_boe: boolean;
  unique_text: string;
  slot_left: string;
  type_right: string;
  weapon_dmg: string;
  weapon_speed: string;
  weapon_dps: string;
  armor_text: string;
  white_stats: string[];
  durability: string;
  classes_text: string;
  req_level: number;
  green_effects: string[];
  set_name: string;
  set_pieces: { id: number; name: string }[];
  set_bonuses: { count: number; text: string }[];
  flavor_text: string;
  dropped_by_cn: string;
  drop_chance: string;
  parsed_stats: ParsedStats;
  is_t05?: boolean;
  t05_class?: string;
  t0_origin?: T0Origin;
}

export interface GearChoice {
  rank: 'main' | 'alt1' | 'alt2' | string;
  item_id: number;
  source_type: 'pix' | 'dungeon' | 'quest' | 'av' | 't05' | 'craft' | 'vendor' | 'boe' | string;
  source_tag_cn: string;
  source_text_cn: string;
  cost_text_cn: string;
  cost_reals: number;
  cost_copper: number;
  note: string;
}

export interface SlotRow {
  slot: string;
  slot_cn: string;
  enchant: string;
  choices: GearChoice[];
}

export interface HitBreakdownRow {
  slot: string;
  slot_cn: string;
  item_id: number;
  name_cn: string;
  value: number;
  stat: string;
}

export interface CapAudit {
  hit_kind: 'melee_hit' | 'spell_hit' | 'none';
  hit_label: string;
  cap_target: number;
  hit_cap_text_en: string;
  total_gear_hit: number;
  total_gear_expertise: number;
  total_gear_defense: number;
  breakdown: HitBreakdownRow[];
  alt_hit_helpers: {
    slot: string;
    slot_cn: string;
    rank: string;
    item_id: number;
    name_cn: string;
    value: number;
  }[];
}

export interface RealPriorityItem {
  order: number;
  item_id: number;
  name_cn: string;
  name_en: string;
  slot: string;
  slot_cn: string;
  cost_reals: number;
  rank: string;
  is_main: boolean;
  is_trinket: boolean;
  reason: string;
  cumulative_main: number;
}

export interface AvPriorityItem {
  item_id: number;
  name_cn: string;
  name_en: string;
  slot_cn: string;
  rep: string;
  price_text: string;
  price_copper: number;
  rank: string;
  is_main: boolean;
  note: string;
}

export interface BoePriceSnapshot {
  market: MarketKey;
  min_buyout_copper: number;
  median_copper: number;
  units: number;
  scanned_at_utc8: string;
  source: string;
  source_url?: string;
  is_user_report?: boolean;
}

export interface BoeEntry {
  item_id: number;
  slot: string;
  slot_cn: string;
  reason: string;
  source_text_cn: string;
  prices: Partial<Record<MarketKey, BoePriceSnapshot>>;
}

export interface SpecFactionData {
  av_vendor: string;
  t05_vendor: string;
  slots: SlotRow[];
  cap_audit: CapAudit;
  real_priority: RealPriorityItem[];
  av_priority: AvPriorityItem[];
  boe_list: BoeEntry[];
}

export interface StatWeightEntry {
  stat: string;
  stat_cn: string;
  stat_key: string;
  value: number;
  unit: string;
  unit_cn: string;
  cap_note: string;
}

export interface SpecData {
  id: string;
  class_id: string;
  class_cn: string;
  spec_cn: string;
  role: 'dps' | 'tank' | 'healer';
  role_cn: string;
  t05_spec_version: string;
  t05_spec_version_cn: string;
  stat_priority: {
    priority_text: string;
    hit_cap_text: string;
    talent_build: string;
    basis: string;
    reference_stat: string;
    source: string;
    source_url: string;
    source_updated: string;
    retrieved: string;
    weights: StatWeightEntry[];
    wowhead_note: string;
    mythicsim_note: string;
  };
  factions: Record<Faction, SpecFactionData>;
  unverified: string[];
  sources: { name: string; url: string; date: string }[];
}

export interface ClassT05Variant {
  version_en: string;
  version_cn: string;
  pieces: {
    slot: string;
    slot_cn: string;
    t05_id: number;
    t0_id: number;
  }[];
}

export interface ClassInfo {
  id: string;
  name_cn: string;
  short: string;
  color: string;
  armor: string;
  alliance_races: string[];
  horde_races: string[];
  t05_versions_desc: string;
  spec_ids: string[];
  t05_overview: {
    t0_set_cn: string;
    t0_set_en: string;
    t05_set_cn: string;
    t05_set_en: string;
    variants: ClassT05Variant[];
    quest_chain_note: string;
  };
}

export interface BisCatalog {
  generated_at: string;
  game_title: string;
  default_state: {
    class_id: string;
    spec_id: string;
    faction: Faction;
    ruleset: Ruleset;
    region: Region;
  };
  classes: ClassInfo[];
  specs: Record<string, SpecData>;
  pix_vendor_note: string;
  baseline_boe_prices: Record<string, BoePriceSnapshot>;
}

export interface UserPriceReportDoc {
  docId: string;
  ownerId: string;
  itemId: number;
  itemNameCn: string;
  market: MarketKey;
  minBuyoutCopper: number;
  medianCopper: number;
  units: number;
  scannedAtText: string;
  isPublic: boolean;
  updatedAtMs: number;
}
