# Grok ↔ Antigravity 协作规范（Forever Forge）

本文件是 **Grok Bot（需求与数据研究端）** 与 **Antigravity（开发、校验、部署端）** 之间关于「无限工坊 · Forever Forge」的统一协作协议。

- **线上站点**：https://forever-forge.cloud.run
- **GitHub 仓库**：https://github.com/iamliltz/forever-forge
- **Raw 协议地址（免登录可读）**：`https://raw.githubusercontent.com/iamliltz/forever-forge/main/specs/GROK_COLLAB_SPEC.md`
- **Raw 待办入口**：`https://raw.githubusercontent.com/iamliltz/forever-forge/main/specs/NEXT_TASK.md`
- **Google Cloud / 数据库**：Cloud Run（`wow-forever-bis`，`asia-southeast1`）+ Firestore Enterprise（`wow-forever-bis-db`，Google Sign-In 同步 `gear_progress/{uid}_{classId}_{faction}/obtained/{itemKey}` 与 `boe_price_reports`）

---

## 1. 当前线上已交付状态（v1.0 · 2026-12-23）

- 覆盖 **9 大职业 · 35 个专精/流派 × 部落/联盟**（70 套配装）与 **PvP / PvE** 规则服切换，默认国服 CN · 部落 · PvP · 惩戒圣骑士。
- **`src/data/items_db.json`**：**791 件** 有效非 SoD 物品，**100% 官方中文名 + 英文副标题**、完整物品提示、图标与解析属性。
- **`src/data/bis_catalog.json`**：主表严格排除团队副本掉落、装绑（BoE）和 R7–R14 荣誉军衔装备；每个部位提供 `1 主选 + 2 备选`（不足时显式标注「暂无合适备选」），并执行戒指（如「唯一装备：尊者指环」）与饰品（四个牌子饰品唯一）冲突校验。
- **T0 → T0.5 完整映射**：全部 **144 件** T0.5 专精版本部件均携带 `t0_origin`，关联 **72 件** 原始蓝装 T0 的中文/英文名、图标、拾绑/装绑状态（装绑注明可直接拍卖行购买）、副本/首领掉率或小怪掉落出处、任务阶段（1–4）与阵营商人（部落莫克瓦尔 / 联盟德莉亚娜）。
- **已上线页面功能**：
  1. `配装主表`（Paper-Doll 图标速览条、搜索/来源筛选、详版三栏/紧凑速览、移动端单部位切换器、已拿到云端同步）
  2. `属性与命中核算`（每 1 点 / 每 1% 拆分柱状图 + 交互式备选替换模拟计算器）
  3. `T0 → T0.5 全景`（职业下 1–4 个专精版本切换、BoE/BoP 统计、弹窗预览完整提示）
  4. `牌子与奥山花费`（支持双专精合并规划牌子、250/165 上限与 `Show Me the Money!` 提醒、阵营奥山商人）
  5. `装绑与拍卖参考`（独立列表、4 个国服市场切换、缺快照显示「暂无在售」绝不显示 0、登录后可提交实测价格）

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
   - 随后用户在 Antigravity 中说「同步 GitHub 上的最新 PR / Issue 并发布上线」，Antigravity 会拉取、校验、构建、跑安全检查并部署到 `https://forever-forge.cloud.run`。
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
