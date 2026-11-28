# 定时管家（cortico-world-model-schedule）

按时刻自动执行一组「状态任务」：切模型、调上下文窗口、改群消息接收、开关 World 插件、启停应用。
全部走 Coo 自己的本地接口，**零 token**（不注入提示词、不提供工具）。

> **名字说明（2026-11-28）**：显示名从「模型分时调度」改为「定时管家」，
> 因为它早就不只切模型了。内部 id 与包名仍是 `model-schedule` / `cortico-world-model-schedule`——
> 这样老配置、老任务表不会失联。搜插件时搜「定时管家」即可。

## 能做什么

| 动作 | 字段 | 例子 |
| :-- | :-- | :-- |
| 切换模型供应商 | `provider` | `"qianfan"` |
| 调上下文窗口 | `context` | `{"qianfan": 131072}` |
| 改任意配置项 | `set` | `{"worlds.qqbot.receiveMode": "hybrid"}` |
| 改完重启插件 | `restart` | `["qqbot"]` |
| 开关 World 插件 | `worlds` | `{"gpt-sovits": true}` |
| 启动 / 关闭应用 | `launch` / `kill` | `["C:/app/wps.exe"]` / `["wps.exe"]` |
| 开机就执行 | `onStart` | `true` |

## 安装

- **插件市场**：搜「定时管家」安装，然后在「World 总览」启用；
- **离线安装**：解压到 `Coo 安装目录\data\extensions\node_modules\cortico-world-model-schedule\`，再启用；
- 升级换版本后**重启 Coo**：面板资源路径带版本号，不重启会继续加载旧面板。

## 首次配置清单（必做）

> 装完不配，它不会做任何事。

| 配置 | 填什么 | 不填会怎样 |
| :-- | :-- | :-- |
| `启用定时管家` | 勾上 | 插件加载但完全不动 |
| 任务表 | 至少一条有动作的任务 | 空数组 = 不调度 |

**最小可用示例**（凌晨降窗 + 早上切回）：

```json
[
  { "at": "02:00", "provider": "qianfan", "context": { "qianfan": 131072 } },
  { "at": "08:00", "provider": "beichen", "context": { "beichen": 131072 } }
]
```

`provider` 必须是真实存在的供应商名（`GET http://127.0.0.1:17788/api/providers` 能看到）。
填错只会记一条日志并跳过这条，不影响 Coo 运行。

## Coo 启动时会做什么（0.3.0 重做）

启动行为分两层，互不冲突：

| 层 | 什么时候跑 | 跑什么 | 典型用途 |
| :-- | :-- | :-- | :-- |
| **启动对齐** | 每次 Coo 启动，等 3 秒 | 把最近 24 小时的状态任务**合成一份**当前应有状态，只应用一次 | 早上开机自动开语音包；晚上开机保持关闭 |
| **开机执行** | 紧接在启动对齐之后 | 所有 `onStart: true` 的任务逐条执行（含启动/关闭应用） | 开机必开某个软件 |

为什么「合成一份」而不是逐条重放：

- 06:00 开语音、21:00 关语音，如果按顺序放一遍，**半夜启动会先加载 5 GB 语音模型再立刻卸载**；
- 合成后只应用最终状态，等于零折腾；
- `launch` / `kill` 是**一次性动作**，不参与启动对齐，避免每次开机把软件又开一遍。

举例（假设任务表是 06:00 开语音、08:00 切模型、21:00 关语音、22:00 切模型）：

| 你几点开机 | 结果 |
| :-- | :-- |
| 08:30 | 语音**开**（06:00 那条生效）、模型 = 08:00 那条 |
| 23:00 | 语音**关**（21:00 那条生效）、模型 = 22:00 那条 |
| 06:30 | 语音**开**、模型 = 昨天 22:00 那条 |

想让某条任务「不管几点，开机必跑」，在面板里勾上它的 **开机执行**（JSON 写 `"onStart": true`）。

关掉「启动时对齐」这个开关，就退回旧行为（启动时不动任何东西，只等下一个时刻）。

## 面板怎么用（0.3.0 重构）

打开：World 扩展 → 定时管家 → 任务与记录。

- **顶部三块**：当前模型 / 下一次任务 / 上次执行结果，扫一眼就知道现状；
- **任务卡默认只显示已配置的动作**：`切 qianfan`、`窗口 131072`、`开 语音合成`……
  没配的动作不会显示「不改」「不切换」这种噪音；
- **点任务卡展开编辑**：时间、启用、开机执行、四类动作（切模型 / 窗口 / 群消息 / 插件启停）；
- **已停用的任务折叠**在「已停用 N 条」里，不占视线；
- **执行记录默认折叠**，展开才看最近 30 条；
- 改完点「保存」，30 秒内生效，不用重启 Coo。

## 任务怎么写

每条任务是一个对象，**只有 `at` 必填**，其余都可选：

| 字段 | 作用 | 例子 |
| :-- | :-- | :-- |
| `at` | 时刻（必填） | `"22:00"` |
| `provider` | 切模型供应商 | `"qianfan"` |
| `context` | 改上下文窗口 | `{"qianfan": 131072}` |
| `set` | 改任意配置项（key 写完整路径） | `{"worlds.qqbot.receiveMode": "hybrid"}` |
| `restart` | 改完重启哪些插件 | `["qqbot"]` |
| `worlds` | 开关 World 插件 | `{"gpt-sovits": false}` |
| `launch` | 启动应用 | `["appsfolder:<AppID>"]` |
| `kill` | 关闭进程（默认优雅，不带 `/F`） | `["wps.exe"]` |
| `killForce` | 强杀（配合 `kill`） | `true` |
| `onStart` | Coo 启动就执行这条 | `true` |
| `enabled` | 单条开关，默认 `true` | `false` |

### 例：白天开语音、晚上关

```json
[
  { "at": "06:00", "worlds": { "gpt-sovits": true, "singer": true } },
  { "at": "21:00", "worlds": { "gpt-sovits": false, "singer": false } }
]
```

`worlds` 走 `/api/worlds/activation`，会**真正加载/卸载**插件；`set` 只改配置标记，不会释放内存。
语音包这类吃内存的，必须用 `worlds`。

### 三个注意

- `set` 的 key 必须是完整配置路径（`GET /api/config` 里能看到的层级）
- 目标状态已满足时，不写盘、不重启（幂等）
- 同一分钟多条按顺序执行，后面的覆盖前面的

## 两个关键参数

| 参数 | 为什么是它 |
| :-- | :-- |
| `contextWindow = 131072` | 系统提示词 + 100 多个工具 schema + 记忆注入 ≈ 7 万 token。压到 40000 会让可用余量比实际占用还小，每轮强制交接（= 失忆）。省 token 要靠缓存和精简工具，不是压窗口 |
| `checkSec = 30` | 每 30 秒看一次时钟。到点后 90 分钟内都算数，错过还能补，又不会半夜翻出白天的任务 |

## 开发

```bash
npm install
npm test                  # 27 个用例
npm run typecheck
npm run build:webui       # src/webui/client.ts → dist/webui.js（esbuild）
npm run prepublish-check  # 脱敏 / 包信息 / README / 版本号
```

`npm publish` 时 `prepublishOnly` 会自动跑「自检 + 类型 + 测试」，任一不过就中止。

> 面板改完必须 `build:webui`；只改 `src/` 不会更新 `dist/webui.js`。
> 装到 Coo 后，面板资源路径带版本号，换版本要重启 Coo 才会加载新文件。

## 依赖

只调 Coo 自己的 HTTP 接口（`127.0.0.1:17788`），不依赖外部服务。

- 切供应商：`POST /api/providers/<name>/activate`
- 改窗口：`GET /api/providers/<name>` 拿 revision → `POST /api/providers/<name>/save`（409 自动重试 3 次）
- 开关插件：`POST /api/worlds/activation`
- 改配置：`POST /api/config`

## 许可

MIT
