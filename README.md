# Komari CRT Terminal

黑底磷光绿、扫描线与 ASCII 进度条的终端风 Komari Monitor 主题。

## 设计要点

- 背景：近黑 `#050805`
- 文字：磷光绿 `#33FF66`，次级 `#22CC55`，弱化 `#1FAE4A`
- 边框：`rgba(51,255,102,.28)` 细绿框，无圆角
- 状态色：绿 `#33FF66` / 黄 `#FFE066` / 红 `#FF6B6B`

- 全站等宽字体，终端提示符 `>_`、`$`、`┌─ NODE ─` 盒线框标题
- 固定扫描线叠层 + 暗角 + 磷光文字/边框微辉光
- KPI 与节点资源使用 ASCII 进度条 `[####......]`，含 20/26 字符槽位与百分比
- 详情页资源卡为四格 ASCII 计量器，侧栏选中态与按钮/图表统一为绿/黄/红终端色板；404 为 `[ ERROR 404 // SIGNAL LOST ]`

## 功能

- 统一数据层：节点卡包含 CPU、内存、磁盘、流量、在线状态、价格/到期信息；离线节点降饱和并显示最后上报时间
- 支持搜索、分组、卡片/表格视图切换；图表标题、工具栏、图例随界面语言本地化（简体中文/繁體中文/English/日本語/Bahasa Indonesia）
- UUID 短显、流量配额按 `traffic_limit_type` 聚合、访客设置 8 项后台主题项（标题/默认外观/默认视图/内容宽度/IP 标签/详情侧栏/离线排序/自定义页脚）
- 移动端状态条与节点列表单列排布，桌面自动多列；`prefers-reduced-motion` 下关闭过渡动效
- 页面图标使用 Nekomini 品牌 favicon / apple-touch-icon / PWA 图标
- 桌面/移动/详情/404/表格全页截图与参考图同屏对比见交付包

## 安装与切换

1. 将 `komari-theme-CRTTerminal-v1.0.0.zip` 解压到 Komari 的 `data/theme/CRTTerminal/`，使该目录包含 `komari-theme.json` 与 `dist/`。
2. 在 Komari 后台的主题设置中选择 **CRT Terminal** 并保存；重启 `komari-komari-1` 容器后以 `/api/public` 的 `theme` 字段确认。
3. 切换其他主题只需在后台选择对应主题；主题只替换前端资源与主题设置，不修改节点数据，切回默认主题只需要变更主题选项。

SQL 方式（等价）：

```bash
sqlite3 /data/apps/komari/data/komari.db "UPDATE configs SET value='\"CRTTerminal\"' WHERE key='theme';"
docker restart komari-komari-1
```

## 构建与测试

```bash
npm install
npm run test:crt
npm run build
```

- 数据聚合单元测试：7 组通过
- 主题构建：Vite 生产构建通过
- 对比度证据：`docs/contrast-evidence-v1.0.0-20261218.json`（0 违规 / 10 次全页扫描，最低通过对比度 5.59:1（crt-gauge-empty））

## 源码导览

- `src/crt-tokens.css`：主题色板令牌
- `src/crt.css`：主题样式与响应式规则
- `src/components/CRTUI.tsx`：环形/ASCII 仪表与 KPI 组件
- `src/components/CRTThemeBridge.tsx`：后台默认外观应用
- `src/utils/crtMetrics.ts`：KPI/流量配额聚合
- `komari-theme.json`：主题元数据与 8 项 managed 设置
- `scripts/contrast-probe.js`：对比度扫描探针
- `docs/交付说明-CRTTerminal-v1.0.0.md`：交付说明
- `docs/contrast-evidence-v1.0.0-20261218.json`：对比度证据

## 作者

Nekomini · https://github.com/nekomini88/komari-theme-crt-terminal
