# 热修与资讯动态模块（2026-12-23，UTC+8）

## 1. 本次目标与范围
- 新增「热修与资讯」模块，用于集中展示《魔兽世界：无限》最新在线热修、官方/社区资讯与版本节点活动。
- **架构目标（前端固定、内容动态）**：前端 UI 与服务端接口一次开发完成后保持固定；后续日常资讯与热修更新由 Grok Bot 直接更新仓库根目录的 `content/news.json` 即可生效，无需 Antigravity 改动前端代码或重新部署 Cloud Run。
- 首批种子数据已收录 2026 年 11 月 25 日至 12 月 23 日的 7 条经核验的无限服热修、资讯与 P1 团本开放节点。

## 2. 数据与文件清单
- `content/news.json`（仓库根路径，运行时热读取目标）：当前线上内容文件，含 `schema_version`、`updated_at_utc8`、`maintainer` 及 `items[]`（首批 7 条真实记录）。
- `specs/updates/2026-12-23-news-module/data/news_seed.json`：与 `content/news.json` 完全一致的初始种子数据副本，便于开发端校验与打包进容器作为兜底快照。
- `specs/updates/2026-12-23-news-module/data/news_schema.json`：JSON Schema（Draft 2020-12），用于服务端读取校验与 CI/PR 自动化检查。

### 单条资讯字段说明（`items[]`）
- `id`：唯一短横线标识（如 `2026-12-23-chili-oil-sp-nerf`）。
- `category`：枚举 `"hotfix"`（热修）| `"news"`（资讯）| `"event"`（活动/版本节点）。
- `published_at_utc8`：ISO-8601 格式 UTC+8 发布时间（如 `2026-12-23T09:00:00+08:00`）。
- `title`：中文标题。
- `summary`：中文摘要（准确概述改动内容）。
- `gear_impact`：对配装、附魔、消耗品或刷本效率的实际影响说明。
- `affected_item_ids`：受影响的无限服 `item_id` 数组（整数数组；仅填经核验的无限服 ID，不涉及具体物品时为空数组 `[]`）。
- `affected_classes`：受影响的职业 ID 数组（复用 `bis_catalog.json` 的 9 个 `class_id`，全职业通用填 `["all"]`）。
- `source_url`：原始来源完整 URL（禁止引用已失效的旧数据库域名）。
- `source_date`：来源页面发布/更新日期（`YYYY-MM-DD`）。
- `retrieved_at_utc8`：抓取与核验日期（UTC+8，`YYYY-MM-DD`）。
- `pinned`：布尔值，是否置顶展示。

## 3. 规则与口径变更
- **服务端动态拉取与缓存策略（不走 Firestore）**：
  - 在 `server.js` 新增只读接口 `GET /api/content/news`。
  - 运行时由 Cloud Run Express 服务端拉取公开 Raw 地址：`https://raw.githubusercontent.com/iamliltz/forever-forge/main/content/news.json`，内存缓存 **5 分钟（300 秒）**，响应头设置短缓存（例如 `Cache-Control: public, max-age=60, stale-while-revalidate=240` 或 `no-cache`），**严禁沿用静态资源的 `maxAge: '7d'`**。
  - 上游拉取超时（建议 timeout 5 秒）、返回非 200 或 JSON 校验失败时，自动降级读取随镜像打包的本地兜底副本 `content/news.json`，并在响应元信息中标注 `_source: "github_raw" | "bundled_fallback"` 与 `_fetched_at_utc8`。
  - 不使用 Firestore 存储资讯，不修改 `firestore.rules` 与 `firebase-applet-config.json`。
- **PR 合并权限例外（用户已于 2026-12-23 批准）**：
  - **仅当 PR 的文件变更范围严格限于 `content/news.json`（单文件纯内容更新）时，允许 Grok Bot 自行合并该 PR**，使最新热修/资讯在 5 分钟内自动生效于线上站点。
  - 凡涉及代码、Schema、协议文档或其它数据文件的需求 PR，仍严格遵循原有协作流程，交由开发端（Antigravity）审核、构建、校验与合并。
- **不影响现有主表口径**：不改变团本前主表过滤规则、T0.5 专精映射、命中核算或装绑拍卖列表。

## 4. UI 与交互期望
- **入口与导航**：在顶部导航新增「热修与资讯」Tab（与现有 5 个主页面并列；移动端适配折叠/横向滚动标签栏），并可在顶部或首页增加最新置顶热修的轻量提示条（可选）。
- **筛选与高亮**：
  - 支持按类型筛选：「全部」「热修」「资讯」「活动」。
  - 联动当前用户已选职业（`class_id`）：若某条资讯的 `affected_classes` 包含当前职业（或 `"all"`），在卡片上展示「与当前职业相关」高亮标签，并支持「仅看当前职业相关」开关。
  - `pinned: true` 的条目优先置顶展示，其余按 `published_at_utc8` 倒序排列。
- **物品联动**：对于 `affected_item_ids` 中存在于 `items_db.json` 的物品（如 `12592` 沙赫拉姆黑剑、`13965` 黑手饰物），点击徽章可复用现有物品提示弹窗预览完整属性；不在 `items_db.json` 中的消耗品/附魔（如 `12217` 龙息红椒、`18329` 急速秘药）以只读标签展示 ID 与名称（可外链至 Wowhead Forever 对应页面）。
- **信息透明**：每条卡片底部展示 UTC+8 发布时间、来源外链（新标签页打开）、来源日期与核验日期；若服务端当前处于 `bundled_fallback` 降级状态，可在页面角落以低调小字提示「当前显示本地缓存快照」。

## 5. 验收检查项
- [ ] `GET /api/content/news` 正常返回 JSON，且响应头 `Cache-Control` 不为 7 天长缓存。
- [ ] 模拟 GitHub Raw 不可达或超时时，`GET /api/content/news` 能平稳降级返回随镜像打包的 `content/news.json` 副本，页面不白屏、不报错。
- [ ] `content/news.json` 通过 `news_schema.json` 校验，7 条初始记录全部正确渲染，置顶条目排在最前。
- [ ] 桌面端与移动端均可正常按类型筛选，且切换职业（如圣骑士 ↔ 法师）时「与当前职业相关」高亮即时更新。
- [ ] 点击 `12592` / `13965` 可正常弹出 `items_db.json` 物品详情；无 `226995`、`22093` 等禁用 ID，无失效来源链接。
- [ ] 未改动 `firestore.rules` 与 `firebase-applet-config.json`。

## 6. 数据来源与抓取日期
- Wowhead Forever News（龙息红椒与油类法伤削弱）：https://www.wowhead.com/forever/news/nerfs-to-dragonbreath-chili-and-oil-consumables-in-wow-forever-384329 （页面日期：2026-12-22，抓取日期：2026-12-23 UTC+8）
- Wowhead Forever News（急速秘药新增 +1% 法术急速）：https://www.wowhead.com/forever/news/arcanum-of-rapidity-enchant-buffed-for-casters-in-wow-forever-hotfix-384328 （页面日期：2026-12-22，抓取日期：2026-12-23 UTC+8）
- WoW Handbook（12 月 22–23 日热修汇总：急速秘药、消耗品、塑造者之台与荒冢深穴）：https://wowhandbook.com/news/wow-forever-dec23-hotfixes-caster-haste-consumables-farms/ （页面日期：2026-12-22，抓取日期：2026-12-23 UTC+8）
- 网易新闻（本周斯坦索姆与通灵学院金币周常）：https://www.163.com/dy/article/LEQSJBGO0546CD5F.html （页面日期：2026-12-23，抓取日期：2026-12-23 UTC+8）
- Wowhead Forever News（12 月 17 日热修）：https://www.wowhead.com/forever/news/more-mana-potions-and-herbalism-changes-wow-forever-hotfixes-for-december-17th-384290 （页面日期：2026-12-17，抓取日期：2026-12-23 UTC+8）
- Wowhead Forever News（P1 三大团本开放合集）：https://www.wowhead.com/forever/news/forever-raid-compendium-barrow-deeps-onyxias-lair-and-hyjal-summit-384159 （页面日期：2026-12-09，抓取日期：2026-12-23 UTC+8）
- Icy Veins（11 月 25 日热修：沙赫拉姆黑剑、黑手饰物与职业调整）：https://www.icy-veins.com/wow-forever/news/class-tuning-legacy-improvements-class-mount-fixes-wow-forever-hotfixes-november-25th/ （页面日期：2026-11-25，抓取日期：2026-12-23 UTC+8）
