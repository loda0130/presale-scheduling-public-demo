# 下一阶段 Codex 执行指令

读取 AGENTS.md、README.md、specs/PRD.md、DESIGN.md、TASK.md、CHANGELOG.md、COMPONENTS.md、CHECKLIST.md 及 references/UI.md。检查 git status 和 HEAD 后，在商品预售与定时上下架子项目中直接进入编码，按 T01 至 T07 实现并验证。使用原生 HTML、CSS、JS，复用 docs/ui 公共组件，入口为 docs/index.html。所有资源用大小写一致的相对路径，使用虚构商品、订单及缩略图。遵循项目 Private 设置，在本地运行 Demo。

优先实现两个管理页签的日期筛选、单品和批量设置，再接入导入预览、试算和订单标记。最新预售管理表格保留单列预售时间段，定时管理表格使用两列自动上下架时间。独立配置试算参数，实际规则待确认。完成后运行 node --check 和静态 HTTP 验证，按 CHECKLIST 实测关键交互并更新 TASK 与 CHANGELOG。输出修改项、验证结果和剩余事项。建议使用公司 Codex Sol 高推理。
