# DSH Automation Hub · 自动化任务中心

> **1.0.1 兼容性升级**：已将支持基线更新为 DSH `0.4.0-alpha.1`，并按工作区 `workspaceId` 与 `remote:schedule` 接口完成迁移。

[![CI](https://github.com/yuchangcq/dsh-automation-hub/actions/workflows/ci.yml/badge.svg)](https://github.com/yuchangcq/dsh-automation-hub/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/dsh-automation-hub)](https://www.npmjs.com/package/dsh-automation-hub)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

一个面向 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness) 的原生自动化任务管理增强插件。

Automation Hub adds a sidebar workspace for native DSH scheduled tasks. It manages the existing Host Schedule records directly: there is no second timer, task store, or migration. Labels are optional local metadata kept in the browser.

## 功能

- **集中查看**：在左侧栏「自动化任务中心」查看全部原生任务、状态统计和下次投递时间，可搜索并按状态、工作区、分组和标签筛选。
- **本地分类**：为任务设置分组、标签，支持保存分类或追加标签；分类只写入当前浏览器的本地存储。
- **任务操作**：新建、编辑、暂停、恢复、立即执行、删除任务，以及打开关联会话。编辑内容时不会重置未修改的定时规则或投递目标。
- **批量管理**：按任务状态计算可暂停、可恢复、可删除的数量，只提交适用任务；逐项报告部分失败原因。
- **安全确认**：单项和批量删除都需要确认，并显示任务名称或清单；写操作期间禁用重复触发。
- **月历预览**：按浏览器本地日期显示当月计划、星期表头、今日标记和每日次数；无法完整预测的复杂规则会明确列出，只显示宿主提交的下一次投递。
- **投递记录**：查看已保存的投递时间、会话、指令快照和保留规则，可加载更多并打开接收会话。
- **中英文界面与无障碍**：中英文文案跟随 DSH；对话框支持标题关联、Escape 关闭、Tab 焦点循环和焦点恢复。

## 安装

需要 DSH **0.4.0-alpha.1**（`^0.4.0-alpha.1`）。**1.0.1** 按 DSH 0.4.0-alpha.1 的安装包、升级指南和接口源码完成适配，并在 DSH 0.4.0-alpha.1 中验证兼容范围、补丁组合及 Host 入口加载；其他宿主版本未逐一实测。

### 方式一：npm 安装（推荐）

```powershell
dsh plugin --profile web add dsh-automation-hub@1.0.1
```

npm 包：[dsh-automation-hub@1.0.1](https://www.npmjs.com/package/dsh-automation-hub/v/1.0.1)。

### 方式二：GitHub Release 预构建包

```powershell
dsh plugin --profile web add https://github.com/yuchangcq/dsh-automation-hub/releases/download/v1.0.1/dsh-automation-hub-1.0.1.tgz
```

### 方式三：从固定版本源码安装

```powershell
dsh plugin --profile web add github:yuchangcq/dsh-automation-hub#v1.0.1
```

将 `web` 替换为你的 DSH profile 名称（例如本机 Desktop 使用 `desktop`）。安装后按 DSH 提示重新组合或重启，在左侧栏打开「自动化任务中心」。仓库已提交构建后的 `client.js`，安装不需要运行构建脚本，也没有运行时 npm 依赖。

## 使用

1. 在 DSH 左侧栏点击 **自动化任务中心**；官方 **自动化任务** 入口仍然保留，两者读写同一组任务。
2. 用搜索和筛选定位任务，点击行内操作编辑、立即执行、查看投递记录或打开关联会话。
3. 勾选任务后可批量暂停、恢复、删除，或为选中的可见任务保存分组和标签。
4. 打开 **月历** 查看计划预览；点击事件可打开对应任务。

## 数据与权限

- 插件通过 DSH 的 `schedule` 远程服务读取任务、投递历史并提交用户操作；调度、持久化和重启恢复由 DSH 原生服务负责。
- 新建任务的工作区通过 DSH 0.4 的 `workspaceId` 指定；工作区被删除时，任务会标为「工作区已删除」。DSH 0.4 启动时会把旧版 `create.cwd` 目标自动迁移为 `workspaceId`（仅当该目录恰好对应一个工作区）；未被自动迁移的旧任务可在 DSH 官方自动化任务入口重新选择工作区。从 0.4 降级前请备份 DSH profile。
- 分组和标签保存在当前浏览器的 `localStorage` 键 `local.automationHub.labels.v1` 中，不随 DSH 配置同步，也不跨浏览器共享。删除标签不会删除原生任务。
- 插件代码不发起第三方网络请求，不收集遥测，不包含凭据或安装脚本。
- 首次使用前建议备份 DSH profile；批量删除不可撤销。

## 功能边界

- 投递记录只表示指令已进入接收会话的收件箱，**不代表 Agent 已成功完成业务任务**。
- 月历是计划预览，不是执行保证；复杂 RRULE 或较早的 COUNT 锚点可能降级为只显示下次投递。
- 宿主关闭后不执行调度；重启后的补投行为由 DSH 原生服务决定。
- 本插件不是 DeepSeek 官方产品。

## 开发与测试

需要 Node.js 22.19 或更新版本。

```powershell
npm ci --ignore-scripts
npm test
npm run build
```

- `npm test`：31 项自动化测试，覆盖日历/时区/夏令时/重复规则、编辑请求、错误映射、目录加载状态、标签、工作区目标与筛选、批量适用性，以及构建产物的注入键、文案与插槽/事件接线。
- `npm run build`：使用固定版本 esbuild 将 JSX 源码打包为 DSH 客户端模块；开发依赖不随发布包安装。
- CI 在 Node 22 与 24 上运行测试并检查已提交的 `client.js` 与源码一致。

## 许可证

[MIT](LICENSE) © 2026 yuchangcq

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
