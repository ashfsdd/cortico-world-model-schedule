# 更新日志

格式遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)。

## [0.2.1] - 2026-11-28

### 新增
- 面板规则表加两列：**启用**（勾选框）与 **插件**（三态：不改 / 开 / 关）
  - 以前只能在 `rulesJson` 里手写 `worlds`，面板看不到，所以找不到「插件定时启用」
- 面板接口 `overview` 返回可用 World 列表（按运行状态排序，带中文名）

### 修复
- 面板保存从「整份重写」改为「按行合并」：以前点一次保存会把 `launch` / `kill` / `worlds` 全冲掉
- 新增 `npm run build:webui`（esbuild 打包 `src/webui/client.ts` → `dist/webui.js`）

### 测试
- 20 → 21（新增「面板保存保留 launch」用例）

## [0.2.0] - 2026-11-28

### 新增
- 规则支持 `worlds`：到点启用/停用 Coo 的 World 插件（走 `/api/worlds/activation`，真加载/真卸载）
  - 幂等：已是目标状态不重复请求
  - 未知 id 只记日志，不影响同条规则的其他动作
  - 典型用法：白天开语音包、深夜关掉省内存
- README 增加「到点开关插件」章节，说明 `worlds` 与 `set` 的区别

### 测试
- 17 → 20（新增 worlds 校验、幂等/未知 id 用例）

## [0.1.5] - 2026-11-28

### 新增
- 规则支持 `launch`（到点启动应用）与 `kill`（到点关闭进程）
  - 启动支持绝对路径 / `.lnk` / `appsfolder:<AppID>` / 注册别名
  - 关闭默认优雅（不带 `/F`），文字处理软件有机会提示保存；`killForce: true` 可强杀
- 规则支持 `enabled`（单条开关，默认 true），先写规则不启用也不会执行
- README 与配置面板说明补这三个字段

### 测试
- 12 → 17（新增 launch/kill 类型校验、enabled 默认值、路径不存在时的安全失败）

## [0.1.4] - 2026-11-28

### 修复
- `npm test` 原本指向本机绝对路径（`file:///C:/Users/.../tsx/loader.mjs`），换台机器跑不了；改为标准 `tsx` 依赖
- 补 `devDependencies`（tsx / typescript / @types/node / cortico），`npm install` 后即可测试
- `tsc --noEmit` 首次跑通报错：`msgline()` 缺 info/error 类型、`maxHeight` 类型、`format: 'textarea'` 扩展字段
- 描述改为通用表述，不再绑定具体时段

### 变更
- `prepublishOnly` 增加 `typecheck`

## [0.1.3] - 2026-11-26

### 新增
- 规则校验：JSON 语法错、顶层非数组、某条缺 `at`、`at` 格式/范围不对、`set`/`context`/`restart` 类型不对，都会在日志里逐条指出第几条、什么问题
- 以前这些情况只记一句「解析失败，已忽略」，用户在面板上看不到

### 变更
- 配置面板的规则说明补齐五个字段（`at` / `provider` / `context` / `set` / `restart`）
- README「规则怎么写」重写，给出「到点改任意配置 + 重启插件」的实例

### 测试
- 从 5 个扩到 12 个（新增 7 个校验用例）

## [0.1.2] - 2026-11-24

### 新增
- 规则支持 `context` 字段：按供应商分别设置上下文窗口（`{"qianfan": 131072}`）
- 启动补漏：Coo 启动时按「最近一次该执行的时刻」对齐，跨零点回退到昨天规则
- 乐观锁重试：改窗口遇到 409 自动重试 3 次

### 修复
- 幂等：目标状态已满足时不写盘、不重启
- 任何一步失败只记日志，不影响 Coo 主进程

## [0.1.0] - 2026-11-23

### 新增
- 按时段自动切换模型供应商
- 按供应商分别设置上下文窗口
- 零 token：不注入提示词、不提供工具

