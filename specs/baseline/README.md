# 魔兽世界：无限 · 全职业团本前配装表 — 需求与资料包

整理日期：2026-12-23（UTC+8）
整理者：无限专家助手（只负责需求、数据来源、数据加工方法；不负责实现）

## 这个包是什么

用户已经有一份《亡灵圣骑士 60 级团本前配装表》（部落、PvP 规则服），见 `reference/wow-forever-undead-paladin-bis.html`。
用户希望把它扩展成**全职业**的配装表，并让专门做开发的 coding agent 来实现。
本资料包提供实现所需的：

1. 需求说明（做什么、做到什么程度、哪些还没定）；
2. 数据来源目录（每个来源提供什么、怎么访问、有什么限制、2026-12-23 是否能访问）；
3. 全职业全专精属性权重（无限服数据，含命中/精准上限）；
4. 数据加工方法（抓提示、识别 T0.5 专精版本、中文名、来源冲突、拍卖价、按权重打分、选主选和备选、算花费和优先级）；
5. 已知坑；
6. 结构化数据和样例。

本包**不包含**产品实现代码。样例目录里的页面快照只用于说明数据格式。

## 建议阅读顺序（给 coding agent）

1. `README.md`（本文件）
2. `01-需求说明.md`
3. `reference/wow-forever-undead-paladin-bis.html`：现有圣骑士页面，是外观和交互的参照。用浏览器打开看效果。
4. `02-数据来源.md`
5. `03-属性权重.md` 和 `data/stat_weights.json`
6. `04-数据加工方法.md`
7. `05-已知坑.md`
8. `data/` 下其他 JSON/CSV，`samples/` 下的原始响应样例

## 文件清单

| 文件 | 内容 |
| --- | --- |
| `README.md` | 本文件 |
| `01-需求说明.md` | 全职业配装表需求：范围、功能、非功能、验收、待定问题 |
| `02-数据来源.md` | 数据来源目录和访问验证结果 |
| `03-属性权重.md` | 35 个专精/流派的属性权重、上限、交叉核对摘录 |
| `04-数据加工方法.md` | 数据获取、清洗、打分、排序、花费计算的方法 |
| `05-已知坑.md` | 已知的数据和展示问题 |
| `data/classes_specs.json` | 9 个职业、可玩种族、35 个专精/流派、T0.5 版本数量 |
| `data/stat_weights.json` | 属性权重（主来源 + Wowhead/MythicSim 核对），含来源、日期、单位说明 |
| `data/stat_weights.csv` | 同上的扁平表（UTF-8 带 BOM，Excel 可直接打开） |
| `data/t05_spec_variants.json` | 9 个职业 T0.5 套装各专精版本的物品 ID、中英文名、属性行 |
| `data/t05_spec_variants.csv` | 同上的扁平表 |
| `data/pix_xizzix_vendor.json` | 藏宝海湾牌子商人商品、价格、适用对象 |
| `data/av_reputation_rewards.json` | 奥特兰克山谷声望（部落霜狼 / 联盟雷矛）崇拜和崇敬奖励与价格 |
| `reference/wow-forever-undead-paladin-bis.html` | 现有圣骑士配装表（图标已内嵌，约 376 KB） |
| `samples/paladin_items_sample.json` | 圣骑士页面用过的 10 件物品的提示行样例 |
| `samples/wowhead_tooltip/` | Wowhead 无限服提示接口的原始 JSON（英文、中文、带 SoD 标记的例子） |
| `samples/wclbox_api/` | 新手盒子开放物品 API 的原始 JSON 和 OpenAPI 描述 |
| `samples/source_snapshots/` | 2026-12-23 抓取的属性权重页面快照（bislist 35 页、MythicSim 35 页、Wowhead 28 页） |

## 关键结论

- 无限服有 9 个职业：战士、圣骑士、猎人、潜行者、牧师、萨满祭司、法师、术士、德鲁伊。没有新职业，但有新的种族职业组合（亡灵圣骑士、矮人萨满祭司等）和新种族天裔。
- 35 个专精/流派都有**无限服**数值属性权重，来自 wowforeverbislist（页面更新 2026-12-22）。没有需要用怀旧服数据代替的专精。
- T0.5 在无限服按专精分版本：德鲁伊 4 个，圣骑士和萨满 3 个，牧师和战士 2 个，猎人、法师、潜行者、术士 1 个。每个版本有独立物品 ID，见 `data/t05_spec_variants.json`。
- 之前用过的 ForeverDB（foreverdb.net）在 2026-12-23 已跳转到 Wowhead 怀旧服首页，不能再当作无限服来源。
- 新手盒子（wowforever.wclbox.com）提供免登录的开放物品 API，但**没有收录** T0.5 专精版本的新 ID（例如 226969 返回 404）；它收录的旧 ID 魂铸（例如 22093）显示的是旧套装效果。T0.5 专精版本要用 Wowhead 无限服提示接口。
