export type Faction = 'horde' | 'alliance';
export type Ruleset = 'pvp' | 'pve';
export type Region = 'cn' | 'us' | 'eu';
export type MarketKey = 'cn_pvp_horde' | 'cn_pvp_alliance' | 'cn_pve_horde' | 'cn_pve_alliance';
export type ModuleId = 'preraid' | 'p1';
export type PreRaidTab = 'gear' | 'routes' | 't05' | 'stats' | 'planner' | 'boe';
export type P1Tab = 'gear' | 'diff' | 'raids' | 'loot' | 't1' | 'consumables';
export type P1RaidsSubTab = 'overview' | 'onyxia' | 'watchers' | 'weapons';
export type AppTab = PreRaidTab | 'news';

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
  ranged_hit?: number;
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
  block_text?: string;
  white_stats: string[];
  durability: string;
  classes_text: string;
  req_level: number;
  extra_reqs?: string[];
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
  req_level_category?: string;
  req_level_status?: string;
  req_level_note?: string;
  cn_untranslated?: boolean;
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

export type NewsCategory = 'hotfix' | 'news' | 'event';

export interface NewsItem {
  id: string;
  category: NewsCategory;
  published_at_utc8: string;
  title: string;
  summary: string;
  gear_impact: string;
  affected_item_ids: number[];
  affected_classes: string[];
  source_url: string;
  source_date: string;
  retrieved_at_utc8: string;
  pinned: boolean;
}

export interface NewsPayload {
  schema_version: string;
  updated_at_utc8: string;
  maintainer: string;
  items: NewsItem[];
  _source?: 'github_raw' | 'bundled_fallback';
  _fetched_at_utc8?: string;
}

export interface DungeonSourceRef {
  name: string;
  url: string;
  date: string;
  retrieved_at_utc8?: string;
}

export interface DungeonMeta {
  id: string;
  order: number;
  name_cn: string;
  name_en: string;
  is_forever_new: boolean;
  is_early_exception: boolean;
  recommended_level_min: number;
  recommended_level_max: number;
  min_entry_level: number | null;
  min_entry_level_status: 'verified_forever' | 'classic_fallback' | 'unverified' | string;
  zone_cn: string;
  location_cn: string;
  party_size: number;
  prerequisites: string[];
  sources: DungeonSourceRef[];
}

export interface DungeonsMetaFile {
  schema_version: string;
  generated_at_utc8: string;
  fallback_policy: string;
  dungeons: DungeonMeta[];
}

export type RouteKind = 'preraid' | 'transition' | 't0';

export interface DungeonRouteItem {
  item_id: number;
  name_cn: string;
  name_en: string;
  slot: string;
  slot_cn: string;
  route_kind: RouteKind;
  route_kind_cn: string;
  bis_rank: string;
  obtained_sync_item_id: number;
  is_dungeon_quest: boolean;
  source_text_cn: string;
  req_level: number | null;
  req_level_note?: string;
  t05_target_id: number | null;
  t05_target_name_cn?: string;
  note: string;
  sources: DungeonSourceRef[];
}

export interface DungeonRouteStop {
  dungeon_id: string;
  dungeon_cn: string;
  dungeon_en: string;
  order: number;
  recommended_level: string;
  is_forever_new: boolean;
  is_early_exception: boolean;
  items: DungeonRouteItem[];
}

export interface BoeT0Shortcut {
  t0_id: number;
  t0_name_cn: string;
  t0_name_en: string;
  slot: string;
  slot_cn: string;
  t05_target_id: number;
  t05_target_name_cn: string;
  bind_cn: string;
  drop_text_cn: string;
  note: string;
  price_text_cn: string;
}

export interface SpecFactionRoute {
  spec_id: string;
  class_id: string;
  class_cn: string;
  spec_cn: string;
  role: string;
  faction: Faction;
  stops: DungeonRouteStop[];
  boe_t0_shortcuts: BoeT0Shortcut[];
  excluded_non_dungeon_items: string[];
  unverified: string[];
}

export interface Pre60DungeonRoutesFile {
  schema_version: string;
  generated_at_utc8: string;
  coverage: Record<string, unknown>;
  route_kind_legend: Record<string, string>;
  routes: Record<string, Record<Faction, SpecFactionRoute>>;
}

/* === P1 Raids Module Types === */

export type P1Comparison = 'upgrade' | 'keep' | 'replace';

export interface P1GearChoice {
  rank: 'main' | 'alt1' | 'alt2' | 'alt3' | string;
  item_id: number;
  source_type: 'raid' | 'quest' | 'craft' | 'dungeon' | 'vendor' | 'other' | string;
  source_tag_cn: string;
  raid_id: string | null;
  boss_en: string;
  boss_cn: string;
  source_text_cn: string;
  ep: number;
  ep_diff: number;
  is_boe: boolean;
  reuse_preraid: boolean;
  note: string;
}

export interface P1SlotRow {
  slot: string;
  slot_cn: string;
  enchant: string;
  preraid_main_item_id: number | null;
  preraid_comparison: P1Comparison;
  choices: P1GearChoice[];
}

export interface P1DiffSummary {
  total_slots: number;
  upgrade_count: number;
  keep_count: number;
  replace_count: number;
  raid_drops_count: number;
}

export interface P1BoeEntry {
  item_id: number;
  slot: string;
  slot_cn: string;
  bind: string;
  reason: string;
  source_text_cn: string;
  price_text_cn: string;
}

export interface P1SpecFactionData {
  slots: P1SlotRow[];
  preraid_diff_summary: P1DiffSummary;
  boe_list: P1BoeEntry[];
}

export interface P1SourceRef {
  name: string;
  url: string;
  page_date?: string;
  date?: string;
  retrieved_at_utc8?: string;
}

export interface P1SpecData {
  id: string;
  class_id: string;
  class_cn: string;
  spec_cn: string;
  role: 'dps' | 'tank' | 'healer';
  role_cn: string;
  factions: Record<Faction, P1SpecFactionData>;
  sources: P1SourceRef[];
}

export interface P1BisCatalog {
  schema_version: string;
  phase: string;
  generated_at_utc8: string;
  estimate_notice_cn: string;
  data_sources: P1SourceRef[];
  specs: Record<string, P1SpecData>;
}

export interface P1RaidEntrance {
  zone_cn: string;
  coords: string;
  note_cn: string;
}

export interface P1BossLootEntry {
  item_id: number;
  name_cn: string;
  name_en: string;
  ilvl: number;
  quality: number;
  slot_left: string;
  type_right: string;
  bis_main_specs: string[];
  bis_alt_specs: string[];
}

export interface P1BossInfo {
  id: string;
  order: number;
  name_cn: string;
  name_en: string;
  section_cn: string;
  is_hidden: boolean;
  drops_t1_token_slot: string | null;
  key_drop_cn: string;
  loot: P1BossLootEntry[];
}

export interface P1RaidInfo {
  id: 'barrow_deeps' | 'hyjal_summit' | 'onyxias_lair' | string;
  name_cn: string;
  name_en: string;
  size: number;
  level: number;
  boss_count_cn: string;
  attunement_required: boolean;
  attunement_summary_cn: string;
  recommended_comp_cn: string;
  reputation_cn: string;
  legacy_achievement_cn: string;
  entrances: P1RaidEntrance[];
  bosses: P1BossInfo[];
  other_loot: P1BossLootEntry[];
}

export interface P1BroochInfo {
  item_id: number;
  name_cn: string;
  name_en: string;
  raid_requirement_cn: string;
  steps_cn: string[];
  materials: Array<{
    name_cn: string;
    item_id?: number;
    source_cn: string;
  }>;
}

export interface P1SignetRingTier {
  standing_cn: string;
  standing_en: string;
  cost_cn: string;
  rings: Array<{
    role_cn: string;
    item_id: number;
  }>;
}

export interface P1WatchersReputation {
  faction_cn: string;
  faction_en: string;
  quartermaster_cn: string;
  rep_tips_cn: string[];
  owl_statuette_item_id: number;
  upgrade_reagent_item_id: number;
  exalted_mount_item_id: number;
  brooch_of_the_wardens: P1BroochInfo;
  signet_rings: P1SignetRingTier[];
}

export interface P1AttunementStep {
  step: number;
  quest_cn: string;
  location_cn: string;
  detail_cn: string;
}

export interface P1OnyxiaAttunement {
  reward_item_id: number;
  reward_name_cn: string;
  rule_note_cn: string;
  horde_steps: P1AttunementStep[];
  alliance_steps: P1AttunementStep[];
}

export interface P1LegendaryWeaponChain {
  id: string;
  name_cn: string;
  name_en: string;
  item_id: number;
  quality: number;
  role_cn: string;
  raid_id: string;
  raid_cn: string;
  steps_cn: string[];
  related_item_ids: number[];
}

export interface P1RaidsOverviewFile {
  schema_version: string;
  generated_at_utc8: string;
  reset_schedule: {
    time_utc8: string;
    opened_at_utc8: string;
    note_cn: string;
  };
  world_buffs_rule: {
    disabled_in_raids: boolean;
    summary_cn: string;
  };
  raids: P1RaidInfo[];
  unassigned_p1_loot: P1BossLootEntry[];
  watchers_reputation: P1WatchersReputation;
  onyxia_attunement: P1OnyxiaAttunement;
  legendary_and_hidden_weapons: P1LegendaryWeaponChain[];
  sources: P1SourceRef[];
}

export interface P1T1TokenGroup {
  id: 'harbinger' | 'sentinel' | 'warden' | string;
  name_cn: string;
  name_en: string;
  classes: string[];
  classes_cn: string[];
}

export interface P1T1SlotToken {
  slot: string;
  slot_cn: string;
  reward_ilvl: number;
  raid_id: string;
  raid_cn: string;
  boss_cn: string;
  quest_en: string;
  quest_cn?: string;
  dungeon_cn: string;
  objective_cn: string;
  token_ids: Record<string, number>;
}

export interface P1T1ClassSet {
  set_en: string;
  set_cn: string;
  spec_ids: string[];
  bonuses: Array<{
    count: number;
    text_cn: string;
  }>;
}

export interface P1T1SetsFile {
  schema_version: string;
  generated_at_utc8: string;
  turn_in_npc: {
    name_cn: string;
    name_en: string;
    zone_cn: string;
    coords: string;
    note_cn: string;
  };
  token_groups: P1T1TokenGroup[];
  slot_tokens: P1T1SlotToken[];
  crafted_t1_route: {
    reagent_item_id: number;
    reagent_name_cn: string;
    reagent_source_cn: string;
    craftable_slots: string[];
    craftable_slots_cn: string[];
    non_craftable_slots_cn: string[];
    professions_cn: string[];
    recipe_source_cn: string;
    equip_limit_cn: string;
    essence_cost_cn: string;
  };
  class_sets: Array<{
    class_id: string;
    class_cn: string;
    token_group: string;
    sets: P1T1ClassSet[];
  }>;
  sources: P1SourceRef[];
}

export interface P1ConsumablesFile {
  schema_version: string;
  generated_at_utc8: string;
  hotfix_notes_cn: string[];
  stacking_rules: Array<{
    category_cn: string;
    limit_cn: string;
    stacks_with_cn: string;
    conflicts_cn: string;
  }>;
  natural_flasks: Array<{
    item_id: number;
    name_cn: string;
    name_en: string;
    base_effect_cn: string;
    raid_bonus_cn: string;
    active_zones_cn: string;
    best_for_cn: string;
  }>;
  spec_recommendations: Record<
    string,
    {
      spec_id: string;
      spec_cn: string;
      archetype: string;
      flasks: Array<{
        item_id: number;
        name_cn: string;
        note_cn: string;
      }>;
      elixirs: string[];
      food: string[];
      potions: string[];
      weapon: string[];
    }
  >;
  sources: P1SourceRef[];
}
