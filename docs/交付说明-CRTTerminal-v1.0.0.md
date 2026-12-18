# CRT Terminal 主题交付说明（v1.0.0）

- 主题名：CRT Terminal
- 短名 / 主题目录：`CRTTerminal`
- 版本：`1.0.0`
- 作者：Nekomini
- 仓库：https://github.com/nekomini88/komari-theme-crt-terminal
- 适用：Komari Monitor（`komari-web` 主题包，包含 `komari-theme.json` + `dist/`）

## 定位与设计

黑底磷光绿、扫描线与 ASCII 进度条的终端风 Komari Monitor 主题。

- 背景：近黑 `#050805`
- 文字：磷光绿 `#33FF66`，次级 `#22CC55`，弱化 `#1FAE4A`
- 边框：`rgba(51,255,102,.28)` 细绿框，无圆角
- 状态色：绿 `#33FF66` / 黄 `#FFE066` / 红 `#FF6B6B`

- 全站等宽字体，终端提示符 `>_`、`$`、`┌─ NODE ─` 盒线框标题
- 固定扫描线叠层 + 暗角 + 磷光文字/边框微辉光
- KPI 与节点资源使用 ASCII 进度条 `[####......]`，含 20/26 字符槽位与百分比
- 详情页资源卡为四格 ASCII 计量器，侧栏选中态与按钮/图表统一为绿/黄/红终端色板；404 为 `[ ERROR 404 // SIGNAL LOST ]`

## 交付内容

- `komari-theme-CRTTerminal-v1.0.0.zip`：主题安装包（根目录 `komari-theme.json` + `dist/`）
- `CRTTerminal-v1.0.0-screenshots-20261218.zip`：验收截图包
- 本说明：`CRTTerminal-v1.0.0-delivery-20261218.md`
- 截图：CRTTerminal-desktop-1600x1000.png、CRTTerminal-mobile-full.png、CRTTerminal-detail-full.png、CRTTerminal-table.png、CRTTerminal-404.png、CRTTerminal-compare-reference.png
- 对比度证据：`docs/contrast-evidence-v1.0.0-20261218.json`（0 违规 / 10 次全页扫描，最低通过对比度 5.59:1（crt-gauge-empty）；扫描视口 1600×1000，语言 zh-CN）

## 验收覆盖

- 桌面 1600×1000 首屏、移动 390 宽全页、详情页全页（含图表）、表格视图、404 页面
- 参考图同屏对比（左参考图 / 右主题桌面截图）
- 功能：统一数据层、离线降饱和与最后上报、中文图表标题、UUID 短显、搜索/分组/视图切换、移动单列、`prefers-reduced-motion` 关闭动效
- 后台 managed 设置：品牌标题、默认外观、默认视图、主要内容宽度、卡片 IP 标签、详情侧栏服务器列表、离线节点位置、自定义页脚

## 验证结果

- `npm run test:crt`：7 组通过
- `npm run build`：通过
- 对比度：10 次全页扫描 0 违规；0 违规 / 10 次全页扫描，最低通过对比度 5.59:1（crt-gauge-empty）

## 切换方式

1. 解压主题包到 `/data/apps/komari/data/theme/CRTTerminal/`（目录内直接为 `komari-theme.json` 与 `dist/`）。
2. 在 Komari 后台选择主题 **CRT Terminal**；或执行：

```bash
sqlite3 /data/apps/komari/data/komari.db "UPDATE configs SET value='\"CRTTerminal\"' WHERE key='theme';"
docker restart komari-komari-1
```

3. 访问 `http://127.0.0.1:25774/api/public` 核对 `theme` 字段；切回默认主题（SoftUI / NekoVPS 等）仅修改主题配置，不涉及数据迁移。

## 兼容性与约束

- 不改后端接口、不改数据库结构；仅提供前端主题资源
- 节点数据来自统一 `/api/nodes` 与实时推送；离线节点使用现有数据降饱和显示并展示最后上报时间
- Node 版本：Vite 构建使用本机 Node 22 / 项目现有依赖
