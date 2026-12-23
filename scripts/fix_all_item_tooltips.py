#!/usr/bin/env python3
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
IDB_PATH = DATA_DIR / "items_db.json"
CAT_PATH = DATA_DIR / "bis_catalog.json"
CACHE_DIR = Path("/home/antigravity/data_build/cache")

RANGED_HUNTER_SPECS = {
    "hunter-beast-mastery",
    "hunter-marksmanship",
    "hunter-survival",
}


def strip_tags(s: str) -> str:
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = s.replace("\x08", "").replace("\u200b", "").strip()
    return re.sub(r"\s+", " ", s)


def normalize_effect_line(g: str) -> str:
    g = re.sub(r"^命中率[：:]\s*", "击中时可能：", g)
    g = re.sub(r"^使用\s*[：:]\s*", "使用：", g)
    g = re.sub(r"^装备\s*[：:]\s*", "装备：", g)
    g = re.sub(r"([：:])\s+", r"\1", g)
    # Keep normal readable colon style consistent with Wowhead CN
    g = g.replace("装备：", "装备：").replace("使用：", "使用：").replace("击中时可能：", "击中时可能：")
    return g.strip()


def parse_item_from_cache(item: dict, tt: str) -> dict:
    # Strip set-pieces list & whtt extra metadata for core tooltip extraction
    tt_no_set = re.sub(r'<div class="q0 indent">.*?</div>', "", tt, flags=re.S)
    tt_core = re.sub(r'<div class="whtt-[^"]*">.*?</div>', "", tt_no_set, flags=re.S)
    tt_flat_a = re.sub(r"<a\b[^>]*>(.*?)</a>", r"\1", tt_core, flags=re.S)

    # 1. Weapon damage, speed, dps (multiline HTML + full-width Chinese parens)
    m_wd = re.search(r"<!--dmg-->([^<]+)</span></td>\s*<th>([^<]*<!--spd-->[^<]*)</th>", tt_core, flags=re.S)
    weapon_dmg = strip_tags(m_wd.group(1)) if m_wd else ""
    weapon_speed = strip_tags(m_wd.group(2)) if m_wd else ""
    m_dps = re.search(r"<!--dps-->\s*([（(]\s*每秒伤害\s*[\d.]+\s*[）)])", tt_core)
    weapon_dps = strip_tags(m_dps.group(1)) if m_dps else ""

    # 2. Shield block value (exclude green effect lines)
    tt_plain_no_green = re.sub(r'<span\b[^>]*\bclass="q2"[^>]*>.*?</span>', "", tt_flat_a, flags=re.S)
    m_blk = re.search(r"(\d+点格挡)", strip_tags(tt_plain_no_green))
    block_text = m_blk.group(1) if m_blk else ""

    # 3. Unique text (longest match first so 装备唯一：... is preserved)
    m_uniq = re.search(
        r"(装备唯一[：:][^<\n]+|唯一装备[：:][^<\n]+|装备唯一|唯一(?:\s*[（(]\d+[）)])?)",
        tt_flat_a,
    )
    unique_text = strip_tags(m_uniq.group(1)) if m_uniq else ""

    # 4. Classes restriction (flatten <a> tags first)
    m_cls = re.search(r"(职业[：:]\s*[^<\n]+)", tt_flat_a)
    classes_text = strip_tags(m_cls.group(1)) if m_cls else ""

    # 5. Extra requirements (reputation / faction etc., excluding 需要等级)
    # Break HTML into lines
    tmp_lines_src = re.sub(r"</?(?:br|tr|table|p|div)[^>]*>", "\n", tt_flat_a, flags=re.I)
    extra_reqs = []
    seen_reqs = set()
    for raw_ln in tmp_lines_src.splitlines():
        ln = strip_tags(raw_ln)
        if not ln or not ln.startswith("需要") or ln.startswith("需要等级"):
            continue
        # Normalize "需要 阿拉索联军 - 尊敬" -> "需要阿拉索联军 - 尊敬"
        ln = re.sub(r"^需要\s+", "需要", ln)
        if ln not in seen_reqs:
            seen_reqs.add(ln)
            extra_reqs.append(ln)

    # 6. Green effects (capture both <span class="q2"> and <span id="useText..." class="q2">)
    green_effects = []
    seen_greens = set()
    for gm in re.finditer(r'<span\b[^>]*\bclass="q2"[^>]*>(.*?)</span>', tt_flat_a, flags=re.S):
        g = strip_tags(gm.group(1))
        if not g:
            continue
        if re.match(r"^\(\d+\)\s*组合", g):
            continue
        g = normalize_effect_line(g)
        if g and g not in seen_greens:
            seen_greens.add(g)
            green_effects.append(g)

    # 7. Preserve white_stats unless empty and raw has them
    white_stats = list(item.get("white_stats") or [])
    if not white_stats:
        for sm in re.finditer(r"<span><!--stat\d+-->([^<]+)</span>", tt_core):
            st = strip_tags(sm.group(1))
            if st and st not in white_stats:
                white_stats.append(st)

    # 8. Recompute parsed_stats accurately with WoW: Forever unified Hit & Defense wording
    parsed_stats = {
        "melee_hit": 0.0,
        "ranged_hit": 0.0,
        "spell_hit": 0.0,
        "all_hit": 0.0,
        "crit": 0.0,
        "spell_crit": 0.0,
        "expertise": 0.0,
        "defense": 0.0,
        "spell_power": 0.0,
        "healing_power": 0.0,
        "ap": 0.0,
        "haste": 0.0,
        "str": 0.0,
        "agi": 0.0,
        "sta": 0.0,
        "int": 0.0,
        "spi": 0.0,
    }

    for ws in white_stats:
        m = re.search(r"\+(\d+)\s*力量", ws)
        if m: parsed_stats["str"] += int(m.group(1))
        m = re.search(r"\+(\d+)\s*敏捷", ws)
        if m: parsed_stats["agi"] += int(m.group(1))
        m = re.search(r"\+(\d+)\s*耐力", ws)
        if m: parsed_stats["sta"] += int(m.group(1))
        m = re.search(r"\+(\d+)\s*智力", ws)
        if m: parsed_stats["int"] += int(m.group(1))
        m = re.search(r"\+(\d+)\s*精神", ws)
        if m: parsed_stats["spi"] += int(m.group(1))

    for g in green_effects:
        is_passive_equip = g.startswith("装备：")
        if is_passive_equip:
            if "使用远程武器的命中几率提高" in g:
                m = re.search(r"([\d.]+)\s*%", g)
                if m:
                    parsed_stats["ranged_hit"] += float(m.group(1))
            elif "击中目标的几率提高" in g or "命中率提高" in g or "法术命中几率提高" in g:
                m = re.search(r"([\d.]+)\s*%", g)
                if m:
                    val = float(m.group(1))
                    if "法术" in g and "攻击" not in g and "近战" not in g:
                        parsed_stats["spell_hit"] += val
                    else:
                        # WoW: Forever unified hit applies to melee, ranged, and spells
                        parsed_stats["all_hit"] += val
                        parsed_stats["melee_hit"] += val
                        parsed_stats["ranged_hit"] += val
                        parsed_stats["spell_hit"] += val

            if "躲闪或招架" in g or "精准" in g:
                m = re.search(r"([\d.]+)\s*%", g)
                if m:
                    parsed_stats["expertise"] += float(m.group(1))

            if "防御提高" in g or "防御技能提高" in g:
                m = re.search(r"提高\s*(\d+)", g)
                if m:
                    parsed_stats["defense"] += int(m.group(1))

            if "法术爆击" in g or "法术造成爆击" in g or "法术的爆击" in g:
                m = re.search(r"([\d.]+)\s*%", g)
                if m:
                    parsed_stats["spell_crit"] += float(m.group(1))
            elif "爆击" in g and "使用：" not in g and "击中时" not in g:
                m = re.search(r"([\d.]+)\s*%", g)
                if m:
                    parsed_stats["crit"] += float(m.group(1))

            if "所有法术和魔法效果所造成的伤害和治疗效果" in g:
                m = re.search(r"最多\s*(\d+)", g)
                if m:
                    v = int(m.group(1))
                    parsed_stats["spell_power"] += v
                    parsed_stats["healing_power"] += v
            elif "法术和魔法效果所造成的伤害和治疗效果" in g:
                m = re.search(r"最多\s*(\d+)", g)
                if m:
                    v = int(m.group(1))
                    parsed_stats["spell_power"] += v
                    parsed_stats["healing_power"] += v
            elif "治疗效果提高" in g:
                m = re.search(r"最多\s*(\d+)", g)
                if m:
                    parsed_stats["healing_power"] += int(m.group(1))

            if "攻击强度提高" in g or "攻击强度 +" in g or re.search(r"\+\d+\s*攻击强度", g):
                if "远程" not in g and "对野兽" not in g and "对亡灵" not in g and "对恶魔" not in g:
                    m = re.search(r"(\d+)", g)
                    if m:
                        parsed_stats["ap"] += int(m.group(1))

            if "攻击和施法速度提高" in g or "攻击速度提高" in g:
                m = re.search(r"([\d.]+)\s*%", g)
                if m:
                    parsed_stats["haste"] += float(m.group(1))

    for k in ("melee_hit", "ranged_hit", "spell_hit", "all_hit", "crit", "spell_crit", "expertise", "haste"):
        parsed_stats[k] = round(parsed_stats[k], 2)

    item["weapon_dmg"] = weapon_dmg
    item["weapon_speed"] = weapon_speed
    item["weapon_dps"] = weapon_dps
    item["block_text"] = block_text
    if unique_text:
        item["unique_text"] = unique_text
    if classes_text:
        item["classes_text"] = classes_text
    item["extra_reqs"] = extra_reqs
    item["green_effects"] = green_effects
    item["white_stats"] = white_stats
    item["parsed_stats"] = parsed_stats
    return item


def item_hit_for_spec(ps: dict, spec_id: str, hit_kind: str) -> float:
    if hit_kind == "spell_hit":
        return float(ps.get("spell_hit") or 0.0)
    if hit_kind == "melee_hit":
        if spec_id in RANGED_HUNTER_SPECS:
            return float(ps.get("ranged_hit") or ps.get("melee_hit") or 0.0)
        return float(ps.get("melee_hit") or 0.0)
    return 0.0


def main():
    items_db = json.loads(IDB_PATH.read_text(encoding="utf-8"))
    catalog = json.loads(CAT_PATH.read_text(encoding="utf-8"))

    stats_summary = {
        "weapons_fixed": 0,
        "greens_gained": 0,
        "shields_fixed": 0,
        "classes_gained": 0,
        "unique_updated": 0,
        "extra_reqs_items": 0,
    }

    for iid_str, item in items_db.items():
        cache_file = CACHE_DIR / f"wh_cn_{iid_str}.json"
        if not cache_file.exists():
            raise FileNotFoundError(f"Missing cache file: {cache_file}")
        raw = json.loads(cache_file.read_text(encoding="utf-8"))
        tt = raw.get("tooltip", "")
        if not tt:
            raise AssertionError(f"Empty tooltip in cache for {iid_str}")

        old_dps = item.get("weapon_dps", "")
        old_greens = len(item.get("green_effects") or [])
        old_blk = item.get("block_text", "")
        old_cls = item.get("classes_text", "")
        old_uniq = item.get("unique_text", "")

        parse_item_from_cache(item, tt)

        if not old_dps and item["weapon_dps"]:
            stats_summary["weapons_fixed"] += 1
        if len(item["green_effects"]) > old_greens:
            stats_summary["greens_gained"] += 1
        if not old_blk and item["block_text"]:
            stats_summary["shields_fixed"] += 1
        if not old_cls and item["classes_text"]:
            stats_summary["classes_gained"] += 1
        if item["unique_text"] != old_uniq:
            stats_summary["unique_updated"] += 1
        if item["extra_reqs"]:
            stats_summary["extra_reqs_items"] += 1

    # Recompute cap_audit for all 35 specs x 2 factions
    for spec_id, sdata in catalog["specs"].items():
        for fac in ("horde", "alliance"):
            fd = sdata["factions"][fac]
            ca = fd["cap_audit"]
            hit_kind = ca["hit_kind"]
            hit_stat_label = "法术命中" if hit_kind == "spell_hit" else "命中"
            total_hit = 0.0
            total_exp = 0.0
            total_def = 0
            breakdown = []
            alt_helpers = []

            for sr in fd["slots"]:
                if not sr["choices"]:
                    continue
                main = sr["choices"][0]
                m_item = items_db.get(str(main["item_id"]))
                if m_item:
                    ps = m_item["parsed_stats"]
                    hv = item_hit_for_spec(ps, spec_id, hit_kind)
                    total_hit += hv
                    total_exp += float(ps.get("expertise") or 0.0)
                    total_def += int(round(ps.get("defense") or 0))
                    if hv > 0:
                        breakdown.append({
                            "slot": sr["slot"],
                            "slot_cn": sr["slot_cn"],
                            "item_id": main["item_id"],
                            "name_cn": m_item["name_cn"],
                            "value": round(hv, 1),
                            "stat": hit_stat_label,
                        })
                for alt in sr["choices"][1:]:
                    a_item = items_db.get(str(alt["item_id"]))
                    if not a_item:
                        continue
                    hv = item_hit_for_spec(a_item["parsed_stats"], spec_id, hit_kind)
                    if hv > 0:
                        alt_helpers.append({
                            "slot": sr["slot"],
                            "slot_cn": sr["slot_cn"],
                            "rank": alt["rank"],
                            "item_id": alt["item_id"],
                            "name_cn": a_item["name_cn"],
                            "value": round(hv, 1),
                        })

            ca["total_gear_hit"] = round(total_hit, 1)
            ca["total_gear_expertise"] = round(total_exp, 1)
            ca["total_gear_defense"] = int(total_def)
            ca["breakdown"] = breakdown
            ca["alt_hit_helpers"] = alt_helpers

    # Strict assertions
    weap_count = sum(1 for it in items_db.values() if it["weapon_dps"])
    assert weap_count == 104, f"Expected 104 weapons with DPS, got {weap_count}"
    for iid, it in items_db.items():
        if it["weapon_dps"]:
            assert it["weapon_dmg"] and it["weapon_speed"], f"Incomplete weapon lines on {iid}"
    empty_items = [
        iid for iid, it in items_db.items()
        if not it.get("white_stats") and not it.get("green_effects") and not it.get("weapon_dps")
    ]
    assert not empty_items, f"Items still missing all stats/effects: {empty_items}"
    relics_empty = [
        iid for iid, it in items_db.items()
        if it.get("slot_left") == "圣物" and not it.get("green_effects")
    ]
    assert not relics_empty, f"Relics missing green_effects: {relics_empty}"
    shield_count = sum(1 for it in items_db.values() if it.get("block_text"))
    assert shield_count == 6, f"Expected 6 shields with block_text, got {shield_count}"
    t05_lv60 = [iid for iid, it in items_db.items() if it.get("is_t05") and it.get("req_level") == 60]
    assert not t05_lv60, f"T0.5 items wrongly set to req_level 60: {t05_lv60}"
    assert all(it["icon"].startswith("/icons/") for it in items_db.values()), "Non-local icon path found!"
    assert catalog["specs"]["druid-balance"]["factions"]["horde"]["cap_audit"]["total_gear_hit"] > 0
    assert catalog["specs"]["warrior-protection"]["factions"]["horde"]["cap_audit"]["total_gear_defense"] > 0

    IDB_PATH.write_text(json.dumps(items_db, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    CAT_PATH.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("[OK] Updated items_db.json and bis_catalog.json")
    print("Summary:", json.dumps(stats_summary, ensure_ascii=False))
    print(f"Verified: {weap_count} weapons with dmg/speed/dps, {shield_count} shields with block, 0 empty items, 0 empty relics!")
    print("Sample balance druid hit:", catalog["specs"]["druid-balance"]["factions"]["horde"]["cap_audit"]["total_gear_hit"])
    print("Sample prot warrior def:", catalog["specs"]["warrior-protection"]["factions"]["horde"]["cap_audit"]["total_gear_defense"])
    print("Sample marksmanship hunter hit:", catalog["specs"]["hunter-marksmanship"]["factions"]["horde"]["cap_audit"]["total_gear_hit"])


if __name__ == "__main__":
    main()
