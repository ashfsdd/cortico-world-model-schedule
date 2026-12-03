/**
 * 定时管家 · 面板（2026-11-29 二次精简）
 *
 * 这一版解决四件事：
 *   1) 「添加插件 / 添加动作」的下拉改成挂在 body 上的浮层，不再被任务卡的 overflow 裁掉；
 *   2) 编辑区只显示「已经启用的动作」，其余收进「+ 添加动作」，不再铺一排空复选框；
 *   3) 启用 / 开机执行换成开关，开机执行可切「每次启动 / 每天一次」；
 *   4) 改完自动保存（800ms 防抖），不会再出现「勾了但没点保存」的错觉。
 */
import type { WebUiClientBundle, WebUiPanelContext } from 'cortico/web/shared/client-panel.ts';

type MsgLine = HTMLDivElement & { info: (s: string) => void; error: (s: string) => void };

type RuleRow = {
  /** 原配置里的下标：保存时按它合并，删掉前面的行也不会把 launch/kill 串到别人身上 */
  key?: number;
  at: string;
  provider: string;
  window: number;
  mode: string;
  enabled: boolean;
  /** Coo 启动就执行（不管几点） */
  onStart: boolean;
  /** 开机执行策略：每次启动 / 每天一次 */
  onStartPolicy: 'always' | 'daily';
  /** 到点开关哪些 World 插件：{ "gpt-sovits": true } */
  worlds: Record<string, boolean>;
  /** 面板里「插件启停」这个动作是否打开（关掉时保留选择，只是不保存） */
  worldsOn: boolean;
  /** 自动升级动作与子开关 */
  upgradeOn: boolean;
  upgradeRestart: boolean;
  upgradeNotify: boolean;
  upgradeNotifyMode: 'detailed' | 'simple';
  upgradePatch: boolean;
  /** 原样保留、面板不编辑的字段（launch/kill），保存时不能丢 */
  extra?: Record<string, unknown>;
  /** 编辑区是否展开 */
  open: boolean;
};

type WorldMeta = { id: string; label: string; active: boolean };

type Overview = {
  rules: RuleRow[];
  providers: string[];
  active: string;
  next: string;
  nextInMin: number;
  items: Array<{ ts: string; rule: string; result: string }>;
  lastRunAt: string;
  lastResult: string;
  enabled: boolean;
  running: boolean;
  issues: string[];
  worlds?: WorldMeta[];
};

const CSS = `
.ms-wrap{--ms-line:rgba(140,150,170,.22);--ms-line-strong:rgba(140,150,170,.42);
  --ms-soft:rgba(140,150,170,.06);--ms-chip:rgba(140,150,170,.09);--ms-accent:#6ea8fe;
  --ms-accent-soft:rgba(110,168,254,.14);--ms-on:#3fb950;--ms-off:rgba(140,150,170,.55);
  --ms-warn:#d29922;display:flex;flex-direction:column;gap:14px;font-size:13px;line-height:1.5;}
.ms-hero{display:grid;grid-template-columns:1fr 1.35fr 1.1fr;gap:10px;}
@media(max-width:760px){.ms-hero{grid-template-columns:1fr;}}
.ms-stat{border:1px solid var(--ms-line);background:var(--ms-soft);border-radius:12px;padding:10px 12px;min-width:0;}
.ms-k{font-size:11px;letter-spacing:.05em;opacity:.52;margin-bottom:5px;}
.ms-v{font-size:15px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-sub{font-size:11.5px;opacity:.55;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ms-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.ms-dirty{font-size:11.5px;opacity:.5;margin-left:2px;}
.ms-banner{display:flex;gap:8px;align-items:flex-start;border:1px solid var(--ms-line);border-radius:10px;
  padding:8px 11px;font-size:12.5px;background:var(--ms-soft);}
.ms-banner.is-warn{border-color:rgba(210,153,34,.45);background:rgba(210,153,34,.08);}
.ms-list{display:flex;flex-direction:column;gap:8px;}
.ms-task{border:1px solid var(--ms-line);border-radius:12px;background:var(--ms-soft);overflow:hidden;
  transition:border-color .16s ease,background .16s ease;}
.ms-task:hover{border-color:var(--ms-line-strong);}
.ms-task[data-open="1"]{border-color:rgba(110,168,254,.5);background:rgba(110,168,254,.05);}
.ms-task[data-off="1"]{opacity:.55;}
.ms-head{display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer;min-width:0;}
.ms-dot{width:7px;height:7px;border-radius:50%;background:var(--ms-on);flex:none;
  box-shadow:0 0 0 3px rgba(63,185,80,.16);}
.ms-task[data-off="1"] .ms-dot{background:var(--ms-off);box-shadow:none;}
.ms-time{font-variant-numeric:tabular-nums;font-size:15px;font-weight:650;width:46px;flex:none;letter-spacing:.02em;}
.ms-chips{display:flex;gap:6px;flex-wrap:wrap;flex:1;min-width:0;}
.ms-chip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--ms-line);border-radius:999px;
  padding:2px 9px;font-size:12px;white-space:nowrap;background:var(--ms-chip);max-width:100%;}
.ms-chip b{font-weight:600;opacity:.55;}
.ms-chip.is-accent{border-color:rgba(110,168,254,.4);background:var(--ms-accent-soft);}
.ms-chip.is-boot{border-color:rgba(63,185,80,.45);background:rgba(63,185,80,.1);}
.ms-chip.is-warn{border-color:rgba(210,153,34,.4);color:var(--ms-warn);}
.ms-edit{border:1px solid var(--ms-line);background:transparent;color:inherit;border-radius:8px;
  padding:3px 10px;font-size:12px;cursor:pointer;flex:none;font-family:inherit;}
.ms-edit:hover{border-color:var(--ms-line-strong);}
.ms-ed{border-top:1px dashed var(--ms-line);padding:12px;display:flex;flex-direction:column;gap:10px;}
.ms-ed-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
.ms-field{display:inline-flex;align-items:center;gap:6px;font-size:12px;opacity:.85;}
.ms-input{background:rgba(128,128,128,.12);color:inherit;border:1px solid var(--ms-line);
  border-radius:7px;padding:5px 8px;font-size:13px;font-family:inherit;outline:none;}
.ms-input:focus{border-color:rgba(110,168,254,.55);}
.ms-switch{display:inline-flex;align-items:center;gap:7px;cursor:pointer;user-select:none;font-size:12px;opacity:.9;}
.ms-switch input{position:absolute;opacity:0;width:0;height:0;}
.ms-switch i{width:30px;height:17px;border-radius:999px;background:rgba(140,150,170,.3);position:relative;
  transition:background .15s;flex:none;}
.ms-switch i::after{content:"";position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;
  background:#fff;transition:transform .15s;}
.ms-switch input:checked + i{background:var(--ms-accent);}
.ms-switch input:checked + i::after{transform:translateX(13px);}
.ms-seg{display:inline-flex;border:1px solid var(--ms-line);border-radius:8px;overflow:hidden;}
.ms-seg button{border:0;background:transparent;color:inherit;font-family:inherit;font-size:12px;
  padding:4px 9px;cursor:pointer;opacity:.65;border-right:1px solid var(--ms-line);}
.ms-seg button:last-child{border-right:0;}
.ms-seg button.is-on{background:var(--ms-accent-soft);opacity:1;font-weight:600;}
.ms-action{border:1px solid var(--ms-line);border-radius:10px;background:rgba(140,150,170,.03);}
.ms-action-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px;
  border-bottom:1px dashed var(--ms-line);font-size:12px;opacity:.8;}
.ms-action-body{padding:8px 10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center;}
.ms-x{border:0;background:transparent;color:inherit;opacity:.38;cursor:pointer;font-size:15px;line-height:1;
  padding:0 4px;font-family:inherit;}
.ms-x:hover{opacity:.9;color:var(--ms-warn);}
.ms-ctl{min-width:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%;}
.ms-add{width:150px;flex:none;}
.ms-ed-add{display:flex;}
.ms-ed-add>div{width:160px;}
.ms-wchip{display:inline-flex;align-items:center;border:1px solid var(--ms-line);border-radius:999px;
  overflow:hidden;font-size:12px;background:var(--ms-chip);}
.ms-wchip span{padding:2px 8px;}
.ms-wchip button{border:0;border-left:1px solid var(--ms-line);background:transparent;color:inherit;
  font-family:inherit;font-size:12px;padding:2px 8px;cursor:pointer;opacity:.85;}
.ms-wchip button.is-on{color:var(--ms-on);font-weight:600;}
.ms-wchip button.is-x{opacity:.45;}
.ms-extra{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;opacity:.75;}
.ms-del{margin-left:auto;color:var(--ms-warn);background:transparent;border:0;
  padding:2px 4px;font-size:12px;cursor:pointer;font-family:inherit;opacity:.75;}
.ms-del:hover{opacity:1;}
.ms-offbox{border:1px dashed var(--ms-line);border-radius:10px;padding:4px 10px;}
.ms-offbox summary{cursor:pointer;font-size:12px;opacity:.6;list-style:none;}
.ms-offbox[open] summary{margin-bottom:8px;}
.ms-offbox .ms-task{margin-top:8px;}
.ms-log{border:1px solid var(--ms-line);border-radius:10px;padding:8px 10px;}
.ms-log summary{cursor:pointer;font-size:12.5px;opacity:.7;list-style:none;}
.ms-offbox summary::-webkit-details-marker,.ms-log summary::-webkit-details-marker{display:none;}
.ms-offbox summary::before,.ms-log summary::before{content:"▸";display:inline-block;margin-right:6px;opacity:.45;transition:transform .15s;}
.ms-offbox[open] summary::before,.ms-log[open] summary::before{transform:rotate(90deg);}
.ms-log[open] summary{margin-bottom:8px;}
.ms-hint{font-size:11.5px;opacity:.5;}
`;

function ensureStyle(root: HTMLElement): void {
  if (root.querySelector('#ms-style')) return;
  const s = document.createElement('style');
  s.id = 'ms-style';
  s.textContent = CSS;
  root.append(s);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function shortTime(ts: string): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts.slice(0, 16);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function inText(min: number): string {
  if (!Number.isFinite(min) || min <= 0) return '不到 1 分钟';
  if (min < 60) return `${min} 分钟后`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} 小时 ${m} 分后` : `${h} 小时后`;
}

function baseName(p: string): string {
  const s = String(p);
  if (s.toLowerCase().startsWith('appsfolder:')) {
    const id = s.slice('appsfolder:'.length);
    return id.split('.').filter(Boolean).pop() || id;
  }
  return s.split(/[\\/]/).filter(Boolean).pop() || s;
}

/** 原生时间选择器的弹出层只认 color-scheme；面板可能是先创建后挂载，所以要延迟再校一次 */
function schemeOf(): 'light' | 'dark' {
  const root = document.documentElement;
  const marks = [root.dataset.theme, root.dataset.colorMode, root.className, document.body?.className]
    .filter(Boolean).join(' ').toLowerCase();
  if (marks.includes('dark')) return 'dark';
  if (marks.includes('light')) return 'light';
  const bg = getComputedStyle(document.body).backgroundColor || '';
  const mb = bg.match(/[\d.]+/g);
  if (mb && mb.length >= 3) {
    const [r, g, b] = mb.map(Number);
    const a = mb.length >= 4 ? Number(mb[3]) : 1;
    if (a > 0.1) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum > 8) return lum > 140 ? 'light' : 'dark';
    }
  }
  const fg = getComputedStyle(document.body).color || '';
  const mf = fg.match(/\d+/g);
  if (mf && mf.length >= 3) {
    const lum = 0.2126 * Number(mf[0]) + 0.7152 * Number(mf[1]) + 0.0722 * Number(mf[2]);
    if (lum > 140) return 'dark';
    if (lum < 60) return 'light';
  }
  return 'dark';
}

function fixScheme(root: ParentNode): void {
  const dark = schemeOf() === 'dark';
  for (const n of root.querySelectorAll<HTMLElement>('input,button')) n.style.colorScheme = dark ? 'dark' : 'light';
}

let schemeTimer: number | null = null;

// ── 浮层下拉（挂在 body 上，不会被任务卡的 overflow 裁掉）──────────

let popEl: HTMLElement | null = null;
let popAnchor: HTMLElement | null = null;
let popBound = false;

function closePop(): void {
  if (popEl) popEl.style.display = 'none';
  popAnchor = null;
}

function ensurePop(): HTMLElement {
  if (popEl) return popEl;
  popEl = document.createElement('div');
  popEl.className = 'ms-pop';
  popEl.style.cssText =
    'position:fixed;z-index:10000;display:none;max-height:240px;overflow:auto;overscroll-behavior:contain;padding:4px 0;' +
    'border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.4);';
  document.body.append(popEl);
  if (!popBound) {
    popBound = true;
    // 点选项内部不关闭；滚动条拖动/滚动列表也不关闭
    document.addEventListener('click', (e) => {
      const t = e.target;
      if (popEl && t instanceof Node && popEl.contains(t)) return;
      closePop();
    });
    window.addEventListener('scroll', (e) => {
      const t = e.target;
      if (popEl && t instanceof Node && popEl.contains(t)) return;
      closePop();
    }, true);
    window.addEventListener('resize', closePop);
    // 下拉列表在 Coo 桌面端也会被宿主外层滚动抢走滚轮；这里手动接管
    popEl.addEventListener('wheel', (e) => {
      const dy = (e as WheelEvent).deltaY;
      if (!dy) return;
      popEl!.scrollTop += dy;
      e.preventDefault();
      e.stopPropagation();
    }, { passive: false });
  }
  return popEl;
}

function openPop(anchor: HTMLElement, options: Array<{ v: string; label: string }>, onPick: (v: string) => void): void {
  const pop = ensurePop();
  if (popAnchor === anchor && pop.style.display === 'block') { closePop(); return; }
  closePop();

  const dark = schemeOf() === 'dark';
  const fg = dark ? '#eceae6' : '#20242c';
  const hover = dark ? 'rgba(122,162,247,.18)' : 'rgba(70,120,220,.12)';
  pop.style.background = dark ? '#1b1d21' : '#ffffff';
  pop.style.color = fg;
  pop.style.border = '1px solid rgba(150,150,150,.35)';
  pop.textContent = '';

  for (const o of options) {
    const item = el('div', '', o.label);
    item.style.cssText = `padding:6px 10px;font-size:13px;cursor:pointer;color:${fg};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
    item.addEventListener('mouseenter', () => { item.style.background = hover; });
    item.addEventListener('mouseleave', () => { item.style.background = 'transparent'; });
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      closePop();
      onPick(o.v);
    });
    pop.append(item);
  }

  const r = anchor.getBoundingClientRect();
  const width = Math.max(160, Math.min(Math.max(r.width, 160), window.innerWidth - 16));
  const h = Math.min(240, options.length * 30 + 8);
  const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
  let top = r.bottom + 4;
  if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4);
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
  pop.style.width = `${width}px`;
  pop.style.maxHeight = `${Math.min(240, window.innerHeight - top - 12)}px`;
  pop.style.display = 'block';
  popAnchor = anchor;
}

/** 自绘下拉：原生 <select> 的弹出列表是系统窗口，深色主题下会白屏一块 */
function makeSelect(
  value: string,
  options: Array<{ v: string; label: string }>,
  onChange: (v: string) => void,
): HTMLElement {
  const wrap = el('div');
  wrap.style.cssText = 'min-width:0;width:100%;';
  const btn = el('button', 'ms-input');
  btn.type = 'button';
  btn.style.cssText = 'width:100%;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;';
  const label = el('span');
  label.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  const arrow = el('span', '', '▾');
  arrow.style.cssText = 'opacity:.45;font-size:9px;flex:none;';
  btn.append(label, arrow);

  const setLabel = (v: string): void => {
    const hit = options.find((o) => o.v === v);
    label.textContent = hit ? hit.label : '—';
    label.style.opacity = hit && hit.v ? '1' : '.55';
  };
  setLabel(value);

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    openPop(btn, options, (v) => {
      setLabel(v);
      onChange(v);
    });
  });
  wrap.append(btn);
  return wrap;
}

/** 分段按钮：群消息三态、开机策略用它 */
function makeSeg(
  value: string,
  options: Array<{ v: string; label: string }>,
  onChange: (v: string) => void,
): HTMLElement {
  const wrap = el('div', 'ms-seg');
  for (const o of options) {
    const b = el('button', o.v === value ? 'is-on' : '', o.label);
    b.type = 'button';
    b.title = o.v;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onChange(o.v);
    });
    wrap.append(b);
  }
  return wrap;
}

/** 开关：比原生复选框更像「设置」，也和面板其它部分统一 */
function makeSwitch(label: string, checked: boolean, onChange: (v: boolean) => void, title = ''): HTMLLabelElement {
  const lab = el('label', 'ms-switch');
  if (title) lab.title = title;
  const inp = el('input') as HTMLInputElement;
  inp.type = 'checkbox';
  inp.checked = checked;
  inp.addEventListener('change', () => onChange(inp.checked));
  lab.append(inp, el('i'), el('span', '', label));
  return lab;
}

function mountRules(ctx: WebUiPanelContext): void {
  const ui = ctx.ui;
  ensureStyle(ctx.root as HTMLElement);

  const wrap = el('div', 'ms-wrap');
  // 宿主有时把面板槽设成 overflow:hidden（World 页尤其明显），
  // 光靠外层滚动条会出现「看得到、拖不动、滚轮没反应」。这里由面板自己滚。
  const rootEl = ctx.root as HTMLElement;
  rootEl.style.minHeight = '0';
  rootEl.style.overflow = 'hidden';
  // 面板槽本身也常带 overflow:auto + scrollbar-gutter，留着会多一根抢滚轮的外层滚动条
  const hostSlot = rootEl.closest('.panelslot') as HTMLElement | null;
  if (hostSlot) {
    hostSlot.style.overflow = 'hidden';
    hostSlot.style.scrollbarGutter = 'auto';
  }
  wrap.style.height = '100%';
  wrap.style.maxHeight = '100%';
  wrap.style.overflowY = 'auto';
  wrap.style.overflowX = 'hidden';
  wrap.style.overscrollBehavior = 'contain';
  // 不要给滚动容器加右内边距或 stable gutter：原生滚动条会被推离边缘，鼠标拖动命中率变差
  wrap.style.scrollbarGutter = 'auto';
  wrap.style.paddingRight = '0';
  // 桌面端的面板槽高度有时是 auto，height:100% 会失效；按可见窗口兜底算一个固定高度，
  // 保证滚动容器一定成立。窗口缩放时同步更新。
  const fitHeight = (): void => {
    const rect = rootEl.getBoundingClientRect();
    const viewport = Math.max(260, window.innerHeight - Math.max(0, rect.top) - 18);
    const rootH = rootEl.clientHeight > 120 ? rootEl.clientHeight : viewport;
    wrap.style.height = `${Math.min(viewport, rootH)}px`;
    wrap.style.maxHeight = 'none';
  };
  fitHeight();
  setTimeout(fitHeight, 60);
  setTimeout(fitHeight, 500);
  // 手动接管滚轮：不依赖宿主的默认滚动链，桌面端也能稳定滚
  wrap.tabIndex = 0;
  wrap.style.outline = 'none';
  wrap.addEventListener('wheel', (e) => {
    const dy = (e as WheelEvent).deltaY;
    if (!dy) return;
    wrap.scrollTop += dy;
    e.preventDefault();
    e.stopPropagation();
  }, { passive: false });
  ctx.root.append(wrap);

  const hero = el('div', 'ms-hero');
  const listBox = el('div', 'ms-list');
  const msg = ui.msgline() as MsgLine;
  const tools = el('div', 'ms-tools');
  const bannerBox = el('div', 'ms-list');
  const saveHint = el('span', 'ms-dirty', '已保存');

  // 执行记录默认折叠：平时只看「上次结果」，要排查再展开
  const logBox = el('details', 'ms-log');
  const logSum = el('summary', '', '执行记录');
  const table = ui.table({ head: ['时间', '任务', '结果'], maxHeight: 240 as any });
  logBox.append(logSum, table.el);

  wrap.append(hero, bannerBox, tools, msg, listBox, logBox);

  let rows: RuleRow[] = [];
  let providers: string[] = [];
  let worlds: WorldMeta[] = [];
  let active = '';
  let saveTimer: number | null = null;
  let saving = false;
  let pendingSave = false;

  const worldLabel = (id: string): string => worlds.find((w) => w.id === id)?.label || id;

  const run = async (method: string, args?: unknown[]): Promise<any> => {
    try {
      return await (ctx as any).invoke(method, args);
    } catch (e: any) {
      msg.error(`调用失败：${String(e?.message || e).slice(0, 120)}`);
      throw e;
    }
  };

  function chip(text: string, kind = '', title = ''): HTMLElement {
    const s = el('span', `ms-chip${kind ? ` ${kind}` : ''}`);
    s.textContent = text;
    if (title) s.title = title;
    return s;
  }

  function actionChips(r: RuleRow): HTMLElement[] {
    const out: HTMLElement[] = [];
    if (r.provider) out.push(chip(`切 ${r.provider}`, 'is-accent', '到点切换模型供应商'));
    if (r.window) out.push(chip(`窗口 ${r.window}`, '', '上下文窗口（越大记得越多，也越费 token）'));
    if (r.mode) out.push(chip(`群消息 ${r.mode}`, '', 'QQ 群消息接收模式'));
    if (r.worldsOn) {
      for (const [id, on] of Object.entries(r.worlds)) {
        out.push(chip(`${on ? '开' : '关'} ${worldLabel(id)}`, on ? '' : '', `插件 ${id}`));
      }
    }
    const ex = (r.extra || {}) as any;
    if (ex.upgradeExtensions) {
      const flags = [ex.upgradeRestart ? '重启' : '', ex.upgradeNotify === false ? '' : '通知', ex.upgradePatch === false ? '' : '补丁'].filter(Boolean).join('/');
      out.push(chip(`自动升级${flags ? ` ${flags}` : ''}`, 'is-accent', '检查并安装可升级的 npm 插件'));
    }
    for (const p of (ex.launch || []) as string[]) out.push(chip(`启动 ${baseName(p)}`, '', p));
    for (const p of (ex.kill || []) as string[]) out.push(chip(`关闭 ${baseName(p)}`, '', p));
    return out;
  }

  function renderHero(d: Overview): void {
    hero.textContent = '';
    const stat = (k: string, v: string, sub: string): HTMLElement => {
      const box = el('div', 'ms-stat');
      box.append(el('div', 'ms-k', k), el('div', 'ms-v', v), el('div', 'ms-sub', sub));
      return box;
    };
    hero.append(
      stat('当前模型', d.active || '未读取', d.enabled ? (d.running ? '管家运行中' : '已启用但未运行') : '管家已关闭'),
      stat('下一次', d.next || '—', d.next ? inText(d.nextInMin) : '没有启用的任务'),
      stat('上次执行', d.lastRunAt ? shortTime(d.lastRunAt) : '—', d.lastResult ? d.lastResult.slice(0, 46) : '还没有执行过'),
    );

    bannerBox.textContent = '';
    if (!d.enabled) {
      const b = el('div', 'ms-banner is-warn');
      b.append(el('span', '', '⏸'), el('span', '', '定时管家已关闭。到「设置」勾选「启用定时管家」后才会执行任务。'));
      bannerBox.append(b);
    }
    if (d.issues && d.issues.length) {
      const b = el('div', 'ms-banner is-warn');
      b.append(el('span', '', '⚠'), el('span', '', `有 ${d.issues.length} 条任务写得不完整：${d.issues.slice(0, 3).join('；')}${d.issues.length > 3 ? ' …' : ''}`));
      bannerBox.append(b);
    }
  }

  function actionBlock(label: string, onRemove: () => void, control: HTMLElement): HTMLElement {
    const box = el('div', 'ms-action');
    const head = el('div', 'ms-action-head');
    head.append(el('span', '', label));
    const x = el('button', 'ms-x', '×');
    x.type = 'button';
    x.title = '移除这个动作';
    x.addEventListener('click', (e) => {
      e.stopPropagation();
      onRemove();
    });
    head.append(x);
    const body = el('div', 'ms-action-body');
    body.append(control);
    box.append(head, body);
    return box;
  }

  function worldPicker(r: RuleRow, commit: () => void): HTMLElement {
    const box = el('div', 'ms-ctl');
    for (const [id, on] of Object.entries(r.worlds)) {
      const w = el('span', 'ms-wchip');
      w.append(el('span', '', worldLabel(id)));
      const tg = el('button', on ? 'is-on' : '', on ? '开' : '关');
      tg.type = 'button';
      tg.title = '点一下切到相反状态';
      tg.addEventListener('click', (e) => {
        e.stopPropagation();
        r.worlds[id] = !r.worlds[id];
        commit();
      });
      const del = el('button', 'is-x', '×');
      del.type = 'button';
      del.title = '从这条任务里移除';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        delete r.worlds[id];
        commit();
      });
      w.append(tg, del);
      box.append(w);
    }
    const avail = worlds
      .filter((w) => !(w.id in r.worlds))
      .map((w) => ({ v: w.id, label: `${w.label}${w.active ? '（在用）' : ''}` }));
    if (avail.length) {
      const add = makeSelect('', [{ v: '', label: '+ 添加插件' }, ...avail], (v) => {
        if (!v) return;
        r.worlds[v] = true;
        commit();
      });
      add.classList.add('ms-add');
      add.style.width = '150px';
      box.append(add);
    }
    if (!Object.keys(r.worlds).length) box.append(el('span', 'ms-hint', '还没选插件'));
    return box;
  }

  function buildEditor(r: RuleRow): HTMLElement {
    const ed = el('div', 'ms-ed');
    const commit = (): void => {
      markDirty();
      renderList();
    };

    // 第一行：时间 / 启用 / 开机执行 / 策略 / 删除
    const top = el('div', 'ms-ed-top');
    const timeLab = el('label', 'ms-field');
    const time = el('input', 'ms-input') as HTMLInputElement;
    time.type = 'time';
    time.value = r.at;
    time.style.width = '96px';
    time.addEventListener('change', () => {
      r.at = time.value;
      // 清空时间 = 只在开机执行；自动打开开机执行，避免保存时被判成缺时间
      if (!r.at) r.onStart = true;
      markDirty();
      renderList();
    });
    timeLab.append(document.createTextNode('时间'), time, el('span', 'ms-hint', '留空=仅开机'));

    top.append(
      timeLab,
      makeSwitch('启用', r.enabled, (v) => { r.enabled = v; markDirty(); renderList(); }, '不启用 = 保留任务但不执行'),
      makeSwitch('开机执行', r.onStart, (v) => { r.onStart = v; markDirty(); renderList(); }, 'Coo 启动时执行这条'),
    );
    if (r.onStart) {
      top.append(makeSeg(r.onStartPolicy, [
        { v: 'always', label: '每次启动' },
        { v: 'daily', label: '每天一次' },
      ], (v) => {
        r.onStartPolicy = v === 'daily' ? 'daily' : 'always';
        markDirty();
        renderList();
      }));
    }

    const del = el('button', 'ms-del', '删除');
    del.type = 'button';
    del.title = '删除这条任务';
    del.addEventListener('click', (e) => {
      e.stopPropagation();
      const i = rows.indexOf(r);
      if (i >= 0) rows.splice(i, 1);
      markDirty();
      renderList();
    });
    top.append(del);
    ed.append(top);

    // 只显示已经启用的动作；其余收进「+ 添加动作」
    let count = 0;
    if (r.provider) {
      count += 1;
      const sel = makeSelect(
        r.provider,
        [{ v: '', label: '选一个供应商' }, ...providers.map((p) => ({ v: p, label: p }))],
        (v) => {
          r.provider = v;
          commit();
        },
      );
      ed.append(actionBlock('切换模型', () => { r.provider = ''; commit(); }, sel));
    }
    if (r.window) {
      count += 1;
      const box = el('div', 'ms-ctl');
      const win = el('input', 'ms-input') as HTMLInputElement;
      win.type = 'number';
      win.min = '0';
      win.step = '1000';
      win.style.width = '110px';
      win.value = String(r.window);
      win.addEventListener('change', () => { r.window = Number(win.value) || 0; markDirty(); });
      box.append(win, el('span', 'ms-hint', `作用于 ${r.provider || 'provider'}`));
      ed.append(actionBlock('上下文窗口', () => { r.window = 0; commit(); }, box));
    }
    if (r.mode) {
      count += 1;
      const seg = makeSeg(r.mode, [
        { v: 'hybrid', label: '只 @ 才醒' },
        { v: 'passive', label: '每条都醒' },
        { v: 'active', label: '全进未读' },
      ], (v) => { r.mode = v; commit(); });
      ed.append(actionBlock('群消息接收', () => { r.mode = ''; commit(); }, seg));
    }
    if (r.upgradeOn) {
      count += 1;
      const box = el('div', 'ms-ctl');
      const adds = el('div', 'ms-acts');
      adds.append(
        makeSwitch('升级后重启 Coo', r.upgradeRestart, (v) => { r.upgradeRestart = v; markDirty(); renderList(); }, '所有插件装完后统一重启一次，让新版本立即生效'),
        makeSwitch('升级后通知 COO', r.upgradeNotify, (v) => { r.upgradeNotify = v; markDirty(); renderList(); }, '让 Coo 用气泡告诉主人升了哪些插件'),
      );
      if (r.upgradeNotify) {
        const noteRow = el('div', 'ms-ctl');
        noteRow.append(
          el('span', 'ms-hint', '通知内容'),
          makeSeg(r.upgradeNotifyMode, [
            { v: 'detailed', label: '详细' },
            { v: 'simple', label: '简洁' },
          ], (v) => {
            r.upgradeNotifyMode = v === 'simple' ? 'simple' : 'detailed';
            markDirty();
            renderList();
          }),
        );
        adds.append(noteRow);
      }
      adds.append(
        makeSwitch('本地补丁脚本', r.upgradePatch, (v) => { r.upgradePatch = v; markDirty(); renderList(); }, '需把脚本放在 worlds/model-schedule/patches；没有脚本会自动跳过'),
      );
      box.append(adds, el('div', 'ms-hint', '只处理 npm 来源；file:/link: 本地插件由宿主自动跳过。'));
      ed.append(actionBlock('自动升级', () => { r.upgradeOn = false; r.upgradeRestart = false; commit(); }, box));
    }
    if (r.worldsOn) {
      count += 1;
      ed.append(actionBlock('插件启停', () => {
        r.worldsOn = false;
        r.worlds = {};
        commit();
      }, worldPicker(r, commit)));
    }
    if (!count) ed.append(el('div', 'ms-hint', '还没有动作。点下面「添加动作」选一个。'));

    const avail: Array<{ v: string; label: string }> = [];
    if (!r.provider) avail.push({ v: 'provider', label: '切换模型' });
    if (!r.window) avail.push({ v: 'window', label: '上下文窗口' });
    if (!r.mode) avail.push({ v: 'mode', label: '群消息接收' });
    if (!r.upgradeOn) avail.push({ v: 'upgrade', label: '自动升级' });
    if (!r.worldsOn) avail.push({ v: 'worlds', label: '插件启停' });
    if (avail.length) {
      const add = makeSelect('', [{ v: '', label: '+ 添加动作' }, ...avail], (v) => {
        if (!v) return;
        if (v === 'provider') r.provider = active || providers[0] || '';
        if (v === 'window') r.window = 131072;
        if (v === 'mode') r.mode = 'hybrid';
        if (v === 'upgrade') { r.upgradeOn = true; r.upgradeRestart = true; r.upgradeNotify = true; r.upgradeNotifyMode = 'detailed'; r.upgradePatch = false; }
        if (v === 'worlds') r.worldsOn = true;
        commit();
      });
      add.style.width = '160px';
      const box = el('div', 'ms-ed-add');
      box.append(add);
      ed.append(box);
    }

    // 面板不编辑、只展示的应用动作
    const ex = (r.extra || {}) as any;
    const extras: string[] = [];
    for (const p of (ex.launch || []) as string[]) extras.push(`启动 ${baseName(p)}`);
    for (const p of (ex.kill || []) as string[]) extras.push(`关闭 ${baseName(p)}`);
    if (extras.length) {
      const line = el('div', 'ms-extra');
      line.append(el('span', '', '应用：'), el('span', '', extras.join(' · ')), el('span', 'ms-hint', '（在配置 JSON 里改）'));
      ed.append(line);
    }
    return ed;
  }

  function buildTask(r: RuleRow): HTMLElement {
    const card = el('div', 'ms-task');
    card.dataset.open = r.open ? '1' : '0';
    card.dataset.off = r.enabled ? '0' : '1';

    const head = el('div', 'ms-head');
    head.append(el('span', 'ms-dot'), el('span', 'ms-time', r.at || (r.onStart ? '仅开机' : '--:--')));
    const chips = el('div', 'ms-chips');
    const list = actionChips(r);
    if (r.onStart) {
      list.unshift(chip(`开机·${r.onStartPolicy === 'daily' ? '每天' : '每次'}`, 'is-boot',
        r.onStartPolicy === 'daily' ? 'Coo 启动时执行，每个自然日只跑一次' : 'Coo 每次启动都执行'));
    }
    if (!list.length) list.push(chip('未配置动作', 'is-warn', '这条任务到点什么也不做'));
    chips.append(...list);
    head.append(chips);

    const edit = el('button', 'ms-edit', r.open ? '收起' : '编辑');
    edit.type = 'button';
    head.append(edit);

    head.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('button')) return;
      r.open = !r.open;
      renderList();
    });
    edit.addEventListener('click', (e) => {
      e.stopPropagation();
      r.open = !r.open;
      renderList();
    });

    card.append(head);
    if (r.open) card.append(buildEditor(r));
    return card;
  }

  function renderList(): void {
    closePop();
    listBox.textContent = '';
    const activeRows = rows.filter((r) => r.enabled);
    const offRows = rows.filter((r) => !r.enabled);

    if (!rows.length) {
      listBox.append(el('div', 'ms-hint', '还没有任务。点「新建任务」加一条。'));
      return;
    }
    if (!activeRows.length) {
      listBox.append(el('div', 'ms-hint', '所有任务都停用了，到点不会执行任何操作。'));
    }
    for (const r of activeRows) listBox.append(buildTask(r));

    if (offRows.length) {
      const box = el('details', 'ms-offbox');
      box.append(el('summary', '', `已停用 ${offRows.length} 条`));
      for (const r of offRows) box.append(buildTask(r));
      listBox.append(box);
    }
    fixScheme(listBox);
  }

  function renderTable(items: Overview['items']): void {
    const list = items || [];
    logSum.textContent = list.length ? `执行记录（最近 ${list.length} 条）` : '执行记录';
    table.clear(list.length ? `共 ${list.length} 条` : '还没有执行记录');
    for (const it of list) table.addRow([shortTime(it.ts), it.rule || '—', it.result || '—']);
  }

  function markDirty(): void {
    saveHint.textContent = '有改动，自动保存中…';
    saveHint.style.opacity = '.8';
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => { void save(true); }, 800);
  }

  // 顶部按钮
  tools.append(
    ui.button('新建任务', {
      size: 'sm',
      onClick: () => {
        rows.push({
          at: '12:00',
          provider: active || providers[0] || '',
          window: 0,
          mode: '',
          enabled: true,
          onStart: false,
          onStartPolicy: 'always',
          worlds: {},
          worldsOn: false,
          upgradeOn: false,
          upgradeRestart: false,
          upgradeNotify: true,
          upgradeNotifyMode: 'detailed',
          upgradePatch: false,
          extra: {},
          open: true,
        });
        markDirty();
        renderList();
      },
    }),
    ui.button('保存', { size: 'sm', onClick: () => void save(false) }),
    ui.button('刷新', { size: 'sm', onClick: () => void load(false) }),
    ui.button('立即对齐', { size: 'sm', onClick: () => void runNow() }),
    saveHint,
  );

  async function load(preserveOpen = false, quiet = false): Promise<void> {
    try {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
      const openAts = new Set(rows.filter((r) => r.open).map((r) => r.at));
      const d = (await run('overview')) as Overview;
      rows = (d?.rules ?? []).map((r: any, i: number) => ({
        key: Number.isInteger(r.key) ? r.key : i,
        at: r.at,
        provider: r.provider || '',
        window: Number(r.window) || 0,
        mode: r.mode || '',
        enabled: r.enabled !== false,
        onStart: r.onStart === true,
        onStartPolicy: r.onStartPolicy === 'daily' ? 'daily' : 'always',
        worlds: (r.worlds && typeof r.worlds === 'object') ? { ...r.worlds } : {},
        worldsOn: Boolean(r.worlds && Object.keys(r.worlds).length),
        upgradeOn: Boolean((r.extra || {}).upgradeExtensions),
        upgradeRestart: Boolean((r.extra || {}).upgradeRestart),
        upgradeNotify: (r.extra || {}).upgradeNotify !== false,
        upgradeNotifyMode: (r.extra || {}).upgradeNotifyMode === 'simple' ? 'simple' : 'detailed',
        upgradePatch: (r.extra || {}).upgradePatch === true,
        extra: r.extra || {},
        open: preserveOpen ? openAts.has(r.at) : false,
      }));
      providers = d?.providers ?? [];
      worlds = (d?.worlds ?? []) as WorldMeta[];
      active = d?.active ?? '';
      renderHero(d);
      renderList();
      renderTable(d?.items ?? []);
      saveHint.textContent = '已保存';
      saveHint.style.opacity = '.5';
      if (!quiet && d?.lastResult) msg.info(`上次结果：${d.lastResult}`);
    } catch {
      /* run() 已经报过错 */
    }
  }

  async function save(silent = false): Promise<void> {
    if (saving) { pendingSave = true; return; }
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    for (const r of rows) {
      if (!r.at && !r.onStart) {
        msg.error('时间留空时，请打开「开机执行」；否则这条任务不会执行');
        saveHint.textContent = '未保存：仅开机任务缺开机执行';
        return;
      }
      if (r.at && !/^\d{2}:\d{2}$/.test(r.at)) {
        msg.error(`时间格式不对：${r.at}（要 HH:MM；只开机执行可留空）`);
        saveHint.textContent = '未保存：时间格式不对';
        return;
      }
    }
    saving = true;
    try {
      const payload = rows.map((r) => ({
        key: r.key,
        at: r.at,
        provider: r.provider,
        window: r.window,
        mode: r.mode,
        enabled: r.enabled !== false,
        onStart: r.onStart === true,
        onStartPolicy: r.onStartPolicy === 'daily' ? 'daily' : 'always',
        worlds: r.worldsOn ? (r.worlds || {}) : {},
        extra: (() => {
          const base = { ...(r.extra || {}) } as any;
          delete base.upgradeExtensions;
          delete base.upgradeRestart;
          delete base.upgradeNotify;
          delete base.upgradePatch;
          delete base.upgradeSkip;
          if (!r.upgradeOn) return base;
          return {
            ...base,
            upgradeExtensions: true,
            ...(r.upgradeRestart ? { upgradeRestart: true } : {}),
            ...(r.upgradeNotify === false ? { upgradeNotify: false } : {}),
            ...(r.upgradeNotifyMode === 'simple' ? { upgradeNotifyMode: 'simple' } : {}),
            ...(r.upgradePatch ? { upgradePatch: true } : {}),
          };
        })(),
      }));
      const d = (await run('saveRules', [payload])) as { ok: boolean; message: string };
      if (!d?.ok) {
        msg.error(d?.message || '保存失败');
        saveHint.textContent = '保存失败';
        return;
      }
      await load(true, true);
      msg.info(silent ? '已自动保存' : d.message);
      saveHint.textContent = '已保存';
      saveHint.style.opacity = '.5';
    } finally {
      saving = false;
      if (pendingSave) {
        pendingSave = false;
        void save(true);
      }
    }
  }

  async function runNow(): Promise<void> {
    const d = (await run('runNow')) as { ok: boolean; message: string };
    if (d?.ok) msg.info(d.message);
    else msg.error(d?.message || '执行失败');
    await load(true, true);
  }

  void load(false);

  fixScheme(wrap);
  setTimeout(() => fixScheme(wrap), 50);
  setTimeout(() => fixScheme(wrap), 400);
  if (schemeTimer !== null) clearInterval(schemeTimer);
  schemeTimer = window.setInterval(() => { fixScheme(wrap); fitHeight(); }, 5000);
}

const bundle: WebUiClientBundle = {
  panels: {
    rules: { mount: mountRules },
  },
};

export default bundle;
