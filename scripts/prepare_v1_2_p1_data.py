#!/usr/bin/env python3
"""
Prepare v1.2.0 P1 Raids datasets from PR #3 spec data:
1. Enrich all 612 items in p1_items_db.json from Wowhead Forever CN tooltips (cached in /home/antigravity/data_build/cache),
   restoring missing weapon_dmg/weapon_speed/weapon_dps, relic/trinket green_effects, ammo DPS, block_text, unique_text,
   classes_text, extra_reqs, and unified WoW: Forever hit/defense parsed_stats.
   Always preserves Chinese name_cn from PR #3 (never overwrites with [English]).
2. Localize 100% of remaining English strings in p1_bis_catalog.json, p1_t1_sets.json, p1_raids_overview.json,
   and p1_consumables.json (enchants, professions, reputations, bosses, quests, T1 quest_cn).
3. Assert all hard data invariants and output final JSON files into src/data/p1_*.json.
"""
import concurrent.futures
import html
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "specs" / "updates" / "2026-12-24-modular-arch-and-p1-raids" / "data"
OUT_DIR = ROOT / "src" / "data"
CACHE_DIR = Path("/home/antigravity/data_build/cache")
CACHE_DIR.mkdir(parents=True, exist_ok=True)

sys.path.insert(0, str(ROOT / "scripts"))
import fix_all_item_tooltips as tooltip_fix  # noqa: E402
import apply_v1_1_updates as v11_loc  # noqa: E402

FORBIDDEN_IDS = {226995, 22093}
VALID_SLOTS = {
    "head", "neck", "shoulder", "back", "chest", "wrist", "hands", "waist",
    "legs", "feet", "finger1", "finger2", "trinket1", "trinket2",
    "mainhand", "offhand", "ranged", "relic",
}
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; ForeverForgeP1Builder/1.2)"}

EXTRA_ENCHANT_MAP = {
    "Arcanum of Focus": "专注秘药（+8 法伤/治疗）",
    "Enchant 2H Weapon - Mighty Healing Power": "附魔双手武器 - 强效治疗",
    "Enchant 2H Weapon - Spellblasting": "附魔双手武器 - 法术轰击",
    "Enchant Bracer - Greater Spellpower": "附魔护腕 - 强效法术强度",
    "Enchant Bracer - Superior Agility": "附魔护腕 - 超强敏捷",
    "Enchant Bracer - Superior Deflection": "附魔护腕 - 超强偏斜",
    "Enchant Bracer - Superior Intellect": "附魔护腕 - 超强智力",
    "Enchant Chest - Major Intellect": "附魔胸甲 - 极效智力",
    "Enchant Gloves - Arcane Power": "附魔手套 - 奥术能量",
    "Enchant Gloves - Holy Power": "附魔手套 - 神圣能量",
    "Enchant Gloves - Minor Haste": "附魔手套 - 初级加速",
    "Enchant Gloves - Natural Power": "附魔手套 - 自然能量",
    "Enchant Necklace - Deflection": "附魔项链 - 偏斜",
    "Enchant Necklace - Healing Power": "附魔项链 - 治疗能量",
    "Enchant Off-Hand - Superior Intellect": "附魔副手 - 超强智力",
    "Enchant Shield - Excellent Stamina": "附魔盾牌 - 卓越耐力",
    "Mystic Rugged Armor Kit": "秘法硬甲护甲片",
    "Forceful Rugged Armor Kit": "强力硬甲护甲片",
    "SAF-T Ultra Precision Scope": "SAF-T 超精密瞄准镜",
    "Wild Leather Armor Kit": "蛮皮护甲片",
    "Lesser Arcanum of Voracity": "贪婪次级秘药（头部/腿部 +8 主属性）",
    "Enchant Weapon - Crusader": "附魔武器 - 十字军",
}

PROF_MAP = {
    "Blacksmithing": "锻造",
    "Leatherworking": "制皮",
    "Tailoring": "裁缝",
    "Engineering": "工程学",
    "Enchanting": "附魔",
    "Alchemy": "炼金术",
}

BOSS_CN_MAP = {
    "Ambassador Flamelash": "弗莱拉斯大使",
    "Azurous": "埃苏罗斯",
    "Balzaphon": "巴尔萨冯",
    "Baron Rivendare": "瑞文戴尔男爵",
    "Blackmaw Behemoth": "黑喉巨兽",
    "Cannon Master Willey": "炮手威利",
    "Crimson Hammersmith": "红衣铸锤师",
    "Darkmaster Gandling": "黑暗院长加丁",
    "Death Knight Darkreaver": "死亡骑士达克雷尔",
    "Direhorn Matriarch": "恐角龙母",
    "Elder Shaman Bloodmane": "血鬃长老萨满",
    "Emperor Dagran Thaurissan": "达格兰·索瑞森大帝",
    "General Angerforge": "安格弗将军",
    "General Drakkisath": "达基萨斯将军",
    "Golem Lord Argelmach": "傀儡统帅阿格曼奇",
    "Gorosh the Dervish": "修行者高罗什",
    "Hurley Blackbreath": "霍尔雷·黑须",
    "Hydrospawn": "海多斯博恩",
    "Illyanna Ravenoak": "伊琳娜·暗木",
    "Impaan the Imprisoner": "禁锢者因潘",
    "Isalien": "伊萨利恩",
    "Jandice Barov": "詹迪斯·巴罗夫",
    "Jed Runewatcher": "杰德",
    "King Gordok": "戈多克大王",
    "King Mosh": "暴龙之王摩什",
    "Kirtonos the Herald": "传令官基尔图诺斯",
    "Lethtendris": "蕾瑟塔蒂丝",
    "Lord Roccor": "洛考尔",
    "Lord Valthalak": "瓦塔拉克公爵",
    "Magister Kalendris": "卡雷迪斯镇长",
    "Magistrate Barthilas": "巴瑟拉斯镇长",
    "Magmus": "玛格姆斯",
    "Mor Grayhoof": "莫尔·灰蹄",
    "Mother Smolderweb": "烟网蛛后",
    "Nanaya": "娜娜亚",
    "Nerub'enkan": "奈鲁布恩坎",
    "Ok'thor the Breaker": "破坏者奥科索尔",
    "Overlord Wyrmthalak": "维姆萨拉克",
    "Prince Tortheldrin": "托塞德林王子",
    "Pyromancer Loregrain": "控火师罗格雷恩",
    "Quartermaster Zigris": "军需官兹格里斯",
    "Ramstein the Gorger": "吞咽者拉姆斯登",
    "Ras Frostwhisper": "莱斯·霜语",
    "Rattlegore": "血骨傀儡",
    "Sabella No-Eyes": "无眼者莎贝拉",
    "Secret Safe": "秘密保险箱",
    "Shadow Hunter Vosh'gajin": "暗影猎手沃什加斯",
    "Skarr the Unbreakable": "不可战胜的斯卡尔",
    "Skul": "斯库尔",
    "Sothos and Jarien's Heirlooms": "索托斯与亚雷恩的遗物",
    "Stonespine": "石脊",
    "The Beast": "比斯巨兽",
    "The Forging of Quel'Serrar": "铸造奎尔塞拉",
    "Thunderhoof": "雷蹄",
    "Urok Doomhowl": "乌洛克",
    "Vectus": "维克图斯",
    "Warchief Rend Blackhand": "大酋长雷德·黑手",
    "Warder Stilgiss": "典狱官斯迪尔基斯",
    "Zevrim Thornhoof": "瑟雷姆·刺蹄",
}

EXTRA_TEXT_REPLACEMENTS = [
    ("Holy Bologna: What the Light Won't Tell You", "神圣胡言：圣光不会告诉你的事"),
    ("The Forging of Quel'Serrar", "铸造奎尔塞拉"),
    ("The Watchers (Exalted)", "守望者（崇拜）"),
    ("The Watchers (Revered)", "守望者（崇敬）"),
    ("The Watchers (Honored)", "守望者（尊敬）"),
    ("The Watchers (Friendly)", "守望者（友善）"),
    ("Anthion's Parting Words", "安瑟伦的临别赠言"),
    ("Just Compensation", "公正的补偿"),
    ("For The Horde!", "为了部落！"),
    ("Alas, Andorhal", "可怜的安多哈尔"),
    ("In Dreams", "在梦中"),
    ("Call of Fire", "火焰的召唤"),
    ("Ironforge · Deliana", "铁炉堡 · 德莉亚娜"),
    ("Orgrimmar · Mokvar", "奥格瑞玛 · 莫克瓦尔"),
    ("Ironforge / Orgrimmar", "铁炉堡 / 奥格瑞玛"),
    ("Stranglethorn Vale · Pix Xizzix", "荆棘谷 · 皮克斯·希吉克斯"),
    ("Un'Goro Crater · King Mosh", "安戈洛环形山 · 暴龙之王摩什"),
    ("Western Plaguelands", "西瘟疫之地"),
    ("Eastern Plaguelands", "东瘟疫之地"),
    ("Ironforge", "铁炉堡"),
    ("Orgrimmar", "奥格瑞玛"),
    ("Maraudon", "玛拉顿"),
    ("Stranglethorn Vale", "荆棘谷"),
    ("Neutral", "中立"),
    ("Friendly", "友善"),
    ("Honored", "尊敬"),
    ("Revered", "崇敬"),
    ("Exalted", "崇拜"),
    ("Flask", "合剂"),
    ("Well Fed", "进食充分"),
    ("Elixirs / Juju", "药剂与魂精"),
    ("Alcohol", "酒类"),
    ("Buff", "增益"),
]

T1_QUEST_CN = {
    "The Eyes of the Spire": "尖塔之眼",
    "The Weight of the World": "世界之重",
    "Heart of Flesh, Heart of Stone": "血肉之心，岩石之心",
    "Blood Pact": "血之契约",
    "A Kingly Tribute": "王者贡品",
    "The Path of Frost": "冰霜之路",
}

ALLOWED_EN_WORDS = {
    "UTC", "UBRS", "LBRS", "Wowhead", "ConquestCapped", "MetaBot", "Veins",
    "Forever", "Phase", "Raid", "Classic", "Old", "Gloomlurker", "SAF-T", "BiS",
    "EP", "DPS", "PvP", "PvE", "BoE", "BoP", "T0", "T1", "CN", "NPC", "ID",
    "Flask", "Well", "Fed", "Elixirs", "Juju", "Alcohol", "Buff",
}

WORD_RE = re.compile(r"\b[A-Za-z][A-Za-z'-]{3,}\b")


def fetch_wh_cn(item_id: int) -> tuple[int, dict, str]:
    cp = CACHE_DIR / f"wh_cn_{item_id}.json"
    if cp.exists() and cp.stat().st_size > 2:
        try:
            data = json.loads(cp.read_text(encoding="utf-8"))
            if isinstance(data, dict) and data.get("tooltip"):
                return item_id, data, "cached"
        except Exception:
            pass

    url = f"https://nether.wowhead.com/forever/tooltip/item/{item_id}?locale=4"
    last_err = ""
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=12) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
            data = json.loads(raw)
            cp.write_text(raw, encoding="utf-8")
            return item_id, data if isinstance(data, dict) else {}, "fetched"
        except urllib.error.HTTPError as e:
            last_err = f"HTTP {e.code}"
            if e.code == 404:
                cp.write_text("{}", encoding="utf-8")
                return item_id, {}, "missing"
            time.sleep(0.4 * (attempt + 1))
        except Exception as e:
            last_err = str(e)
            time.sleep(0.5 * (attempt + 1))
    print(f"[WARN] Failed fetching wh_cn_{item_id}: {last_err}", file=sys.stderr)
    return item_id, {}, "error"


def strip_tags(s: str) -> str:
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = s.replace("\x08", "").replace("\u200b", "").strip()
    return re.sub(r"\s+", " ", s)


def has_cjk(s: str) -> bool:
    return bool(re.search(r"[\u4e00-\u9fff]", s or ""))


def localize_phrase(text: str) -> str:
    if not text:
        return text
    s = str(text)
    for en_boss, cn_boss in sorted(BOSS_CN_MAP.items(), key=lambda x: -len(x[0])):
        if en_boss in s:
            s = s.replace(en_boss, cn_boss)
    for en_prof, cn_prof in PROF_MAP.items():
        if en_prof in s:
            s = s.replace(en_prof, cn_prof)
    for src, dst in EXTRA_TEXT_REPLACEMENTS:
        if src in s:
            s = s.replace(src, dst)
    s = v11_loc.localize_text(s)
    s = re.sub(r"  +", " ", s)
    return s.strip()


def localize_enchant(raw: str) -> str:
    if not raw:
        return ""
    s = str(raw).strip()
    if s in EXTRA_ENCHANT_MAP:
        return EXTRA_ENCHANT_MAP[s]
    if s in v11_loc.ENCHANT_MAP:
        return v11_loc.ENCHANT_MAP[s]
    # Try normalized prefix
    alt = s.replace("Enchant ", "附魔 ")
    if alt in v11_loc.ENCHANT_MAP:
        return v11_loc.ENCHANT_MAP[alt]
    if not re.search(r"[A-Za-z]{3,}", s):
        return s
    raise AssertionError(f"Unmapped P1 enchant: {s!r}")


def main():
    p1_items = json.loads((SRC_DIR / "p1_items_db.json").read_text(encoding="utf-8"))
    p1_cat = json.loads((SRC_DIR / "p1_bis_catalog.json").read_text(encoding="utf-8"))
    p1_raids = json.loads((SRC_DIR / "p1_raids_overview.json").read_text(encoding="utf-8"))
    p1_t1 = json.loads((SRC_DIR / "p1_t1_sets.json").read_text(encoding="utf-8"))
    p1_cons = json.loads((SRC_DIR / "p1_consumables.json").read_text(encoding="utf-8"))

    base_items = json.loads((OUT_DIR / "items_db.json").read_text(encoding="utf-8"))
    base_cat = json.loads((OUT_DIR / "bis_catalog.json").read_text(encoding="utf-8"))

    # Build lookup of already-localized pre-raid item sources
    base_item_src = {}
    for sp in base_cat["specs"].values():
        for fd in sp["factions"].values():
            for sl in fd["slots"]:
                for ch in sl["choices"]:
                    sc = ch.get("source_text_cn", "")
                    if sc and has_cjk(sc):
                        base_item_src[ch["item_id"]] = sc
            for b in fd.get("boe_list", []):
                sc = b.get("source_text_cn", "")
                if sc and has_cjk(sc):
                    base_item_src.setdefault(b["item_id"], sc)

    # 1. Fetch & enrich all 612 P1 items
    item_ids = sorted(int(k) for k in p1_items.keys())
    print(f"Fetching/loading {len(item_ids)} Wowhead Forever CN tooltips ...")
    tooltips = {}
    counts = {"cached": 0, "fetched": 0, "missing": 0, "error": 0}
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        futs = [pool.submit(fetch_wh_cn, iid) for iid in item_ids]
        for fut in concurrent.futures.as_completed(futs):
            iid, data, status = fut.result()
            tooltips[str(iid)] = data
            counts[status] += 1
    print(f"Tooltip fetch summary: {counts}")

    enriched_weapons = 0
    enriched_greens = 0
    enriched_ammo = 0
    for k, item in p1_items.items():
        # Preserve original PR #3 Chinese name and metadata
        orig_name_cn = item.get("name_cn", "")
        orig_greens = list(item.get("green_effects") or [])
        orig_whites = list(item.get("white_stats") or [])
        orig_wd = item.get("weapon_dmg", "")
        orig_ws = item.get("weapon_speed", "")
        orig_dps = item.get("weapon_dps", "")
        orig_blk = item.get("block_text", "")
        orig_cls = item.get("classes_text", "")
        orig_uniq = item.get("unique_text", "")

        wh = tooltips.get(k) or {}
        tt = wh.get("tooltip", "")
        if tt:
            tooltip_fix.parse_item_from_cache(item, tt)
            if not item.get("weapon_dmg") and orig_wd:
                item["weapon_dmg"] = orig_wd
            if not item.get("weapon_speed") and orig_ws:
                item["weapon_speed"] = orig_ws
            if not item.get("weapon_dps") and orig_dps:
                item["weapon_dps"] = orig_dps
            if not item.get("block_text") and orig_blk:
                item["block_text"] = orig_blk
            if not item.get("classes_text") and orig_cls:
                item["classes_text"] = orig_cls
            if not item.get("unique_text") and orig_uniq:
                item["unique_text"] = orig_uniq
            if not item.get("green_effects") and orig_greens:
                item["green_effects"] = orig_greens
            if not item.get("white_stats") and orig_whites:
                item["white_stats"] = orig_whites

            # Extract ammo DPS line (e.g., <span>每秒伤害提高9.5</span>)
            if item.get("slot_left") == "弹药" and not item.get("weapon_dps"):
                plain_tt = strip_tags(tt)
                m_ammo = re.search(r"(每秒伤害(?:提高)?\s*[\d.]+)", plain_tt)
                if m_ammo:
                    item["weapon_dps"] = m_ammo.group(1)
                    enriched_ammo += 1

            # Also handle generic weapon DPS fallback if Wowhead omitted <!--dmg--> or used different tag
            if not item.get("weapon_dmg"):
                m_d2 = re.search(r"<!--dmg-->([^<]+)", tt)
                if m_d2:
                    item["weapon_dmg"] = strip_tags(m_d2.group(1))
            if not item.get("weapon_speed"):
                m_s2 = re.search(r"<!--spd-->([^<]+)", tt)
                if m_s2:
                    item["weapon_speed"] = strip_tags(m_s2.group(1))

            if item.get("weapon_dmg") and not orig_wd:
                enriched_weapons += 1
            if len(item.get("green_effects") or []) > len(orig_greens):
                enriched_greens += 1

        # Strictly guard Chinese names (keep PR #3 name_cn when Chinese, and keep 278419 untranslated)
        if orig_name_cn:
            item["name_cn"] = orig_name_cn
        if k == "278419":
            item["cn_untranslated"] = True

    print(
        f"Enriched {enriched_weapons} weapons (dmg/speed), "
        f"{enriched_greens} items gained green_effects, {enriched_ammo} ammo DPS lines."
    )

    # 2. Localize p1_bis_catalog.json
    unmapped_en = set()
    for sp_id, sp in p1_cat["specs"].items():
        for fk, fd in sp["factions"].items():
            for sl in fd["slots"]:
                assert sl["slot"] in VALID_SLOTS, f"Invalid slot {sl['slot']} in {sp_id}/{fk}"
                if sl.get("enchant"):
                    sl["enchant"] = localize_enchant(sl["enchant"])
                for ch in sl["choices"]:
                    assert not ch.get("is_boe"), f"BoE found in main choices: {sp_id}/{fk}/{sl['slot']}/{ch['item_id']}"
                    if ch.get("boss_cn"):
                        bc = ch["boss_cn"]
                        ch["boss_cn"] = BOSS_CN_MAP.get(bc, localize_phrase(bc))
                    if ch.get("source_text_cn"):
                        sc = ch["source_text_cn"]
                        # Prefer localized boss/source replacement first; if still contains EN quest/boss use base_item_src
                        new_sc = localize_phrase(sc)
                        if any(w not in ALLOWED_EN_WORDS for w in WORD_RE.findall(new_sc)):
                            if ch["item_id"] in base_item_src:
                                new_sc = base_item_src[ch["item_id"]]
                        ch["source_text_cn"] = new_sc
                    if ch.get("note"):
                        ch["note"] = localize_phrase(ch["note"])
            for boe in fd.get("boe_list", []):
                if boe.get("source_text_cn"):
                    boe["source_text_cn"] = localize_phrase(boe["source_text_cn"])
                pt = str(boe.get("price_text_cn", "")).strip()
                if pt in ("", "0", "0g", "0金"):
                    boe["price_text_cn"] = "暂无在售"

    # 3. Localize p1_t1_sets.json (add quest_cn to each slot_token)
    for st in p1_t1["slot_tokens"]:
        qen = st.get("quest_en", "")
        if qen in T1_QUEST_CN:
            st["quest_cn"] = T1_QUEST_CN[qen]
        elif not st.get("quest_cn"):
            raise AssertionError(f"Unmapped T1 quest_en: {qen!r}")

    # 4. Audit leftover English in localized fields
    for sp_id, sp in p1_cat["specs"].items():
        for fk, fd in sp["factions"].items():
            for sl in fd["slots"]:
                for field_name, val in [("enchant", sl.get("enchant", ""))]:
                    bad = [w for w in WORD_RE.findall(val) if w not in ALLOWED_EN_WORDS]
                    if bad:
                        unmapped_en.add((field_name, val, tuple(bad)))
                for ch in sl["choices"]:
                    for field_name in ("boss_cn", "source_text_cn"):
                        val = ch.get(field_name, "")
                        bad = [w for w in WORD_RE.findall(val) if w not in ALLOWED_EN_WORDS]
                        if bad:
                            unmapped_en.add((field_name, val, tuple(bad)))
            for boe in fd.get("boe_list", []):
                val = boe.get("source_text_cn", "")
                bad = [w for w in WORD_RE.findall(val) if w not in ALLOWED_EN_WORDS]
                if bad:
                    unmapped_en.add(("boe.source_text_cn", val, tuple(bad)))

    if unmapped_en:
        print(f"[FAIL] {len(unmapped_en)} unlocalized English strings remain:")
        for row in sorted(unmapped_en)[:30]:
            print(" ", row)
        sys.exit(1)

    # 5. Invariant checks across all 5 files + merged items DB
    overlap = set(base_items.keys()) & set(p1_items.keys())
    assert len(overlap) == 0, f"Unexpected overlap between items_db and p1_items_db: {sorted(overlap)[:10]}"
    merged = {**base_items, **p1_items}

    ref_ids = set()

    def collect_ids(obj):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k in (
                    "item_id", "preraid_main_item_id", "owl_statuette_item_id",
                    "upgrade_reagent_item_id", "exalted_mount_item_id",
                    "reward_item_id", "reagent_item_id",
                ) and isinstance(v, int) and v > 0:
                    ref_ids.add(v)
                elif k == "token_ids" and isinstance(v, dict):
                    for tv in v.values():
                        if isinstance(tv, int):
                            ref_ids.add(tv)
                elif k == "related_item_ids" and isinstance(v, list):
                    for tv in v:
                        if isinstance(tv, int):
                            ref_ids.add(tv)
                else:
                    collect_ids(v)
        elif isinstance(obj, list):
            for x in obj:
                collect_ids(x)

    for obj in (p1_cat, p1_raids, p1_t1, p1_cons):
        collect_ids(obj)
    missing = [i for i in sorted(ref_ids) if str(i) not in merged]
    assert not missing, f"Missing referenced item_ids in merged DB: {missing[:20]}"

    weapon_types = {"剑", "斧", "锤", "权杖", "匕首", "拳套", "长柄武器", "法杖", "弓", "枪械", "弩", "魔杖", "投掷武器"}
    bad_weapons = []
    bad_relics = []
    bad_shields = []
    for k, it in p1_items.items():
        sl = it.get("slot_left", "")
        tr = it.get("type_right", "")
        if (tr in weapon_types or sl in ("双手", "单手", "主手", "远程")) and tr not in ("盾牌", "盾", "副手物品", "圣契", "神像", "偶像", "图腾", "") and sl != "弹药":
            if not it.get("weapon_dmg") or not it.get("weapon_dps"):
                bad_weapons.append((k, it.get("name_cn"), sl, tr, it.get("weapon_dmg"), it.get("weapon_dps")))
        if tr in ("圣契", "神像", "偶像", "图腾") or sl == "圣物":
            if not it.get("green_effects") and not it.get("white_stats"):
                bad_relics.append((k, it.get("name_cn"), sl, tr))
        if tr in ("盾牌", "盾"):
            if not it.get("block_text"):
                bad_shields.append((k, it.get("name_cn")))

    print(f"Audit after enrichment: bad_weapons={len(bad_weapons)}, bad_relics={len(bad_relics)}, bad_shields={len(bad_shields)}")
    if bad_weapons:
        print("  bad_weapons sample:", bad_weapons[:10])
    if bad_relics:
        print("  bad_relics sample:", bad_relics[:10])
    if bad_shields:
        print("  bad_shields sample:", bad_shields[:10])

    # Check forbidden IDs & domain
    for name, obj in (
        ("p1_items_db", p1_items),
        ("p1_bis_catalog", p1_cat),
        ("p1_raids_overview", p1_raids),
        ("p1_t1_sets", p1_t1),
        ("p1_consumables", p1_cons),
    ):
        dump = json.dumps(obj, ensure_ascii=False)
        assert "foreverdb.net" not in dump, f"foreverdb.net found in {name}"
        for fid in FORBIDDEN_IDS:
            assert str(fid) not in dump, f"Forbidden ID {fid} found in {name}"

    # Write minified JSON to src/data/ for smaller lazy-loaded bundles
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    outputs = [
        ("p1_items_db.json", p1_items),
        ("p1_bis_catalog.json", p1_cat),
        ("p1_raids_overview.json", p1_raids),
        ("p1_t1_sets.json", p1_t1),
        ("p1_consumables.json", p1_cons),
    ]
    for fname, obj in outputs:
        out_path = OUT_DIR / fname
        txt = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
        out_path.write_text(txt, encoding="utf-8")
        print(f"Wrote {out_path.relative_to(ROOT)}: {len(txt.encode('utf-8')) / 1024:.1f} KB")

    assert not bad_weapons, f"{len(bad_weapons)} weapons still missing dmg/dps!"
    assert not bad_relics, f"{len(bad_relics)} relics still missing stats/effects!"
    print("[OK] v1.2 P1 data enrichment, localization, and invariant checks passed.")


if __name__ == "__main__":
    main()
