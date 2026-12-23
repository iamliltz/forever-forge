#!/usr/bin/env python3
import json
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"
ROUTES_SPEC_DATA = ROOT / "specs" / "updates" / "2026-12-23-pre60-dungeon-routes" / "data"
NEWS_FILE = ROOT / "content" / "news.json"
NEWS_SCHEMA_FILE = ROOT / "specs" / "updates" / "2026-12-23-news-module" / "data" / "news_schema.json"

FORBIDDEN_IDS = {226995, 22093}
ALLOWED_SHORT_ABBRS = {"T0", "T0.5", "PvP", "PvE", "EP", "NPC", "ID", "UBRS", "LBRS", "BRD", "DM", "aotc", "AH", "AV", "CN"}

PRIORITY_STAT_MAP = {
    "Spell Penetration": "法术穿透",
    "Mana per 5 sec": "5秒回蓝",
    "Critical Strike": "暴击",
    "Attack Power": "攻击强度",
    "Healing Power": "治疗效果",
    "Spell Power": "法术强度",
    "Arcane Damage": "奥术伤害",
    "Fire Damage": "火焰伤害",
    "Frost Damage": "冰霜伤害",
    "Nature Damage": "自然伤害",
    "Shadow Damage": "暗影伤害",
    "Holy Damage": "神圣伤害",
    "Ranged Crit": "远程暴击",
    "Ranged Hit": "远程命中",
    "Block Value": "格挡值",
    "Expertise": "精准",
    "Intellect": "智力",
    "Strength": "力量",
    "Agility": "敏捷",
    "Stamina": "耐力",
    "Defense": "防御技能",
    "Spirit": "精神",
    "Haste": "急速",
    "Block": "格挡",
    "Dodge": "躲闪",
    "Parry": "招架",
    "Hit": "命中",
}

HIT_CAP_MAP = {
    "None": "",
    "": "",
    "8% hit.": "8% 命中上限。",
    "8% hit (1% from talents, so about 7% from gear and enchants).": "8% 命中上限（天赋提供 1%，装备与附魔需补约 7%）。",
    "8% hit (2% from talents, so about 6% from gear and enchants).": "8% 命中上限（天赋提供 2%，装备与附魔需补约 6%）。",
    "8% hit (3% from talents, so about 5% from gear and enchants).": "8% 命中上限（天赋提供 3%，装备与附魔需补约 5%）。",
    "17% hit (1% from talents, so about 16% from gear and enchants).": "17% 法术命中上限（天赋提供 1%，装备与附魔需补约 16%）。",
    "17% hit (4% from talents, so about 13% from gear and enchants).": "17% 法术命中上限（天赋提供 4%，装备与附魔需补约 13%）。",
    "17% hit (5% from talents, so about 12% from gear and enchants).": "17% 法术命中上限（天赋提供 5%，装备与附魔需补约 12%）。",
    "17% hit (6% from talents, so about 11% from gear and enchants).": "17% 法术命中上限（天赋提供 6%，装备与附魔需补约 11%）。",
    "17% hit (6% from talents and 6% from Spell Piercing, so about 5% from gear and enchants).": "17% 法术命中上限（天赋提供 6% + 法术穿透效果 6%，装备与附魔需补约 5%）。",
}

TALENT_BUILD_MAP = {
    "None": "",
    "": "",
    "Affliction Warlock talent build (35/11/5)": "痛苦术士天赋（35/11/5）",
    "Arcane Fire Mage talent build (32/16/3)": "奥火法师天赋（32/16/3）",
    "Arcane Mage talent build (35/13/3)": "奥术法师天赋（35/13/3）",
    "Arms Warrior talent build (32/18/1)": "武器战士天赋（32/18/1）",
    "Assassination Rogue talent build (31/19/1)": "刺杀潜行者天赋（31/19/1）",
    "Balance Druid talent build (33/0/18)": "平衡德鲁伊天赋（33/0/18）",
    "Beast Mastery Hunter talent build (31/20/0)": "野兽控制猎人天赋（31/20/0）",
    "Combat (Daggers) Rogue talent build (13/33/5)": "战斗匕首潜行者天赋（13/33/5）",
    "Combat Rogue talent build (16/35/0)": "战斗潜行者天赋（16/35/0）",
    "Demonology (Fire Brand) Warlock talent build (2/31/18)": "恶魔学识（火焰烙印）术士天赋（2/31/18）",
    "Demonology (Shadow Brand) Warlock talent build (2/31/18)": "恶魔学识（暗影烙印）术士天赋（2/31/18）",
    "Destruction Warlock talent build (18/0/33)": "毁灭术士天赋（18/0/33）",
    "Discipline Priest talent build (31/20/0)": "戒律牧师天赋（31/20/0）",
    "Elemental Shaman talent build (31/4/16)": "元素萨满天赋（31/4/16）",
    "Enhancement Shaman talent build (17/33/1)": "增强萨满天赋（17/33/1）",
    "Feral (DPS) Druid talent build (8/33/10)": "野性（输出）德鲁伊天赋（8/33/10）",
    "Feral (Tank) Druid talent build (0/41/10)": "野性（坦克）德鲁伊天赋（0/41/10）",
    "Fire Mage talent build (16/32/3)": "火焰法师天赋（16/32/3）",
    "Frost Mage talent build (18/0/33)": "冰霜法师天赋（18/0/33）",
    "Frostfire Mage talent build (0/29/22)": "霜火法师天赋（0/29/22）",
    "Fury Warrior talent build (18/33/0)": "狂怒战士天赋（18/33/0）",
    "Holy Priest talent build (16/35/0)": "神圣牧师天赋（16/35/0）",
    "Marksmanship Hunter talent build (7/39/5)": "射击猎人天赋（7/39/5）",
    "Protection Paladin talent build (0/35/16)": "防护圣骑士天赋（0/35/16）",
    "Protection Warrior talent build (4/15/32)": "防护战士天赋（4/15/32）",
    "Retribution (Holy Shock) Paladin talent build (21/0/30)": "神圣震击惩戒圣骑士天赋（21/0/30）",
    "Retribution Paladin talent build (12/8/31)": "惩戒圣骑士天赋（12/8/31）",
    "Shadow Priest talent build (14/3/34)": "暗影牧师天赋（14/3/34）",
    "Subtlety Rogue talent build (14/6/31)": "敏锐潜行者天赋（14/6/31）",
    "Survival (Melee Weave) Hunter talent build (0/20/31)": "生存（近战编织）猎人天赋（0/20/31）",
    "Survival (Melee) Hunter talent build (16/10/25)": "生存（近战）猎人天赋（16/10/25）",
    "Survival Hunter talent build (3/19/29)": "生存猎人天赋（3/19/29）",
}

ENCHANT_MAP = {
    "Arcanum of Focus": "专注秘药（+8 法伤/治疗）",
    "Forceful Rugged Armor Kit": "强力硬甲护甲片",
    "Mystic Rugged Armor Kit": "秘法硬甲护甲片",
    "附魔 2H Weapon - Mighty Healing Power": "附魔双手武器 - 强效治疗",
    "附魔 2H Weapon - Spellblasting": "附魔双手武器 - 法术轰击",
    "附魔 Bracer - Greater Spellpower": "附魔护腕 - 强效法术强度",
    "附魔 Bracer - Superior Agility": "附魔护腕 - 超强敏捷",
    "附魔 Bracer - Superior Deflection": "附魔护腕 - 超强偏斜",
    "附魔 Bracer - Superior Intellect": "附魔护腕 - 超强智力",
    "附魔 Chest - Major Intellect": "附魔胸甲 - 极效智力",
    "附魔 Chest - Major Stamina": "附魔胸甲 - 极效耐力",
    "附魔 Gloves - Arcane Power": "附魔手套 - 奥术能量",
    "附魔 Gloves - Holy Power": "附魔手套 - 神圣能量",
    "附魔 Gloves - Minor Haste": "附魔手套 - 初级加速",
    "附魔 Gloves - Natural Power": "附魔手套 - 自然能量",
    "附魔 Necklace - Deflection": "附魔项链 - 偏斜",
    "附魔 Necklace - Healing Power": "附魔项链 - 治疗能量",
    "附魔 Shield - Excellent Stamina": "附魔盾牌 - 卓越耐力",
}

# Ordered longest-first inside each logical group to prevent partial substring clobbering
TEXT_REPLACEMENTS = [
    # Bosses / objects / vendors / specific phrases
    ("[Tor'Rel]", "托尔雷尔"),
    ("Sothos and Jarien's Heirlooms", "索托斯与亚雷恩的遗物"),
    ("Warchief Rend Blackhand", "大酋长雷德·黑手"),
    ("Skarr the Unbreakable", "不可战胜的斯卡尔"),
    ("Cho'Rush the Observer", "观察者克鲁什"),
    ("Blackmaw Devotee", "黑喉狂热者"),
    ("Gordok Tribute", "戈多克贡品"),
    ("Arena Spoils", "竞技场宝箱"),
    ("Secret Safe", "秘密保险箱"),
    ("The Defilers (Exalted)", "污染者（崇拜）"),
    ("Pix Xizzix", "皮克斯·希吉克斯"),
    ("Bryanna Embreeze", "布莱安娜·烬风"),
    ("Creeg Bothunk", "克里格·博桑克"),
    ("Dala Fairmaw", "达拉·费尔莫"),
    ("Illiyana Moonblaze", "伊莉亚娜·月耀"),
    ("Kelm Hargunth", "凯尔姆·哈古斯"),
    ("Rutherford Twing", "卢瑟福·特温"),
    ("Samuel Hawke", "塞缪尔·霍克"),
    # Parenthetical EN dungeon tags
    ("（Scholomance）", ""),
    ("（Stratholme）", ""),
    ("（UBRS）", ""),
    ("（LBRS）", ""),
    ("（BRD）", ""),
    ("（Radiant Helm and Chestpiece Set）", ""),
    ("（标注 Preview）", ""),
    # Quests (longest / exact first)
    ("<NYI> <TXT> Necklace of the Dawn", "黎明项链"),
    ("1200 Tickets - Amulet of the Darkmoon", "1200张奖券 - 暗月护符"),
    ("1200 Tickets - Orb of the Darkmoon", "1200张奖券 - 暗月宝珠"),
    ("Job Opening: Guard Captain of Revantusk Village", "恶齿村卫兵队长招聘"),
    ("Legplates of the Chromatic Defier", "多彩挑战者腿甲"),
    ("Breastplate of the Chromatic Flight", "多彩巨龙胸甲"),
    ("The Greatest Race of Hunters", "最伟大的猎手"),
    ("Operation: Death to Angerforge", "刺杀安格弗将军行动"),
    ("The Treasure of the Shen'dralar", "辛德拉的宝藏"),
    ("The Scarlet Oracle, Demetria", "血色神谕者德米提雅"),
    ("Greater Friend of the Library", "图书馆的挚友"),
    ("Corruption of Earth and Seed", "大地与种子的腐化"),
    ("The Temple of Atal'Hakkar", "阿塔哈卡神庙"),
    ("Unfinished Gordok Business", "戈多克未竟之事"),
    ("Breastplate of Bloodthirst", "嗜血胸甲"),
    ("The Arcanist's Cookbook", "奥术师的烹饪书"),
    ("The Lich, Ras Frostwhisper", "巫妖莱斯·霜语"),
    ("Cap of the Scarlet Savant", "血色学者之帽"),
    ("The Princess's Surprise", "公主的惊喜"),
    ("The Pariah's Instructions", "流放者的指示"),
    ("Mapping the Way Forward", "绘制前路"),
    ("Forging the Mightstone", "锻造力量之石"),
    ("Jammal'an the Prophet", "预言者迦玛兰"),
    ("The Darkreaver Menace", "黑暗掠夺者的威胁"),
    ("Panic at the Digsite", "挖掘场惊魂"),
    ("Kirtonos the Herald", "传令官基尔图诺斯"),
    ("The Legend of Korrak", "科尔拉克的传说"),
    ("Frost Shock and You", "冰霜震击与你"),
    ("Crystalline Elements", "晶化元素"),
    ("Darkmoon Beast Deck", "暗月野兽套牌"),
    ("A Revenge Now Bitter", "苦涩的复仇"),
    ("Blackmaw Reclamation", "收复黑喉要塞"),
    ("The Emerald Dream...", "翡翠梦境……"),
    ("Aurius' Reckoning", "奥里乌斯的清算"),
    ("Lethtendris's Web", "蕾瑟塔蒂丝的网"),
    ("Harnessing Shadows", "驾驭暗影"),
    ("Leggings of Arcana", "奥术护腿"),
    ("A Better Ingredient", "更好的材料"),
    ("Return to Jereman", "向杰雷曼复命"),
    ("Winterfall Activity", "冬泉熊怪的活动"),
    ("Saving Sharpbeak", "拯救沙普比克"),
    ("Codex of Defense", "防御宝典"),
    ("Warlord's Command", "高图斯的命令"),
    ("Falrin's Vendetta，厄运之槌", "厄运之槌"),
    ("Your Final Reward", "你的最终奖励"),
    ("Hidden Treasures", "隐藏的宝藏"),
    ("Arena Grandmaster", "竞技场大师"),
    ("Destroy Morphaz", "消灭摩弗拉斯"),
    ("Divino-matic Rod", "探水棒"),
    ("Maul or Nothing!", "战槌孤注！"),
    ("Deadliest Catch", "致命捕捞"),
    ("A Taste of Flame", "烈焰的气息"),
    ("The Argent Hold", "银色要塞"),
    ("Brought to Heel", "屈服"),
    ("Head Scratcher", "挠头难题"),
    ("Past Endeavors", "往日功业"),
    ("The Love Potion", "爱情药水"),
    ("Water of Hyjal", "海加尔之水"),
    ("Work Well Done", "出色完成"),
    ("Mother's Milk", "母蛛之乳"),
    ("The Azure Key", "碧蓝钥匙"),
    # Zones / dungeons
    ("Scarlet Monastery", "血色修道院"),
    ("The Drowned City", "沉没之城"),
    ("Arathi Highlands", "阿拉希高地"),
    ("City of Dalaran", "达拉然城"),
    ("The Hinterlands", "辛特兰"),
    ("Wailing Caverns", "哀嚎洞穴"),
    ("Un'Goro Crater", "安戈洛环形山"),
    ("Blackrock Spire", "黑石塔"),
    ("Razorfen Downs", "剃刀高地"),
    ("Blackmaw Hold", "黑喉要塞"),
    ("Blasted Lands", "诅咒之地"),
    ("Mount Hyjal", "海加尔山"),
    ("The Barrens", "贫瘠之地"),
    ("Riverglades", "河间林地"),
    ("Ashenvale", "灰谷"),
    ("Azshara", "艾萨拉"),
    ("Feralas", "菲拉斯"),
    ("Uldaman", "奥达曼"),
    ("AHledger", "拍卖行账本"),
]


def translate_priority_text(raw: str) -> str:
    if not raw or raw.strip() == "None":
        return ""
    # Already Chinese?
    if not re.search(r"[A-Za-z]", raw):
        return raw.strip()
    parts = [p.strip() for p in raw.split(">") if p.strip()]
    out = []
    for p in parts:
        if p in PRIORITY_STAT_MAP:
            zh = PRIORITY_STAT_MAP[p]
        elif not re.search(r"[A-Za-z]", p):
            zh = p
        else:
            raise AssertionError(f"Unmapped priority stat token: {p!r} in {raw!r}")
        if not out or out[-1] != zh:
            out.append(zh)
    return " > ".join(out)


def translate_hit_cap(raw) -> str:
    if raw is None:
        return ""
    s = str(raw).strip()
    if s in HIT_CAP_MAP:
        return HIT_CAP_MAP[s]
    if not re.search(r"[A-Za-z]", s):
        return s
    raise AssertionError(f"Unmapped hit_cap_text: {s!r}")


def translate_talent_build(raw) -> str:
    if raw is None:
        return ""
    s = str(raw).strip()
    if s in TALENT_BUILD_MAP:
        return TALENT_BUILD_MAP[s]
    if not re.search(r"[A-Za-z]", s):
        return s
    raise AssertionError(f"Unmapped talent_build: {s!r}")


def translate_cap_note(raw) -> str:
    if not raw:
        return ""
    s = str(raw).strip()
    if not re.search(r"[A-Za-z]", s):
        return s
    if s == "up to 8%, then 0":
        return "8% 满上限后收益为 0"
    if s == "up to 17%, then 0":
        return "17% 满上限后收益为 0"
    if s == "up to 6.5%, then 0":
        return "6.5% 满精准后收益为 0"
    m = re.fullmatch(r"up to 440, then ([0-9.]+)", s)
    if m:
        return f"440 防御免暴后权重降至 {m.group(1)}"
    m = re.fullmatch(r"up to 8%, then ([0-9.]+) up to 27%, then 0", s)
    if m:
        return f"8% 技能满命中后降至 {m.group(1)}（27% 双持白字上限后为 0）"
    raise AssertionError(f"Unmapped cap_note: {s!r}")


def translate_enchant(raw) -> str:
    if not raw:
        return ""
    s = str(raw).strip()
    if s in ENCHANT_MAP:
        return ENCHANT_MAP[s]
    if not re.search(r"[A-Za-z]", s):
        return s
    raise AssertionError(f"Unmapped enchant: {s!r}")


def localize_text(text: str) -> str:
    if not text:
        return text
    s = str(text)
    for src, dst in TEXT_REPLACEMENTS:
        if src in s:
            s = s.replace(src, dst)
    # Clean leftover double spaces before middle dot or punctuation
    s = re.sub(r"  +", " ", s)
    s = s.replace("（ ）", "").replace("()", "").strip()
    return s


def validate_news():
    news = json.loads(NEWS_FILE.read_text(encoding="utf-8"))
    schema = json.loads(NEWS_SCHEMA_FILE.read_text(encoding="utf-8"))
    for req_key in schema["required"]:
        assert req_key in news, f"news.json missing required key: {req_key}"
    assert isinstance(news["items"], list) and len(news["items"]) == 7, f"Expected 7 news items, got {len(news['items'])}"
    raw_text = NEWS_FILE.read_text(encoding="utf-8")
    assert "foreverdb.net" not in raw_text, "news.json contains foreverdb.net!"
    item_schema = schema["properties"]["items"]["items"]
    allowed_cats = set(item_schema["properties"]["category"]["enum"])
    allowed_classes = set(item_schema["properties"]["affected_classes"]["items"]["enum"])
    seen_ids = set()
    for it in news["items"]:
        for k in item_schema["required"]:
            assert k in it, f"news item missing {k}: {it}"
        assert it["id"] not in seen_ids, f"Duplicate news id: {it['id']}"
        seen_ids.add(it["id"])
        assert re.fullmatch(r"^[a-z0-9-]+$", it["id"]), f"Bad news id: {it['id']}"
        assert it["category"] in allowed_cats, f"Bad category: {it['category']}"
        assert isinstance(it["title"], str) and len(it["title"]) > 0
        assert isinstance(it["summary"], str) and len(it["summary"]) > 0
        assert isinstance(it["gear_impact"], str)
        assert isinstance(it["affected_item_ids"], list)
        for iid in it["affected_item_ids"]:
            assert isinstance(iid, int) and iid >= 1
            assert iid not in FORBIDDEN_IDS, f"Forbidden ID {iid} in news.json"
        assert isinstance(it["affected_classes"], list)
        for cid in it["affected_classes"]:
            assert cid in allowed_classes, f"Invalid class {cid} in news.json"
        assert re.fullmatch(r"^\d{4}-\d{2}-\d{2}$", it["source_date"])
        assert re.fullmatch(r"^\d{4}-\d{2}-\d{2}$", it["retrieved_at_utc8"])
        assert isinstance(it["pinned"], bool)
    print(f"[OK] content/news.json validated ({len(news['items'])} items)")


def find_bad_english(text: str):
    if not text:
        return []
    # Strip known abbreviations and allowed tokens like "T0.5", "PvP", etc.
    hits = []
    for m in re.finditer(r"[A-Za-z][A-Za-z0-9'’_-]*", text):
        tok = m.group(0)
        if tok in ALLOWED_SHORT_ABBRS:
            continue
        if len(tok) <= 1:
            continue
        # Allow pure T0 / R7 etc
        if re.fullmatch(r"[TR][0-9]+", tok):
            continue
        hits.append(tok)
    return hits


def run(verify_only: bool = False):
    bis_path = DATA_DIR / "bis_catalog.json"
    idb_path = DATA_DIR / "items_db.json"
    dmeta_src = ROUTES_SPEC_DATA / "dungeons_meta.json"
    routes_src = ROUTES_SPEC_DATA / "pre60_dungeon_routes.json"
    patches_src = ROUTES_SPEC_DATA / "req_level_patches.json"
    dmeta_dst = DATA_DIR / "dungeons_meta.json"
    routes_dst = DATA_DIR / "pre60_dungeon_routes.json"

    catalog = json.loads(bis_path.read_text(encoding="utf-8"))
    items_db = json.loads(idb_path.read_text(encoding="utf-8"))
    patches_data = json.loads(patches_src.read_text(encoding="utf-8"))

    if not verify_only:
        # 1. Copy route datasets
        shutil.copy2(dmeta_src, dmeta_dst)
        shutil.copy2(routes_src, routes_dst)
        routes_data = json.loads(routes_dst.read_text(encoding="utf-8"))

        # 2. Apply req_level_patches metadata to items_db (NEVER set T0.5 req_level to 60!)
        for p in patches_data["patches"]:
            iid_str = str(p["item_id"])
            if iid_str not in items_db:
                continue
            item = items_db[iid_str]
            is_t05 = p["category"] == "t05" or bool(item.get("is_t05"))
            if is_t05:
                item["req_level"] = 0
            else:
                new_lv = p.get("new_req_level")
                item["req_level"] = new_lv if isinstance(new_lv, int) else 0
            item["req_level_category"] = p["category"]
            item["req_level_status"] = p["status"]
            item["req_level_note"] = p["note"]

        # 3. Apply 3 source_prefix_corrections
        for iid_str, item in items_db.items():
            if iid_str == "18681" and not item.get("dropped_by_cn"):
                item["dropped_by_cn"] = "通灵学院 · 首领掉落"
            if item.get("dropped_by_cn"):
                item["dropped_by_cn"] = localize_text(item["dropped_by_cn"])
            if item.get("t0_origin") and item["t0_origin"].get("drop_text_cn"):
                item["t0_origin"]["drop_text_cn"] = localize_text(item["t0_origin"]["drop_text_cn"])
            if item.get("t0_origin") and item["t0_origin"].get("dungeon_cn"):
                item["t0_origin"]["dungeon_cn"] = localize_text(item["t0_origin"]["dungeon_cn"])

        def fix_source_for_id(item_id: int, text: str) -> str:
            if item_id == 280045 and "黑石塔" in text:
                return "塑造者之台（无限服新本） · 恐角龙母（掉率 32.96%）"
            if item_id == 11782 and "黑石塔" in text:
                return "黑石深渊 · 典狱官斯迪尔基斯（掉率 22.98%）"
            if item_id == 18681 and ("黑石塔" in text or text.strip() == "通灵学院"):
                return "通灵学院 · 首领掉落"
            return text

        # 4. Localize bis_catalog.json
        if catalog.get("pix_vendor_note"):
            catalog["pix_vendor_note"] = localize_text(catalog["pix_vendor_note"])

        for spec_id, sdata in catalog["specs"].items():
            sp = sdata["stat_priority"]
            sp["priority_text"] = translate_priority_text(sp.get("priority_text", ""))
            sp["hit_cap_text"] = translate_hit_cap(sp.get("hit_cap_text"))
            sp["talent_build"] = translate_talent_build(sp.get("talent_build"))
            for w in sp.get("weights", []):
                w["cap_note"] = translate_cap_note(w.get("cap_note", ""))
            if sdata.get("unverified"):
                sdata["unverified"] = [localize_text(u) for u in sdata["unverified"]]

            for fk, fd in sdata["factions"].items():
                ca = fd["cap_audit"]
                ca["hit_cap_text_en"] = translate_hit_cap(ca.get("hit_cap_text_en"))
                for sl in fd["slots"]:
                    sl["enchant"] = translate_enchant(sl.get("enchant", ""))
                    for ch in sl["choices"]:
                        ch["source_text_cn"] = localize_text(fix_source_for_id(ch["item_id"], ch.get("source_text_cn", "")))
                        if ch.get("note"):
                            ch["note"] = localize_text(ch["note"])
                for bp in fd.get("boe_list", []):
                    bp["source_text_cn"] = localize_text(fix_source_for_id(bp["item_id"], bp.get("source_text_cn", "")))
                    if bp.get("reason"):
                        bp["reason"] = localize_text(bp["reason"])

        # 5. Localize pre60_dungeon_routes.json
        for spec_id, facs in routes_data["routes"].items():
            for fk, rd in facs.items():
                for st in rd.get("stops", []):
                    for it in st.get("items", []):
                        it["source_text_cn"] = localize_text(fix_source_for_id(it["item_id"], it.get("source_text_cn", "")))
                        if it.get("note"):
                            it["note"] = localize_text(it["note"])
                for sc in rd.get("boe_t0_shortcuts", []):
                    if sc.get("drop_text_cn"):
                        sc["drop_text_cn"] = localize_text(sc["drop_text_cn"])
                if rd.get("excluded_non_dungeon_items"):
                    rd["excluded_non_dungeon_items"] = [localize_text(x) for x in rd["excluded_non_dungeon_items"]]
                if rd.get("unverified"):
                    rd["unverified"] = [localize_text(x) for x in rd["unverified"]]

        bis_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        idb_path.write_text(json.dumps(items_db, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        routes_dst.write_text(json.dumps(routes_data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print("[OK] Wrote updated bis_catalog.json, items_db.json, dungeons_meta.json, pre60_dungeon_routes.json")
    else:
        routes_data = json.loads(routes_dst.read_text(encoding="utf-8"))

    # === Automated Invariant & Localization Assertions ===
    validate_news()

    # Check raw text for forbidden domains
    for p in [bis_path, idb_path, dmeta_dst, routes_dst]:
        txt = p.read_text(encoding="utf-8")
        assert "foreverdb.net" not in txt, f"{p.name} contains foreverdb.net!"

    # Check T0.5 req_level invariant
    t05_lv60 = [iid for iid, it in items_db.items() if it.get("is_t05") and it.get("req_level") == 60]
    assert not t05_lv60, f"T0.5 items wrongly set to req_level 60: {t05_lv60[:10]}"
    t05_count = sum(1 for it in items_db.values() if it.get("is_t05"))
    assert t05_count == 144, f"Expected 144 T0.5 items, got {t05_count}"
    for fid in FORBIDDEN_IDS:
        assert str(fid) not in items_db, f"Forbidden ID {fid} in items_db.json!"
    assert "[Tor'Rel]" not in json.dumps(items_db, ensure_ascii=False), "[Tor'Rel] still present in items_db.json"
    assert all("Tor'Rel" not in (it.get("dropped_by_cn") or "") for it in items_db.values()), "Tor'Rel in dropped_by_cn"

    # Check bis_catalog localization & prefix fixes
    assert len(catalog["specs"]) == 35, f"Expected 35 specs, got {len(catalog['specs'])}"
    en_leaks = []
    for sid, sdata in catalog["specs"].items():
        sp = sdata["stat_priority"]
        for fld in ["priority_text", "hit_cap_text", "talent_build"]:
            val = sp.get(fld) or ""
            if re.search(r"[A-Za-z]", val):
                en_leaks.append((sid, fld, val))
        for w in sp.get("weights", []):
            cn = w.get("cap_note") or ""
            if re.search(r"[A-Za-z]", cn):
                en_leaks.append((sid, "cap_note", cn))
        for fk, fd in sdata["factions"].items():
            for sl in fd["slots"]:
                enc = sl.get("enchant") or ""
                if re.search(r"[A-Za-z]", enc):
                    en_leaks.append((sid, fk, sl["slot"], "enchant", enc))
                for ch in sl["choices"]:
                    if ch["item_id"] in (280045, 11782, 18681):
                        assert "黑石塔" not in ch["source_text_cn"], f"Prefix fix missed on {ch['item_id']}: {ch['source_text_cn']}"
                    bad = find_bad_english(ch.get("source_text_cn", ""))
                    if bad:
                        en_leaks.append((sid, fk, ch["item_id"], "source_text_cn", ch["source_text_cn"], bad))
            for bp in fd.get("boe_list", []):
                if bp["item_id"] in (280045, 11782, 18681):
                    assert "黑石塔" not in bp["source_text_cn"], f"BoE prefix fix missed on {bp['item_id']}"
                bad = find_bad_english(bp.get("source_text_cn", ""))
                if bad:
                    en_leaks.append((sid, fk, bp["item_id"], "boe_src", bp["source_text_cn"], bad))

    # Check pre60_dungeon_routes invariants & localization
    route_count = 0
    for sid, facs in routes_data["routes"].items():
        for fk, rd in facs.items():
            route_count += 1
            for st in rd["stops"]:
                for it in st["items"]:
                    iid = it["item_id"]
                    assert iid not in FORBIDDEN_IDS, f"Forbidden ID {iid} in routes!"
                    assert str(iid) in items_db, f"Missing item ID {iid} in items_db!"
                    assert not items_db[str(iid)].get("is_boe"), f"BoE item {iid} leaked into stops!"
                    if it.get("t05_target_id"):
                        assert it["t05_target_id"] not in FORBIDDEN_IDS
                        assert str(it["t05_target_id"]) in items_db
                    bad = find_bad_english(it.get("source_text_cn", ""))
                    if bad:
                        en_leaks.append(("route", sid, fk, iid, it["source_text_cn"], bad))
            for sc in rd.get("boe_t0_shortcuts", []):
                assert str(sc["t0_id"]) in items_db, f"Missing boe_t0_shortcut t0_id {sc['t0_id']}"
                assert str(sc["t05_target_id"]) in items_db, f"Missing boe_t0_shortcut t05_target_id {sc['t05_target_id']}"
                assert sc.get("price_text_cn") != "0", f"Shortcut price is '0': {sc}"

    assert route_count == 70, f"Expected 70 routes, got {route_count}"
    if en_leaks:
        print("[FAIL] Unlocalized English strings detected:")
        for x in en_leaks[:20]:
            print(" ", x)
        sys.exit(1)

    print(f"[OK] All assertions passed: 35 specs, 70 routes, 144 T0.5 (req_level=0), 0 BoE leaks, 0 forbidden IDs, 0 English leaks!")


if __name__ == "__main__":
    run(verify_only="--verify-only" in sys.argv)
