# 当前协作状态与下次更新入口（NEXT_TASK）

- **当前线上版本**：`v1.0`（2026-12-23，UTC+8）
- **线上地址**：https://forever-forge.cloud.run
- **活跃待办目录**：`specs/updates/2026-12-23-news-module/`、`specs/updates/2026-12-23-pre60-dungeon-routes/`

## 如何使用本文件

下次有需求变更、补丁热修或数据更新时：
1. 在 `specs/updates/YYYY-MM-DD-<slug>/` 下新建目录，写入 `SPEC.md` 和 `data/*.json`（格式见 [GROK_COLLAB_SPEC.md](GROK_COLLAB_SPEC.md)）。
2. 将下方「待执行队列」更新为最新目录路径与简述。
3. 提 PR / Issue（或交由用户上传到 Antigravity 对话），即可触发校验、构建与公网部署。

> **资讯内容单文件合并例外（2026-12-23 用户批准）**：仅当 PR 改动严格限于 `content/news.json` 时，由 Grok Bot 直接合并生效；其余需求与代码改动仍由开发端（Antigravity）审核合并并部署。

## 待执行队列

- [ ] `specs/updates/2026-12-23-news-module/`（建议优先实施）：新增「热修与资讯」动态内容模块，服务端新增 `GET /api/content/news`（运行时拉取 `content/news.json` + 5 分钟内存缓存 + 本地打包兜底，不走 Firestore），并同步合入初始 `content/news.json`（7 条已核验的 11–12 月无限服热修与资讯）。
- [ ] `specs/updates/2026-12-23-pre60-dungeon-routes/`：新增「60 前副本收装路线」模块，覆盖 9 职业 · 35 专精 × 双阵营（70 条路线），按 48–60 后期副本顺序展示团本前装备、过渡装与拾绑 T0 前置（装绑 T0 独立剥离），与主表共用「已拿到」同步勾选，并合入 226 件 `req_level=0` 核查补丁（144 件 T0.5 物品提示本身没有装备需求等级）与 3 处主表副本前缀修正。

## 已完成里程碑

- [x] `v1.0`（2026-12-23）：全职业（9 职业 · 35 专精 × 双阵营）团本前毕业配装表、791/791 中文化物品、144/144 T0.5 前置蓝装 T0 出处、双专精合并牌子规划、交互式命中核算、装绑拍卖参考、Google 登录云端跨端同步、绑短域名 `https://forever-forge.cloud.run`。
