#!/usr/bin/env python3
"""
Enrich items whose Wowhead locale=4 returned [English] or non-Chinese names
using wowforever.wclbox.com/api/open/v1/items/<id> (polite <= 7 req/s, cached),
plus translate common enchants and fill the 4 short shoulder slots.
"""
import json
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = REPO_ROOT / "data_build" / "cache"
DB_PATH = REPO_ROOT / "src" / "data" / "items_db.json"
CAT_PATH = REPO_ROOT / "src" / "data" / "bis_catalog.json"
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; WoWForeverBiSGuide/1.0)"}

ENCHANT_CN = {
    "Lesser Arcanum of Voracity": "贪婪次级秘药（头部/腿部 +8 主属性）",
    "Lesser Arcanum of Constitution": "体质次级秘药（头部/腿部 +100 生命）",
    "Lesser Arcanum of Focus": "专注次级秘药（头部/腿部 +8 法伤/治疗）",
    "Lesser Arcanum of Rumination": "沉思次级秘药（头部/腿部 +150 法力）",
    "Lesser Arcanum of Tenacity": "坚韧次级秘药（头部/腿部 +125 护甲）",
    "Lesser Arcanum of Protection": "防护次级秘药（头部/腿部 +1% 躲闪）",
    "Lesser Arcanum of Rapidity": "急速次级秘药（头部/腿部 +1% 急速）",
    "Enchant Necklace - Strength": "附魔项链 - 力量",
    "Enchant Necklace - Agility": "附魔项链 - 敏捷",
    "Enchant Necklace - Stamina": "附魔项链 - 耐力",
    "Enchant Necklace - Intellect": "附魔项链 - 智力",
    "Enchant Necklace - Spell Power": "附魔项链 - 法术伤害",
    "Enchant Necklace - Healing": "附魔项链 - 治疗效果",
    "Enchant Cloak - Agility": "附魔披风 - 敏捷",
    "Enchant Cloak - Greater Resistance": "附魔披风 - 强效抗性",
    "Enchant Cloak - Superior Defense": "附魔披风 - 超强防御",
    "Enchant Cloak - Subtlety": "附魔披风 - 狡诈",
    "Enchant Cloak - Greater Nature Resistance": "附魔披风 - 强效自然抗性",
    "Enchant Chest - Greater Stats": "附魔胸甲 - 强效属性（+4 全属性）",
    "Enchant Chest - Major Health": "附魔胸甲 - 极效生命（+100）",
    "Enchant Chest - Major Mana": "附魔胸甲 - 极效法力（+100）",
    "Enchant Bracer - Superior Strength": "附魔护腕 - 超强力量",
    "Enchant Bracer - Superior Stamina": "附魔护腕 - 超强耐力",
    "Enchant Bracer - Superior Spirit": "附魔护腕 - 超强精神",
    "Enchant Bracer - Healing Power": "附魔护腕 - 治疗能力",
    "Enchant Bracer - Mana Regeneration": "附魔护腕 - 法力回复",
    "Enchant Bracer - Greater Intellect": "附魔护腕 - 强效智力",
    "Enchant Bracer - Spell Power": "附魔护腕 - 法术伤害",
    "Enchant Gloves - Superior Strength": "附魔手套 - 超强力量",
    "Enchant Gloves - Superior Agility": "附魔手套 - 超强敏捷",
    "Enchant Gloves - Greater Agility": "附魔手套 - 强效敏捷",
    "Enchant Gloves - Greater Strength": "附魔手套 - 强效力量",
    "Enchant Gloves - Threat": "附魔手套 - 威胁",
    "Enchant Gloves - Healing Power": "附魔手套 - 治疗能力",
    "Enchant Gloves - Fire Power": "附魔手套 - 火焰能量",
    "Enchant Gloves - Frost Power": "附魔手套 - 冰霜能量",
    "Enchant Gloves - Shadow Power": "附魔手套 - 暗影能量",
    "Enchant Gloves - Riding Skill": "附魔手套 - 骑乘",
    "Enchant Boots - Greater Agility": "附魔靴子 - 强效敏捷",
    "Enchant Boots - Greater Stamina": "附魔靴子 - 强效耐力",
    "Enchant Boots - Minor Speed": "附魔靴子 - 初级速度",
    "Enchant Boots - Spirit": "附魔靴子 - 精神",
    "Enchant Weapon - Crusader": "附魔武器 - 十字军",
    "Enchant Weapon - Agility": "附魔武器 - 敏捷",
    "Enchant Weapon - Spell Power": "附魔武器 - 法术能量",
    "Enchant Weapon - Healing Power": "附魔武器 - 治疗能量",
    "Enchant Weapon - Mighty Intellect": "附魔武器 - 强效智力",
    "Enchant Weapon - Mighty Spirit": "附魔武器 - 强效精神",
    "Enchant Weapon - Strength": "附魔武器 - 力量",
    "Enchant Weapon - Lifestealing": "附魔武器 - 生命偷取",
    "Enchant 2H Weapon - Agility": "附魔双手武器 - 敏捷",
    "Enchant 2H Weapon - Superior Impact": "附魔双手武器 - 超强打击",
    "Enchant Shield - Greater Stamina": "附魔盾牌 - 强效耐力",
    "Enchant Shield - Blocking": "附魔盾牌 - 格挡",
    "Biznicks 247x128 Accurascope": "比兹尼克 247x128 精确瞄准镜（+3% 远程命中）",
    "Sniper Scope": "狙击瞄准镜（+7 伤害）",
}

def fetch_wclbox(iid: int) -> dict:
    cp = CACHE_DIR / f"wcl_{iid}.json"
    if cp.exists() and cp.stat().st_size > 2:
        try:
            return json.loads(cp.read_text(encoding="utf-8"))
        except Exception:
            pass
    try:
        req = urllib.request.Request(
            f"https://wowforever.wclbox.com/api/open/v1/items/{iid}",
            headers=HEADERS,
        )
        with urllib.request.urlopen(req, timeout=8) as r:
            raw = r.read().decode("utf-8", errors="replace")
            cp.write_text(raw, encoding="utf-8")
            return json.loads(raw)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            cp.write_text("{}", encoding="utf-8")
        return {}
    except Exception:
        return {}

def clean_brackets(s: str) -> str:
    return s.strip()[1:-1].strip() if s.startswith("[") and s.endswith("]") else s.strip()

def main():
    db = json.loads(DB_PATH.read_text(encoding="utf-8"))
    cat = json.loads(CAT_PATH.read_text(encoding="utf-8"))

    # Find items lacking Chinese characters or bracketed
    targets = [
        int(k)
        for k, v in db.items()
        if v["name_cn"].startswith("[") or not re.search(r"[\u4e00-\u9fff]", v["name_cn"])
    ]
    print(f"Enriching {len(targets)} items via wclbox API (polite ~7 req/s)...")
    updated = 0
    for idx, iid in enumerate(targets, 1):
        d = fetch_wclbox(iid)
        time.sleep(0.12)
        if not d or not d.get("name"):
            # at least strip ugly brackets
            it = db[str(iid)]
            if it["name_cn"].startswith("["):
                it["name_cn"] = clean_brackets(it["name_cn"])
            continue
        it = db[str(iid)]
        name_cn = str(d["name"]).strip()
        if re.search(r"[\u4e00-\u9fff]", name_cn):
            it["name_cn"] = name_cn
            updated += 1
        if d.get("nameEn"):
            it["name_en"] = str(d["nameEn"]).strip()
        # Update Chinese green/flavor/white lines if Wowhead gave bracketed/English
        tips = d.get("tooltip") or []
        if isinstance(tips, list) and tips:
            new_greens = []
            new_whites = []
            for ln in tips:
                ln = str(ln).replace("\t", " ").strip()
                if not ln or ln.startswith("售价") or ln.startswith("Sell Price"):
                    continue
                if ln.startswith(("装备：", "使用：", "击中时", "几率")):
                    new_greens.append(ln)
                elif re.match(r"^\+\d+", ln):
                    new_whites.append(ln)
            if new_greens and (not it["green_effects"] or any(not re.search(r"[\u4e00-\u9fff]", g) for g in it["green_effects"])):
                it["green_effects"] = new_greens
            if new_whites and (not it["white_stats"] or any(not re.search(r"[\u4e00-\u9fff]", w) for w in it["white_stats"])):
                it["white_stats"] = new_whites
        if idx % 50 == 0:
            print(f"  ...{idx}/{len(targets)} (updated {updated})")

    # Also translate item names inside cap_audit.breakdown & alt_hit_helpers & real_priority & av_priority
    for sid, sp in cat["specs"].items():
        for fac in ("horde", "alliance"):
            fd = sp["factions"][fac]
            for sr in fd["slots"]:
                # Translate enchant string
                enc = sr.get("enchant") or ""
                if enc in ENCHANT_CN:
                    sr["enchant"] = ENCHANT_CN[enc]
                elif enc.startswith("Enchant "):
                    sr["enchant"] = enc.replace("Enchant ", "附魔 ")
            # Sync updated Chinese names into cap_audit, real_priority, av_priority
            for b in fd["cap_audit"]["breakdown"]:
                it = db.get(str(b["item_id"]))
                if it:
                    b["name_cn"] = it["name_cn"]
            for h in fd["cap_audit"]["alt_hit_helpers"]:
                it = db.get(str(h["item_id"]))
                if it:
                    h["name_cn"] = it["name_cn"]
            for r in fd["real_priority"]:
                it = db.get(str(r["item_id"]))
                if it:
                    r["name_cn"] = it["name_cn"]
            for av in fd["av_priority"]:
                it = db.get(str(av["item_id"]))
                if it:
                    av["name_cn"] = it["name_cn"]

            # Fill short shoulder slots (<2 choices) for shaman-elemental & druid-balance with non-BoE dungeon alts
            if sid in ("shaman-elemental", "druid-balance"):
                for sr in fd["slots"]:
                    if sr["slot"] == "shoulder" and len(sr["choices"]) < 2:
                        existing = {c["item_id"] for c in sr["choices"]}
                        # 18681 Burial Shawl (Scholomance), 11782 Boreal Mantle (BRD)
                        extra_cands = [18681, 11782] if sid == "druid-balance" else [18681, 13013]
                        for ex_id in extra_cands:
                            if len(sr["choices"]) >= 3:
                                break
                            if ex_id in existing or str(ex_id) not in db or db[str(ex_id)]["is_boe"]:
                                continue
                            it = db[str(ex_id)]
                            rank = "alt1" if len(sr["choices"]) == 1 else "alt2"
                            sr["choices"].append({
                                "rank": rank,
                                "item_id": ex_id,
                                "source_type": "dungeon",
                                "source_tag_cn": "副本",
                                "source_text_cn": f"5人本 / 黑石塔掉落（{it.get('dropped_by_cn') or '首领掉落'}）",
                                "cost_text_cn": "",
                                "cost_reals": 0,
                                "cost_copper": 0,
                                "note": "法系通用过渡护肩备选",
                            })
                            existing.add(ex_id)

    DB_PATH.write_text(json.dumps(db, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    CAT_PATH.write_text(json.dumps(cat, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    still_eng = sum(1 for v in db.values() if not re.search(r"[\u4e00-\u9fff]", v["name_cn"]))
    print(f"DONE! Updated {updated} item Chinese names via wclbox. Remaining ASCII-only names: {still_eng}/{len(db)}")

if __name__ == "__main__":
    main()
