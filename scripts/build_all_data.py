#!/usr/bin/env python3
"""
Build authoritative all-class WoW: Forever Pre-Raid BiS catalog & items database.
Outputs:
  - /home/antigravity/src/data/items_db.json
  - /home/antigravity/src/data/bis_catalog.json
"""
import concurrent.futures
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
BASE_PKG = REPO_ROOT / "specs" / "baseline"
CACHE_DIR = REPO_ROOT / "data_build" / "cache"
OUT_DIR = REPO_ROOT / "src" / "data"
CACHE_DIR.mkdir(parents=True, exist_ok=True)
OUT_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; WoWForeverBiSGuide/1.0)"}

# === Static authoritative mappings ===

BOSS_DUNGEON_CN = {
    "达基萨斯将军": "黑石塔上层（UBRS）",
    "比斯巨兽": "黑石塔上层（UBRS）",
    "大酋长雷德·黑手": "黑石塔上层（UBRS）",
    "盖斯": "黑石塔上层（UBRS）",
    "烈焰卫士艾博希尔": "黑石塔上层（UBRS）",
    "索拉卡·火冠": "黑石塔上层（UBRS）",
    "古拉鲁克": "黑石塔上层（UBRS）",
    "瓦塔拉克公爵": "黑石塔上层（UBRS · T0.5任务召唤）",
    "黑暗院长加丁": "通灵学院（Scholomance）",
    "传令官基尔图诺斯": "通灵学院（Scholomance）",
    "莱斯·霜语": "通灵学院（Scholomance）",
    "拉斯·霜语": "通灵学院（Scholomance）",
    "血骨傀儡": "通灵学院（Scholomance）",
    "瑟尔林·卡斯迪诺夫教授": "通灵学院（Scholomance）",
    "詹迪斯·巴罗夫": "通灵学院（Scholomance）",
    "博学者普克尔特": "通灵学院（Scholomance）",
    "伊露希亚·巴罗夫": "通灵学院（Scholomance）",
    "拉文尼亚": "通灵学院（Scholomance）",
    "阿莱克斯·巴罗夫": "通灵学院（Scholomance）",
    "马杜克·布莱克波尔": "通灵学院（Scholomance）",
    "瑞文戴尔男爵": "斯坦索姆（亡灵区）",
    "大十字军战士达索汉": "斯坦索姆（血色区）",
    "巴纳扎尔": "斯坦索姆（血色区）",
    "残忍的提米": "斯坦索姆（血色区）",
    "悲惨的提米": "斯坦索姆（血色区）",
    "炮手威利": "斯坦索姆（血色区）",
    "档案管理员加尔福特": "斯坦索姆（血色区）",
    "苍白的玛勒基": "斯坦索姆（亡灵区）",
    "吞咽者拉姆斯登": "斯坦索姆（亡灵区）",
    "奈鲁布恩坎": "斯坦索姆（亡灵区）",
    "安娜丝塔丽男爵夫人": "斯坦索姆（亡灵区）",
    "不可宽恕者": "斯坦索姆（前门）",
    "弗雷斯特恩": "斯坦索姆（前门）",
    "指挥官沃恩": "黑石塔下层（LBRS）",
    "维姆萨拉克": "黑石塔下层（LBRS）",
    "暗影猎手沃什加斯": "黑石塔下层（LBRS）",
    "欧莫克大王": "黑石塔下层（LBRS）",
    "烟网蛛后": "黑石塔下层（LBRS）",
    "奴役者基兹鲁尔": "黑石塔下层（LBRS）",
    "达格兰·索瑞森大帝": "黑石深渊（BRD）",
    "修行者高罗什": "黑石深渊（BRD · 环形竞技场）",
    "托塞德林王子": "厄运之槌（西区）",
    "奥兹恩": "厄运之槌（东区）",
    "伊萨利恩": "厄运之槌（西区）",
    "水生之灵": "厄运之槌（东区）",
    "工匠吉兹洛克": "玛拉顿",
}

ZONE_CN = {
    "Blackrock Spire": "黑石塔",
    "Upper Blackrock Spire": "黑石塔上层",
    "Lower Blackrock Spire": "黑石塔下层",
    "Blackrock Depths": "黑石深渊",
    "Stratholme": "斯坦索姆",
    "Scholomance": "通灵学院",
    "Dire Maul": "厄运之槌",
    "Dire Maul East": "厄运之槌（东）",
    "Dire Maul West": "厄运之槌（西）",
    "Dire Maul North": "厄运之槌（北）",
    "Maraudon": "玛拉顿",
    "Sunken Temple": "沉没的神庙",
    "The Temple of Atal'Hakkar": "沉没的神庙",
    "Zul'Farrak": "祖尔法拉克",
    "Stranglethorn Vale": "荆棘谷 · 藏宝海湾",
    "Alterac Valley": "奥特兰克山谷",
    "Western Plaguelands": "西瘟疫之地",
    "Eastern Plaguelands": "东瘟疫之地",
    "Winterspring": "冬泉谷",
    "Silithus": "希利苏斯",
    "Burning Steppes": "燃烧平原",
    "Orgrimmar": "奥格瑞玛",
    "Ironforge": "铁炉堡",
    "The Shaper's Terrace": "塑造者之台（无限服新本）",
    "Alcaz Prison": "奥卡兹监狱（无限服新本）",
    "Karazhan Crypts": "卡拉赞墓穴（无限服新本）",
    "Demon Fall Canyon": "屠魔峡谷（无限服新本）",
}

SLOT_CN = {
    "head": "头部",
    "neck": "颈部",
    "shoulder": "肩部",
    "back": "背部",
    "chest": "胸部",
    "wrist": "手腕",
    "hands": "手部",
    "waist": "腰部",
    "legs": "腿部",
    "feet": "脚部",
    "finger1": "戒指 1",
    "finger2": "戒指 2",
    "trinket1": "饰品 1",
    "trinket2": "饰品 2",
    "mainhand": "主手武器",
    "offhand": "副手 / 盾牌",
    "ranged": "远程 / 圣物",
    "relic": "圣物",
}

SLOT_ORDER = [
    "head", "neck", "shoulder", "back", "chest", "wrist", "hands",
    "waist", "legs", "feet", "finger1", "finger2", "trinket1", "trinket2",
    "mainhand", "offhand", "ranged", "relic"
]

CLASS_META = {
    "warrior": {"color": "#C79C6E", "short": "战", "t0_set": "勇气", "t0_set_en": "Battlegear of Valor", "t05_set": "英勇", "t05_set_en": "Battlegear of Heroism"},
    "paladin": {"color": "#F58CBA", "short": "骑", "t0_set": "光铸护甲", "t0_set_en": "Lightforge Armor", "t05_set": "魂铸", "t05_set_en": "Soulforge Armor"},
    "hunter":  {"color": "#ABD473", "short": "猎", "t0_set": "野兽追猎者", "t0_set_en": "Beaststalker Armor", "t05_set": "兽王", "t05_set_en": "Beastmaster Armor"},
    "rogue":   {"color": "#FFF569", "short": "贼", "t0_set": "迅影", "t0_set_en": "Shadowcraft Armor", "t05_set": "暗幕", "t05_set_en": "Darkmantle Armor"},
    "priest":  {"color": "#F0F0F0", "short": "牧", "t0_set": "虔诚", "t0_set_en": "Vestments of the Devout", "t05_set": "坚贞", "t05_set_en": "Vestments of the Virtuous"},
    "shaman":  {"color": "#2B7FFF", "short": "萨", "t0_set": "元素", "t0_set_en": "The Elements", "t05_set": "五雷", "t05_set_en": "The Five Thunders"},
    "mage":    {"color": "#69CCF0", "short": "法", "t0_set": "博学者的徽记", "t0_set_en": "Magister's Regalia", "t05_set": "巫师", "t05_set_en": "Sorcerer's Regalia"},
    "warlock": {"color": "#B388FF", "short": "术", "t0_set": "鬼雾", "t0_set_en": "Dreadmist Raiment", "t05_set": "死雾", "t05_set_en": "Deathmist Raiment"},
    "druid":   {"color": "#FF7D0A", "short": "德", "t0_set": "野性之心", "t0_set_en": "Wildheart Raiment", "t05_set": "狂野之心", "t05_set_en": "Feralheart Raiment"},
}

T0_MAP = {
    "warrior": {"chest": 16730, "head": 16731, "legs": 16732, "shoulder": 16733, "feet": 16734, "wrist": 16735, "waist": 16736, "hands": 16737},
    "paladin": {"wrist": 16722, "waist": 16723, "hands": 16724, "feet": 16725, "chest": 16726, "head": 16727, "legs": 16728, "shoulder": 16729},
    "hunter":  {"chest": 16674, "feet": 16675, "hands": 16676, "head": 16677, "legs": 16678, "shoulder": 16679, "waist": 16680, "wrist": 16681},
    "rogue":   {"head": 16707, "shoulder": 16708, "legs": 16709, "wrist": 16710, "feet": 16711, "hands": 16712, "waist": 16713, "chest": 16721},
    "priest":  {"chest": 16690, "feet": 16691, "hands": 16692, "head": 16693, "legs": 16694, "shoulder": 16695, "waist": 16696, "wrist": 16697},
    "shaman":  {"chest": 16666, "head": 16667, "legs": 16668, "shoulder": 16669, "feet": 16670, "wrist": 16671, "hands": 16672, "waist": 16673},
    "mage":    {"feet": 16682, "wrist": 16683, "hands": 16684, "waist": 16685, "head": 16686, "legs": 16687, "chest": 16688, "shoulder": 16689},
    "warlock": {"head": 16698, "legs": 16699, "chest": 16700, "shoulder": 16701, "waist": 16702, "wrist": 16703, "feet": 16704, "hands": 16705},
    "druid":   {"chest": 16706, "wrist": 16714, "feet": 16715, "waist": 16716, "hands": 16717, "shoulder": 16718, "legs": 16719, "head": 16720},
}

# Verified dungeon trash drop tables for BoE T0 wrist & waist pieces
T0_BOE_TRASH_PROVENANCE = {
    16735: "通灵学院 / 黑石塔上层 / 黑石塔下层 精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16736: "黑石塔上层 / 斯坦索姆 / 通灵学院 精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16722: "通灵学院（Scholomance）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16723: "斯坦索姆（Stratholme）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16681: "斯坦索姆（Stratholme）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16680: "黑石塔下层（LBRS）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16710: "黑石塔下层（LBRS）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16713: "通灵学院（Scholomance）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16697: "通灵学院（Scholomance）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16696: "斯坦索姆（Stratholme）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16671: "斯坦索姆（Stratholme）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16673: "黑石塔下层（LBRS）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16683: "黑石塔下层（LBRS）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16685: "黑石塔上层 / 斯坦索姆 精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16703: "黑石塔下层（LBRS）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16702: "斯坦索姆（Stratholme）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16714: "通灵学院（Scholomance）精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
    16716: "斯坦索姆 / 黑石塔下层 精英小怪随机掉落（装备后绑定，可直接拍卖行购入）",
}

T05_STAGE_INFO = {
    "wrist":    {"stage": 1, "stage_cn": "第一阶段 · 热心的建议", "cost_cn": "需上交对应 T0 护腕 + 20 金 + 15 个希利苏斯毒液/血液样本"},
    "waist":    {"stage": 2, "stage_cn": "第二阶段 · 小小的补偿", "cost_cn": "需上交对应 T0 腰带 + 20 金 + 若干专业材料（如精密奥金转换器/附魔瑟银等）"},
    "hands":    {"stage": 2, "stage_cn": "第二阶段 · 小小的补偿", "cost_cn": "需上交对应 T0 手套 + 与腰带同期交付（2 件套任务合计约 20 金 + 材料）"},
    "shoulder": {"stage": 3, "stage_cn": "第三阶段 · 告别安泰恩", "cost_cn": "需上交对应 T0 肩部 + 45 分钟瑞文戴尔/厄运/通灵等任务链（约 40–60 金 + 材料）"},
    "legs":     {"stage": 3, "stage_cn": "第三阶段 · 告别安泰恩", "cost_cn": "需上交对应 T0 腿部 + 与肩部/脚部同阶段交付"},
    "feet":     {"stage": 3, "stage_cn": "第三阶段 · 告别安泰恩", "cost_cn": "需上交对应 T0 脚部 + 与肩部/腿部同阶段交付"},
    "head":     {"stage": 4, "stage_cn": "第四阶段 · 瓦塔拉克公爵", "cost_cn": "需上交对应 T0 头部 + 黑石塔上层召唤击败瓦塔拉克公爵（约 120 金 + 材料）"},
    "chest":    {"stage": 4, "stage_cn": "第四阶段 · 瓦塔拉克公爵", "cost_cn": "需上交对应 T0 胸部 + 与头部同阶段交付"},
}

SPEC_TO_T05_VERSION = {
    "warrior-arms": "Arms and Fury",
    "warrior-fury": "Arms and Fury",
    "warrior-protection": "Protection",
    "paladin-holy": "Holy",
    "paladin-protection": "Protection",
    "paladin-retribution": "Retribution",
    "paladin-holy-shock": "Retribution",
    "hunter-beast-mastery": "All specs",
    "hunter-marksmanship": "All specs",
    "hunter-survival": "All specs",
    "hunter-survival-melee": "All specs",
    "hunter-sv-weave": "All specs",
    "rogue-assassination": "All specs",
    "rogue-combat": "All specs",
    "rogue-combat-daggers": "All specs",
    "rogue-subtlety": "All specs",
    "priest-discipline": "Discipline and Holy",
    "priest-holy": "Discipline and Holy",
    "priest-shadow": "Shadow",
    "shaman-elemental": "Elemental",
    "shaman-enhancement": "Enhancement",
    "shaman-restoration": "Restoration",
    "mage-arcane": "All specs",
    "mage-arcane-fire": "All specs",
    "mage-fire": "All specs",
    "mage-frost": "All specs",
    "mage-frostfire": "All specs",
    "warlock-affliction": "All specs",
    "warlock-demonology": "All specs",
    "warlock-demonology-shadow": "All specs",
    "warlock-destruction": "All specs",
    "druid-balance": "Balance",
    "druid-feral-dps": "Feral DPS",
    "druid-feral-tank": "Feral Tank",
    "druid-restoration": "Restoration",
}

PIX_ITEM_IDS = {
    "Magician's Cord": 272393,
    "Penitent's Cinch": 272394,
    "Assassin's Waistguard": 272395,
    "Shifter's Belt": 272396,
    "Ranger's Belt": 272397,
    "Caretaker's Cord": 272398,
    "Stormseeker's Girdle": 272399,
    "Elunite Cord": 272401,
    "Prophet's Waistcord": 272402,
    "Valiant's Waistguard": 272403,
    "Vindicator's Belt": 272404,
    "Redeemer's Waistcord": 272405,
    "Channeler's Ring": 272406,
    "Blessed Band of Light": 272407,
    "Cutthroat's Signet": 272408,
    "Ring of Awareness": 272409,
    "Windseeker's Belt": 272410,
    "Arcanoweave Cloak": 272411,
    "Drape of Recovery": 272413,
    "Howler's Furs": 272414,
    "Stalwart Cloak": 272415,
    "Howling Idol": 272427,
    "Enraged Idol": 272428,
    "Idol of Synthesis": 272429,
    "Swarming Idol": 272430,
    "Tidal Totem": 272431,
    "Totem of the Maelstrom": 272432,
    "Burning Totem": 272433,
    "Sentinel's Libram": 272434,
    "Libram of Law": 272435,
    "Libram of Economy": 272436,
    "Adaptive Combat Assistant": 272437,
    "Weakness Analyzer": 272438,
    "Serenity Field": 272439,
    "Defender's Grip Stabilizer": 272440,
}
PIX_BY_ID = {v: k for k, v in PIX_ITEM_IDS.items()}
PIX_TRINKET_IDS = {272437, 272438, 272439, 272440}

AV_EXALTED_MAP = {
    19325: {"name_en": "Don Julio's Band", "price": "75 金 55 银 55 铜", "price_copper": 755555, "rep": "崇拜", "unique_group": "尊者指环"},
    21563: {"name_en": "Don Rodrigo's Band", "price": "75 金 55 银 55 铜", "price_copper": 755555, "rep": "崇拜", "unique_group": "尊者指环"},
    19312: {"name_en": "Lei of the Lifegiver", "price": "50 金", "price_copper": 500000, "rep": "崇拜"},
    19321: {"name_en": "The Immovable Object", "price": "79 金 52 银 97 铜", "price_copper": 795297, "rep": "崇拜"},
    19324: {"name_en": "The Lobotomizer", "price": "125 金 66 银 18 铜", "price_copper": 1256618, "rep": "崇拜"},
    19323: {"name_en": "The Unstoppable Force", "price": "156 金 49 银", "price_copper": 1564900, "rep": "崇拜"},
    19315: {"name_en": "Therazane's Touch", "price": "50 金", "price_copper": 500000, "rep": "崇拜"},
    19308: {"name_en": "Tome of Arcane Domination", "price": "50 金", "price_copper": 500000, "rep": "崇拜"},
    19309: {"name_en": "Tome of Fiery Arcana", "price": "50 金", "price_copper": 500000, "rep": "崇拜"},
    19310: {"name_en": "Tome of Shadow Force", "price": "50 金", "price_copper": 500000, "rep": "崇拜"},
    19311: {"name_en": "Tome of the Ice Lord", "price": "50 金", "price_copper": 500000, "rep": "崇拜"},
}
AV_REVERED_HORDE = {
    19103: {"name_en": "Frostbite", "price": "31 金 99 银 95 铜", "price_copper": 319995, "rep": "崇敬"},
    19099: {"name_en": "Glacial Blade", "price": "31 金 53 银 29 铜", "price_copper": 315329, "rep": "崇敬"},
    19101: {"name_en": "Whiteout Staff", "price": "39 金 70 银 57 铜", "price_copper": 397057, "rep": "崇敬"},
}
AV_REVERED_ALLIANCE = {
    19102: {"name_en": "Crackling Staff", "price": "39 金 85 银 25 铜", "price_copper": 398525, "rep": "崇敬"},
    19098: {"name_en": "Electrified Dagger", "price": "31 金 65 银 03 铜", "price_copper": 316503, "rep": "崇敬"},
    19104: {"name_en": "Stormstrike Hammer", "price": "32 金 11 银 37 铜", "price_copper": 321137, "rep": "崇敬"},
}

STAT_CN = {
    "Strength": "力量",
    "Agility": "敏捷",
    "Stamina": "耐力",
    "Intellect": "智力",
    "Spirit": "精神",
    "Attack Power": "攻击强度",
    "Ranged Attack Power": "远程攻击强度",
    "Spell Power": "法术伤害",
    "Healing Power": "治疗效果",
    "Healing": "治疗效果",
    "Hit": "命中",
    "Melee Hit": "近战命中",
    "Ranged Hit": "远程命中",
    "Spell Hit": "法术命中",
    "Critical Strike": "爆击",
    "Crit": "爆击",
    "Ranged Crit": "远程爆击",
    "Spell Crit": "法术爆击",
    "Haste": "急速",
    "Spell Haste": "法术急速",
    "Expertise": "精准",
    "Defense": "防御",
    "Dodge": "躲闪",
    "Parry": "招架",
    "Block": "格挡",
    "Block Value": "格挡值",
    "Armor": "护甲",
    "Spell Penetration": "法术穿透",
    "Spell Piercing": "法术穿透",
    "Armor Penetration": "护甲穿透",
    "MP5": "每5秒回蓝",
    "Mana per 5": "每5秒回蓝",
    "Arcane Damage": "奥术伤害",
    "Fire Damage": "火焰伤害",
    "Frost Damage": "冰霜伤害",
    "Shadow Damage": "暗影伤害",
    "Nature Damage": "自然伤害",
    "Holy Damage": "神圣伤害",
    "Weapon DPS": "武器DPS",
    "Ranged DPS": "远程DPS",
    "Weapon Speed": "武器速度",
    "Feral Attack Power": "野性攻强",
    "All Resistances": "全抗性",
    "Health": "生命值",
}

ROLE_CN = {
    "dps": "输出",
    "tank": "坦克",
    "healer": "治疗",
}

def translate_stat(s: str) -> str:
    return STAT_CN.get(s, s)

# === HTTP Caching helpers ===

def fetch_url(url: str, cache_name: str, is_json: bool = True, retries: int = 3):
    cp = CACHE_DIR / cache_name
    if cp.exists() and cp.stat().st_size > 2:
        raw = cp.read_text(encoding="utf-8")
        return json.loads(raw) if is_json else raw
    last_err = None
    for i in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=12) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
            if is_json:
                # validate json
                data = json.loads(raw)
                cp.write_text(raw, encoding="utf-8")
                return data
            cp.write_text(raw, encoding="utf-8")
            return raw
        except urllib.error.HTTPError as e:
            last_err = e
            if e.code == 404:
                cp.write_text("{}" if is_json else "", encoding="utf-8")
                return {} if is_json else ""
            time.sleep(0.5 * (i + 1))
        except Exception as e:
            last_err = e
            time.sleep(0.6 * (i + 1))
    print(f"WARN fetch failed {url}: {last_err}", file=sys.stderr)
    return {} if is_json else ""

def fetch_wowhead_cn(item_id: int) -> dict:
    d = fetch_url(f"https://nether.wowhead.com/forever/tooltip/item/{item_id}?locale=4", f"wh_cn_{item_id}.json", is_json=True)
    return d if isinstance(d, dict) else {}

def fetch_wowhead_en(item_id: int) -> dict:
    d = fetch_url(f"https://nether.wowhead.com/forever/tooltip/item/{item_id}", f"wh_en_{item_id}.json", is_json=True)
    return d if isinstance(d, dict) else {}

# === Tooltip Parsing ===

def strip_tags(s: str) -> str:
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = s.replace("\x08", "").strip()
    return re.sub(r"\s+", " ", s)

def parse_wowhead_tooltip(item_id: int, cn: dict, en_fallback_name: str = "") -> dict | None:
    if not cn or not cn.get("tooltip"):
        return None
    tt = cn.get("tooltip", "")
    sod_flagged = ("Season of Discovery" in tt) or ("探索赛季" in tt)

    name_cn = strip_tags(cn.get("name", "")) or en_fallback_name
    quality = int(cn.get("quality", 3))
    icon = cn.get("icon", "inv_misc_questionmark")
    if icon and not icon.startswith("http"):
        icon_url = f"https://wow.zamimg.com/images/wow/icons/large/{icon}.jpg"
    else:
        icon_url = icon or "https://wow.zamimg.com/images/wow/icons/large/inv_misc_questionmark.jpg"

    ilvl_m = re.search(r"物品等级[：:]?\s*(?:<!--ilvl-->)?(\d+)", tt)
    ilvl = int(ilvl_m.group(1)) if ilvl_m else 0

    is_boe = "装备后绑定" in tt
    bind_cn = "装备后绑定" if is_boe else ("拾取后绑定" if "拾取后绑定" in tt else ("使用后绑定" if "使用后绑定" in tt else ""))

    unique_m = re.search(r"(唯一装备[：:][^<\n]+|唯一(?:\s*\(\d+\))?)", tt)
    unique_text = strip_tags(unique_m.group(1)) if unique_m else ""

    # Slot left & type right from inner table
    slot_left, type_right = "", ""
    m_st = re.search(r'<table width="100%"><tr><td>(.*?)</td><th>(.*?)</th></tr></table>', tt)
    if m_st:
        slot_left = strip_tags(m_st.group(1))
        type_right = strip_tags(m_st.group(2))
    else:
        m_st2 = re.search(r'<table width="100%"><tr><td>(.*?)</td></tr></table>', tt)
        if m_st2:
            slot_left = strip_tags(m_st2.group(1))

    # Weapon dmg & speed & dps
    weapon_dmg, weapon_speed, weapon_dps = "", "", ""
    m_wd = re.search(r'<tr><td>([^<]*伤害[^<]*)</td><th>([^<]*速度[^<]*)</th></tr>', tt)
    if m_wd:
        weapon_dmg = strip_tags(m_wd.group(1))
        weapon_speed = strip_tags(m_wd.group(2))
    m_dps = re.search(r'\((?:<!--dps-->)?\s*每秒伤害\s*[\d.]+\s*\)', strip_tags(tt))
    if m_dps:
        weapon_dps = m_dps.group(0)

    armor_m = re.search(r"<!--amr-->([^<]+)", tt)
    armor_text = strip_tags(armor_m.group(1)) if armor_m else ""

    # White base stats & durability & req level & classes
    white_stats = []
    for sm in re.finditer(r"<span><!--stat\d+-->([^<]+)</span>", tt):
        white_stats.append(strip_tags(sm.group(1)))
    # Also resistance lines not tagged with statN
    for rm in re.finditer(r">\s*(\+\d+\s*(?:火焰|冰霜|自然|暗影|奥术|神圣)抗性)\s*<", tt):
        val = strip_tags(rm.group(1))
        if val not in white_stats:
            white_stats.append(val)
    # Random enchantment or misc white lines like durability / classes
    dur_m = re.search(r"(耐久[度]?[：:]\s*\d+\s*/\s*\d+)", strip_tags(tt))
    durability = dur_m.group(1) if dur_m else ""

    cls_m = re.search(r"(职业[：:]\s*[^<\n]+)", tt)
    classes_text = strip_tags(cls_m.group(1)) if cls_m else ""

    req_m = re.search(r"需要等级\s*(?:<!--rlvl-->)?(\d+)", tt)
    req_level = int(req_m.group(1)) if req_m else 0

    # Green effects
    green_effects = []
    for gm in re.finditer(r'<span class="q2">(.*?)</span>', tt, re.S):
        gtxt = strip_tags(gm.group(1))
        if gtxt and gtxt not in green_effects:
            green_effects.append(gtxt)

    # Set info
    set_name = ""
    set_pieces = []
    set_bonuses = []
    m_set = re.search(r'item-set=\d+/[^>]*>([^<]+)</a>\s*\(\d+/\d+\)', tt)
    if m_set:
        set_name = strip_tags(m_set.group(1))
    m_pieces_div = re.search(r'<div class="q0 indent">(.*?)</div>', tt, re.S)
    if m_pieces_div:
        for pm in re.finditer(r'item=(\d+)/[^>]*>([^<]+)</a>', m_pieces_div.group(1)):
            set_pieces.append({"id": int(pm.group(1)), "name": strip_tags(pm.group(2))})
    for bm in re.finditer(r'<span>\((\d+)\)\s*组合\s*[:：]\s*(.*?)</span>', tt, re.S):
        set_bonuses.append({"count": int(bm.group(1)), "text": strip_tags(bm.group(2))})

    # Flavor text
    fl_m = re.search(r'<span class="q">"([^"]+)"</span>', tt)
    flavor_text = strip_tags(fl_m.group(1)) if fl_m else ""

    # Drop line from Wowhead Forever CN tooltip
    m_drop = re.search(r'whtt-droppedby">([^<]+)', tt)
    dropped_by_cn = strip_tags(m_drop.group(1)).replace("掉落于:", "").replace("掉落于：", "").strip() if m_drop else ""
    m_ch = re.search(r'whtt-dropchance">([^<]+)', tt)
    drop_chance = strip_tags(m_ch.group(1)).replace("掉落几率:", "").replace("掉落几率：", "").strip() if m_ch else ""

    # Parsed numeric hit/exp/def/crit/sp/ap for cap audit
    parsed_stats = {
        "melee_hit": 0.0,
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
        if "击中目标的几率提高" in g or "命中率提高" in g or "攻击命中" in g:
            m = re.search(r"([\d.]+)\s*%", g)
            if m:
                val = float(m.group(1))
                if "法术" in g and ("攻击" in g or "物理" in g or "近战" in g):
                    parsed_stats["all_hit"] += val
                    parsed_stats["melee_hit"] += val
                    parsed_stats["spell_hit"] += val
                elif "法术" in g:
                    parsed_stats["spell_hit"] += val
                else:
                    parsed_stats["melee_hit"] += val
        if "法术爆击" in g or "法术造成爆击" in g or "法术的爆击" in g:
            m = re.search(r"([\d.]+)\s*%", g)
            if m: parsed_stats["spell_crit"] += float(m.group(1))
        elif "爆击" in g and "使用：" not in g and "击中时" not in g:
            m = re.search(r"([\d.]+)\s*%", g)
            if m: parsed_stats["crit"] += float(m.group(1))
        if "躲闪或招架" in g or "精准" in g:
            m = re.search(r"([\d.]+)\s*%", g)
            if m: parsed_stats["expertise"] += float(m.group(1))
        if "防御技能提高" in g:
            m = re.search(r"提高\s*(\d+)", g)
            if m: parsed_stats["defense"] += int(m.group(1))
        if "所有法术和魔法效果所造成的伤害和治疗效果" in g:
            m = re.search(r"最多\s*(\d+)", g)
            if m:
                v = int(m.group(1))
                parsed_stats["spell_power"] += v
                parsed_stats["healing_power"] += v
        elif "治疗效果提高" in g:
            m = re.search(r"最多\s*(\d+)", g)
            if m: parsed_stats["healing_power"] += int(m.group(1))
        if "攻击强度提高" in g or "攻击强度 +" in g:
            m = re.search(r"(\d+)", g)
            if m and "远程" not in g: parsed_stats["ap"] += int(m.group(1))
        if "攻击和施法速度提高" in g or "攻击速度提高" in g:
            m = re.search(r"([\d.]+)\s*%", g)
            if m: parsed_stats["haste"] += float(m.group(1))

    return {
        "id": item_id,
        "name_cn": name_cn,
        "name_en": en_fallback_name or name_cn,
        "quality": quality,
        "icon": icon_url,
        "ilvl": ilvl,
        "bind_cn": bind_cn,
        "is_boe": is_boe,
        "unique_text": unique_text,
        "slot_left": slot_left,
        "type_right": type_right,
        "weapon_dmg": weapon_dmg,
        "weapon_speed": weapon_speed,
        "weapon_dps": weapon_dps,
        "armor_text": armor_text,
        "white_stats": white_stats,
        "durability": durability,
        "classes_text": classes_text,
        "req_level": req_level,
        "green_effects": green_effects,
        "set_name": set_name,
        "set_pieces": set_pieces,
        "set_bonuses": set_bonuses,
        "flavor_text": flavor_text,
        "dropped_by_cn": dropped_by_cn,
        "drop_chance": drop_chance,
        "sod_flagged": sod_flagged,
        "parsed_stats": parsed_stats,
    }

def parse_gold_copper(txt: str) -> int:
    g = re.search(r"(\d+)\s*金", txt)
    s = re.search(r"(\d+)\s*银", txt)
    c = re.search(r"(\d+)\s*铜", txt)
    return (int(g.group(1)) * 10000 if g else 0) + (int(s.group(1)) * 100 if s else 0) + (int(c.group(1)) if c else 0)

def parse_ref_paladin_html():
    ref_path = BASE_PKG / "reference" / "wow-forever-undead-paladin-bis.html"
    if not ref_path.exists():
        return {}, {}, {}
    ref = ref_path.read_text(encoding="utf-8")
    ref_clean = re.sub(r'data:image/[^"]+', 'ICON', ref)

    # Extract BoE snapshots (cn_pvp_horde)
    boe_prices = {}
    boe_sec = ref_clean[ref_clean.find('id="boe"'):ref_clean.find('</section>', ref_clean.find('id="boe"'))]
    for ch in boe_sec.split('<div class="choice"')[1:]:
        m_id = re.search(r'data-item="(\d+)"', ch)
        m_price = re.search(r'price-line">([^<]+)', ch)
        m_scan = re.search(r'扫描时间（UTC\+8）：</b>(?:<b>)?([^<]+)', ch)
        if m_id and m_price:
            iid = int(m_id.group(1))
            parts = [p.strip() for p in m_price.group(1).split("/")]
            if len(parts) == 3:
                min_c = parse_gold_copper(parts[0])
                med_c = parse_gold_copper(parts[1])
                units = int(re.sub(r"[^\d]", "", parts[2]) or "0")
                scan_str = strip_tags(m_scan.group(1)) if m_scan else "12-23"
                boe_prices[iid] = {
                    "market": "cn_pvp_horde",
                    "min_buyout_copper": min_c,
                    "median_copper": med_c,
                    "units": units,
                    "scanned_at_utc8": f"2026-{scan_str}" if not scan_str.startswith("2026") else scan_str,
                    "source": "AHledger",
                    "source_url": f"https://ahledger.com/items/{iid}",
                }

    # Extract curated Horde Retribution Paladin table
    slot_title_to_key = {
        "头部": "head", "颈部": "neck", "肩部": "shoulder", "背部": "back",
        "胸部": "chest", "手腕": "wrist", "手部": "hands", "腰部": "waist",
        "腿部": "legs", "脚部": "feet", "戒指 1": "finger1", "戒指 2": "finger2",
        "饰品 1": "trinket1", "饰品 2": "trinket2", "双手武器": "mainhand", "远程 / 圣契": "ranged",
    }
    ret_curated = {}
    ret_sec = ref_clean[ref_clean.find('id="retTable"'):ref_clean.find('</section>', ref_clean.find('id="retTable"'))]
    for sg in ret_sec.split('<div class="slotgroup">')[1:]:
        sname = re.search(r'slotgroup-name">([^<]+)', sg).group(1).strip()
        skey = slot_title_to_key.get(sname)
        if not skey:
            continue
        rows = []
        for idx, ch in enumerate(sg.split('data-item="')[1:]):
            iid = int(ch.split('"')[0])
            m_meta = re.search(r'choice-meta">(.*?)</div></div>', ch, re.S)
            meta_txt = strip_tags(m_meta.group(1)) if m_meta else ""
            # remove leading tag text cleanly later
            rows.append({"item_id": iid, "rank": ["main", "alt1", "alt2"][idx] if idx < 3 else f"alt{idx}", "note": meta_txt})
        ret_curated[skey] = rows

    # Also return Prot curated notes
    prot_curated = {
        "mainhand": [18048, 11684, 18376],
        "offhand": [19321, 12602, 17718],
        "back": [18495, 272415],
        "ranged": [272435],
    }
    return boe_prices, ret_curated, prot_curated

def main():
    print("=== Loading local workspace JSONs ===")
    classes_specs = json.loads((BASE_PKG / "data/classes_specs.json").read_text(encoding="utf-8"))
    stat_weights = json.loads((BASE_PKG / "data/stat_weights.json").read_text(encoding="utf-8"))
    t05_data = json.loads((BASE_PKG / "data/t05_spec_variants.json").read_text(encoding="utf-8"))
    pix_data = json.loads((BASE_PKG / "data/pix_xizzix_vendor.json").read_text(encoding="utf-8"))
    av_data = json.loads((BASE_PKG / "data/av_reputation_rewards.json").read_text(encoding="utf-8"))

    ref_boe_prices, ref_ret_curated, ref_prot_curated = parse_ref_paladin_html()
    print(f"Loaded ref Paladin curated: {len(ref_ret_curated)} slots, {len(ref_boe_prices)} AHledger prices")

    sw_by_id = {s["id"]: s for s in stat_weights["specs"]}
    sod_ids = {x["item_id"] for x in t05_data.get("sod_flagged_generic_ids", [])}

    # Build Pix metadata lookup by ID
    pix_meta = {}
    for entry in pix_data["items"]:
        iid = PIX_ITEM_IDS.get(entry["name_en"])
        if iid:
            pix_meta[iid] = {
                "cost_reals": entry["cost_reals"],
                "best_for": entry["best_for"],
                "type": entry["type"],
                "effect_summary": entry["effect_summary"],
            }

    # Build T0.5 lookup maps
    t05_by_id = {}
    t05_by_class_ver_slot = {}
    t05_versions_by_class = defaultdict(list)

    def infer_armor_slot(stats_cn: list[str]) -> str:
        first = stats_cn[0] if stats_cn else ""
        for k, kw in [("head", "头部"), ("shoulder", "肩部"), ("chest", "胸部"), ("wrist", "手腕"),
                      ("hands", "手部"), ("waist", "腰部"), ("legs", "腿部"), ("feet", "脚")]:
            if kw in first:
                return k
        return ""

    for it in t05_data["items"]:
        iid = int(it["item_id"])
        cls_key = it["class"].lower()
        slot_key = infer_armor_slot(it.get("stats_cn", []))
        ver_en = it["spec_version"]
        ver_cn = it["spec_version_cn"]
        t05_by_id[iid] = {
            "class": cls_key,
            "class_cn": it["class_cn"],
            "set": it["set"],
            "spec_version": ver_en,
            "spec_version_cn": ver_cn,
            "slot": slot_key,
            "name_en": it["name_en"],
            "name_cn": it["name_cn"],
        }
        t05_by_class_ver_slot[(cls_key, ver_en, slot_key)] = iid
        if (ver_en, ver_cn) not in t05_versions_by_class[cls_key]:
            t05_versions_by_class[cls_key].append((ver_en, ver_cn))

    print(f"Indexed {len(t05_by_id)} T0.5 spec-variant items across {len(t05_versions_by_class)} classes")

    # Fetch wowforeverbislist remote index & loot index
    print("=== Fetching wowforeverbislist indexes ===")
    bis_index = fetch_url("https://wowforeverbislist.com/data/index.json", "bis_index.json")
    loot_index = fetch_url("https://wowforeverbislist.com/data/loot/index.json", "loot_index.json")
    preraid_loot_by_id = {}
    raid_item_ids = set()
    for row in loot_index:
        rid = int(row["id"])
        if row.get("p") == "raid":
            raid_item_ids.add(rid)
        else:
            preraid_loot_by_id[rid] = row

    # Fetch all 35 spec combo manifests and lists (00000, 01000, 10000 for Alliance & Horde)
    spec_lists = {}  # (spec_id, faction, mode) -> list json
    all_item_en_names = {}  # id -> name_en
    all_item_bis_sources = defaultdict(list)  # id -> list of source dicts
    all_item_enchants = {}  # (spec_id, slot) -> enchant dict
    needed_ids = set()

    # Seed needed IDs with all T0, T0.5, Pix, AV, ref Paladin items
    for cls_k, m in T0_MAP.items():
        needed_ids.update(m.values())
    needed_ids.update(t05_by_id.keys())
    needed_ids.update(PIX_BY_ID.keys())
    needed_ids.update(AV_EXALTED_MAP.keys())
    needed_ids.update(AV_REVERED_HORDE.keys())
    needed_ids.update(AV_REVERED_ALLIANCE.keys())
    needed_ids.update(ref_boe_prices.keys())
    for rows in ref_ret_curated.values():
        for r in rows:
            needed_ids.add(r["item_id"])
    for ids in ref_prot_curated.values():
        needed_ids.update(ids)

    print("=== Fetching 35 specs combo manifests & lists ===")
    list_hashes_to_fetch = set()
    spec_combo_hashes = {}  # (spec_id, faction, mode) -> hash

    for cls in classes_specs["classes"]:
        cid = cls["id"]
        for sp in cls["spec_builds"]:
            sid = sp["id"]
            slug_spec = sid[len(cid) + 1:]
            si = fetch_url(f"https://wowforeverbislist.com/data/bis/{cid}-{slug_spec}.json", f"bis_{cid}_{slug_spec}.json")
            combos = si.get("combos", {}) if isinstance(si, dict) else {}
            for faction, suf in [("alliance", ""), ("horde", "h")]:
                for mode in ["00000", "01000", "10000"]:
                    h = combos.get(mode + suf) or combos.get(mode)
                    if h:
                        spec_combo_hashes[(sid, faction, mode)] = h
                        list_hashes_to_fetch.add(h)

    print(f"Downloading {len(list_hashes_to_fetch)} unique pre-raid list JSONs...")
    def _dl_list(h):
        return h, fetch_url(f"https://wowforeverbislist.com/data/lists/{h}.json", f"list_{h}.json")

    lists_by_hash = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        for h, data in ex.map(_dl_list, sorted(list_hashes_to_fetch)):
            if isinstance(data, dict) and data.get("slots"):
                lists_by_hash[h] = data

    # Collect all candidate item IDs from all lists
    for (sid, faction, mode), h in spec_combo_hashes.items():
        lst = lists_by_hash.get(h)
        if not lst:
            continue
        spec_lists[(sid, faction, mode)] = lst
        cid = sid.split("-")[0]
        t05_ver = SPEC_TO_T05_VERSION[sid]
        for slot_obj in lst.get("slots", []):
            skey = slot_obj.get("slot", "")
            if slot_obj.get("enchant") and mode == "00000":
                all_item_enchants[(sid, skey)] = slot_obj["enchant"]
            cands = []
            if slot_obj.get("item"):
                cands.append(slot_obj["item"])
            cands.extend(slot_obj.get("alternatives", [])[:6])
            for c in cands:
                iid = int(c["id"])
                if iid in sod_ids or iid in raid_item_ids:
                    continue
                # If it's a T0.5 piece, ensure our spec's exact variant ID is queued too
                if iid in t05_by_id:
                    tinfo = t05_by_id[iid]
                    mapped = t05_by_class_ver_slot.get((cid, t05_ver, tinfo["slot"]), iid)
                    needed_ids.add(mapped)
                    all_item_en_names.setdefault(iid, c.get("name", ""))
                else:
                    needed_ids.add(iid)
                    all_item_en_names.setdefault(iid, c.get("name", ""))
                    if c.get("sources"):
                        all_item_bis_sources[iid] = c["sources"]

    # Also store EN names from static dicts
    for iid, info in t05_by_id.items():
        all_item_en_names.setdefault(iid, info["name_en"])
    for nm, iid in PIX_ITEM_IDS.items():
        all_item_en_names.setdefault(iid, nm)
    for iid, info in AV_EXALTED_MAP.items():
        all_item_en_names.setdefault(iid, info["name_en"])
    for iid, info in AV_REVERED_HORDE.items():
        all_item_en_names.setdefault(iid, info["name_en"])
    for iid, info in AV_REVERED_ALLIANCE.items():
        all_item_en_names.setdefault(iid, info["name_en"])

    print(f"Fetching Wowhead Forever CN tooltips for {len(needed_ids)} unique items...")
    raw_cn_tooltips = {}
    def _dl_wh(iid):
        return iid, fetch_wowhead_cn(iid)

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for done_idx, (iid, data) in enumerate(ex.map(_dl_wh, sorted(needed_ids)), 1):
            raw_cn_tooltips[iid] = data
            if done_idx % 200 == 0:
                print(f"  ...{done_idx}/{len(needed_ids)} tooltips")

    # Parse all items into items_db
    items_db = {}
    for iid in sorted(needed_ids):
        cn = raw_cn_tooltips.get(iid, {})
        parsed = parse_wowhead_tooltip(iid, cn, all_item_en_names.get(iid, ""))
        if not parsed:
            continue
        if parsed["sod_flagged"] or iid in sod_ids:
            continue
        # Ensure name_en is populated
        if parsed["name_en"] == parsed["name_cn"] and iid not in all_item_en_names:
            en_d = fetch_wowhead_en(iid)
            if en_d.get("name"):
                parsed["name_en"] = strip_tags(en_d["name"])
        elif all_item_en_names.get(iid):
            parsed["name_en"] = all_item_en_names[iid]
        # Clean up unused heavy flag
        parsed.pop("sod_flagged", None)
        items_db[str(iid)] = parsed

    print(f"Parsed {len(items_db)} valid non-SoD items into items_db")

    # Attach complete t0_origin to ALL 144 T0.5 items!
    t0_boss_override = {}
    for iid, tinfo in t05_by_id.items():
        s_iid = str(iid)
        if s_iid not in items_db:
            continue
        cid = tinfo["class"]
        skey = tinfo["slot"]
        t0_id = T0_MAP[cid][skey]
        t0_item = items_db.get(str(t0_id))
        if not t0_item:
            continue
        boss_cn = t0_item.get("dropped_by_cn", "")
        chance = t0_item.get("drop_chance", "")
        if boss_cn:
            dungeon_cn = BOSS_DUNGEON_CN.get(boss_cn, "5人地下城 / 黑石塔")
            drop_text = f"{dungeon_cn} · {boss_cn}" + (f"（掉率 {chance}）" if chance else "")
            if t0_item["is_boe"]:
                drop_text += " · 装备后绑定（也可拍卖行购买）"
        else:
            drop_text = T0_BOE_TRASH_PROVENANCE.get(t0_id, "通灵学院 / 斯坦索姆 / 黑石塔精英小怪随机掉落（装备后绑定，可拍卖行购入）")

        st_info = T05_STAGE_INFO[skey]
        items_db[s_iid]["t0_origin"] = {
            "t0_id": t0_id,
            "t0_name_cn": t0_item["name_cn"],
            "t0_name_en": t0_item["name_en"],
            "t0_icon": t0_item["icon"],
            "t0_is_boe": t0_item["is_boe"],
            "t0_bind_cn": "装备后绑定（可拍卖行购买）" if t0_item["is_boe"] else "拾取后绑定（需刷副本）",
            "dungeon_cn": BOSS_DUNGEON_CN.get(boss_cn, "黑石塔 / 斯坦索姆 / 通灵学院") if boss_cn else "通灵学院 / 斯坦索姆 / 黑石塔小怪",
            "boss_cn": boss_cn or "精英小怪随机掉落",
            "drop_chance": chance or "",
            "drop_text_cn": drop_text,
            "t05_stage": st_info["stage"],
            "t05_stage_cn": st_info["stage_cn"],
            "t05_cost_cn": st_info["cost_cn"],
            "t05_spec_version": tinfo["spec_version"],
            "t05_spec_version_cn": tinfo["spec_version_cn"],
            "vendor_horde": "奥格瑞玛 · 莫克瓦尔（解锁后同部位其他专精版约 5–25 金）",
            "vendor_alliance": "铁炉堡 · 德莉亚娜（解锁后同部位其他专精版约 5–25 金）",
        }
        items_db[s_iid]["is_t05"] = True
        items_db[s_iid]["t05_class"] = cid

    # Build source label helper
    def describe_source(iid: int, faction: str, raw_sources: list[dict] | None = None) -> dict:
        it = items_db.get(str(iid))
        if iid in t05_by_id:
            tinfo = t05_by_id[iid]
            st = T05_STAGE_INFO[tinfo["slot"]]
            npc = "奥格瑞玛莫克瓦尔" if faction == "horde" else "铁炉堡德莉亚娜"
            return {
                "source_type": "t05",
                "source_tag_cn": f"T0.5 · {tinfo['spec_version_cn']}",
                "source_text_cn": f"{st['stage_cn']}（{npc}），需对应蓝装 T0 升级",
                "cost_text_cn": "任务链约 220 金+材料（其他专精版 5–25 金）",
                "cost_reals": 0,
                "cost_copper": 0,
            }
        if iid in pix_meta:
            pm = pix_meta[iid]
            return {
                "source_type": "pix",
                "source_tag_cn": "牌子",
                "source_text_cn": "藏宝海湾 Pix Xizzix（28.4, 75.8）褪色的安德麦雷亚尔兑换",
                "cost_text_cn": f"{pm['cost_reals']} 牌子",
                "cost_reals": pm["cost_reals"],
                "cost_copper": 0,
            }
        if iid in AV_EXALTED_MAP:
            av = AV_EXALTED_MAP[iid]
            npc = "霜狼氏族 · 耶克里·弗兰迪（62.8, 59.3）" if faction == "horde" else "雷矛卫队 · 盖尔丁·锤石（44.2, 18.2）"
            return {
                "source_type": "av",
                "source_tag_cn": "奥山",
                "source_text_cn": f"{npc} · {av['rep']}",
                "cost_text_cn": av["price"],
                "cost_reals": 0,
                "cost_copper": av["price_copper"],
                "av_rep": av["rep"],
            }
        av_rev = AV_REVERED_HORDE if faction == "horde" else AV_REVERED_ALLIANCE
        if iid in av_rev:
            av = av_rev[iid]
            npc = "霜狼氏族 · 耶克里·弗兰迪（62.8, 59.3）" if faction == "horde" else "雷矛卫队 · 盖尔丁·锤石（44.2, 18.2）"
            return {
                "source_type": "av",
                "source_tag_cn": "奥山",
                "source_text_cn": f"{npc} · {av['rep']}",
                "cost_text_cn": av["price"],
                "cost_reals": 0,
                "cost_copper": av["price_copper"],
                "av_rep": av["rep"],
            }
        # Known BoP T0 drop
        if it and iid in {v for d in T0_MAP.values() for v in d.values()}:
            b = it.get("dropped_by_cn", "")
            ch = it.get("drop_chance", "")
            dg = BOSS_DUNGEON_CN.get(b, "黑石塔 / 斯坦索姆 / 通灵学院")
            txt = f"{dg} · {b}" + (f"（掉率 {ch}）" if ch else "") if b else T0_BOE_TRASH_PROVENANCE.get(iid, "副本小怪掉落")
            return {
                "source_type": "boe" if it["is_boe"] else "dungeon",
                "source_tag_cn": "装绑 · T0" if it["is_boe"] else "副本 · T0",
                "source_text_cn": txt,
                "cost_text_cn": "",
                "cost_reals": 0,
                "cost_copper": 0,
            }
        # Check wowforeverbislist sources
        srcs = raw_sources or all_item_bis_sources.get(iid, [])
        if srcs:
            s0 = srcs[0]
            stype = (s0.get("type") or "").lower()
            sname = s0.get("name") or ""
            szone = s0.get("zone") or ""
            zone_cn = ZONE_CN.get(szone, szone)
            if "craft" in stype:
                prof_map = {"Blacksmithing": "锻造", "Leatherworking": "制皮", "Tailoring": "裁缝", "Engineering": "工程学", "Enchanting": "附魔", "Alchemy": "炼金"}
                return {
                    "source_type": "boe" if (it and it["is_boe"]) else "craft",
                    "source_tag_cn": "装绑制造" if (it and it["is_boe"]) else "制造",
                    "source_text_cn": f"专业制造 · {prof_map.get(sname, sname)}",
                    "cost_text_cn": "",
                    "cost_reals": 0,
                    "cost_copper": 0,
                }
            if "quest" in stype:
                q_cn_map = {
                    "In Dreams": "在梦中",
                    "The Princess Saved?": "拯救公主？",
                    "The Princess Surprised": "语出惊人的公主",
                    "For The Horde!": "为了部落！",
                    "General Drakkisath's Demise": "达基萨斯将军之死",
                    "Warlord's Command": "高图斯的命令",
                    "Falrin's Vendetta": "法尔林的复仇",
                    "Voodoo Feathers": "巫毒羽毛",
                }
                q_lbl = q_cn_map.get(sname, sname)
                return {
                    "source_type": "quest",
                    "source_tag_cn": "任务",
                    "source_text_cn": f"任务：{q_lbl}" + (f"（{zone_cn}）" if zone_cn else ""),
                    "cost_text_cn": "",
                    "cost_reals": 0,
                    "cost_copper": 0,
                }
            if "vendor" in stype:
                return {
                    "source_type": "vendor",
                    "source_tag_cn": "商人",
                    "source_text_cn": f"商人：{sname}" + (f"（{zone_cn}）" if zone_cn else ""),
                    "cost_text_cn": "",
                    "cost_reals": 0,
                    "cost_copper": 0,
                }
            if "drop" in stype:
                boss_disp = it.get("dropped_by_cn") if (it and it.get("dropped_by_cn")) else sname
                ch_disp = f"（掉率 {it['drop_chance']}）" if (it and it.get("drop_chance")) else ""
                if not zone_cn and boss_disp in BOSS_DUNGEON_CN:
                    zone_cn = BOSS_DUNGEON_CN[boss_disp]
                txt = " · ".join([x for x in [zone_cn, boss_disp] if x]) + ch_disp
                if not txt.strip():
                    txt = "5人本 / 黑石塔掉落"
                return {
                    "source_type": "boe" if (it and it["is_boe"]) else "dungeon",
                    "source_tag_cn": "装绑" if (it and it["is_boe"]) else "副本",
                    "source_text_cn": txt,
                    "cost_text_cn": "",
                    "cost_reals": 0,
                    "cost_copper": 0,
                }
        # Fallback to Wowhead CN dropped_by
        if it and it.get("dropped_by_cn"):
            b = it["dropped_by_cn"]
            dg = BOSS_DUNGEON_CN.get(b, "5人地下城 / 黑石塔")
            ch = f"（掉率 {it['drop_chance']}）" if it.get("drop_chance") else ""
            return {
                "source_type": "boe" if it["is_boe"] else "dungeon",
                "source_tag_cn": "装绑" if it["is_boe"] else "副本",
                "source_text_cn": f"{dg} · {b}{ch}",
                "cost_text_cn": "",
                "cost_reals": 0,
                "cost_copper": 0,
            }
        # Fallback to preraid_loot_by_id
        li = preraid_loot_by_id.get(iid)
        if li:
            zcn = ZONE_CN.get(li.get("z") or "", li.get("z") or "")
            bn = li.get("b") or ""
            return {
                "source_type": "boe" if (it and it["is_boe"]) else "dungeon",
                "source_tag_cn": "装绑" if (it and it["is_boe"]) else "副本",
                "source_text_cn": " · ".join([x for x in [zcn, bn] if x]) or "5人地下城掉落",
                "cost_text_cn": "",
                "cost_reals": 0,
                "cost_copper": 0,
            }
        return {
            "source_type": "boe" if (it and it["is_boe"]) else "dungeon",
            "source_tag_cn": "装绑" if (it and it["is_boe"]) else "副本",
            "source_text_cn": "世界 / 地下城掉落（具体首领以游戏内为准）",
            "cost_text_cn": "",
            "cost_reals": 0,
            "cost_copper": 0,
        }

    def is_unique_conflict(iid_a: int, iid_b: int) -> bool:
        if iid_a == iid_b:
            return True
        if {iid_a, iid_b} == {19325, 21563}:  # Don Julio / Don Rodrigo share Unique-Equipped: Ring of the Exalted
            return True
        if iid_a in PIX_TRINKET_IDS and iid_b in PIX_TRINKET_IDS:
            return True
        return False

    def is_pvp_honor_or_rank(sources: list[dict], item_id: int) -> bool:
        if item_id in AV_EXALTED_MAP or item_id in AV_REVERED_HORDE or item_id in AV_REVERED_ALLIANCE:
            return False
        for s in sources:
            if (s.get("type") or "").lower() == "pvp":
                return True
            nm = (s.get("name") or "").lower()
            if "rank " in nm or "honor" in nm or "blood guard" in nm or "knight-" in nm or "champion" in nm or "lieutenant" in nm or "warlord" in nm or "marshal" in nm:
                return True
        return False

    def is_raid_source(sources: list[dict], item_id: int) -> bool:
        if item_id in raid_item_ids:
            return True
        raid_zones = {"hyjal summit", "barrow deeps", "onyxia's lair", "molten core", "blackwing lair", "zul'gurub", "temple of ahn'qiraj", "naxxramas"}
        for s in sources:
            z = (s.get("zone") or "").lower()
            if z in raid_zones:
                return True
        return False

    # Build 35 specs × 2 factions!
    print("=== Assembling 35 specs × 2 factions ===")
    specs_out = {}
    used_item_ids = set()

    # Keep all 144 T0.5 & 72 T0 & 35 Pix & 17 AV in used_item_ids so T0->T0.5 tab & vendor lookups work
    used_item_ids.update(t05_by_id.keys())
    used_item_ids.update(v for d in T0_MAP.values() for v in d.values())
    used_item_ids.update(PIX_BY_ID.keys())
    used_item_ids.update(AV_EXALTED_MAP.keys())
    used_item_ids.update(AV_REVERED_HORDE.keys())
    used_item_ids.update(AV_REVERED_ALLIANCE.keys())

    # Class-level T0->T0.5 overview
    class_t05_overview = {}
    for cls in classes_specs["classes"]:
        cid = cls["id"]
        cmeta = CLASS_META[cid]
        variants = []
        for ver_en, ver_cn in t05_versions_by_class[cid]:
            pieces = []
            for skey in ["wrist", "waist", "hands", "shoulder", "legs", "feet", "head", "chest"]:
                t05_id = t05_by_class_ver_slot.get((cid, ver_en, skey))
                t0_id = T0_MAP[cid][skey]
                if t05_id and str(t05_id) in items_db:
                    pieces.append({
                        "slot": skey,
                        "slot_cn": SLOT_CN[skey],
                        "t05_id": t05_id,
                        "t0_id": t0_id,
                    })
            variants.append({"version_en": ver_en, "version_cn": ver_cn, "pieces": pieces})
        class_t05_overview[cid] = {
            "t0_set_cn": cmeta["t0_set"],
            "t0_set_en": cmeta["t0_set_en"],
            "t05_set_cn": cmeta["t05_set"],
            "t05_set_en": cmeta["t05_set_en"],
            "variants": variants,
            "quest_chain_note": "完整 T0.5 任务链固定费用约 220 金（材料另算：精密奥金转换器、黑铁锭、强效魔精、希利苏斯样本等）。每次交付免费任选一个专精版本；解锁该部位后，其他专精版本可在阵营商人处以约 5–25 金购买。",
        }

    # Build spec entry
    for cls in classes_specs["classes"]:
        cid = cls["id"]
        for sp in cls["spec_builds"]:
            sid = sp["id"]
            sw_entry = sw_by_id.get(sid, {})
            primary_sw = sw_entry.get("primary", {})
            role = sw_entry.get("role", "dps")
            t05_ver = SPEC_TO_T05_VERSION[sid]

            factions_data = {}
            for faction in ["horde", "alliance"]:
                lst0 = spec_lists.get((sid, faction, "00000"), {})
                lst1 = spec_lists.get((sid, faction, "01000"), {})
                lst_craft = spec_lists.get((sid, faction, "10000"), {})

                slots_by_key_0 = {s["slot"]: s for s in lst0.get("slots", [])}
                slots_by_key_1 = {s["slot"]: s for s in lst1.get("slots", [])}
                slots_by_key_c = {s["slot"]: s for s in lst_craft.get("slots", [])}

                all_slot_keys = []
                for sk in SLOT_ORDER:
                    if sk in slots_by_key_0 or sk in slots_by_key_1 or sk in slots_by_key_c:
                        all_slot_keys.append(sk)
                # Ensure Horde Ret Paladin includes exact 16 slots from reference
                if sid == "paladin-retribution" and faction == "horde":
                    all_slot_keys = [k for k in SLOT_ORDER if k in ref_ret_curated]

                boe_seen = {}  # id -> {slot, slot_cn, reason, price}
                slot_rows = []
                chosen_main_ids = []

                def register_boe(iid: int, skey: str, reason: str):
                    if str(iid) not in items_db:
                        return
                    it = items_db[str(iid)]
                    if not it["is_boe"]:
                        return
                    if iid not in boe_seen:
                        boe_seen[iid] = {
                            "item_id": iid,
                            "slot": skey,
                            "slot_cn": SLOT_CN.get(skey, skey),
                            "reason": reason,
                            "source_text_cn": describe_source(iid, faction)["source_text_cn"],
                            "prices": {"cn_pvp_horde": ref_boe_prices[iid]} if iid in ref_boe_prices else {},
                        }
                        used_item_ids.add(iid)

                # For Paladin Retribution (Horde), also include all 13 ref BoEs
                if sid == "paladin-retribution" and faction == "horde":
                    ref_boe_reasons = {
                        647: "惩戒主选级武器（装绑），触发+200力量",
                        12640: "锻造头部毕业（装绑），2%爆击+2%命中",
                        250599: "锻造头部（装绑），2%命中+38法伤",
                        250617: "双手斧（装绑），法伤+力量兼顾",
                        12784: "锻造双手斧（装绑），纯攻强收益偏低",
                        252484: "制皮皮甲胸（装绑），高属性过渡",
                        252606: "锁甲腿（装绑），魂铸腿甲可免费替代",
                        252486: "制皮皮甲腿（装绑）",
                        23203: "世界掉落圣契（装绑），输出向圣契第一",
                        22383: "锻造单手剑（装绑），防护圣骑士向",
                        16722: "T0 光铸前置（装绑），可直接拍卖行购入做 T0.5",
                        16723: "T0 光铸前置（装绑），可直接拍卖行购入做 T0.5",
                        16724: "T0 光铸前置（装绑），可直接拍卖行购入做 T0.5",
                    }
                    for bid, rs in ref_boe_reasons.items():
                        itb = items_db.get(str(bid))
                        if itb:
                            register_boe(bid, "head" if bid in (12640,250599) else ("mainhand" if bid in (647,250617,12784,22383) else ("chest" if bid==252484 else ("legs" if bid in (252606,252486) else ("ranged" if bid==23203 else ("wrist" if bid==16722 else ("waist" if bid==16723 else "hands")))))), rs)

                # First pass: collect BoEs from 10000[h] and 00000[h]
                for skey in all_slot_keys:
                    for mode_obj, mode_lbl in [(slots_by_key_c.get(skey), "装绑/制造优选"), (slots_by_key_0.get(skey), "装绑替代"), (slots_by_key_1.get(skey), "装绑替代")]:
                        if not mode_obj:
                            continue
                        pool = ([mode_obj["item"]] if mode_obj.get("item") else []) + mode_obj.get("alternatives", [])[:4]
                        for c in pool:
                            iid = int(c["id"])
                            if is_raid_source(c.get("sources", []), iid) or is_pvp_honor_or_rank(c.get("sources", []), iid):
                                continue
                            it = items_db.get(str(iid))
                            if it and it["is_boe"]:
                                register_boe(iid, skey, mode_lbl if mode_obj is slots_by_key_c.get(skey) else "可拍卖行购入的装绑候选")

                # Second pass: build Main + Alt 1 + Alt 2 strictly from non-BoE, non-Raid, non-RankPvP
                for skey in all_slot_keys:
                    # Enchant label
                    enc_obj = (slots_by_key_0.get(skey) or {}).get("enchant") or (slots_by_key_c.get(skey) or {}).get("enchant")
                    enchant_text = ""
                    if enc_obj and enc_obj.get("name"):
                        enchant_text = enc_obj["name"]

                    choices = []
                    if sid == "paladin-retribution" and faction == "horde" and skey in ref_ret_curated:
                        # Use curated Paladin Retribution Horde picks!
                        for row in ref_ret_curated[skey]:
                            iid = row["item_id"]
                            if str(iid) not in items_db:
                                continue
                            it = items_db[str(iid)]
                            if it["is_boe"]:
                                register_boe(iid, skey, row["note"])
                                continue
                            sdesc = describe_source(iid, faction)
                            choices.append({
                                "rank": row["rank"],
                                "item_id": iid,
                                "source_type": sdesc["source_type"],
                                "source_tag_cn": sdesc["source_tag_cn"],
                                "source_text_cn": sdesc["source_text_cn"],
                                "cost_text_cn": sdesc["cost_text_cn"],
                                "cost_reals": sdesc["cost_reals"],
                                "cost_copper": sdesc["cost_copper"],
                                "note": re.sub(r"^(牌子|副本|任务|奥山|魂铸)\s*", "", row["note"]).strip(),
                            })
                            used_item_ids.add(iid)
                    else:
                        # Algorithmic assembly from wowforeverbislist 00000[h] + 01000[h]
                        cands = []
                        seen_ids = set()
                        has_t05 = False

                        raw_list = []
                        for mode_obj in [slots_by_key_0.get(skey), slots_by_key_1.get(skey)]:
                            if not mode_obj:
                                continue
                            if mode_obj.get("item"):
                                raw_list.append((mode_obj["item"], "主选推荐" if mode_obj is slots_by_key_0.get(skey) else "含奥山声望推荐"))
                            for a in mode_obj.get("alternatives", []):
                                raw_list.append((a, "备选推荐"))

                        # Special Prot Paladin alignment hint from reference
                        if sid == "paladin-protection" and skey in ref_prot_curated:
                            for p_iid in ref_prot_curated[skey]:
                                raw_list.insert(0, ({"id": p_iid, "sources": []}, "参考页防护推荐"))

                        for c, rnote in raw_list:
                            iid = int(c["id"])
                            if is_raid_source(c.get("sources", []), iid) or is_pvp_honor_or_rank(c.get("sources", []), iid):
                                continue
                            # Map T0.5 to this spec's exact variant ID!
                            if iid in t05_by_id:
                                tinfo = t05_by_id[iid]
                                if tinfo["class"] == cid:
                                    iid = t05_by_class_ver_slot.get((cid, t05_ver, tinfo["slot"]), iid)
                                else:
                                    continue
                                if has_t05:
                                    continue
                            it = items_db.get(str(iid))
                            if not it or it["is_boe"]:
                                if it and it["is_boe"]:
                                    register_boe(iid, skey, "高评分装绑候选")
                                continue
                            if iid in seen_ids:
                                continue
                            # Prevent duplicate Main across finger2 / trinket2
                            if len(cands) == 0 and skey in ("finger2", "trinket2"):
                                conflict = any(is_unique_conflict(iid, mid) for mid in chosen_main_ids)
                                if conflict:
                                    continue
                            seen_ids.add(iid)
                            if iid in t05_by_id:
                                has_t05 = True
                            cands.append((iid, c.get("sources", []), c.get("delta"), rnote))
                            if len(cands) >= 3:
                                break

                        # Ensure AV exalted items / spec's T0.5 / Pix Xizzix items fill missing slots if <3
                        if len(cands) < 3 and skey in ("head","shoulder","chest","wrist","hands","waist","legs","feet") and not has_t05:
                            t05_cand = t05_by_class_ver_slot.get((cid, t05_ver, skey))
                            if t05_cand and t05_cand not in seen_ids and str(t05_cand) in items_db:
                                seen_ids.add(t05_cand)
                                has_t05 = True
                                cands.append((t05_cand, [], None, "本专精 T0.5 套装部件"))

                        # Re-check unique conflict if only 1st candidate slipped
                        for idx, (iid, rsrcs, delta, rnote) in enumerate(cands[:3]):
                            sdesc = describe_source(iid, faction, rsrcs)
                            note_parts = []
                            if rnote and rnote not in ("主选推荐", "备选推荐"):
                                note_parts.append(rnote)
                            if delta is not None and idx > 0 and isinstance(delta, (int, float)):
                                note_parts.append(f"较主选评分 {delta:+.1f} EP")
                            choices.append({
                                "rank": ["main", "alt1", "alt2"][idx],
                                "item_id": iid,
                                "source_type": sdesc["source_type"],
                                "source_tag_cn": sdesc["source_tag_cn"],
                                "source_text_cn": sdesc["source_text_cn"],
                                "cost_text_cn": sdesc["cost_text_cn"],
                                "cost_reals": sdesc["cost_reals"],
                                "cost_copper": sdesc["cost_copper"],
                                "note": "；".join(note_parts),
                            })
                            used_item_ids.add(iid)

                    if choices:
                        chosen_main_ids.append(choices[0]["item_id"])
                    slot_rows.append({
                        "slot": skey,
                        "slot_cn": SLOT_CN.get(skey, skey),
                        "enchant": enchant_text,
                        "choices": choices,
                    })

                # Also ensure Horde Ret/Prot T0.5 class BoE pieces (wrist/waist/hands) are in boe_list for all classes
                for t0_skey in ("wrist", "waist", "hands"):
                    t0_id = T0_MAP[cid][t0_skey]
                    it0 = items_db.get(str(t0_id))
                    if it0 and it0["is_boe"]:
                        register_boe(t0_id, t0_skey, f"本职业 T0 {CLASS_META[cid]['t0_set']} 前置蓝装（装绑，可直接拍卖行购入跳过刷本做 T0.5）")

                # Compute Hit / Expertise / Defense Cap Audit for Main set
                hit_kind = "spell_hit" if (role == "dps" and cid in ("mage", "warlock", "priest") or sid in ("druid-balance", "shaman-elemental")) else ("melee_hit" if role in ("dps", "tank") else "none")
                cap_target = 16.0 if hit_kind == "spell_hit" else (8.0 if hit_kind == "melee_hit" else 0.0)
                if sid in ("druid-balance", "mage-arcane", "mage-fire", "mage-frost", "mage-arcane-fire", "mage-frostfire", "warlock-affliction", "warlock-demonology", "warlock-demonology-shadow", "warlock-destruction", "priest-shadow", "shaman-elemental"):
                    cap_target = 17.0
                hit_breakdown = []
                total_hit = 0.0
                total_exp = 0.0
                total_def = 0.0
                alt_hit_helpers = []

                for sr in slot_rows:
                    if not sr["choices"]:
                        continue
                    main_it = items_db.get(str(sr["choices"][0]["item_id"]))
                    if main_it:
                        ps = main_it["parsed_stats"]
                        hv = ps["spell_hit"] if hit_kind == "spell_hit" else ps["melee_hit"]
                        if hv > 0:
                            total_hit += hv
                            hit_breakdown.append({"slot": sr["slot"], "slot_cn": sr["slot_cn"], "item_id": main_it["id"], "name_cn": main_it["name_cn"], "value": round(hv, 1), "stat": "法术命中" if hit_kind == "spell_hit" else "命中"})
                        if ps["expertise"] > 0:
                            total_exp += ps["expertise"]
                        if ps["defense"] > 0:
                            total_def += ps["defense"]
                    for alt_c in sr["choices"][1:]:
                        ait = items_db.get(str(alt_c["item_id"]))
                        if not ait:
                            continue
                        ps = ait["parsed_stats"]
                        hv = ps["spell_hit"] if hit_kind == "spell_hit" else ps["melee_hit"]
                        if hv > 0:
                            alt_hit_helpers.append({"slot": sr["slot"], "slot_cn": sr["slot_cn"], "rank": alt_c["rank"], "item_id": ait["id"], "name_cn": ait["name_cn"], "value": round(hv, 1)})

                # Booty Bay Reals purchase priority for this spec
                real_items = []
                seen_reals = set()
                for sr in slot_rows:
                    for ch in sr["choices"]:
                        if ch["source_type"] == "pix" and ch["cost_reals"] > 0 and ch["item_id"] not in seen_reals:
                            seen_reals.add(ch["item_id"])
                            it = items_db[str(ch["item_id"])]
                            is_main = ch["rank"] == "main"
                            has_hit = (it["parsed_stats"]["melee_hit"] + it["parsed_stats"]["spell_hit"]) > 0
                            is_trinket = ch["item_id"] in PIX_TRINKET_IDS
                            priority_score = (0 if is_main else 10) + (2 if is_trinket else 0) + (-3 if ch["cost_reals"] <= 50 else 0) + (-2 if has_hit else 0)
                            reason = "主选核心" if is_main else "可选过渡备选"
                            if ch["cost_reals"] <= 50:
                                reason += " · 价格便宜性价比高"
                            if has_hit:
                                reason += " · 含关键命中属性"
                            if is_trinket:
                                reason += " · 四个牌子饰品唯一限带 1 个"
                            real_items.append({
                                "item_id": ch["item_id"],
                                "name_cn": it["name_cn"],
                                "name_en": it["name_en"],
                                "slot": sr["slot"],
                                "slot_cn": sr["slot_cn"],
                                "cost_reals": ch["cost_reals"],
                                "rank": ch["rank"],
                                "is_main": is_main,
                                "is_trinket": is_trinket,
                                "reason": reason,
                                "_ps": priority_score,
                            })
                real_items.sort(key=lambda x: (x["_ps"], x["cost_reals"], x["item_id"]))
                cum = 0
                for idx, ri in enumerate(real_items, 1):
                    ri.pop("_ps", None)
                    ri["order"] = idx
                    if ri["is_main"]:
                        cum += ri["cost_reals"]
                    ri["cumulative_main"] = cum

                # Alterac Valley purchase priority for this spec
                av_items = []
                seen_av = set()
                for sr in slot_rows:
                    for ch in sr["choices"]:
                        if ch["source_type"] == "av" and ch["item_id"] not in seen_av:
                            seen_av.add(ch["item_id"])
                            it = items_db[str(ch["item_id"])]
                            av_info = AV_EXALTED_MAP.get(ch["item_id"]) or AV_REVERED_HORDE.get(ch["item_id"]) or AV_REVERED_ALLIANCE.get(ch["item_id"]) or {}
                            av_items.append({
                                "item_id": ch["item_id"],
                                "name_cn": it["name_cn"],
                                "name_en": it["name_en"],
                                "slot_cn": sr["slot_cn"],
                                "rep": av_info.get("rep", "崇拜"),
                                "price_text": av_info.get("price", ch["cost_text_cn"]),
                                "price_copper": av_info.get("price_copper", ch["cost_copper"]),
                                "rank": ch["rank"],
                                "is_main": ch["rank"] == "main",
                                "note": "唯一装备：尊者指环（与另一枚奥山戒指互斥）" if ch["item_id"] in (19325, 21563) else ("主选推荐" if ch["rank"] == "main" else "备选过渡"),
                            })
                av_items.sort(key=lambda x: (0 if x["is_main"] else 1, -x["price_copper"]))

                factions_data[faction] = {
                    "av_vendor": "霜狼氏族 · 耶克里·弗兰迪（奥特兰克山脉 62.8, 59.3）" if faction == "horde" else "雷矛卫队 · 盖尔丁·锤石（奥特兰克山脉 44.2, 18.2）",
                    "t05_vendor": "奥格瑞玛 · 莫克瓦尔" if faction == "horde" else "铁炉堡 · 德莉亚娜",
                    "slots": slot_rows,
                    "cap_audit": {
                        "hit_kind": hit_kind,
                        "hit_label": "法术命中" if hit_kind == "spell_hit" else ("物理命中" if hit_kind == "melee_hit" else "治疗无需堆命中"),
                        "cap_target": cap_target,
                        "hit_cap_text_en": primary_sw.get("hit_cap_text", ""),
                        "total_gear_hit": round(total_hit, 1),
                        "total_gear_expertise": round(total_exp, 1),
                        "total_gear_defense": round(total_def, 1),
                        "breakdown": hit_breakdown,
                        "alt_hit_helpers": alt_hit_helpers[:8],
                    },
                    "real_priority": real_items,
                    "av_priority": av_items,
                    "boe_list": list(boe_seen.values()),
                }

            # Stat weights normalized for chart
            w_list = []
            raw_ws = primary_sw.get("weights", [])
            max_w = max([float(w.get("value", 0)) for w in raw_ws if w.get("unit") == "per_point"] or [1.0])
            for w in raw_ws:
                w_list.append({
                    "stat": w.get("stat", ""),
                    "stat_cn": translate_stat(w.get("stat", "")),
                    "stat_key": w.get("stat_key", ""),
                    "value": w.get("value", 0),
                    "unit": w.get("unit", "per_point"),
                    "unit_cn": "每 1%" if w.get("unit") == "per_1_percent" else "每 1 点",
                    "cap_note": w.get("cap_note") or "",
                })

            # Cross-check summaries (Wowhead / MythicSim)
            wowhead_ck = sw_entry.get("wowhead_crosscheck") or sw_entry.get("wowhead")
            mythic_ck = sw_entry.get("mythicsim_crosscheck") or sw_entry.get("mythicsim")

            specs_out[sid] = {
                "id": sid,
                "class_id": cid,
                "class_cn": sw_entry.get("class_cn") or cls["name_cn"],
                "spec_cn": sp["spec_cn"],
                "role": role,
                "role_cn": ROLE_CN.get(role, "输出"),
                "t05_spec_version": t05_ver,
                "t05_spec_version_cn": dict(t05_versions_by_class[cid]).get(t05_ver, t05_ver),
                "stat_priority": {
                    "priority_text": primary_sw.get("priority_text", ""),
                    "hit_cap_text": primary_sw.get("hit_cap_text", ""),
                    "talent_build": primary_sw.get("talent_build", ""),
                    "basis": primary_sw.get("basis", ""),
                    "reference_stat": primary_sw.get("reference_stat", ""),
                    "source": primary_sw.get("source", "wowforeverbislist.com"),
                    "source_url": primary_sw.get("source_url", ""),
                    "source_updated": primary_sw.get("source_updated", "2026-12-22"),
                    "retrieved": primary_sw.get("retrieved", "2026-12-23"),
                    "weights": w_list,
                    "wowhead_note": wowhead_ck.get("priority_text", "") if isinstance(wowhead_ck, dict) else "",
                    "mythicsim_note": mythic_ck.get("note", "") if isinstance(mythic_ck, dict) else "",
                },
                "factions": factions_data,
                "unverified": [
                    "褪色的安德麦雷亚尔持有上限：正式服物品说明 250，测试期 165，以游戏内货币页为准。",
                    "其他专精版本 T0.5 部件单价：社区反馈解锁对应部位后在商人处约 5–25 金一件，具体售价以游戏内为准。",
                    "属性权重源自 WoWSims Forever 模拟预估（标注 Preview），尚未在无限服正式团本中最终验证。",
                    "部分 5 人本首领掉落列表沿用怀旧服数据或 Wowhead 无限服当前收录，个别掉落率可能随补丁调整。",
                    "除国服部落 PvP 部分热点装绑含 12 月 22–23 日 AHledger 扫描价外，其余市场暂未抓取实时拍卖行快照（支持登录后手动提交更新）。",
                ],
                "sources": [
                    {"name": f"wowforeverbislist {sp['spec_cn']} 团本前 BiS", "url": primary_sw.get("source_url", "https://wowforeverbislist.com/preraid/"), "date": "2026-12-22"},
                    {"name": "Wowhead 无限服物品提示数据库（中文/英文）", "url": "https://www.wowhead.com/forever", "date": "2026-12-23"},
                    {"name": "ConquestCapped 褪色的安德麦雷亚尔与 Pix Xizzix 商品表", "url": "https://conquestcapped.com/guides/wow-forever/wow-forever-tarnished-undermine-real/", "date": "2026-12-16"},
                    {"name": "RankedBoost 奥特兰克山谷声望奖励（霜狼/雷矛）", "url": "https://rankedboost.com/world-of-warcraft/forever/reputation/frostwolf-clan/", "date": "2026-12-20"},
                    {"name": "AHledger 无限服拍卖行行情", "url": "https://ahledger.com/", "date": "2026-12-23"},
                ],
            }

    # Prune items_db to only used_item_ids for fast client load
    pruned_items_db = {str(i): items_db[str(i)] for i in sorted(used_item_ids) if str(i) in items_db}

    # Write classes list
    classes_out = []
    for cls in classes_specs["classes"]:
        cid = cls["id"]
        cmeta = CLASS_META[cid]
        classes_out.append({
            "id": cid,
            "name_cn": cls["name_cn"],
            "short": cmeta["short"],
            "color": cmeta["color"],
            "armor": cls["armor"],
            "alliance_races": cls["alliance_races"],
            "horde_races": cls["horde_races"],
            "t05_versions_desc": cls["t05_versions"],
            "spec_ids": [sp["id"] for sp in cls["spec_builds"]],
            "t05_overview": class_t05_overview[cid],
        })

    catalog = {
        "generated_at": "2026-12-23",
        "game_title": "魔兽世界：无限（WoW: Forever）",
        "default_state": {
            "class_id": "paladin",
            "spec_id": "paladin-retribution",
            "faction": "horde",
            "ruleset": "pvp",
            "region": "cn",
        },
        "classes": classes_out,
        "specs": specs_out,
        "pix_vendor_note": "藏宝海湾 Pix Xizzix（28.4, 75.8）· 55 级以上副本首领 100% 掉落 1 个（每日每首领 1 次，先接任务 Show Me the Money!）· 四个饰品唯一限带 1 个。",
        "baseline_boe_prices": {str(k): v for k, v in ref_boe_prices.items()},
    }

    (OUT_DIR / "items_db.json").write_text(json.dumps(pruned_items_db, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT_DIR / "bis_catalog.json").write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # === Verification Assertions ===
    print("=== Running Automated Data Quality Assertions ===")
    assert len(classes_out) == 9, f"Expected 9 classes, got {len(classes_out)}"
    assert len(specs_out) == 35, f"Expected 35 specs, got {len(specs_out)}"
    boe_leaks = 0
    missing_refs = 0
    for sid, sp in specs_out.items():
        for fac in ("horde", "alliance"):
            for sr in sp["factions"][fac]["slots"]:
                for ch in sr["choices"]:
                    iid = str(ch["item_id"])
                    if iid not in pruned_items_db:
                        missing_refs += 1
                    elif pruned_items_db[iid]["is_boe"]:
                        boe_leaks += 1
                        print(f"ERROR BoE leak in {sid}/{fac}/{sr['slot']}: {iid} {pruned_items_db[iid]['name_cn']}")
    t05_total = sum(1 for v in pruned_items_db.values() if v.get("is_t05"))
    t05_with_origin = sum(1 for v in pruned_items_db.values() if v.get("is_t05") and v.get("t0_origin", {}).get("t0_name_cn") and v.get("t0_origin", {}).get("drop_text_cn"))
    print(f"Classes: {len(classes_out)}, Specs: {len(specs_out)}, Items DB: {len(pruned_items_db)}")
    print(f"T0.5 items: {t05_total}, with complete t0_origin: {t05_with_origin}")
    print(f"BoE leaks in Main Table: {boe_leaks}, Missing refs: {missing_refs}")
    print(f"items_db.json size: {(OUT_DIR / 'items_db.json').stat().st_size / 1024:.1f} KB")
    print(f"bis_catalog.json size: {(OUT_DIR / 'bis_catalog.json').stat().st_size / 1024:.1f} KB")
    assert boe_leaks == 0, "BoE items leaked into Main Table!"
    assert missing_refs == 0, "Missing item references!"
    assert t05_total == t05_with_origin and t05_total == 144, f"Expected 144 T0.5 items with t0_origin, got {t05_with_origin}/{t05_total}"
    print("ALL ASSERTIONS PASSED!")

if __name__ == "__main__":
    main()
