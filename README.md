# 商品预售与定时上下架 Demo

商家后台产品评审项目。本地 Demo 包含预售管理、定时上下架、Excel 导入、履约试算和订单预售标记。

| 文件 | 用途 |
| --- | --- |
| [PRD](specs/PRD.md) | 业务规则、筛选、设置和订单需求 |
| [设计规范](specs/DESIGN.md) | 页面与弹窗布局 |
| [参考图](specs/references/UI.md) | 五张脱敏界面线框 |
| [开发任务](specs/TASK.md) | 实施顺序和验收 |
| [Codex 指令](specs/CODEX_PROMPT.md) | 下一阶段开发 |
| [变更记录](specs/CHANGELOG.md) | 模板基线和交接 |

模板来自 `pm-demo-template` 的 `main` 提交 `553a4e0`。版本文件为 1.3.0，最新提交标题为 V1.3.2。

本项目为 Private，适用本地演示。开发入口为 `docs/index.html`，可从项目根目录执行 `python -m http.server 8000 --bind 127.0.0.1 --directory docs`。
