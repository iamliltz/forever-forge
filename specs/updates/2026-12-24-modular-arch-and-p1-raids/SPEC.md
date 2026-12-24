# 抽象层顶层模块化改版与 P1 团本模块（2026-12-24，UTC+8）

## 1. 本次目标与范围

### 1.1 抽象层顶层模块化重构（Domain-Level Modular Architecture）
- **核心定位**：本次「顶层模块化」指的是**整个应用抽象/领域层面的顶层模块架构**，而**不是**强制要求在 UI 最顶部堆砌固定导航栏。
- **模块划分**：
  - **`preraid`（团本前）**：将现有 6 个团本前页面原样归入该模块——`配装主表（gear）`、`60 前副本路线（routes）`、`T0 → T0.5 全景（t05）`、`属性与命中核算（stats）`、`牌子与奥山花费（planner）`、`装绑与拍卖参考（boe）`。现有口径、数据与交互保持不变。
  - **`p1`（P1 团本）**：本次新增的完整阶段模块（详见 1.2）。
  - **全局能力（跨模块共享）**：
    - 全局角色上下文：职业（9 大职业）、专精（35 个专精）、双专精对比、阵营（部落/联盟）、规则服（PvP/PvE）。
    - 全局「已拿到」收集状态：继续复用现有 Firestore 路径 `gear_progress/{uid}_{classId}_{faction}/obtained/{itemKey}`（键格式 `(t0_)?{slot}_{itemId}`），团本前与 P1 团本共用同一份已获取记录，**不修改 `firestore.rules` 与 `firebase-applet-config.json`**。
    - 全局导出/导入 JSON、角色备注、置顶热修提示条与 `热修与资讯（news）` 入口。
  - **未来可扩展性**：以统一的模块注册表（Module Registry）承载模块元信息与子页定义，便于后续以最小样板代码接入 `1-60 练级`、`P2 团本` 等新顶层模块。默认不添加灰色的「即将开放」占位按钮，保持界面简洁。

### 1.2 P1 团本模块（用户确认的 9 项功能点）
官方中文团本名统一采用国服公告口径：**深穴**（10 人）、**海加尔峰**（20 人）、**奥妮克希亚的巢穴**（40 人），三个团本均于北京时间 **每周四 07:00（UTC+8）** 统一重置。

**核心 6 项：**
1. **P1 配装主表**：覆盖 9 职业 · 35 专精 × 双阵营，每部位主选 + 备选，复用现有纸娃娃速览与物品提示弹窗，标明掉落团本/首领或「沿用团本前」；页面醒目注明现阶段 P1 权重与评分为基于已发现掉落的估算值、随开荒持续更新。
2. **团本前 → P1 换装对比**：按部位并排对比团本前主选与 P1 主选，标注「提升（upgrade）/ 沿用（keep）/ 替换（replace）」并汇总剩余需换装件数，双向联动「已拿到」勾选。
3. **三团本总览与入本准备**：展示三大团本规模、每周四 07:00（UTC+8）重置规则、入口坐标与飞行点、开门/钥匙要求、建议团队配置，以及**世界增益进团本自动移除且不生效**提醒。
4. **首领掉落速查**：按深穴（8 常规 + 1 隐藏）、海加尔峰（13 首领）、奥妮克希亚的巢穴（1 首领）列出已核验掉落，交叉标注每件装备是哪些专精的主选/备选，支持一键筛选「当前专精需要」。
5. **T1 套装与代币**：展示当前职业所属代币分组（先驱 / 哨兵 / 守望者）、6 个部位的掉落首领与 18 枚腐化代币 ID、海加尔山 **洛伦·拉文洛克（68.6, 47.6）** 接取 60 级五人本任务的完整兑换流程、全部 18 套专精 T1 的 2/3/4/5 件套效果，以及 **可塑自然精华（274030）** 制造业路线（肩/手/腿/脚可做，初期限穿 1 件）。
6. **P1 消耗品清单**：按 35 专精列出推荐合剂、药剂、食物、药水与武器油/磨刀石，说明无限服消耗品叠加规则（含 12/11 药剂 60 分钟、12/18 营地增益持久、12/22 龙息红椒与油类法伤移除热修），并重点标注 4 种新**自然合剂**的第二条效果仅在海加尔山、海加尔峰与深穴内生效。

**确认同期交付的 3 项扩展：**
7. **守望者声望与戒指升级线**：守望者（The Watchers）声望冲级技巧（中立先刷小怪至友善再打前 5 首领与交雕像）、冬泉谷军需官妮兰娜·锐眼、4 阶印记戒指升级路线（友善/尊敬/崇敬/崇拜共 16 枚，全部带实测 ID）、崇拜坐骑「影歌潜行者（280579）」，以及「守望者胸针（277136）」材料与铸造步骤（全团仅需 1 人持有）。
8. **奥妮克希亚开门分步清单**：按部落（12 步，卡加斯高图斯 → 雷克萨 → 黑石塔上层达基萨斯将军）与联盟（10 步，燃烧平原赫林迪斯·河角 → 温德索尔元帅 → 冬泉谷哈尔琳 → 达基萨斯将军）分别提供可勾选/对照的开门流程，强调「龙火护符（16309）」全员必须带在背包中（放银行无效）。
9. **传说与隐藏武器线**：治疗传说级双手杖「塔德拉米尔，低语森林（266153）」（海加尔峰缚梦者尼苏斯掉落起始物 `266151`，收集 25 片不朽之叶 `266436`）与深穴隐藏单手剑「索尼娅的黯淡长刃（269027）→ 翁布里诺斯 → 奎尔沙拉，至暗无光（276786）」。

---

## 2. 数据与文件清单

全部结构化数据位于 `specs/updates/2026-12-24-modular-arch-and-p1-raids/data/`：

- **`data/p1_items_db.json`（612 件新增物品）**：
  - 与现有 `src/data/items_db.json`（791 件）完全同构（`ItemRecord` Schema，含 `id`、`name_cn`、`name_en`、`quality`、`icon`、`ilvl`、`bind_cn`、`is_boe`、`slot_left`、`type_right`、`weapon_*`、`white_stats`、`green_effects`、`parsed_stats`、`block_text`、`extra_reqs` 等），采用增量方式仅收录未在现有 `items_db.json` 中的物品，开发端可合并进运行时物品字典并按需同步图标。
  - 经 Wowhead Forever `locale=4` + 新手盒子无限服开放 API（限速 <= 6.25 req/s）补全官方中文名：**611 / 612（99.8%）** 具备官方中文名；仅 1 件 `278419`（`Old Gloomlurker Eye`）两站均尚无官方中文译名，已标注 `"cn_untranslated": true`，不杜撰翻译。
- **`data/p1_bis_catalog.json`（9 职业 · 35 专精 × 双阵营，1,138 个有效部位槽位）**：
  - `specs["<spec_id>"].factions["horde" | "alliance"]` 复用现有 `classId` / `specId` / 18 个合法 `slot` 命名（已过滤不符合 Firestore 规则的猎人 `quiver` / `ammo` 槽位）。
  - 每个槽位含 `enchant`（已汉化）、`preraid_main_item_id`、`preraid_comparison`（`upgrade` / `keep` / `replace`）与 `choices[]`（`main`, `alt1..3`，严格 0 件 BoE，含 `raid_id`、`boss_cn`、`ep`、`ep_diff`、`reuse_preraid`）；另附 `preraid_diff_summary` 与独立 `boe_list[]`（共 395 条，缺行情统一写「暂无在售」）。
- **`data/p1_raids_overview.json`**：
  - 包含重置周期、世界增益规则、3 座团本元信息与入口坐标、全部 23 位首领（深穴 9、海加尔峰 13、奥妮克希亚 1）及其掉落交叉索引（440 件归属首领掉落 + 10 件本内其他掉落 + 13 件待确认首领归属的 P1 掉落，每件均带 `bis_main_specs[]` 与 `bis_alt_specs[]`），以及守望者声望/胸针/16 枚印记戒指、奥妮克希亚双阵营开门步骤、2 条传说/隐藏武器线。
- **`data/p1_t1_sets.json`**：
  - 兑换 NPC 洛伦·拉文洛克坐标与规则、3 个代币分组、6 个部位的掉落首领与 18 枚经核验腐化代币 ID（`279024–279042`）及 60 级五人本兑换任务、可塑自然精华（`274030`）制造路线、以及 9 职业全部 18 套 T1 专精套装的 2/3/4/5 件套效果。
- **`data/p1_consumables.json`**：
  - 无限服消耗品叠加规则、近期消耗品热修提示、4 种自然合剂（`274273–274276`）生效区域说明，以及全部 35 个专精的推荐消耗品清单。

---

## 3. 规则与口径变更

1. **严格沿用团本前红线**：
   - `p1_bis_catalog.json` 主表 `choices[]` 严格排除装绑（BoE），装绑与高阶可交易制造统一归入 `boe_list[]`，无价格快照写「暂无在售」，严禁写 `0`。
   - 全部物品按无限服 `item_id` 匹配，已校验 0 条 SoD 通用 ID、0 条怀旧服旧 T0.5 ID、0 处失效域名引用。
   - 不影响现有团本前 6 个页面的过滤口径、T0.5 专精映射与命中核算。
2. **Firestore 与安全规则零改动**：
   - P1 配装主表、换装对比与首领掉落速查的「已拿到」勾选直接复用 `obtainedKey(slot, itemId)` 写入现有 `gear_progress/{uid}_{classId}_{faction}/obtained/{itemKey}`；因为所有 P1 槽位均落在既有 18 个合法 `slot` 集合内，**无需且禁止修改 `firestore.rules` 或 `firebase-applet-config.json`**。
3. **数据透明度与已知差异说明**：
   - P1 BiS 数据底表源自 `wowforeverbislist.com/raidp1/`（仅包含已发现掉落，权重为现阶段估算），UI 需展示数据口径提示条。
   - 守望者崇敬档 4 枚戒指（`275976/275977/275979/275980`）在当前客户端 1.60.1 提示中的 `ilvl` 字段显示为 `60`（低于尊敬档 `68` 与崇拜档 `70`，但品质为史诗且属性高于尊敬档），数据层保留客户端真实值，UI 展示可附简注。
   - T1 手部代币任务「Blood Pact」所需伊莫塔尔所在翼区在 Icy Veins 与 ConquestCapped 间有细微措辞差异，已在数据说明中标注以游戏内任务日志为准。
   - 德鲁伊野性坦克 T1 5 件套树皮术减冷却原文在 Icy Veins 存在笔误（`2- sec`），已标注待二次核验。

---

## 4. UI 与交互期望（含需 Coding Agent 解决的架构与兼容问题）

### 4.1 需 Coding Agent 重点设计与解决的问题（只列问题与约束，不锁死具体布局）

> **说明**：本次用户明确强调「顶层模块化」是**抽象架构层面**的模块划分，不预先规定死板的顶栏 UI；以下问题请开发端（Coding Agent）结合现有样式体系与移动端实际手势/视口综合设计最优方案：

1. **抽象顶层模块与现有移动端「底部 Tab 栏」的兼容问题**：
   - 当前移动端（`mobile-bottom-nav`）是单层底部 Tab 栏，承载 7 个功能页。
   - 重构后，`团本前` 模块下有 6 个子页，`P1 团本` 模块下也有多个子视图（配装主表、换装对比、三团本总览/开门/声望/传说线、首领掉落、T1 套装、消耗品），未来还会扩展 `1-60 练级`、`P2 团本` 等顶层模块。
   - **待解问题**：移动端如何自然承载「顶层模块切换（团本前 / P1 团本 / 未来模块）」与「模块内子页面切换」两层信息架构，同时避免出现双层底部栏遮挡内容、横向滚动找不到入口或操作层级过深？
2. **桌面端与移动端的顶栏精简与视觉降噪**：
   - 目前顶部已包含品牌区、阵营/规则服、登录、职业栏、专精/双专精选择器、以及桌面 Tab 栏。
   - **待解问题**：如何在不造成多行导航栏膨胀的前提下，让「角色上下文选择（职业/专精/阵营）」「顶层模块切换」「模块内子页切换」以及全局「热修与资讯」都清晰可达？
3. **P1 内部 9 项功能的信息聚类与导航粒度**：
   - P1 的 9 项功能（配装主表、换装对比、三团本总览、首领掉落、T1 套装、消耗品、守望者声望、奥妮开门、传说/隐藏武器线）既可以拆成 6 个子页（将声望/开门/传说线聚合进「团本总览与准备」的分段/抽屉），也可以有更紧凑的组织方式。
   - **待解问题**：如何在桌面端与移动端把这 9 项内容组织得既不过度碎片化、又方便玩家在打团前快速直达？
4. **URL 参数与旧分享链接向后兼容**：
   - 旧链接格式为 `?class=&spec=&dual=&faction=&ruleset=&tab=gear|routes|t05|stats|planner|boe|news`。
   - **待解问题**：引入 `module=preraid|p1` 后，如何确保不带 `module` 的旧链接与 `?tab=news` 均能无缝落到正确模块与页面，且切换模块时记忆或合理重置子页状态？
5. **摘要卡进度统计的模块语义切换**：
   - 当前 Hero 摘要卡固定展示团本前的「毕业收集进度」与「主选需牌子」。
   - **待解问题**：当用户切入 `P1 团本` 模块时，摘要卡应如何切换为 P1 语义（例如 P1 主选毕业进度、与团本前对比还差 N 件、当前职业所属 T1 代币组），同时与底层共享的 `obtainedItems` 保持一致？
6. **模块注册表（Module Registry）的低样板扩展性**：
   - **待解问题**：如何用 TypeScript 模块注册表抽象各顶层模块的 ID、标题、子页列表、摘要指标与懒加载数据入口，使后续新增 `1-60 练级` 或 `P2 团本` 时无需重写主导航壳层？

### 4.2 核心交互期望
- P1 配装主表、团本前对比与首领掉落速查均复用现有 `ItemTooltipCard` 物品提示弹窗与「已拿到」双向同步。
- 首领掉落速查支持按团本（深穴 / 海加尔峰 / 奥妮克希亚的巢穴）切换、按首领折叠/展开，并提供「仅看当前专精需求」一键筛选。
- 奥妮克希亚开门分步清单自动联动当前全局阵营（部落/联盟），支持切换查看另一阵营。
- T1 套装页自动高亮当前职业对应的代币分组与专精套装。
- P1 消耗品页自动联动当前所选专精，醒目标注自然合剂的区域生效限制与世界增益进本移除规则。

---

## 5. 验收检查项
- [ ] 应用重构为抽象层顶层模块架构（`preraid` / `p1` + 全局 `news`），模块注册表清晰可扩展；桌面端与移动端均可流畅切换模块与子页，移动端底部导航无遮挡、无错位。
- [ ] 旧 URL（如 `?class=paladin&spec=paladin-retribution&tab=routes` 与 `?tab=news`）向后兼容不白屏、不跳错页。
- [ ] 现有团本前 6 个页面全部归入 `团本前` 模块且功能、数据、交互无回归。
- [ ] `p1_bis_catalog.json` 全量覆盖 9 职业 · 35 专精 × 双阵营，任意切换职业/专精/阵营均有完整 P1 配装与团本前对比结果；主表 0 件 BoE，装绑独立展示且缺货写「暂无在售」。
- [ ] `p1_items_db.json`（612 件）与现有 `items_db.json`（791 件）合并后，P1 全模块引用的所有 `item_id` 100% 命中，点击任意物品可正常弹出中文物品提示，0 条禁用 ID。
- [ ] 在团本前主表与 P1 配装/对比/首领掉落任一处勾选「已拿到」，跨模块即时同步且云端 Firestore 写入正常。
- [ ] 三团本总览（深穴 / 海加尔峰 / 奥妮克希亚的巢穴）、首领掉落速查、T1 套装与代币、P1 消耗品清单、守望者声望与 4 阶戒指、奥妮克希亚双阵营开门清单、传说与隐藏武器线（塔德拉米尔 / 奎尔沙拉）全部正确渲染。
- [ ] 未修改 `firestore.rules` 与 `firebase-applet-config.json`。

---

## 6. 数据来源与抓取日期
- 暴雪国服官方公告（团队副本全球同步开放、官方中文名与每周四 07:00 UTC+8 重置）：https://wow.blizzard.cn/news/24303009 （页面日期：2026-12-10，抓取日期：2026-12-24 UTC+8）
- Wowhead Forever Raid Compendium：https://www.wowhead.com/forever/news/forever-raid-compendium-barrow-deeps-onyxias-lair-and-hyjal-summit-384159 （页面日期：2026-12-09，抓取日期：2026-12-24 UTC+8）
- Wowhead Forever - Barrow Deeps Overview：https://www.wowhead.com/forever/guide/raids/barrow-deeps-overview （页面日期：2026-12-21，抓取日期：2026-12-24 UTC+8）
- Wowhead Forever - Hyjal Summit Overview：https://www.wowhead.com/forever/guide/raids/hyjal-summit-overview （页面日期：2026-12-22，抓取日期：2026-12-24 UTC+8）
- Wowhead Forever - Onyxia's Lair Overview：https://www.wowhead.com/forever/guide/raids/onyxias-lair-overview （页面日期：2026-12-10，抓取日期：2026-12-24 UTC+8）
- Wowhead Forever - Consumables for Raiding Overview：https://www.wowhead.com/forever/guide/consumables-elixirs-stacking-overview-guide （页面日期：2026-12-09，抓取日期：2026-12-24 UTC+8）
- wowforeverbislist - Phase 1 Raid BiS Lists（35 专精与掉落索引）：https://wowforeverbislist.com/raidp1/ （页面日期：2026-12-23，抓取日期：2026-12-24 UTC+8）
- 新手盒子无限服开放物品 API（官方中文名补全）：https://wowforever.wclbox.com/ （页面日期：2026-12-24，抓取日期：2026-12-24 UTC+8）
- ConquestCapped - WoW Forever Tier Tokens & Onyxia Loot：https://conquestcapped.com/guides/wow-forever/tier-tokens/ 、https://conquestcapped.com/guides/wow-forever/onyxias-lair-loot/ （页面日期：2026-12-23 / 2026-12-16，抓取日期：2026-12-24 UTC+8）
- Icy Veins - WoW Forever Tier 1 Class Sets & Camping Buffs Hotfix：https://www.icy-veins.com/wow-forever/tier-1-sets 、https://www.icy-veins.com/wow-forever/news/camping-buffs-improved-no-longer-get-cancelled-by-more-powerful-buff/ （页面日期：2026-12-21 / 2026-12-18，抓取日期：2026-12-24 UTC+8）
- WoW Handbook - 深穴中文攻略与世界增益规则：https://wowhandbook.com/zh/raids/barrow-deeps/ 、https://wowhandbook.com/zh/news/wow-forever-world-buffs-guide/ （页面日期：2026-12-22 / 2026-11-29，抓取日期：2026-12-24 UTC+8）
- MetaBot - 海加尔峰中文首领与自然合剂客户端数据：https://metabot.gg/zh_CN/wow-forever/raids/hyjal-summit （页面日期：2026-12-22，抓取日期：2026-12-24 UTC+8）
- 17173 - T1 套装中文分组与兑换速查：http://news.17173.com/content/12232026/125540638.shtml （页面日期：2026-12-23，抓取日期：2026-12-24 UTC+8）
