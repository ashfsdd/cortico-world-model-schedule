/**
 * 配置组：让 Coo 的 WebUI 自动渲染「定时管家」的设置面板。
 * 写法照抄 cortico-world-live-cue / cortico-world-bilibili（MIT, Pal AI Lab）：
 * 一个 *_DEFAULTS 对象 + 一个返回 ConfigGroup 的函数，properties 的 key 是完整配置路径。
 *
 * ⚠️ 插件 id、配置 key 全部保留 model-schedule 原名（0.2.x 起就在用）。
 * 改名只改「显示名」，不动内部 id —— 否则老配置会失联，等于把用户的任务表清空。
 */
import type { ConfigGroup } from 'cortico/core/types.ts';

/**
 * 默认任务（一天四班，示例）：
 *   02:00 → 群消息切回 hybrid（省 token），换到低峰供应商
 *   08:00 → 换回主力供应商
 *   20:00 → 群消息切 passive（全实时，能主动接话）
 *   22:00 → 再切低峰供应商
 *
 * ⚠️ `provider` 必须填你自己环境里的供应商名（`GET /api/providers` 能看到），
 *    示例留空表示「只改窗口、不换供应商」，装完按需补。
 *
 * ⚠️ 窗口统一写 131072（模型原生上限），不要往下压。
 * 实测：系统提示词 + 100 多个工具 schema + 记忆注入 ≈ 7 万 token，
 * 压到 40000 会让 hardTokens（= 窗口 - maxTokens）= 38464，比实际占用还小，
 * 每轮都触发强制交接（= 失忆）。省 token 要靠缓存和精简工具，不是压窗口。
 *
 * receiveMode 三态容易记反：passive=逐条自动投递（最实时最费）；hybrid=只 @/私聊/戳实时，其余进未读箱；active=全进未读箱（最省）
 */
export const DEFAULT_RULES = [
  {
    at: '02:00',
    set: { 'worlds.qqbot.receiveMode': 'hybrid' },
    restart: ['qqbot'],
  },
  {
    at: '08:00',
    set: { 'worlds.qqbot.receiveMode': 'hybrid' },
    restart: ['qqbot'],
  },
  {
    at: '20:00',
    set: { 'worlds.qqbot.receiveMode': 'passive' },
    restart: ['qqbot'],
  },
  {
    at: '22:00',
    set: { 'worlds.qqbot.receiveMode': 'passive' },
    restart: ['qqbot'],
  },
];

export const MODEL_SCHEDULE_DEFAULTS = {
  /** 由装配层显式开启 */
  enabled: false,
  /** 检查间隔（秒）：每隔这么久看一次时钟，命中任务就执行 */
  checkSec: 30,
  /** 启动对齐：Coo 启动时把最近 24 小时的状态任务合成当前应有状态，只应用一次 */
  catchUpOnStart: true,
  /** 任务（JSON 文本，面板里可改）：[{ "at":"22:00", "provider":"provider-a" }] */
  rulesJson: JSON.stringify(DEFAULT_RULES, null, 2),
};

const T = {
  zh: {
    title: '定时管家',
    desc: '按时刻自动做事：切模型、调上下文窗口（contextWindow：一次能记住多少对话，越小越省 token）、改群消息接收、开关 World 插件、启停应用。改完下一分钟生效，不用重启。',
    enabled: { t: '启用定时管家' },
    checkSec: { t: '检查间隔（秒）', d: '每隔这么久看一次时钟。30 秒够用，别小于 10。' },
    catchUp: { t: '启动时对齐', d: 'Coo 启动时把最近 24 小时的任务合成「现在应该是什么状态」，只应用一次：早上开机自动开语音包，晚上开机保持关闭，不会先开再关白折腾。启动应用这类一次性动作不重放。' },
    rules: { t: '任务表（JSON）', d: '数组，每项字段都可选，至少写一个动作：\n· at：时刻 "HH:MM"（普通任务必填；只写 onStart:true 时可以留空 = 只在开机执行）\n· provider：切到哪个模型供应商\n· context：改上下文窗口，如 {"provider-a": 131072}\n· set：改任意配置项，key 写完整路径\n· restart：改完要重启哪些插件，如 ["qqbot"]\n· worlds：到点开关 World 插件，如 {"gpt-sovits": false}（true=启用）\n· launch：到点启动应用，如 ["C:/app/wps.exe"] 或 ["appsfolder:<AppID>"]\n· kill：到点关闭进程（默认优雅关闭），如 ["wps.exe"]\n· onStart：true = 不管几点，Coo 启动就执行这条；at 留空即「仅开机」\n· onStartPolicy："daily" = 每个自然日最多一次（开机任务建议用）\n· upgradeNotifyMode："detailed"（详细，列出更新内容）或 "simple"（简洁，只说升了几个）\n· enabled：单条开关，写 false 就完全不执行\n自动升级同一自然日最多真正执行一次；所有插件装完只统一重启一次。' },
  },
  en: {
    title: 'Scheduler',
    desc: 'Switch provider, context window, group receive mode, World plugins and apps by clock time.',
    enabled: { t: 'Enable scheduler' },
    checkSec: { t: 'Check interval (s)', d: 'How often to look at the clock. 30s is fine, do not go below 10.' },
    catchUp: { t: 'Align on start', d: 'On Coo start, merge the last 24h of state tasks into one desired state and apply it once. One-shot app launches are not replayed.' },
    rules: { t: 'Tasks (JSON)', d: 'Array; every field optional except at:\n· at: "HH:MM" (required for timed tasks; leave empty with onStart:true for boot-only)\n· provider: switch provider\n· context: { "name": window }\n· set: { "worlds.qqbot.receiveMode": "hybrid" } — any full config path\n· restart: ["qqbot"]\n· worlds: { "gpt-sovits": false } — enable/disable World plugins\n· launch: ["C:/app/wps.exe"] or ["appsfolder:<AppID>"]\n· kill: ["wps.exe"] — graceful by default; killForce:true to force\n· onStart: true — run when Coo starts; leave at empty for boot-only\n· onStartPolicy: "daily" — at most once per calendar day\n· upgradeNotifyMode: "detailed" | "simple"\n· enabled: false — skip this rule' },
  },
};

export function modelScheduleConfigGroup(language: 'zh' | 'en' = 'zh'): ConfigGroup {
  const t = T[language];
  return {
    id: 'world:model-schedule',
    owner: 'world:model-schedule',
    schema: {
      type: 'object',
      title: t.title,
      description: t.desc,
      properties: {
        'worlds.model-schedule.enabled': { type: 'boolean', title: t.enabled.t, 'x-hot': true },
        'worlds.model-schedule.checkSec': { type: 'integer', title: t.checkSec.t, description: t.checkSec.d, minimum: 10, maximum: 600 },
        'worlds.model-schedule.catchUpOnStart': { type: 'boolean', title: t.catchUp.t, description: t.catchUp.d },
        // format: 'textarea' 是面板扩展字段，上游 ConfigProperty 类型未声明，这里断言掉
        'worlds.model-schedule.rulesJson': { type: 'string', title: t.rules.t, description: t.rules.d, format: 'textarea' } as any,
      },
    },
  };
}
