# 全职业 60 前副本收装路线模块（2026-12-23，UTC+8）

## 1. 本次目标与范围
- 新增「60 前副本收装路线」模块，覆盖 **9 大职业 · 35 个专精 × 部落/联盟（共 70 条路线）**。
- **核心筛选定位**：只收录「60 级前即可入手、并且能一直用到 60 级初期的**过渡装**」，以及直接来自后期副本的**团本前装备**和升级 T0.5 必刷的 **拾绑 T0 蓝装前置**；不收录 30–40 级纯练级临时装备。
- **副本推进主轴**：从约 48 级后期副本按等级顺序串联：`奥卡兹监狱（48–53）` → `沉没的神庙（50–55）` → `黑石深渊（52–60）` → `厄运之槌（55–60）` → `黑喉要塞（55–60）` → `黑石塔下层（55–60）` → `黑石塔上层（58–60）` → `通灵学院（58–60）` → `斯坦索姆（58–60）` → `塑造者之台（57–60）`。
- **更早副本例外**：仅玛拉顿保留少量 48 级前后、且主表仍收用的单件，并显式标记 `is_early_exception: true`。血色修道院、沉没之城、祖尔法拉克这类 30–40 级副本不收录。
- **数据补齐**：针对线上 `items_db.json` 中 226 件 `req_level = 0` 的物品完成全面清点与分类补丁（144 件 T0.5 的物品提示本身没有装备需求等级，不写成 60；81 件任务奖励核实为物品本身无装备等级限制、受任务接取等级限制；1 件工程学装绑头盔按专业门槛标注；全部副本掉落均已有 `req_level`），并修正 3 处原主表副本前缀误差。

## 2. 数据与文件清单
- `specs/updates/2026-12-23-pre60-dungeon-routes/data/dungeons_meta.json`：
  - 11 个副本（10 个后期主轴副本 + 玛拉顿单件例外）的标准化元数据，含 `order`、中英文名、`is_forever_new`、`is_early_exception`、推荐等级区间、最低进本等级与核验状态（`verified_forever` / `classic_fallback` / `unverified`）、所在区域与入口位置、队伍人数、钥匙/开门/前置任务说明及来源 URL。
- `specs/updates/2026-12-23-pre60-dungeon-routes/data/req_level_patches.json`：
  - 全部 226 件 `req_level = 0` 物品的核查与补丁清单（144 件 T0.5 物品提示本身没有装备需求等级，`new_req_level` 为 null；81 件任务奖励标明任务接取等级待逐条核验；1 件工程学 BoE `15999` 标注专业限制），以及 3 条主表副本前缀修正（`280045` 皇家恐角龙披风 → 塑造者之台、`11782` 北地衬肩 → 黑石深渊、`18681` 葬礼披肩 → 通灵学院）。
- `specs/updates/2026-12-23-pre60-dungeon-routes/data/pre60_dungeon_routes.json`：
  - 按 `routes["<spec_id>"]["horde" | "alliance"]` 组织的全职业 70 条副本收装路线；每条路线按副本等级排序列出 `stops[]`、每件装备的 `item_id`、`route_kind`（`preraid` / `transition` / `t0`）、`bis_rank`、`obtained_sync_item_id`、`is_dungeon_quest`、掉落/任务出处、需求等级、备注与来源；装绑 T0 前置独立置于 `boe_t0_shortcuts[]`，严禁混入主副本路线。

## 3. 规则与口径变更
- **严格区分拾绑（BoP）与装绑（BoE）**：
  - 主路线 `stops[]` 内 **0 件装绑（BoE）**。
  - 若某专精使用 T0.5 部件且其原始蓝装 T0 为装绑（`t0_is_boe: true`，全职业共 27 件），统一剥离至 `boe_t0_shortcuts[]` 独立区块展示，提示玩家可直接拍卖行购买，不要求进本刷小怪。没有价格快照时 `price_text_cn` 写「暂无在售」，严禁写 0。
- **排除非 5 人副本掉落**：
  - 线上 v1.0 `bis_catalog.json` 中有少量野外精英/世界掉落或战场物品（如西瘟疫之地、东瘟疫之地、冬泉谷、安戈洛环形山野外精英、荆棘谷、奥特兰克山谷、竞技场宝箱）曾标记为 `source_type: "dungeon"`，本路线已自动排除出 5 人本站点，并记录在 `excluded_non_dungeon_items[]` 中供透明核对。
- **三类物品标签口径**：
  - `preraid`（团本前装备）：主表主选，或 55–60 级后期副本的备选/任务团本前装备。
  - `transition`（过渡装）：需求等级 ≤ 54 或来自前置例外副本的备选装备，60 级前即可穿上并平稳过渡到 60 级。
  - `t0`（T0 蓝装前置）：拾绑 T0 蓝装，用于解锁该专精主表中的 T0.5 部件，携带 `t05_target_id` 与对应 `t0_origin` 信息。
- **与主表共用「已拿到」勾选状态**：
  - 每件路线物品提供 `obtained_sync_item_id`，前端直接复用现有的 `gear_progress/{uid}_{classId}_{faction}/obtained/{itemKey}` 云端与本地同步状态，在主表或路线任一处勾选均即时双向同步（`route_kind === "t0"` 时可同时提供 T0 蓝装获取状态或关联展示目标 T0.5 是否已到手）。
- **未核验项透明标注**：
  - 无限服新增副本（奥卡兹监狱、黑喉要塞、塑造者之台）官方未单独公布硬性最低进本等级，标记为 `unverified` 并以推荐等级区间引导。
  - 怀旧服老副本的最低进本等级与传统钥匙任务显式标记为 `classic_fallback`（怀旧服数据）。
  - 81 件 `req_level = 0` 任务奖励在无限服中的精确任务接取最低等级标为 `unverified`，严禁拍脑袋填数。

## 4. UI 与交互期望
- **新增页面 Tab**：「60 前副本路线」（与「配装主表」「T0 → T0.5 全景」等并列，随全局「职业 · 专精 · 阵营」选择器联动）。
- **时间线/阶梯式副本卡片**：
  - 按副本等级从低到高纵向排列；每个副本站点展示：副本中英文名、推荐等级区间、无限服新本徽章（`无限新本`）、前置例外徽章（`前置单件例外`）、所在区域与入口位置、钥匙/前置任务折叠提示。
  - 副本卡片内按「主选 → 备选 → T0 前置」列出目标装备，每行显示物品图标（复用 `items_db.json`）、中文名、部位、`团本前装备` / `过渡装` / `T0 蓝装前置` 彩色标签、需求等级、首领/掉率或副本任务徽章，以及与主表联动的「已拿到」勾选框。
- **筛选与汇总条**：
  - 顶部提供筛选开关：「隐藏已拿到」「仅看主选 + T0 前置」「显示/折叠前置例外副本」，以及按 `route_kind` 筛选。
  - 路线底部提供独立的「可拍卖行直购的 T0 装绑前置（不进主路线）」折叠区块（对应 `boe_t0_shortcuts[]`），与「装绑与拍卖参考」Tab 联动。
- **移动端适配**：副本卡片自动转为单列折叠手风琴，点击副本标题展开掉落清单，点击物品弹窗复用现有完整物品提示卡片。

## 5. 验收检查项
- [ ] 全量覆盖 9 职业 · 35 专精 × 部落/联盟（70 条路线），任意切换职业/专精/阵营均有对应路线数据且无报错。
- [ ] 路线内所有 `stops[].items[]` 严格不含 `is_boe: true` 物品；所有装绑 T0 前置均出现在独立 `boe_t0_shortcuts[]`。
- [ ] `items_db.json` 合并 `req_level_patches.json` 后，144 件 T0.5 不被写成需求等级 60，3 处原主表副本前缀已修正。
- [ ] 在「配装主表」勾选任意副本装备的「已拿到」后，切换到「60 前副本路线」对应条目同步呈已拿到状态，反之亦然（含 Google 登录云端同步）。
- [ ] 无限服新本（奥卡兹监狱、黑喉要塞、塑造者之台）均展示正确的中文名、等级区间与入口说明；怀旧服参考数据与未核验项均有清晰标签。
- [ ] 全量数据不含 `226995`、`22093` 等禁用 ID，不引用已失效的旧数据库域名。

## 6. 数据来源与抓取日期
- Forever Forge v1.0 生产数据（`items_db.json` / `bis_catalog.json`）：https://raw.githubusercontent.com/iamliltz/forever-forge/main/src/data/bis_catalog.json （页面日期：2026-12-23，抓取日期：2026-12-23 UTC+8）
- Wowhead Forever - Alcaz Prison Overview Guide：https://www.wowhead.com/forever/guide/alcaz-prison-dungeon-overview-location-rewards （页面日期：2026-12-02，抓取日期：2026-12-23 UTC+8）
- Wowhead Forever - Blackmaw Hold Overview Guide：https://www.wowhead.com/forever/guide/blackmaw-hold-dungeon-overview-location-rewards （页面日期：2026-12-02，抓取日期：2026-12-23 UTC+8）
- Wowhead Forever - The Shaper's Terrace Overview Guide：https://www.wowhead.com/forever/guide/the-shapers-terrace-dungeon-overview-location-rewards （页面日期：2026-12-01，抓取日期：2026-12-23 UTC+8）
- FinalBoss.io - World of Warcraft: Forever All 9 Dungeons by Level and Location：https://finalboss.io/world-of-warcraft-forever-all-9-dungeons-by-level-and-location （页面日期：2026-12-16，抓取日期：2026-12-23 UTC+8）
