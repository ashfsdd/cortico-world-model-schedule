# 定时管家 · Model Schedule

> 把「到点该做什么」交给时间表。切模型、调窗口、开语音、关插件、启停应用——到点自动做，零 token。

<a href="https://github.com/ashfsdd/cortico-world-model-schedule"><img src="https://raw.githubusercontent.com/ashfsdd/cortico-world-model-schedule/master/assets/intro-16x9.png" alt="定时管家 · 介绍图" width="100%"></a>

**Cortico World 扩展** · 适配 Coopanion / Coo · 本地执行 · 不联网 · 不注入提示词

> ⭐ **如果它帮你省下几次手动改配置的工夫，点个 Star 支持一下** —— 这是我继续维护它的动力。

---

## 为什么需要它

用 Coo 的人，迟早会碰到这些事：

- 早上想让语音包自动开，晚上又忘了关，16G 内存被吃掉一半；
- 白天用便宜模型，夜里想换成长上下文，天天手动切；
- 录屏/写稿/挂机前要开一堆软件，结束再一个个关；
- 群消息模式白天想「只 @ 才醒」，晚上想「全进未读」，每次改配置都翻半天。

这些事**不该占用注意力**。定时管家把它们变成一条条「到点执行」的任务，到点自动做，做完在面板留一条记录。

---

## 核心能力

| 能力 | 说明 |
| :-- | :-- |
| **切模型** | 到点切换 provider，配合不同时段用不同模型 |
| **调窗口** | 按 provider 设置上下文窗口，避免手动改配置 |
| **开关插件** | 到点真正加载 / 释放 World，不是只翻一个配置开关 |
| **省内存** | 语音包这类重插件常驻时很吃内存，按需开关后约 5GB 可还给系统 |
| **改群消息模式** | `hybrid` / `passive` / `active` 按时间切换 |
| **启停应用** | 启动 exe、关闭进程，支持 `appsfolder:` 应用商店应用 |
| **开机对齐** | Coo 启动时把最近 24 小时的状态合成一份，只应用最终状态 |
| **开机执行** | 指定任务在每次启动/每天首次启动时执行；只写 `onStart:true`、时间留空就是「仅开机」 |
| **零 token** | 不注入环境提示词、不提供工具，不占上下文 |
| **每日升级限流** | 自动升级每天最多真正执行一次，开机和定时任务不会重复升两遍 |
| **统一重启** | 所有插件安装、补丁完成后只重启一次，不按插件逐个重启 |
| **升级通知** | 可选详细/简洁：详细模式列出本次更新了哪些功能、修复或优化 |
| **执行记录** | 最近 30 条结果可在面板查看，失败只记日志不崩 Coo |
| **升级助手** | 可定时检查并升级 npm 插件，升级后用气泡通知（可选） |

---

## 安装

### 插件市场

在 Coo「扩展市场」搜索 **定时管家**，安装后在「World 总览」启用。

### 离线安装

解压到：

```
Coo 安装目录\data\extensions\node_modules\cortico-world-model-schedule\
```

再在「World 总览」启用。升级版本后建议重启 Coo，确保面板资源加载新版本。

---

## 快速开始（3 分钟）

1. 启用插件；
2. 打开「World 扩展 → 定时管家 → 任务与记录」；
3. 点「新建任务」，选时间，点「添加动作」；
4. 选一个动作（切模型 / 窗口 / 群消息 / 插件启停 / 自动升级）；
5. 保存，30 秒内生效。

### 最小示例

```json
[
  { "at": "08:00", "provider": "provider-a", "context": { "provider-a": 131072 } },
  { "at": "23:00", "provider": "provider-b", "context": { "provider-b": 65536 } }
]
```

`provider-a` / `provider-b` 换成你实际配置里的供应商 id（面板下拉里能看到）。填错只会记一条日志并跳过，不影响 Coo 运行。

### 早晚开关语音包

```json
[
  { "at": "08:00", "worlds": { "gpt-sovits": true, "singer": true } },
  { "at": "23:00", "worlds": { "gpt-sovits": false, "singer": false } }
]
```

`worlds` 会真正加载 / 释放插件；`set` 只改配置，不释放内存。语音包这类吃内存的，用 `worlds`。

---

## 任务字段

每条任务只有 `at` 必填：

| 字段 | 作用 | 例子 |
| :-- | :-- | :-- |
| `at` | 时刻，24 小时制 | `"22:00"` |
| `provider` | 切模型供应商 | `"provider-a"` |
| `context` | 改上下文窗口 | `{ "provider-a": 131072 }` |
| `set` | 改任意配置（完整路径） | `{ "worlds.qqbot.receiveMode": "hybrid" }` |
| `restart` | 改完重启哪些插件 | `["qqbot"]` |
| `worlds` | 开关 World 插件 | `{ "gpt-sovits": false }` |
| `launch` | 启动应用 | `["C:/app/notes.exe"]` |
| `kill` | 关闭进程（默认优雅） | `["notes.exe"]` |
| `killForce` | 强杀 | `true` |
| `onStart` | Coo 启动就执行 | `true` |
| `onStartPolicy` | `always` / `daily` | `"daily"` |
| `enabled` | 单条开关 | `false` |

> 到点后 90 分钟内仍会补执行，避免正好赶上 Coo 重启而漏掉；不会半夜翻出白天的任务。

---

## 开机对齐：不会白加载一次

Coo 启动时，插件会把最近 24 小时的状态任务**合成一份当前应有状态**，只应用一次。

| 你几点开机 | 结果 |
| :-- | :-- |
| 08:30 | 语音开（08:00 那条）、模型 = 08:00 那条 |
| 23:30 | 语音关（23:00 那条）、模型 = 23:00 那条 |
| 06:30 | 语音开（前一天 08:00 那条）、模型 = 前一天 23:00 那条 |

`launch` / `kill` 是一次性动作，不参与启动对齐，避免每次开机重复开软件。

---

## 自动升级（可选）

在任务里加「自动升级」动作后，到点会：

1. 调 Coo 的 `/api/extensions/updates` 检查 npm 插件更新；
2. 安装所有可升级的 npm 包；
3. 可选：升级后重启 Coo；
4. 可选：升级后用气泡告诉主人升了哪些插件、更新了什么；
5. 可选：执行 `worlds/model-schedule/patches/` 下的本地补丁脚本（没有脚本就跳过）。

> 只处理 npm 来源；`file:` / `link:` / `workspace:` 本地包由 Coo 自动跳过。
> `upgradeNotify` 默认开；`upgradePatch` 默认关，只有你放了本地脚本才会执行。

---

## 面板

- **顶部三块**：当前模型 / 下一次任务 / 上次执行结果；
- **任务卡**：只显示已配置的动作，点开编辑；
- **添加动作**：切模型、窗口、群消息、插件启停、自动升级；
- **执行记录**：最近 30 条，默认折叠；
- **保存**：30 秒内生效，不需要重启 Coo。

---

## 安全与隐私

- **只访问本机** `127.0.0.1:17788` 的 Coo API，不向外部服务器发送数据；
- **不读取、不保存**任何账号密码、Cookie、API Key；
- **不上传**任务表、配置、日志；
- 启动/关闭应用只执行你写在任务里的路径/进程名；
- 本地补丁脚本是可选项，默认关闭，发布包不包含任何个人脚本或本机路径。

---

## 已知限制

- `provider` 必须是 Coo 里真实存在的供应商 id；
- `set` 只改配置，不释放已加载插件的内存；要释放用 `worlds`；
- 应用启动/关闭是 Windows 语义，其他系统请用对应可执行路径；
- 时间按本机时区解释；
- 自动升级只覆盖 npm 插件，本地开发包需要自己 `npm link` / 复制更新。

---

## 开发

```bash
npm install
npm test                  # 46 个用例
npm run typecheck
npm run build:webui       # src/webui/client.ts → dist/webui.js
npm run prepublish-check  # 脱敏 / 包信息 / README / 版本号
npm pack --dry-run
```

`npm publish` 时 `prepublishOnly` 会自动跑「自检 + 类型 + 测试」，任一不过就中止。

---

## 支持这个项目

它是免费的，也没有付费档。如果「定时管家」确实帮你省了事：

- 在仓库右上角点个 ⭐ **Star**，顺便 👍 点个赞 —— 对我来说是最实在的鼓励；
- 用着不顺、缺动作、文档看不懂，欢迎提 [ISS](https://github.com/ashfsdd/cortico-world-model-schedule/issues/new)；
- 想一起做，直接开 [PR](https://github.com/ashfsdd/cortico-world-model-schedule/pulls)，小改动我也会认真看。

---

## 许可

MIT
