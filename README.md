# 无限工坊 · Forever Forge

**《魔兽世界：无限》(WoW: Forever)** 社区工具站，当前版本 `v1.0` 已上线 **全职业 60 级团本前毕业配装攻略（Pre-Raid BiS）**，支持电脑端与移动端访问及 Google 账号跨端进度同步。

- **线上地址**：https://forever-forge.cloud.run
- **备选默认地址**：https://wow-forever-bis-390622597170.asia-southeast1.run.app
- **GitHub 仓库**：https://github.com/iamliltz/forever-forge
- **Grok 协作规范**：[specs/GROK_COLLAB_SPEC.md](specs/GROK_COLLAB_SPEC.md)
- **当前待办交接入口**：[specs/NEXT_TASK.md](specs/NEXT_TASK.md)

## 当前版本能力（v1.0）

- **全职业全专精**：9 大职业 · 35 个专精/流派 × 部落/联盟（70 套配置）× PvP/PvE 规则服，URL 参数实时同步方便分享。
- **100% 中文化物品数据**：791 件无 SoD 污染物品（保留英文副标题对照），严格执行主表不含团本掉落、不含装绑（BoE）的口径，并校验唯一装备冲突。
- **T0.5 全量前置蓝装出处**：144 件 T0.5 专精版本部件全部附带对应原始蓝装 T0（72 件）的名称、图标、拾绑/装绑状态、副本/首领掉率或小怪掉落出处、任务阶段与阵营商人。
- **桌面/移动双端体验**：主选配装速览图标条、关键词检索与来源筛选、详细三栏卡片 / 紧凑速览、移动端底部导航与每部位内联切换器。
- **进阶工具**：双专精共用高亮与合并牌子兑换规划、属性 EP 权重柱状图、交互式命中/精准/防御模拟替换计算器、独立装绑拍卖参考区（支持登录后提交实测价格）、配装备注与 JSON 导入导出。

## 目录结构

```text
.
├── src/                        # React 19 + TypeScript + Vanilla CSS 前端应用
│   ├── components/             # 导航、物品提示卡片、主表、属性核算、T0.5全景、牌子规划、拍卖参考
│   ├── data/                   # 生产构建直接引用的结构化数据
│   │   ├── bis_catalog.json    # 9 职业 · 35 专精 × 2 阵营配装与权重目录
│   │   └── items_db.json       # 791 件物品完整中文提示与 T0 前置出处库
│   └── styles/                 # 暗黑黑曜石 × 古铜金军械库设计令牌与响应式样式
├── scripts/                    # 数据构建与中文补全脚本（可从任意 checkout 运行）
│   ├── build_all_data.py
│   └── enrich_wclbox_cn.py
├── specs/                      # 需求与协作中枢（Grok ↔ Antigravity）
│   ├── GROK_COLLAB_SPEC.md     # 协作协议、数据 Schema 与红线约束
│   ├── NEXT_TASK.md            # 下次更新任务入口
│   ├── baseline/               # v1.0 原始需求说明与基础参考 JSON
│   └── updates/                # 后续增量需求与数据投递目录（YYYY-MM-DD-<slug>/）
├── server.js                   # Express 静态托管与健康检查服务（Cloud Run / 本地通用）
├── firebase-blueprint.json     # Firestore 数据模型蓝图
└── firestore.rules             # Firestore 安全规则（已通过独立审计 5/5）
```

## 本地构建与运行

```bash
bun install
bun run build
npm start          # 启动 Express 服务，默认 http://localhost:8080
```

## 重新生成全职业数据

```bash
python3 scripts/build_all_data.py
python3 scripts/enrich_wclbox_cn.py
bun run build
```

> 原始网页 HTML 快照未纳入 Git 以保持仓库轻量；数据脚本运行缓存位于本地 `data_build/cache/`（已忽略）。
