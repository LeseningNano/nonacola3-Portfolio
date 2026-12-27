---
name: nonacola-ui
description: Use for designing, implementing, editing or visually reviewing nonacola3 website pages, components, themes, responsive CSS and layout. 适用于前台作品集、后台工作台、三端截图、视觉审查与修复。纯数据和后端任务跳过。
---

# nonacola3 界面工作流

1. **先读**。从仓库根目录读取 `DESIGN.md`、`AGENTS.md`、受影响的路由、组件和 `app/globals.css` 相关段落。写代码前查项目安装版本的 Next.js 对应指南。后台真实入口在 `components/admin/admin-shell.tsx`，部分路由文件只返回 null。
2. **设计**。确定使用者最重要的动作、主对齐线、内容宽度、窄屏折行顺序及要复用的 token。改已有界面时先截基线。保留品牌和业务行为。只做审查时列出证据和建议，不修改代码。
3. **实现**。先用现有组件与语义变量。新增共用视觉值时同步更新 CSS、DESIGN.md 和对应测试。检查长中文、英文、空态、焦点和错误态。对本次修改涉及的交互执行键盘和触屏检查。
4. **实测**。按下方命令运行。覆盖每条受影响路径及共享组件的代表页面。脚本检查几何与加载异常，生成 PNG 和 JSON。打开每张 PNG 看实际内容。抽屉、展开态、滚动下方、悬停和动效等另行操作并截图。DevTools 徽标、加载遮罩、错误页、登录重定向均不能代替目标画面。涉及动画时另测正常动效和减少动态效果。
5. **修复**。根据截图定位组件和触发宽度。优先修正容器、换行、字号和语义颜色。禁止靠全局隐藏溢出、缩放整页、关闭检查或裁掉元素过关。对确认的本次界面问题直接修复，用相同路径和宽度重跑并重新看图。仍有问题继续定位，遇到环境阻塞、需改变产品方向或涉及无关页面时记录限制。
6. **交付**。运行受影响的测试、类型检查。汇报实际验证的路由、尺寸、主题、修改和未验证项。保留本地报告路径，禁止提交截图、私有正文、会话和凭据。

## 运行方式

在仓库根目录使用 Node 22.21+、项目依赖和本机 Chrome 或 Edge。开发服务只监听本地。已有服务可复用，端口由 `UI_PORT` 指定，默认 3216。可设 `UI_BROWSER=msedge`。

```sh
npm run dev -- --hostname 127.0.0.1 --port 3216 --webpack
# 另一个终端，按任务替换路径
npm run ui:review -- / /works /news
npm run ui:review -- /login
npm run ui:review -- --admin /dashboard/works /dashboard/news
# 编辑器、排序、路由守卫或媒体选择发生变化时，运行后台交互回归
npm run ui:flows
```

后台检查仅在确认端口对应本项目且允许登录时用 `--admin`，通过普通登录表单使用本地 ADMIN_USERNAME、ADMIN_PASSWORD。无凭据时只测公开页面并报告。禁止绕过鉴权、写入线上数据或运行带迁移的 `npm run build`。检查产物位于 `.ui-review/<时间>/`，报告中的 review 是人工核查线索。脚本非零退出时先查 failures。空白页、内容截断、视觉层级和留白必须结合截图判断。

`ui:flows` 使用同一登录流程。登录后浏览器拦截写入请求，模拟保存失败、重试、发布、排序、跨标签页冲突合并和媒体预览恢复。检查首页时，截图脚本还会让视频先加载、脚本后执行，并核对进度条和截帧按钮。保留写入拦截和仅限本机的检查。交互回归与三档截图都要运行。
