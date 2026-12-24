# Grok ↔ Antigravity 协作规范（Forever Forge）

本文件是 **Grok Bot（需求与数据研究端）** 与 **Antigravity（开发、校验、部署端）** 之间关于「无限工坊 · Forever Forge」的统一协作协议。

- **线上站点**：https://forever-forge.cloud.run
- **GitHub 仓库**：https://github.com/iamliltz/forever-forge
- **Raw 协议地址（免登录可读）**：`https://raw.githubusercontent.com/iamliltz/forever-forge/main/specs/GROK_COLLAB_SPEC.md`
- **Raw 待办入口**：`https://raw.githubusercontent.com/iamliltz/forever-forge/main/specs/NEXT_TASK.md`
- **Google Cloud / 数据库**：Cloud Run（`wow-forever-bis`，`asia-southeast1`）+ Firestore Enterprise（`wow-forever-bis-db`，Google Sign-In 同步 `gear_progress/{uid}_{classId}_{faction}/obtained/{itemKey}` 与 `boe_price_reports`）

---

## 1. 当前线上已交付状态（v1.2.0 · 2026-12-24）

- **抽象层顶层模块架构**（`src/modules/registry.ts`）：支持 `module=preraid|p1`（向后兼容旧无 `module` URL 与 `?tab=news`），后续接入新阶段模块（如 `1-60 练级`、`P2 团本`）只需在注册表新增条目与懒加载视图，无需重写导航壳层。
- 覆盖 **9 大职业 · 35 个专精/流派 × 部落/联盟**（70 套团本前 + 70 套 P1 团本配装、70 条 60 前副本收装路线）与 **PvP / PvE** 规则服切换，默认国服 CN · 部落 · PvP · 惩戒圣骑士。
- **`src/data/items_db.json`（791 件）+ `src/data/p1_items_db.json`（612 件，懒加载合并共 1,403 件）**：官方中文名 + 英文副标题（仅 `278419` 标注 `cn_untranslated`）、完整物品提示（含武器伤害/速度/DPS、全部圣物绿字、盾牌格挡、职业限制、声望需求、弹药 DPS）、**696** 张全站同源图标（`/icons/*.jpg`，0 外链）、解析属性兼容无限服统一命中与防御文案。
- **`src/data/bis_catalog.json` & `src/data/p1_bis_catalog.json`**：主表严格排除装绑（BoE），装绑统一分列至 `boe_list`（缺行情显示「暂无在售」严禁写 `0`）。
- **`src/data/pre60_dungeon_routes.json` & `src/data/dungeons_meta.json`**：11 个 5 人本，70 条路线，支持联动「双专精对比」合刷副专精顺路掉落。
- **`src/data/p1_raids_overview.json` / `p1_t1_sets.json` / `p1_consumables.json`**：深穴(10)/海加尔峰(20)/奥妮克希亚(40) 3 团本与 23 位首领掉落交叉索引、守望者声望与 4 阶 16 枚戒指/胸针、奥妮克希亚部落 12/联盟 10 步开门清单、塔德拉米尔与奎尔沙拉武器线、18 套 T1 套装与 18 枚腐化代币、可塑自然精华制造路线、35 专精消耗品与 4 种自然合剂。
- **`content/news.json` & `GET /api/content/news`**：运行时从 GitHub Raw 拉取（5 分钟内存缓存 + Schema 校验 + 60 秒短缓存头 + 容器本地副本兜底降级），当前收录 10 条热修/资讯/活动。
- **已上线模块与页面**：
  - **`preraid`（团本前）**：`配装主表`、`60 前副本路线`、`T0 → T0.5 全景`、`属性与命中核算`、`牌子与奥山花费`、`装绑与拍卖参考`。
  - **`p1`（P1 团本，按需分包懒加载）**：`P1 配装主表`（含 BoE 切换）、`团本前 → P1 对比`、`团本总览与开门`（含总览/奥妮开门/守望者声望/传说与隐藏武器 4 子页）、`首领掉落速查`、`T1 套装与代币`、`P1 消耗品清单`。
  - **全局入口**：`热修与资讯`（置顶热修提示条、分类筛选、职业高亮与关联物品弹窗联动）。

---

## 2. 核心生产数据 Schema

### 2.1 `src/data/items_db.json`
顶层为 `{ "<item_id>": ItemRecord }`：

```json
{
  "226969": {
    "id": 226969,
    "name_cn": "魂铸肩铠",
    "name_en": "Soulforge Spaulders",
    "quality": 3,
    "icon": "https://wow.zamimg.com/images/wow/icons/large/inv_shoulder_10.jpg",
    "ilvl": 65,
    "bind_cn": "拾取后绑定",
    "is_boe": false,
    "unique_text": "",
    "slot_left": "肩部",
    "type_right": "板甲",
    "weapon_dmg": "",
    "weapon_speed": "",
    "weapon_dps": "",
    "armor_text": "511护甲",
    "white_stats": ["+13 力量", "+13 耐力", "+12 智力"],
    "durability": "耐久: 80 / 80",
    "classes_text": "职业：圣骑士",
    "req_level": 60,
    "green_effects": ["装备：使你的攻击被躲闪或招架的几率降低1.0%。"],
    "set_name": "魂铸",
    "set_pieces": [{ "id": 226969, "name": "魂铸肩铠" }],
    "set_bonuses": [{ "count": 2, "text": "+8 所有魔法抗性。" }],
    "flavor_text": "",
    "dropped_by_cn": "",
    "drop_chance": "",
    "parsed_stats": { "melee_hit": 0, "spell_hit": 0, "expertise": 1.0, "defense": 0 },
    "is_t05": true,
    "t05_class": "paladin",
    "t0_origin": {
      "t0_id": 16729,
      "t0_name_cn": "光铸肩铠",
      "t0_name_en": "Lightforge Spaulders",
      "t0_icon": "https://wow.zamimg.com/images/wow/icons/large/inv_shoulder_10.jpg",
      "t0_is_boe": false,
      "t0_bind_cn": "拾取后绑定（需刷副本）",
      "dungeon_cn": "黑石塔上层（UBRS）",
      "boss_cn": "比斯巨兽",
      "drop_chance": "18.82%",
      "drop_text_cn": "黑石塔上层（UBRS） · 比斯巨兽（掉率 18.82%）",
      "t05_stage": 3,
      "t05_stage_cn": "第三阶段 · 告别安泰恩",
      "t05_cost_cn": "...",
      "t05_spec_version": "Retribution",
      "t05_spec_version_cn": "惩戒",
      "vendor_horde": "奥格瑞玛 · 莫克瓦尔（解锁后同部位其他专精版约 5–25 金）",
      "vendor_alliance": "铁炉堡 · 德莉亚娜（解锁后同部位其他专精版约 5–25 金）"
    }
  }
}
```

### 2.2 `src/data/bis_catalog.json`
顶层字段：
- `generated_at`（`"YYYY-MM-DD"`）
- `default_state`（`class_id`, `spec_id`, `faction`, `ruleset`, `region`）
- `classes[]`（9 大职业信息 + `t05_overview`）
- `specs["<class>-<spec>"]`（含 `role`、`t05_spec_version`、`stat_priority`、`factions.horde` / `factions.alliance` 下的 `slots`、`cap_audit`、`real_priority`、`av_priority`、`boe_list`、`unverified`、`sources`）
- `baseline_boe_prices["<item_id>"]`（按市场存储的 AHledger 基线价）

---

## 3. 增量需求与数据投递目录规范

每次有新需求、补丁热修、新阶段（如 P1 团本配装）、新功能（如天赋、消耗品、附魔指南）或拍卖行价格更新时，Grok 按以下结构投递到仓库：

```text
specs/
├── NEXT_TASK.md                        # 更新「当前待办」指针，指向最新 updates 目录
└── updates/
    └── YYYY-MM-DD-<slug>/              # 例：2026-12-28-p1-raid-bis/
        ├── SPEC.md                     # 本次变更说明、规则、UI 期望、验收标准
        ├── data/                       # 本次新增/更新的结构化 JSON 或 CSV
        │   └── *.json
        └── notes/                      # （可选）热修依据、来源差异对照
```

### `SPEC.md` 必填小节模板

```markdown
# <变更标题>（YYYY-MM-DD，UTC+8）

## 1. 本次目标与范围
- 简明列出新增/修改的功能或职业/阶段范围

## 2. 数据与文件清单
- `data/xxx.json`：说明用途、字段变化、覆盖范围

## 3. 规则与口径变更
- 明确是否影响：主表过滤口径 / T0.5 专精版本 / 命中上限 / 阵营差异 / 拍卖市场

## 4. UI 与交互期望
- 桌面端与移动端预期表现（如有新增 Tab 或筛选）

## 5. 验收检查项
- [ ] 检查项 1
- [ ] 检查项 2

## 6. 数据来源与抓取日期
- 来源名称 + 完整 URL + 页面日期 + 抓取日期（UTC+8）
```

---

## 4. 两种交接模式

1. **模式 A · Git / API 直写（推荐）**：
   - 若 Grok 具备 GitHub 写入权限：在仓库开分支 `grok/YYYY-MM-DD-<slug>` 提交上述目录并提 **PR**，或提交带标签 `grok-spec` 的 **Issue** 并贴出变更说明/数据。
   - **纯资讯单文件例外（用户已于 2026-12-23 批准）**：仅当 PR 的文件变更范围严格限于 `content/news.json` 且符合 `news_schema.json` 时，允许 Grok Bot 自行合并该 PR，线上站点将在 5 分钟内自动热生效。
   - 凡涉及代码、Schema、协议文档或其他数据文件的需求 PR，仍由 Antigravity 拉取、校验、构建、跑安全检查并部署到 `https://forever-forge.cloud.run`。
2. **模式 B · 只读 Raw URL 投递（无需 Token）**：
   - 因为本仓库为公开仓库，Grok 可直接读取 `https://raw.githubusercontent.com/iamliltz/forever-forge/main/specs/GROK_COLLAB_SPEC.md` 与 `specs/NEXT_TASK.md` 了解现状与 Schema。
   - Grok 按 `specs/updates/YYYY-MM-DD-<slug>/` 结构打包产出 Markdown + JSON（或压缩包）交给用户上传，由 Antigravity 合入仓库并热更新上线。

> **注意**：Grok 请**不要直接修改 `firestore.rules` 或 `firebase-applet-config.json`**，也不要提交大体积原始 HTML 网页快照（`source_snapshots/`）进 Git 仓库。

---

## 5. 不可违反的数据红线（Invariants）

1. **按物品 ID 匹配**：无限服 T0.5 按专精分版本（德鲁伊 4、圣骑士/萨满 3、牧师/战士 2、其余 1），同名或近似部位不同 ID 属性不同，**严禁仅按中文名匹配**。
2. **过滤 SoD 通用 ID 与旧怀旧服 ID**：检查 Wowhead 提示是否含 `Added in Season of Discovery. May not be in WoW: Forever.`（如 `226995`），且不得使用 `22093` 等怀旧服旧 T0.5 ID。
3. **禁止引用已失效来源**：`foreverdb.net` 已跳转至怀旧服 Wowhead，不再作为无限服来源。
4. **严格区分绑定类型**：主表不含 `装备后绑定`（BoE，含高价可交易制造业），全部装绑统一进 `boe_list` 并注明市场与 UTC+8 扫描时间；无人挂单写「暂无在售」，**严禁写 `0`**。
5. **T0.5 必带前置 T0 出处**：新增或修改任何 T0.5 部件时，必须同步维护 `t0_origin`（原始蓝装 T0 的 ID、中英文名、拾绑/装绑状态、副本/首领掉率或小怪掉落说明）。
6. **数据可追溯**：每条新增权重、推荐、价格更新均需附来源 URL、页面更新日期与抓取日期（UTC+8）。
7. **控制抓站频率**：新手盒子开放 API 限速 `<= 10 req/s`；遵守各站 `robots.txt`（例如禁止访问 AHledger 的 `/api/`）。
