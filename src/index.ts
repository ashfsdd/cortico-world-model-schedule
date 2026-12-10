/**
 * 定时管家（cortico-world-model-schedule）
 *
 * 按时刻自动执行一组「状态任务」，全部走 Coo 自己的 HTTP 接口，改完即刻生效：
 *   ① 切换模型供应商（POST /api/providers/<name>/activate）
 *   ② 修改上下文窗口 contextWindow（GET 拿 revision → POST /providers/<name>/save）
 *   ③ 改任意配置项（POST /api/config，key 写完整路径）
 *   ④ 开关 World 插件（POST /api/worlds/activation，真加载 / 真卸载）
 *   ⑤ 启停本机应用（launch / kill，一次性动作）
 *
 * 设计要点：
 *   - 幂等：目标状态已经是那样就不写盘，所以「启动对齐」可以每次启动都跑。
 *   - 收敛：Coo 启动时把最近 24 小时的状态任务合成「当前应有状态」只应用一次，
 *     不会出现「先开语音再关语音」这种白折腾；launch/kill 这类一次性动作不重放。
 *   - 开机任务：单条规则写 onStart:true，Coo 一启动就执行；但不得覆盖当天已生效的定时状态，
 *     可选 onStartPolicy:"daily"（每个自然日只跑一次）。
 *   - 不崩：任何一步失败只记错，不抛到宿主；下一轮照常检查。
 */
import { execFile, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { freemem, homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { modelScheduleConfigGroup, MODEL_SCHEDULE_DEFAULTS } from './config.ts';

const API = 'http://127.0.0.1:17788';

type Rule = {
  /** 时刻 "HH:MM"；只写 onStart:true 时可以留空 = 只在开机执行 */
  at?: string;
  provider?: string;
  context?: Record<string, number>;
  /** 顺便改的配置项：{ "worlds.qqbot.receiveMode": "hybrid" }，key 必须是完整配置路径 */
  set?: Record<string, unknown>;
  /** 改完要重启的 world（配置项多半要重启才读），如 ["qqbot"] */
  restart?: string[];
  /** 到点启动的应用：绝对路径 / .lnk / `appsfolder:<AppID>` / 已注册的别名 */
  launch?: string[];
  /** 到点关闭的进程名（默认优雅关闭，不带 /F），如 ["wps.exe"] */
  kill?: string[];
  /** 关进程时强制结束（默认 false：先请求关闭，让文字处理软件有机会提示保存） */
  killForce?: boolean;
  /** 单条规则开关，默认 true；false = 完全不执行（写错也不打扰） */
  enabled?: boolean;
  /** 到点开关 Coo 的 World 插件：{ "gpt-sovits": false, "singer": false }，true=启用 */
  worlds?: Record<string, boolean>;
  /** 到点检查并自动升级 Coo 的可升级插件（只处理 npm 来源，跳过 file:/link: 本地包） */
  upgradeExtensions?: boolean;
  /** 升级后是否重启 Coo 让新版本生效（默认 false；建议只在下播后使用） */
  upgradeRestart?: boolean;
  /** 不参与自动升级的插件名（有本地补丁/特殊依赖的） */
  upgradeSkip?: string[];
  /** 升级后推一条事件给 COO，让她用气泡告诉主人升了什么 */
  upgradeNotify?: boolean;
  /** 升级通知详细程度：detailed=列出各插件更新内容；simple=只说升了几个（默认 detailed） */
  upgradeNotifyMode?: 'detailed' | 'simple';
  /** 升级 qq-final 后自动重打本地补丁 */
  upgradePatch?: boolean;
  /** 开机执行：不管几点，Coo 启动就应用这条（含 launch/kill），默认 false */
  onStart?: boolean;
  /** 开机执行策略：always=每次启动都跑；daily=每个自然日只跑一次（默认 always） */
  onStartPolicy?: 'always' | 'daily';
};

/** 规则的 context 里可能写的是别的供应商；面板只展示一个数字，取第一个即可 */
function contextKeyFor(r: Rule): string {
  const keys = Object.keys(r.context || {});
  return keys[0] ?? r.provider ?? 'provider';
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function hhmm(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function minutesOf(at: string): number {
  const [h, m] = String(at).split(':').map(Number);
  return h * 60 + m;
}

/** 开机执行「每天一次」的记账文件：只存上次执行的日期，不进 config */
function startupStatePath(): string {
  const root = process.env.COOPANION_DATA || join(homedir(), 'Coopanion', 'data');
  return join(root, 'home', 'companion', 'worlds', 'model-schedule', 'startup-state.json');
}

/** 当天已执行的规则键（跨重启保留）：防止 upgradeRestart 重启后又把同一条规则跑一遍 */
function coopDataRoot(): string {
  return process.env.COOPANION_DATA || join(homedir(), 'Coopanion', 'data');
}


// 2026-12-09：Coo 进程的 PATH 里未必有 python，导致升级后自动补丁失败。
// 先找本机常见的绝对路径，都没有再退回 PATH 里的 python。
function pythonBin(): string {
  const forced = process.env.COOPANION_PYTHON;
  if (forced) return forced;
  // 按当前用户的家目录推导，不写死任何用户名，换台机器也能用
  const home = homedir();
  for (const p of [
    join(home, '.workbuddy', 'binaries', 'python', 'envs', 'default', 'Scripts', 'python.exe'),
    join(home, 'AppData', 'Local', 'Programs', 'Python', 'Python312', 'python.exe'),
  ]) {
    try { if (existsSync(p)) return p; } catch { /* ignore */ }
  }
  return 'python';
}

function patchDir(): string {
  return join(coopDataRoot(), 'home', 'companion', 'worlds', 'model-schedule', 'patches');
}

function firedStatePath(): string {
  const root = process.env.COOPANION_DATA || join(homedir(), 'Coopanion', 'data');
  return join(root, 'home', 'companion', 'worlds', 'model-schedule', 'fired-state.json');
}

/** 自动升级「每天最多一次」的记账：{ day: "YYYY-MM-DD", at, names } */
function upgradeStatePath(): string {
  const root = process.env.COOPANION_DATA || join(homedir(), 'Coopanion', 'data');
  return join(root, 'home', 'companion', 'worlds', 'model-schedule', 'upgrade-state.json');
}

/** 规则指纹：改了内容就算一条新规则，允许当天重新执行 */
function ruleKey(r: Rule): string {
  return [
    r.at || '',
    r.provider || '',
    JSON.stringify(r.context || {}),
    JSON.stringify(r.set || {}),
    JSON.stringify(r.worlds || {}),
    JSON.stringify(r.launch || []),
    JSON.stringify(r.kill || []),
    r.upgradeExtensions === true ? 'up' : '',
    r.upgradeRestart === true ? 'restart' : '',
    r.upgradeNotify !== false ? 'notify' : '',
    r.upgradeNotifyMode === 'simple' ? 'notify-simple' : 'notify-detailed',
    r.upgradePatch === true ? 'patch' : '',
  ].join('|');
}

/** 有没有「状态类」动作（能被启动对齐收敛的那种） */
function hasStateAction(r: Rule): boolean {
  return Boolean(
    r.provider
    || (r.context && Object.keys(r.context).length)
    || (r.set && Object.keys(r.set).length)
    || (r.worlds && Object.keys(r.worlds).length),
  );
}

export class ModelScheduleWorld {
  /** World 实例的 id 必须等于定义的 id，否则装配层判 missing。id 不改，老配置才不会失联。 */
  readonly id = 'model-schedule';

  private ctx: any;
  private cfg: any;
  private host: any = null;
  private running = false;
  private timer: any = null;
  private busy = false;
  /** 已经执行过的「日期#规则序号」，避免同一分钟重复执行 */
  private firedKeys = new Set<string>();
  /** 每天的键在这里清一次，防止无限增长 */
  private firedDay = '';
  private lastRunAt = '';
  private lastRule = '';
  private lastResult = '';
  private activeProvider = '';
  private history: Array<{ ts: string; rule: string; result: string }> = [];

  constructor(ctx: any) {
    this.ctx = ctx;
    const raw = (ctx?.cfg ?? {}) as Record<string, unknown>;
    this.cfg = { ...MODEL_SCHEDULE_DEFAULTS, ...raw };
    if (typeof this.cfg.rulesJson !== 'string' || !this.cfg.rulesJson.trim()) {
      this.cfg.rulesJson = MODEL_SCHEDULE_DEFAULTS.rulesJson;
    }
  }

  /**
   * 实时配置：Coo 的面板改设置时写的就是这个 ctx.cfg 对象（引用），
   * 所以每次用都重新读一遍，改完下一轮 tick 就生效，不用重启。
   * 读不到就回落到启动时的快照。
   */
  private liveCfg(): Record<string, any> {
    const raw = (this.ctx?.cfg ?? {}) as Record<string, any>;
    return { ...this.cfg, ...raw };
  }

  // ── World 契约 ──────────────────────────────────────────────

  /** 不注入任何环境提示词：这个插件零 token 成本 */
  envPromptVars(): Record<string, string> | null {
    return null;
  }

  /** 不给她任何工具：定时执行是宿主的事，不该消耗她的上下文 */
  tools(): any[] {
    return [];
  }

  async start(host: any): Promise<void> {
    this.host = host;
    if (this.running) return;
    this.running = true;
    this.loadFiredState();
    setTimeout(() => { void this.flushPendingNotice(); }, 10_000);
    this.schedule();
    void this.refreshActive();
    if (this.liveCfg().catchUpOnStart !== false) {
      // 给宿主 3 秒把 providers / worlds 面板初始化完再对齐，避免一启动就撞 409
      setTimeout(() => { void this.alignStartup('启动对齐'); }, 3000);
    }
    const r0 = this.parseRules();
    const boot = r0.filter((x) => x.onStart).length;
    this.log(`pushEvent=${typeof (host as any)?.pushEvent === 'function' ? 'ok' : 'missing'}`);
    this.log(`已启动：每 ${this.cfg.checkSec}s 检查一次，任务 ${r0.length} 条（${r0.map((x) => x.at || '仅开机').join('/') || '空'}）${boot ? `，开机任务 ${boot} 条` : ''}`);
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // ── 面板 ────────────────────────────────────────────────────

  webUi(language: 'zh' | 'en' = 'zh'): any {
    const cfg = this.liveCfg();
    const rules = this.parseRules(cfg);
    const next = this.nextRule(cfg);
    return {
      label: '定时管家',
      lamps: [
        {
          label: '管家',
          state: this.running && cfg.enabled ? 'online' : 'offline',
          hint: cfg.enabled ? (this.running ? '运行中' : '未启动') : '已关闭（设置里勾上「启用定时管家」）',
        },
        {
          label: '当前模型',
          state: this.activeProvider ? 'online' : 'offline',
          hint: this.activeProvider || '未读取',
        },
      ],
      badges: [
        { label: '任务', value: `${rules.length} 条`, tone: 'plain' },
        { label: '检查', value: `${cfg.checkSec}s`, tone: 'plain' },
        { label: '下次', value: next ? `${next.rule.at}${next.rule.provider ? ` → ${next.rule.provider}` : ''}` : '—', tone: 'plain' },
      ],
      config: [modelScheduleConfigGroup(language)],
      panels: [
        {
          id: 'rules',
          title: '任务与记录',
          description: '到点自动执行。点任务展开编辑，保存后 30 秒内生效，不用重启。',
          getMethods: ['overview', 'saveRules', 'runNow'],
        },
      ],
      invoke: (panel: string, method: string, args?: unknown[]) => this.invokePanel(panel, method, args),
    };
  }

  private async invokePanel(panel: string, method: string, args?: unknown[]): Promise<any> {
    if (panel !== 'rules') throw new Error(`unknown panel: ${panel}`);

    if (method === 'overview') {
      await this.refreshActive();
      const parsed = this.parseRules();
      const rules = parsed.map((r, i) => ({
        key: i,
        at: r.at || '',
        provider: r.provider || '',
        window: Number((r.context && (r.context[contextKeyFor(r)] ?? Object.values(r.context)[0])) ?? 0) || 0,
        mode: String((r.set && (r.set as any)['worlds.qqbot.receiveMode']) ?? ''),
        enabled: r.enabled !== false,
        onStart: r.onStart === true,
        onStartPolicy: r.onStartPolicy === 'daily' ? 'daily' : 'always',
        worlds: r.worlds || {},
        // 面板不编辑、但要原样带回的字段
        extra: {
          ...(r.launch && r.launch.length ? { launch: r.launch } : {}),
          ...(r.kill && r.kill.length ? { kill: r.kill } : {}),
          ...(r.killForce ? { killForce: true } : {}),
          ...(r.upgradeExtensions ? { upgradeExtensions: true } : {}),
          ...(r.upgradeRestart ? { upgradeRestart: true } : {}),
          ...(r.upgradeSkip && r.upgradeSkip.length ? { upgradeSkip: r.upgradeSkip } : {}),
          ...(r.upgradeNotify === false ? { upgradeNotify: false } : {}),
          ...(r.upgradeNotifyMode === 'simple' ? { upgradeNotifyMode: 'simple' } : {}),
          ...(r.upgradePatch === true ? { upgradePatch: true } : {}),
        },
      }));
      let worldList: Array<{ id: string; label: string; active: boolean }> = [];
      try {
        const d = await this.get('/api/worlds');
        const LABELS: Record<string, string> = {
          'gpt-sovits': '语音合成', singer: '唱歌', qqbot: 'QQ 群聊', 'live-cue': '弹幕桥',
          'model-schedule': '定时管家', 'bili-ops': '视频平台运营', bilibili: '视频平台连接',
          humanlike: '拟人', memory: '记忆', image: '图片工坊', ocr: '屏幕 OCR',
          'diary-recall': '日记回廊', 'filter-paper': '滤纸', 'token-ledger': '钱花在哪',
          'wardrobe-studio': '装扮工作室', presence: '在场', surfing: '上网',
          'desktop-pet': '桌宠', gaming: '游戏', canvas: '画布', shell: '终端',
          agenda: '日程', netlingo: '网络用语', figure: '立绘', rvc: '变声', tts: '朗读',
          biliwhale: '视频平台鲸鱼',
        };
        worldList = ((d?.worlds ?? []) as any[])
          .map((w) => ({ id: String(w.id || ''), label: LABELS[String(w.id)] || String(w.id), active: w.status === 'active' }))
          .filter((w) => w.id)
          .sort((a, b) => Number(b.active) - Number(a.active) || a.label.localeCompare(b.label));
      } catch {
        worldList = [];
      }
      let providers: string[] = [];
      try {
        const d = await this.get('/api/providers');
        const arr: any[] = Array.isArray(d) ? d : (d?.providers ?? []);
        providers = arr.map((x) => String(x.name ?? x.id ?? '')).filter(Boolean);
      } catch {
        providers = [];
      }
      const next = this.nextRule();
      const issues = this.validateRules(String(this.liveCfg().rulesJson || '[]')).issues;
      return {
        rules,
        providers,
        active: this.activeProvider,
        next: next ? `${next.rule.at}${next.rule.provider ? ` → ${next.rule.provider}` : ''}` : '—',
        nextInMin: next ? next.inMin : 0,
        items: this.history.slice(-30).reverse(),
        lastRunAt: this.lastRunAt,
        lastResult: this.lastResult,
        enabled: Boolean(this.liveCfg().enabled),
        running: this.running,
        issues,
        worlds: worldList,
      };
    }

    if (method === 'saveRules') {
      const input = Array.isArray(args?.[0]) ? (args![0] as any[]) : [];
      // 以现有规则为底按行号合并：面板没编辑的字段（launch/kill/killForce）不能被保存冲掉
      const current = this.parseRules();
      const rules: Rule[] = [];
      input.forEach((r) => {
        const at = String(r?.at ?? '').trim();
        const onStartInput = r?.onStart === true;
        // 只填 onStart:true 时允许不写时刻；纯定时任务仍必须是 HH:MM
        if (!at && !onStartInput) return;
        if (at && !/^\d{2}:\d{2}$/.test(at)) return;
        // 按面板回传的 key 找原始任务：只按循环下标找的话，删掉前面一行会把
        // 上一行的 launch/kill 串到这一行（2026-11-28 修）。
        const key = Number(r?.key);
        const prev = Number.isInteger(key) && key >= 0 && key < current.length ? current[key] : undefined;
        const rule: Rule = prev
          ? {
              ...prev,
              context: { ...(prev.context || {}) },
              set: { ...(prev.set || {}) },
              restart: [...(prev.restart || [])],
              worlds: { ...(prev.worlds || {}) },
            }
          : { at };
        rule.at = at;
        const provider = String(r?.provider ?? '').trim();
        if (provider) rule.provider = provider;
        else delete rule.provider;
        const win = Number(r?.window ?? 0);
        if (Number.isFinite(win) && win > 0) {
          rule.context = { [provider || contextKeyFor(rule)]: win };
        } else {
          delete rule.context;
        }
        const mode = String(r?.mode ?? '').trim();
        if (mode) {
          rule.set = { ...(rule.set || {}), 'worlds.qqbot.receiveMode': mode };
          rule.restart = Array.from(new Set([...(rule.restart || []), 'qqbot']));
        } else if (rule.set && 'worlds.qqbot.receiveMode' in rule.set) {
          delete (rule.set as any)['worlds.qqbot.receiveMode'];
          if (!Object.keys(rule.set).length) delete rule.set;
        }
        const w = r?.worlds;
        if (w && typeof w === 'object' && !Array.isArray(w)) {
          const clean: Record<string, boolean> = {};
          for (const [k, v] of Object.entries(w)) {
            if (typeof v === 'boolean') clean[String(k)] = v;
          }
          if (Object.keys(clean).length) rule.worlds = clean;
          else delete rule.worlds;
        } else {
          delete rule.worlds;
        }
        rule.enabled = r?.enabled !== false;
        if (r?.onStart === true) rule.onStart = true;
        else delete rule.onStart;
        if (r?.onStart === true && r?.onStartPolicy === 'daily') rule.onStartPolicy = 'daily';
        else delete rule.onStartPolicy;
        // extra 是面板原样带回来的 launch/kill：以它为准，缺了就删，
        // 避免「删掉启动动作后保存，旧的 launch 又被 prev 带回来」
        const ex = r?.extra;
        if (ex && typeof ex === 'object') {
          if (Array.isArray((ex as any).launch) && (ex as any).launch.length) rule.launch = (ex as any).launch.map((x: any) => String(x));
          else delete rule.launch;
          if (Array.isArray((ex as any).kill) && (ex as any).kill.length) rule.kill = (ex as any).kill.map((x: any) => String(x));
          else delete rule.kill;
          if ((ex as any).killForce === true) rule.killForce = true;
          else delete rule.killForce;
          if ((ex as any).upgradeExtensions === true) rule.upgradeExtensions = true;
          else delete rule.upgradeExtensions;
          if ((ex as any).upgradeRestart === true) rule.upgradeRestart = true;
          else delete rule.upgradeRestart;
          if ((ex as any).upgradeNotify === false) rule.upgradeNotify = false;
          else delete rule.upgradeNotify;
          if ((ex as any).upgradeNotifyMode === 'simple') rule.upgradeNotifyMode = 'simple';
          else delete rule.upgradeNotifyMode;
          if ((ex as any).upgradePatch === true) rule.upgradePatch = true;
          else delete rule.upgradePatch;
          if (Array.isArray((ex as any).upgradeSkip) && (ex as any).upgradeSkip.length) {
            rule.upgradeSkip = (ex as any).upgradeSkip.map((x: any) => String(x));
          } else delete rule.upgradeSkip;
        }
        rules.push(rule);
      });
      rules.sort((a, b) => String(a.at).localeCompare(String(b.at)));
      const rulesJson = JSON.stringify(rules, null, 2);
      try {
        this.ctx?.persist?.({ rulesJson });
      } catch (e: any) {
        return { ok: false, message: `写配置失败：${String(e?.message || e).slice(0, 80)}` };
      }
      this.cfg.rulesJson = rulesJson;
      this.log(`任务已保存：${rules.map((r) => r.at || '仅开机').join('/')}`);
      return { ok: true, message: `已保存 ${rules.length} 条任务，30 秒内生效` };
    }

    if (method === 'runNow') {
      const ok = await this.alignStartup('手动对齐');
      return { ok, message: this.lastResult || '没有可对齐的任务' };
    }

    throw new Error(`unknown method: ${method}`);
  }

  // ── 调度核心 ────────────────────────────────────────────────

  private schedule(): void {
    if (this.timer) clearInterval(this.timer);
    const sec = Math.max(10, Number(this.cfg.checkSec) || 30);
    this.timer = setInterval(() => { void this.tick(); }, sec * 1000);
    // 立刻跑一次，别等第一个间隔
    setTimeout(() => { void this.tick(); }, 800);
  }

  /**
   * 校验并解析规则。返回可用的规则 + 逐条问题清单。
   *
   * 为什么要单独返回 issues：以前 JSON 写错只记一条日志，用户在面板上看不到；
   * 规则格式不对会被静默丢掉，表现为「到点没生效」但不知道哪条坏了。
   */
  private validateRules(raw: string): { rules: Rule[]; issues: string[] } {
    const issues: string[] = [];
    let arr: unknown;
    try {
      arr = JSON.parse(String(raw || '[]'));
    } catch (e: any) {
      return { rules: [], issues: [`JSON 语法错误：${String(e?.message || e).slice(0, 120)}`] };
    }
    if (!Array.isArray(arr)) {
      return { rules: [], issues: ['顶层必须是数组（形如 [ {...}, {...} ]）'] };
    }
    const rules: Rule[] = [];
    arr.forEach((r: any, i: number) => {
      const n = i + 1;
      if (!r || typeof r !== 'object') { issues.push(`第 ${n} 条不是对象，已跳过`); return; }
      const at = String(r.at ?? '').trim();
      const bootOnly = r.onStart === true;
      if (!at && !bootOnly) { issues.push(`第 ${n} 条缺 at（时刻，形如 "22:00"）；只写 onStart:true 时才能留空`); return; }
      if (at && !/^\d{2}:\d{2}$/.test(at)) { issues.push(`第 ${n} 条的 at「${at}」格式不对，应为 HH:MM`); return; }
      if (at) {
        const [hh, mm] = at.split(':').map(Number);
        if (hh > 23 || mm > 59) { issues.push(`第 ${n} 条的 at「${at}」超出范围（00:00–23:59）`); return; }
      }
      if (r.set !== undefined && (typeof r.set !== 'object' || r.set === null || Array.isArray(r.set))) {
        issues.push(`第 ${n} 条的 set 应该是对象（如 {"worlds.qqbot.receiveMode":"hybrid"}）`);
      }
      if (r.context !== undefined && (typeof r.context !== 'object' || r.context === null || Array.isArray(r.context))) {
        issues.push(`第 ${n} 条的 context 应该是对象（如 {"provider-a":131072}）`);
      }
      if (r.restart !== undefined && !Array.isArray(r.restart)) {
        issues.push(`第 ${n} 条的 restart 应该是数组（如 ["qqbot"]）`);
      }
      for (const key of ['launch', 'kill'] as const) {
        const v = r[key];
        if (v === undefined) continue;
        const ok = typeof v === 'string' || (Array.isArray(v) && v.every((x: any) => typeof x === 'string'));
        if (!ok) issues.push(`第 ${n} 条的 ${key} 应该是字符串或字符串数组（如 ["wps.exe"]）`);
      }
      if (r.enabled !== undefined && typeof r.enabled !== 'boolean') {
        issues.push(`第 ${n} 条的 enabled 应该是 true/false`);
      }
      if (r.onStart !== undefined && typeof r.onStart !== 'boolean') {
        issues.push(`第 ${n} 条的 onStart 应该是 true/false`);
      }
      if (r.onStartPolicy !== undefined && r.onStartPolicy !== 'always' && r.onStartPolicy !== 'daily') {
        issues.push(`第 ${n} 条的 onStartPolicy 只能是 "always" 或 "daily"`);
      }
      if (r.worlds !== undefined) {
        const okWorlds = r.worlds && typeof r.worlds === 'object' && !Array.isArray(r.worlds)
          && Object.values(r.worlds).every((v: any) => typeof v === 'boolean');
        if (!okWorlds) issues.push(`第 ${n} 条的 worlds 应该是对象且值都是 true/false（如 {"gpt-sovits":false}）`);
      }
      if (r.upgradeExtensions !== undefined && typeof r.upgradeExtensions !== 'boolean') {
        issues.push(`第 ${n} 条的 upgradeExtensions 只能是 true/false`);
      }
      if (r.upgradeRestart !== undefined && typeof r.upgradeRestart !== 'boolean') {
        issues.push(`第 ${n} 条的 upgradeRestart 只能是 true/false`);
      }
      if (r.upgradeSkip !== undefined && (!Array.isArray(r.upgradeSkip) || !r.upgradeSkip.every((x: any) => typeof x === 'string'))) {
        issues.push(`第 ${n} 条的 upgradeSkip 应该是字符串数组`);
      }
      if (r.upgradeNotify !== undefined && typeof r.upgradeNotify !== 'boolean') {
        issues.push(`第 ${n} 条的 upgradeNotify 只能是 true/false`);
      }
      if (r.upgradeNotifyMode !== undefined && r.upgradeNotifyMode !== 'detailed' && r.upgradeNotifyMode !== 'simple') {
        issues.push(`第 ${n} 条的 upgradeNotifyMode 只能是 "detailed" 或 "simple"`);
      }
      if (r.upgradePatch !== undefined && typeof r.upgradePatch !== 'boolean') {
        issues.push(`第 ${n} 条的 upgradePatch 只能是 true/false`);
      }
      const asList = (v: any): string[] =>
        typeof v === 'string' ? [v] : Array.isArray(v) ? v.map((x: any) => String(x)) : [];
      rules.push({
        at,
        provider: r.provider ? String(r.provider) : '',
        context: (r.context && typeof r.context === 'object' && !Array.isArray(r.context)) ? r.context : {},
        set: (r.set && typeof r.set === 'object' && !Array.isArray(r.set)) ? r.set : {},
        restart: Array.isArray(r.restart) ? r.restart.map((x: any) => String(x)) : [],
        launch: asList(r.launch).filter(Boolean),
        kill: asList(r.kill).filter(Boolean),
        killForce: r.killForce === true,
        enabled: r.enabled !== false,
        worlds: (r.worlds && typeof r.worlds === 'object' && !Array.isArray(r.worlds))
          ? Object.fromEntries(Object.entries(r.worlds).map(([k, v]) => [String(k), v === true]))
          : {},
        onStart: r.onStart === true,
        onStartPolicy: r.onStartPolicy === 'daily' ? 'daily' : 'always',
        upgradeExtensions: r.upgradeExtensions === true,
        upgradeRestart: r.upgradeRestart === true,
        upgradeSkip: Array.isArray(r.upgradeSkip) ? r.upgradeSkip.map((x: any) => String(x)) : [],
        upgradeNotify: r.upgradeNotify !== false,
        upgradeNotifyMode: r.upgradeNotifyMode === 'simple' ? 'simple' : 'detailed',
        upgradePatch: r.upgradePatch === true,
      });
    });
    return { rules, issues };
  }

  private parseRules(cfg?: Record<string, any>): Rule[] {
    const src = cfg ?? this.liveCfg();
    const { rules, issues } = this.validateRules(String(src.rulesJson || '[]'));
    if (issues.length) this.log(`任务有 ${issues.length} 个问题：${issues.join('；')}`);
    return rules;
  }

  /** 读取当天已执行规则；跨重启保留，避免 upgradeRestart 造成重复执行 */
  private loadFiredState(): void {
    try {
      const j: any = JSON.parse(readFileSync(firedStatePath(), 'utf8'));
      const today = ymd(new Date());
      if (j?.day === today && Array.isArray(j?.keys)) {
        this.firedDay = today;
        this.firedKeys = new Set(j.keys.map((x: any) => String(x)));
      }
    } catch {
      /* 没有/坏文件就当没执行过 */
    }
  }

  private saveFiredState(): void {
    try {
      mkdirSync(dirname(firedStatePath()), { recursive: true });
      writeFileSync(firedStatePath(), JSON.stringify({ day: this.firedDay, keys: [...this.firedKeys] }, null, 1), 'utf8');
    } catch {
      /* 落盘失败不影响本轮执行 */
    }
  }

  private async tick(): Promise<void> {
    if (!this.running || this.busy) return;
    const cfg = this.liveCfg();
    if (!cfg.enabled) return;
    const rulesNow = this.parseRules(cfg);
    if (rulesNow.length === 0) return;
    this.busy = true;
    try {
      const now = new Date();
      const day = ymd(now);
      if (day !== this.firedDay) {
        this.firedDay = day;
        this.firedKeys.clear();
        this.saveFiredState();
      }
      const curMin = now.getHours() * 60 + now.getMinutes();
      const rules = this.parseRules(cfg);
      for (let i = 0; i < rules.length; i++) {
        const r = rules[i];
        if (r.enabled === false) continue;
        const ruleMin = minutesOf(String(r.at));
        // ⚠️ 以前用的是 r.at === cur（严格相等），只有「那一分钟」能触发。
        // 实测：22:00 那分钟正好在内核重启，tick 没跑到 → 整晚不切模型，而且面板
        // 还显示「下次 22:00」，看不出已经错过。
        // 改成「到点后 90 分钟内都算数」：错过还能补，但不会半夜翻出白天的规则。
        if (!Number.isFinite(ruleMin) || curMin < ruleMin) continue;
        if (curMin - ruleMin > 90) continue;
        // 指纹要包含规则内容：只按「日期#序号」去重的话，改完规则但序号没变会被误判成「已执行过」
        const key = `${day}#${i}#${r.at}#${r.provider || ''}#${JSON.stringify(r.context || {})}#${JSON.stringify(r.set || {})}#${JSON.stringify(r.restart || [])}#${JSON.stringify(r.worlds || {})}`;
        if (this.firedKeys.has(key)) continue;
        this.firedKeys.add(key);
        this.saveFiredState(); // 先落盘：规则里若 upgradeRestart，重启后不会重复跑
        await this.applyRule(r, `定时 ${r.at}`);
      }
      // 顺手把「当前模型」读一下，面板才有东西显示（一分钟一次，很轻）
      if (now.getMinutes() % 5 === 0 && now.getSeconds() < 40) await this.refreshActive();
    } catch (e: any) {
      this.log(`tick 异常：${String(e?.message || e).slice(0, 120)}`);
    } finally {
      this.busy = false;
    }
  }

  /** 所有任务按「一天中的时刻」排序，用于启动对齐 */
  private orderedByTime(rules: Rule[]): Rule[] {
    return [...rules].sort((a, b) => minutesOf(String(a.at)) - minutesOf(String(b.at)));
  }

  /**
   * 把最近 24 小时的状态任务合成「当前应有状态」。
   *
   * 为什么不是一条条重放：凌晨开语音、晚上关语音，如果按顺序放一遍，
   * 半夜启动会先加载 5 GB 语音模型再立刻卸载。合成后只应用最终状态，等于零折腾。
   */
  /** 当前本地时刻（分钟）；抽成方法方便测试固定时间 */
  private nowMinutes(): number {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  /**
   * 合成「当前这一刻应该是什么状态」。
   *
   * 2026-11-29 修：以前是把所有规则按 00:00→23:59 顺序合并，最后一条永远赢 ——
   * 20:00 关语音之后，白天重启也会被判成「语音应为关」。
   * 现在从「刚过去的那条规则」往回找，每个字段只取最近一次设置：
   *   07:00 → 06:00 开语音生效；21:00 → 20:00 关语音生效。
   */
  private mergeState(rules: Rule[], nowMin?: number): { rule: Rule; from: string[] } | null {
    // 仅开机任务没有时刻，不能参与「最近 24 小时状态合成」；它由 onStart 单独执行
    const ordered = this.orderedByTime(rules.filter((r) => r.enabled !== false && r.at && /^\d{2}:\d{2}$/.test(String(r.at)) && hasStateAction(r)));
    if (!ordered.length) return null;
    const now = nowMin ?? this.nowMinutes();
    const toMin = (at: string) => {
      const [h, m] = String(at || '0:0').split(':').map((x) => Number(x) || 0);
      return h * 60 + m;
    };
    // ago = 这条规则距离现在过去了多久（按 24 小时环）；越小越「近」
    const timeline = ordered
      .map((r) => ({ r, ago: ((now - toMin(r.at)) % 1440 + 1440) % 1440 }))
      .sort((a, b) => a.ago - b.ago);

    const rule: Rule = { at: '', context: {}, set: {}, worlds: {}, restart: [] };
    const from: string[] = [];
    for (const { r } of timeline) {
      if (r.provider && !rule.provider) rule.provider = r.provider;
      for (const [k, v] of Object.entries(r.context || {})) {
        if (!Object.prototype.hasOwnProperty.call(rule.context, k)) rule.context![k] = v;
      }
      for (const [k, v] of Object.entries(r.set || {})) {
        if (!Object.prototype.hasOwnProperty.call(rule.set, k)) rule.set![k] = v;
      }
      for (const [k, v] of Object.entries(r.worlds || {})) {
        if (!Object.prototype.hasOwnProperty.call(rule.worlds, k)) rule.worlds![k] = v;
      }
      if (Object.keys(r.set || {}).length) {
        for (const w of r.restart || []) if (!rule.restart!.includes(w)) rule.restart!.push(w);
      }
      from.push(String(r.at));
    }
    return { rule, from: from.reverse() };
  }

  // ── 开机执行策略（2026-11-29）─────────────────────────────

  /** 读取「每天一次」的记账：{ 规则指纹: "YYYY-MM-DD" } */
  private loadStartState(): Record<string, string> {
    try {
      const raw = JSON.parse(readFileSync(startupStatePath(), 'utf8')) as any;
      return raw && raw.last && typeof raw.last === 'object' ? raw.last : {};
    } catch {
      return {};
    }
  }

  private saveStartState(last: Record<string, string>): void {
    try {
      const p = startupStatePath();
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, JSON.stringify({ last }, null, 2), 'utf8');
    } catch (e: any) {
      this.log(`开机记账写入失败：${String(e?.message || e).slice(0, 60)}`);
    }
  }

  private hasAnyAction(r: Rule): boolean {
    return Boolean(
      r.provider
      || Object.keys(r.context || {}).length
      || Object.keys(r.set || {}).length
      || Object.keys(r.worlds || {}).length
      || (r.launch || []).length
      || (r.kill || []).length
      || (r.restart || []).length
      || r.upgradeExtensions === true,
    );
  }

  /**
   * 开机任务不得覆盖「当天已经生效的定时状态」。
   *
   * 典型场景：06:00 开语音 + 20:00 关语音。晚上重启 Coo 时，如果 onStart 无条件执行，
   * 会先把语音拉起来（5GB），和 20:00 的关闭冲突。这里把冲突的字段剔掉：
   * 定时状态说「关」，开机任务就不能说「开」；一次性动作（launch/kill）不受影响。
   */
  private guardOnStart(r: Rule, merged?: Rule): { rule: Rule; skipped: string[] } {
    const out: Rule = {
      at: r.at,
      context: {},
      set: {},
      worlds: {},
      restart: [...(r.restart || [])],
      launch: [...(r.launch || [])],
      kill: [...(r.kill || [])],
      killForce: r.killForce === true,
      enabled: true,
      onStart: false,
      upgradeExtensions: r.upgradeExtensions === true,
      upgradeRestart: r.upgradeRestart === true,
      upgradeNotify: r.upgradeNotify !== false,
      upgradeNotifyMode: r.upgradeNotifyMode === 'simple' ? 'simple' : 'detailed',
      upgradePatch: r.upgradePatch === true,
      upgradeSkip: [...(r.upgradeSkip || [])],
    };
    const skipped: string[] = [];

    if (r.provider) {
      if (!merged?.provider || merged.provider === r.provider) out.provider = r.provider;
      else skipped.push(`模型 ${r.provider}（当天应为 ${merged.provider}）`);
    }
    for (const [k, v] of Object.entries(r.context || {})) {
      const m = merged?.context?.[k];
      if (m === undefined || Number(m) === Number(v)) out.context![k] = v;
      else skipped.push(`窗口 ${k}=${v}（当天应为 ${m}）`);
    }
    for (const [k, v] of Object.entries(r.set || {})) {
      const has = merged?.set && Object.prototype.hasOwnProperty.call(merged.set, k);
      if (!has || JSON.stringify(merged!.set![k]) === JSON.stringify(v)) out.set![k] = v;
      else skipped.push(`配置 ${k}`);
    }
    for (const [id, on] of Object.entries(r.worlds || {})) {
      const has = merged?.worlds && Object.prototype.hasOwnProperty.call(merged.worlds, id);
      if (!has || merged!.worlds![id] === on) out.worlds![id] = on;
      else skipped.push(`插件 ${id}（当天应为${merged!.worlds![id] ? '开' : '关'}）`);
    }

    // set 被全部剔掉时，不要为了一个没改成的配置去重启插件
    if (r.set && Object.keys(r.set).length && !Object.keys(out.set || {}).length) out.restart = [];
    return { rule: out, skipped };
  }

  /**
   * 启动对齐（2026-11-29 再修）。
   *
   * 以前只跑「当天最近一条」，所以 08:00 开机只切模型，06:00 的开语音被跳过，
   * 表现为「开机后语音包没开」。现在分两步：
   *   ① 状态对齐：最近 24 小时的状态任务合并成一份，应用一次（语音该开就开、该关就关）
   *   ② 开机任务：onStart:true 的任务逐条执行（含 launch/kill），但会剔掉与当天定时状态冲突的字段；
 *      onStartPolicy:"daily" 时每个自然日只跑一次
   * 返回是否真的做了事，面板「立即对齐」直接用它的结果。
   */
  private async alignStartup(reason: string): Promise<boolean> {
    if (!this.liveCfg().enabled) {
      this.log('未启用，跳过启动对齐');
      return false;
    }
    const rules = this.parseRules().filter((r) => r.enabled !== false);
    if (!rules.length) return false;
    let did = false;

    const merged = this.mergeState(rules);
    if (merged) {
      await this.applyRule(merged.rule, `${reason}·状态`);
      did = true;
      this.log(`${reason}：按 ${merged.from.join('→')} 合成当前状态`);
    }

    const boot = rules.filter((r) => r.onStart === true);
    const state = this.loadStartState();
    const today = ymd(new Date());
    let stateDirty = false;
    for (const r of boot) {
      const key = ruleKey(r);
      const policy = r.onStartPolicy === 'daily' ? 'daily' : 'always';
      if (policy === 'daily' && state[key] === today) {
        this.log(`开机 ${r.at} 跳过：今天已执行过（每天一次）`);
        continue;
      }
      const g = this.guardOnStart(r, merged?.rule);
      if (g.skipped.length) this.log(`开机 ${r.at} 不覆盖当前定时状态：${g.skipped.join('、')}`);
      if (!this.hasAnyAction(g.rule)) {
        this.log(`开机 ${r.at} 与当前定时状态一致，不用再执行`);
        continue;
      }
      await this.applyRule(g.rule, `${reason}·开机 ${r.at}`);
      did = true;
      if (policy === 'daily') {
        state[key] = today;
        stateDirty = true;
      }
    }
    if (stateDirty) this.saveStartState(state);
    if (!did) this.log(`${reason}：没有需要对齐的状态任务`);
    return did;
  }

  private nextRule(cfg?: Record<string, any>): { rule: Rule; inMin: number } | null {
    const rules = this.parseRules(cfg).filter((r) => r.enabled !== false);
    if (!rules.length) return null;
    const now = new Date();
    let best: { rule: Rule; t: number } | null = null;
    for (const r of rules) {
      // 只写 onStart:true、不写时刻的任务没有「下一次」；不要把它算进倒计时
      if (!r.at || !/^\d{2}:\d{2}$/.test(String(r.at))) continue;
      const [h, m] = String(r.at).split(':').map(Number);
      const d = new Date(now);
      d.setHours(h, m, 0, 0);
      if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
      if (!best || d.getTime() < best.t) best = { rule: r, t: d.getTime() };
    }
    if (!best) return null;
    return { rule: best.rule, inMin: Math.round((best.t - now.getTime()) / 60000) };
  }

  /** 应用一条规则：先切供应商，再改上下文窗口。全程幂等。 */
  private async applyRule(rule: Rule, reason: string): Promise<void> {
    const parts: string[] = [];
    try {
      if (rule.provider) {
        const want = String(rule.provider).trim();
        const cur = (await this.refreshActive()) || '';
        if (cur === want) {
          parts.push(`${want} 已在用`);
        } else {
          const st = await this.post(`/api/providers/${encodeURIComponent(want)}/activate`, {});
          if (st.ok) {
            parts.push(`切到 ${want}`);
            this.activeProvider = want;
          } else {
            parts.push(`切 ${want} 失败(${st.status})`);
          }
        }
      }
      for (const [name, win] of Object.entries(rule.context || {})) {
        const n = Number(win);
        if (!Number.isFinite(n) || n <= 0) continue;
        const r = await this.setContextWindow(String(name), n);
        parts.push(`${name}.contextWindow=${n}${r === 'same' ? '(已是)' : ''}`);
      }
      let cfgChanged = 0;
      const hasSet = Boolean(rule.set && Object.keys(rule.set).length);
      if (hasSet) {
        const r = await this.applyConfigSettings(rule.set as Record<string, unknown>);
        cfgChanged = r.changed;
        parts.push(`配置 ${r.out.join(' ')}`);
      }
      // 有 set 时只在真的改了才重启；没有 set 时照规则重启
      if (rule.restart && rule.restart.length && (!hasSet || cfgChanged > 0)) {
        const r = await this.restartWorlds(rule.restart);
        parts.push(`重启 ${r.join(' ')}`);
      } else if (rule.restart && rule.restart.length) {
        parts.push('无需重启(值没变)');
      }
      // World 插件开关：到点启用/停用（语音包这类吃内存的，按需开关）
      if (rule.worlds && Object.keys(rule.worlds).length) {
        // 低内存保护（2026-11-29）：语音/唱歌/RVC 一开就是 4~6GB，
        // 16G 机器在浏览器 + 游戏同时开着时会被直接挤崩。可用内存不够就不开，并留日志。
        const heavy = ['gpt-sovits', 'singer', 'rvc'];
        const wantOn = Object.entries(rule.worlds).filter(([id, on]) => on === true && heavy.includes(id)).map(([id]) => id);
        if (wantOn.length) {
          const freeMb = Math.round(freemem() / 1048576);
          const need = Number((this.cfg as any).minFreeMemMb ?? 5000);
          if (freeMb < need) {
            for (const id of wantOn) delete rule.worlds[id];
            parts.push(`内存不足 ${freeMb}MB<${need}MB，跳过 ${wantOn.join('/')}`);
          }
        }
        if (Object.keys(rule.worlds).length) parts.push(...(await this.setWorlds(rule.worlds)));
      }
      // 插件升级：检查可升级的 npm 扩展并直接安装（file:/link: 本地包由宿主接口自动跳过）
      if (rule.upgradeExtensions) {
        parts.push(...(await this.upgradeExtensions(
          rule.upgradeRestart === true,
          rule.upgradeSkip || [],
          rule.upgradeNotify !== false,
          rule.upgradePatch === true,
          rule.upgradeNotifyMode === 'simple' ? 'simple' : 'detailed',
        )));
      }
      // 应用开关：先关后开（同一条规则里可以「重启某个应用」）
      if (rule.kill && rule.kill.length) {
        parts.push(...(await this.killApps(rule.kill, rule.killForce === true)));
      }
      if (rule.launch && rule.launch.length) {
        parts.push(...(await this.launchApps(rule.launch)));
      }
      this.lastResult = parts.join(' · ') || '无事可做';
      this.lastRule = `${reason}${rule.at ? ` @${rule.at}` : ''}`;
      this.lastRunAt = new Date().toISOString();
      this.history.push({ ts: this.lastRunAt, rule: this.lastRule, result: this.lastResult });
      if (this.history.length > 200) this.history = this.history.slice(-120);
      this.log(`${this.lastRule} → ${this.lastResult}`);
    } catch (e: any) {
      this.lastResult = `失败：${String(e?.message || e).slice(0, 100)}`;
      this.lastRule = `${reason}${rule.at ? ` @${rule.at}` : ''}`;
      this.lastRunAt = new Date().toISOString();
      this.history.push({ ts: this.lastRunAt, rule: this.lastRule, result: this.lastResult });
      this.log(`${this.lastRule} → ${this.lastResult}`);
    }
  }

  /**
   * 按配置路径批量写配置：先 GET /api/config 把所有面板找出来，
   * 看哪个面板的 schema.properties 里有这个 key，就投给那个面板。
   * 这样不用猜「worlds.qqbot.xxx 属于哪个 group」，也不会写进没有 schema 的野字段。
   */
  /**
   * 开关 World 插件（2026-11-28 加）。
   *
   * 走 Coo 自己的 `/api/worlds/activation`：true 会真正加载插件（语音包要占内存/显存），
   * false 会卸载。先读 `/api/worlds` 比对状态，已经是目标状态就不发请求（幂等）。
   * 找不到的 id 只记日志，不中断同一规则里的其他开关。
   */
  private async setWorlds(want: Record<string, boolean>): Promise<string[]> {
    const out: string[] = [];
    let status = new Map<string, string>();
    try {
      const d = await this.get('/api/worlds');
      for (const w of (d?.worlds ?? []) as any[]) status.set(String(w?.id ?? ''), String(w?.status ?? ''));
    } catch (e: any) {
      return [`读取插件状态失败(${String(e?.message || e).slice(0, 40)})`];
    }
    for (const [id, on] of Object.entries(want)) {
      const cur = status.get(id);
      if (cur === undefined) { out.push(`${id} 未安装`); continue; }
      if ((cur === 'active') === on) { out.push(`${id} 已是${on ? '开启' : '关闭'}`); continue; }
      const st = await this.post('/api/worlds/activation', { id, enabled: on });
      out.push(st.ok ? `${id} ${on ? '开启' : '关闭'}` : `${id} 切换失败(${st.status})`);
    }
    return out;
  }

  /**
   * 启动应用（2026-11-28 加）。
   *
   * 支持四种写法：
   *   绝对路径（C:/.../wps.exe）、快捷方式 .lnk、`appsfolder:<AppID>`（应用商店版）、
   *   已注册别名（如 `winword`，交给 cmd 的 start 解析）。
   * 用 detached 启动，不等它退出，也不占用 Coo 的进程。
   */
  private async launchApps(items: string[]): Promise<string[]> {
    const out: string[] = [];
    for (const raw of items) {
      const target = String(raw || '').trim();
      if (!target) continue;
      try {
        if (target.toLowerCase().startsWith('appsfolder:')) {
          const id = target.slice('appsfolder:'.length).trim();
          if (!id) { out.push('启动失败(appsfolder 为空)'); continue; }
          spawn('explorer.exe', [`shell:AppsFolder\\${id}`], { detached: true, stdio: 'ignore' }).unref();
          out.push(`启动 ${id}`);
          continue;
        }
        if (/^[a-zA-Z]:[\\/]/.test(target) && !existsSync(target)) {
          out.push(`启动 ${basename(target)} 失败(路径不存在)`);
          continue;
        }
        if (process.platform === 'win32') {
          // start 的第一个参数是窗口标题；给空串，避免带空格的路径被当成标题
          spawn('cmd', ['/c', 'start', '', target], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
        } else {
          spawn(target, [], { detached: true, stdio: 'ignore', shell: true }).unref();
        }
        out.push(`启动 ${basename(target)}`);
      } catch (e: any) {
        out.push(`启动 ${target} 失败(${String(e?.message || e).slice(0, 40)})`);
      }
    }
    return out;
  }

  /**
   * 关闭进程（2026-11-28 加）。
   *
   * 默认**优雅关闭**：taskkill 不带 /F，会先给窗口发关闭消息，
   * 文字处理软件有机会弹「是否保存」。要强杀就在规则里写 killForce: true。
   * 退出码约定：0 = 已发送关闭；128 = 进程本来就没在跑。
   */
  private async killApps(names: string[], force: boolean): Promise<string[]> {
    const out: string[] = [];
    for (const raw of names) {
      const name = String(raw || '').trim();
      if (!name) continue;
      if (process.platform !== 'win32') {
        out.push(`关闭 ${name} 跳过(仅支持 Windows)`);
        continue;
      }
      const args = ['/IM', name];
      if (force) args.push('/F');
      const code = await new Promise<number>((resolve) => {
        execFile('taskkill', args, { windowsHide: true }, (err: any) => {
          if (!err) resolve(0);
          else if (typeof err.code === 'number') resolve(err.code);
          else resolve(1);
        });
      });
      if (code === 0) out.push(`关闭 ${name}${force ? '(强制)' : ''}`);
      else if (code === 128) out.push(`${name} 未在运行`);
      else out.push(`关闭 ${name} 失败(code ${code})`);
    }
    return out;
  }

  private async applyConfigSettings(set: Record<string, unknown>): Promise<{ out: string[]; changed: number }> {
    const keys = Object.keys(set);
    if (!keys.length) return { out: [], changed: 0 };
    const cfg = await this.get('/api/config');
    const groups: any[] = Array.isArray(cfg?.groups) ? cfg.groups : [];
    const byGroup = new Map<string, Record<string, unknown>>();
    const missing: string[] = [];
    for (const k of keys) {
      let gid = '';
      for (const g of groups) {
        const props = (g?.group?.schema?.properties ?? {}) as Record<string, unknown>;
        if (Object.prototype.hasOwnProperty.call(props, k)) {
          gid = String(g.group.id ?? '');
          break;
        }
      }
      if (!gid) {
        missing.push(k);
        continue;
      }
      const bucket = byGroup.get(gid) ?? {};
      bucket[k] = set[k];
      byGroup.set(gid, bucket);
    }
    // 幂等：当前值已经等于目标就跳过，免得每天白写盘、白重启一次 world
    const out: string[] = [];
    let changed = 0;
    for (const [gid, values] of byGroup) {
      const hit = groups.find((g) => String(g?.group?.id ?? '') === gid);
      const cur = (hit?.values ?? {}) as Record<string, unknown>;
      const todo: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(values)) {
        if (JSON.stringify(cur[k]) !== JSON.stringify(v)) todo[k] = v;
      }
      if (!Object.keys(todo).length) {
        out.push(`${gid}=已是`);
        continue;
      }
      const st = await this.post('/api/config', { group: gid, values: todo });
      if (st.ok) changed += 1;
      out.push(`${gid}=${st.ok ? 'ok' : st.status}`);
    }
    if (missing.length) out.push(`无面板入口:${missing.join(',')}`);
    return { out, changed };
  }

  /** 重启指定 world（只重启它，不动整个 Coo，上下文不丢）；重启后等 4 秒让灯亮起来 */
  private async restartWorlds(ids: string[]): Promise<string[]> {
    const out: string[] = [];
    for (const id of ids) {
      const st = await this.post('/api/worlds/restart', { id });
      out.push(`${id}=${st.ok ? 'ok' : st.status}`);
    }
    if (ids.length) await new Promise((r) => setTimeout(r, 4000));
    return out;
  }

  /** 读取自动升级「每天最多一次」记账。 */
  private loadUpgradeState(): { day?: string; at?: string; names?: string[] } {
    try {
      const j = JSON.parse(readFileSync(upgradeStatePath(), 'utf8'));
      return j && typeof j === 'object' ? j : {};
    } catch {
      return {};
    }
  }

  private saveUpgradeState(done: Array<{ name: string; from: string; to: string; note: string }>): void {
    try {
      mkdirSync(dirname(upgradeStatePath()), { recursive: true });
      writeFileSync(upgradeStatePath(), JSON.stringify({
        day: ymd(new Date()),
        at: new Date().toISOString(),
        names: done.map((x) => x.name),
      }, null, 2), 'utf8');
    } catch (e: any) {
      this.log(`升级记账写入失败：${String(e?.message || e).slice(0, 60)}`);
    }
  }

  /**
   * 定时检查 Coo 可升级插件并自动安装。
   * 只走宿主 /api/extensions/updates —— 它已经跳过 file:/link:/workspace: 本地包，
   * 所以本机开发版（live-cue）不会被覆盖。
   *
   * 两处限流/收敛：
   *   - 同一个自然日最多真正升级一次；开机和 19:00 定时任务不会连续升两遍。
   *   - 所有插件安装完、补丁打完，最后统一重启一次；不按插件逐个重启。
   */
  private async upgradeExtensions(restart: boolean, skip: string[] = [], notify = true, patch = true, notifyMode: 'detailed' | 'simple' = 'detailed'): Promise<string[]> {
    try {
      const today = ymd(new Date());
      const state = this.loadUpgradeState();
      if (state.day === today) {
        const names = Array.isArray(state.names) && state.names.length ? `（${state.names.slice(0, 3).join('、')}）` : '';
        return [`今天已自动升级过${names}，跳过（每天最多一次）`];
      }

      const d: any = await this.get('/api/extensions/updates');
      const all = Array.isArray(d?.updates) ? d.updates : [];
      const skipSet = new Set(skip.map((x) => String(x).trim()).filter(Boolean));
      const ups = all.filter((u: any) => !skipSet.has(String(u?.name || '').trim()));
      const skipped = all.length - ups.length;
      if (!ups.length) return [`插件无需升级${skipped ? `（跳过 ${skipped} 个）` : ''}${Array.isArray(d?.errors) && d.errors.length ? `(${d.errors.length} 个检查失败)` : ''}`];

      const out: string[] = [];
      const done: Array<{ name: string; from: string; to: string; note: string }> = [];
      for (const u of ups) {
        const name = String(u?.name || '').trim();
        const version = String(u?.latestVersion || '').trim();
        const from = String(u?.installedVersion || '?');
        if (!name || !version) continue;
        const r = await this.post('/api/extensions/install', { name, version });
        if (r.ok) {
          done.push({ name, from, to: version, note: this.readChangelog(name, version) });
        }
        out.push(`${name} ${from}→${version}=${r.ok ? 'ok' : r.status}`);
      }
      out.push(`升级 ${done.length}/${ups.length}${skipped ? `（跳过 ${skipped} 个）` : ''}`);
      if (!done.length) return out;
      this.saveUpgradeState(done);

      let patchedQQ = false;
      let patchedGsv = false;
      if (patch && done.some((x) => x.name.includes('qq-final'))) {
        const r = await this.runPatchScript();
        patchedQQ = true;
        out.push(`qq-final 补丁：${r}`);
      }
      if (patch && done.some((x) => x.name.includes('gpt-sovits'))) {
        const r = await this.runGsvPatchScript();
        patchedGsv = true;
        out.push(`gsv 缓冲补丁：${r}`);
      }

      const msg = notify ? this.buildUpgradeNotice(done, notifyMode, restart) : '';
      if (restart) {
        if (msg) this.savePendingNotice(msg);
        const r = await this.post('/api/run/restart', {});
        out.push(r.ok ? '全部升级完成，统一重启一次' : `统一重启失败 ${r.status}`);
      } else {
        if (msg) out.push(await this.pushUpgradeNotice(msg) ? '已通知 COO' : '通知 COO 失败（宿主不支持）');
        // 补丁必须重载对应插件；等所有补丁都打完，再一次性提交重启列表。
        const restartIds: string[] = [];
        if (patchedQQ) restartIds.push('qqbot');
        if (patchedGsv) restartIds.push('gpt-sovits');
        if (restartIds.length) {
          const r = await this.restartWorlds(Array.from(new Set(restartIds)));
          out.push(`补丁后统一重启 ${r.join(' ')}`);
        }
      }
      return out;
    } catch (e: any) {
      return [`插件升级检查失败(${String(e?.message || e).slice(0, 60)})`];
    }
  }

  /** 从已安装包的 CHANGELOG 取首段要点，给气泡通知用；读不到就退回版本号。 */
  private readChangelog(name: string, version: string): string {
    try {
      const p = join(coopDataRoot(), 'extensions', 'node_modules', ...name.split('/'), 'CHANGELOG.md');
      if (!existsSync(p)) return '';
      const lines = readFileSync(p, 'utf8').split(/\r?\n/);
      const esc = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      let idx = lines.findIndex((l) => new RegExp(`^##\\s*\\[?${esc}(?:\\])?`).test(l));
      if (idx < 0) idx = lines.findIndex((l) => /^##\s+/.test(l));
      if (idx < 0) return '';
      const body: string[] = [];
      for (let i = idx + 1; i < lines.length; i++) {
        if (/^##\s+/.test(lines[i])) break;
        body.push(lines[i]);
      }
      let section = '';
      const points: string[] = [];
      for (const line of body) {
        const h = line.match(/^###\s+(.+?)\s*$/);
        if (h) { section = h[1].replace(/#+$/, '').trim(); continue; }
        if (!/^\s*[-*]\s+/.test(line)) continue;
        const point = line.replace(/^\s*[-*]\s+/, '').replace(/\*\*/g, '').replace(/`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
        if (!point) continue;
        const label = section && !/^(变更|更新|change|changelog)$/i.test(section) ? `${section}：` : '';
        points.push(`${label}${point}`);
      }
      const s = points.slice(0, 4).join('；');
      return s.length > 320 ? `${s.slice(0, 317)}…` : s;
    } catch {
      return '';
    }
  }

  private buildUpgradeNotice(
    done: Array<{ name: string; from: string; to: string; note: string }>,
    mode: 'detailed' | 'simple' = 'detailed',
    restarted = false,
  ): string {
    const shortName = (name: string): string => name.replace(/^@[^/]+\//, '').replace(/^cortico-world-/, '');
    const names = done.map((x) => shortName(x.name)).join('、');
    if (mode === 'simple') {
      return `【定时管家·插件升级】刚统一升级了 ${done.length} 个插件：${names}。${restarted ? 'Coo 已统一重启一次。' : ''}请用一句自然的话告诉主人这次升级了哪些插件，不要逐条念版本号。`;
    }
    const list = done.slice(0, 6).map((x) => {
      const detail = x.note || '版本更新（说明未提供）';
      return `- ${shortName(x.name)} ${x.from}→${x.to}：${detail}`;
    }).join('\n');
    return `【定时管家·插件升级】本次统一升级了 ${done.length} 个插件：\n${list}\n${restarted ? '所有插件装完后已统一重启一次，新版本已生效。\n' : ''}请用一段自然的话告诉主人：这次升级了哪些插件、各自更新了什么功能、修复或优化；挑重点，不要逐条念版本号。`;
  }

  private pendingNoticePath(): string {
    return join(coopDataRoot(), 'home', 'companion', 'worlds', 'model-schedule', 'pending-upgrade.json');
  }

  private savePendingNotice(text: string): void {
    try {
      mkdirSync(dirname(this.pendingNoticePath()), { recursive: true });
      writeFileSync(this.pendingNoticePath(), JSON.stringify({ text, at: new Date().toISOString() }, null, 1), 'utf8');
    } catch (e: any) {
      this.log(`保存升级通知失败：${String(e?.message || e).slice(0, 60)}`);
    }
  }

  private async pushUpgradeNotice(text: string): Promise<boolean> {
    try {
      const host: any = this.host;
      if (typeof host?.pushEvent !== 'function') return false;
      await host.pushEvent({
        type: 'model-schedule.upgrade',
        ts: new Date().toISOString(),
        source: 'model-schedule',
        origin: 'internal',
        text,
        meta: { kind: 'upgrade' },
      }, { deliver: true });
      return true;
    } catch (e: any) {
      this.log(`推送升级通知失败：${String(e?.message || e).slice(0, 80)}`);
      return false;
    }
  }

  /** 重启前把通知落盘，重启后由 start() 延时补发，避免“刚升完就被重启打断”。 */
  private async flushPendingNotice(): Promise<void> {
    const p = this.pendingNoticePath();
    if (!existsSync(p)) return;
    try {
      const j = JSON.parse(readFileSync(p, 'utf8'));
      const text = String(j?.text || '').trim();
      if (!text) { unlinkSync(p); return; }
      if (await this.pushUpgradeNotice(text)) {
        unlinkSync(p);
        this.log('升级通知已补发');
      }
    } catch (e: any) {
      this.log(`补发升级通知失败：${String(e?.message || e).slice(0, 60)}`);
    }
  }

  private async runGsvPatchScript(): Promise<string> {
    const script = join(patchDir(), 'patch_gsv_buffer.py');
    if (!existsSync(script)) return `未找到 ${script}`;
    const py = pythonBin();
    return await new Promise((resolve) => {
      execFile(py, [script], { timeout: 60_000, windowsHide: true }, (err, stdout, stderr) => {
        const tail = String(stdout || stderr || '').trim().split('\n').filter(Boolean).slice(-2).join(' / ');
        resolve(err ? `失败(${String(err.message).slice(0, 60)}) ${tail}` : `ok ${tail}`.trim());
      });
    });
  }

  private async runPatchScript(): Promise<string> {
    const script = join(patchDir(), 'reapply_plugin_patches.py');
    if (!existsSync(script)) return `未找到 ${script}`;
    const py = pythonBin();
    return await new Promise((resolve) => {
      execFile(py, [script], { timeout: 180_000, windowsHide: true }, (err, stdout, stderr) => {
        const tail = String(stdout || stderr || '').trim().split('\n').filter(Boolean).slice(-2).join(' / ');
        resolve(err ? `失败(${String(err.message).slice(0, 60)}) ${tail}` : `ok ${tail}`.trim());
      });
    });
  }

  private async setContextWindow(name: string, win: number): Promise<'same' | 'changed'> {
    let lastErr = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      const d = await this.get(`/api/providers/${encodeURIComponent(name)}`);
      const entry = d?.entry;
      if (!entry) throw new Error(`找不到供应商 ${name}`);
      const cur = Number(entry?.spec?.contextWindow ?? 0);
      if (cur === win) return 'same';
      if (!entry.spec || typeof entry.spec !== 'object') entry.spec = {};
      entry.spec.contextWindow = win;
      const st = await this.post(`/api/providers/${encodeURIComponent(name)}/save`, {
        name,
        entry,
        expectedRevision: d.revision,
      });
      if (st.ok) return 'changed';
      lastErr = `${st.status} ${st.text.slice(0, 80)}`;
      // 409 = 别人刚改过，重新读 revision 再试一次
      if (st.status === 409) continue;
      break;
    }
    throw new Error(`save ${name} 失败：${lastErr}`);
  }

  private async refreshActive(): Promise<string> {
    try {
      const d = await this.get('/api/providers');
      const arr: any[] = Array.isArray(d) ? d : (d?.providers ?? []);
      const hit = arr.find((x) => x && x.active === true);
      const name = hit ? String(hit.name ?? hit.id ?? '') : '';
      if (name) this.activeProvider = name;
      return name;
    } catch {
      return this.activeProvider;
    }
  }

  // ── HTTP ────────────────────────────────────────────────────

  private async get(path: string): Promise<any> {
    const res = await fetch(API + path, { method: 'GET' } as any);
    if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
    return await res.json();
  }

  private async post(path: string, body: unknown): Promise<{ ok: boolean; status: number; text: string }> {
    const res = await fetch(API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    } as any);
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  }

  private log(msg: string): void {
    try {
      this.host?.log?.info?.(`[model-schedule] ${msg}`);
      if (!this.host?.log?.info) console.log(`[model-schedule] ${msg}`);
    } catch {
      /* ignore */
    }
  }
}

export const MODEL_SCHEDULE = {
  id: 'model-schedule',
  label: '定时管家',
  defaults: () => ({ ...MODEL_SCHEDULE_DEFAULTS }),
  describe: {
    tools: [],
    events: [{
      type: 'model-schedule.upgrade',
      description: {
        zh: '定时管家完成插件升级后的通知，含插件名、版本变化与更新要点。',
        en: 'Notice after scheduled extension upgrades, with plugin names, version changes and highlights.',
      },
      trigger: 'debounce',
    }],
  },
  create: (ctx: any) => new ModelScheduleWorld(ctx),
};

export default MODEL_SCHEDULE;
