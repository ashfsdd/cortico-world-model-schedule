/**
 * 定时管家 · 面板（2026-11-28 重构信息架构）
 *
 * 设计原则（按使用反馈定的）：
 *   1) 默认只显示「已经配了什么」，不显示「不改」「不切换」这类空状态；
 *   2) 编辑收进任务卡内部，点开才出现，避免一屏几十个下拉框；
 *   3) 已停用的任务折叠起来，不占视线；
 *   4) 执行记录默认折叠，最近一次结果放在顶部摘要里。
 *
 * 数据仍然是 rulesJson，字段名一个没改；改的只是呈现方式。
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
  /** 到点开关哪些 World 插件：{ "gpt-sovits": true } */
  worlds: Record<string, boolean>;
  /** 面板里「插件启停」这个动作是否打开（关掉时保留选择，只是不保存） */
  worldsOn: boolean;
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
.ms-empty{font-size:12px;opacity:.45;}
.ms-edit{border:1px solid var(--ms-line);background:transparent;color:inherit;border-radius:8px;
  padding:3px 10px;font-size:12px;cursor:pointer;flex:none;font-family:inherit;}
.ms-edit:hover{border-color:var(--ms-line-strong);}
.ms-ed{border-top:1px dashed var(--ms-line);padding:12px;display:flex;flex-direction:column;gap:11px;}
.ms-ed-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap;}
.ms-field{display:inline-flex;align-items:center;gap:6px;font-size:12px;opacity:.85;}
.ms-input{background:rgba(128,128,128,.12);color:inherit;border:1px solid var(--ms-line);
  border-radius:7px;padding:5px 8px;font-size:13px;font-family:inherit;outline:none;}
.ms-input:focus{border-color:rgba(110,168,254,.55);}
.ms-act{display:grid;grid-template-columns:126px minmax(0,1fr);gap:10px;align-items:center;}
@media(max-width:640px){.ms-act{grid-template-columns:1fr;gap:6px;}}
.ms-act-label{display:inline-flex;align-items:center;gap:7px;cursor:pointer;user-select:none;}
.ms-act[data-on="0"] .ms-ctl{display:none;}
.ms-ctl{min-width:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.ms-check{display:inline-flex;align-items:center;gap:6px;cursor:pointer;user-select:none;}
.ms-check input,.ms-act-label input{accent-color:var(--ms-accent);margin:0;}
.ms-seg{display:inline-flex;border:1px solid var(--ms-line);border-radius:8px;overflow:hidden;}
.ms-seg button{border:0;background:transparent;color:inherit;font-family:inherit;font-size:12px;
  padding:5px 10px;cursor:pointer;opacity:.65;border-right:1px solid var(--ms-line);}
.ms-seg button:last-child{border-right:0;}
.ms-seg button.is-on{background:var(--ms-accent-soft);opacity:1;font-weight:600;}
.ms-add{width:150px;}
.ms-wchip{display:inline-flex;align-items:center;border:1px solid var(--ms-line);border-radius:999px;
  overflow:hidden;font-size:12px;background:var(--ms-chip);}
.ms-wchip span{padding:2px 8px;}
.ms-wchip button{border:0;border-left:1px solid var(--ms-line);background:transparent;color:inherit;
  font-family:inherit;font-size:12px;padding:2px 8px;cursor:pointer;opacity:.85;}
.ms-wchip button.is-on{color:var(--ms-on);font-weight:600;}
.ms-wchip button.is-x{opacity:.45;}
.ms-extra{display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px;opacity:.75;}
.ms-del{margin-left:auto;color:var(--ms-warn);border:1px solid rgba(210,153,34,.35);background:transparent;
  border-radius:8px;padding:4px 10px;font-size:12px;cursor:pointer;font-family:inherit;}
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

/**
 * 自绘下拉：原生 <select> 的弹出列表是系统窗口，深色主题下必然白屏一块，CSS 管不到。
 * 颜色跟着当前主题走，浅色主题不再弹一块黑。
 */
function makeSelect(
  value: string,
  options: Array<{ v: string; label: string }>,
  onChange: (v: string) => void,
): HTMLElement {
  const dark = schemeOf() === 'dark';
  const popBg = dark ? '#1b1d21' : '#ffffff';
  const popFg = dark ? '#eceae6' : '#20242c';
  const hover = dark ? 'rgba(122,162,247,.18)' : 'rgba(70,120,220,.12)';

  const wrap = el('div', 'ms-sel');
  wrap.style.cssText = 'position:relative;min-width:0;';
  const btn = el('button', 'ms-input');
  btn.type = 'button';
  btn.style.cssText = 'width:100%;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;';
  const label = el('span');
  label.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
  const arrow = el('span', '', '▾');
  arrow.style.cssText = 'opacity:.45;font-size:9px;flex:none;';
  btn.append(label, arrow);

  const list = el('div', 'ms-pop');
  list.style.cssText =
    `position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:200;display:none;background:${popBg};` +
    `color:${popFg};border:1px solid rgba(150,150,150,.35);border-radius:8px;` +
    'box-shadow:0 10px 28px rgba(0,0,0,.35);max-height:240px;overflow:auto;padding:4px 0;';

  const setLabel = (v: string): void => {
    const hit = options.find((o) => o.v === v);
    label.textContent = hit ? hit.label : '—';
    label.style.opacity = hit && hit.v ? '1' : '.55';
  };
  setLabel(value);

  for (const o of options) {
    const item = el('div', '', o.label);
    item.style.cssText = `padding:6px 10px;font-size:13px;cursor:pointer;color:${popFg};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
    item.addEventListener('mouseenter', () => { item.style.background = hover; });
    item.addEventListener('mouseleave', () => { item.style.background = 'transparent'; });
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      list.style.display = 'none';
      setLabel(o.v);
      onChange(o.v);
    });
    list.append(item);
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = list.style.display === 'block';
    for (const p of document.querySelectorAll<HTMLElement>('.ms-pop')) p.style.display = 'none';
    list.style.display = open ? 'none' : 'block';
  });

  wrap.append(btn, list);
  return wrap;
}

/** 分段按钮：群消息三态用它，比下拉少一次点击，也不会出现「不改」 */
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

function check(label: string, checked: boolean, onChange: (v: boolean) => void, title = ''): HTMLLabelElement {
  const lab = el('label', 'ms-check');
  if (title) lab.title = title;
  const inp = el('input') as HTMLInputElement;
  inp.type = 'checkbox';
  inp.checked = checked;
  inp.addEventListener('change', () => onChange(inp.checked));
  lab.append(inp, document.createTextNode(label));
  return lab;
}

function mountRules(ctx: WebUiPanelContext): void {
  const ui = ctx.ui;
  ensureStyle(ctx.root as HTMLElement);

  const wrap = el('div', 'ms-wrap');
  ctx.root.append(wrap);

  const hero = el('div', 'ms-hero');
  const listBox = el('div', 'ms-list');
  const msg = ui.msgline() as MsgLine;
  const tools = el('div', 'ms-tools');
  const bannerBox = el('div', 'ms-list');

  // 执行记录默认折叠：平时只看「上次结果」，要排查再展开
  const logBox = el('details', 'ms-log');
  const logSum = el('summary', '', '执行记录');
  const table = ui.table({ head: ['时间', '任务', '结果'], maxHeight: 240 as any });
  logBox.append(logSum, table.el);

  wrap.append(hero, bannerBox, tools, msg, listBox, logBox);

  // 点空白处收起所有自绘下拉（只绑一次）
  const g = window as unknown as { __msPopBound2?: boolean };
  if (!g.__msPopBound2) {
    g.__msPopBound2 = true;
    document.addEventListener('click', () => {
      for (const p of document.querySelectorAll<HTMLElement>('.ms-pop')) p.style.display = 'none';
    });
  }

  let rows: RuleRow[] = [];
  let providers: string[] = [];
  let worlds: WorldMeta[] = [];
  let active = '';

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

  function actionRow(
    label: string,
    on: boolean,
    onToggle: (v: boolean) => void,
    control: HTMLElement,
  ): HTMLElement {
    const row = el('div', 'ms-act');
    row.dataset.on = on ? '1' : '0';
    const lab = el('label', 'ms-act-label');
    const inp = el('input') as HTMLInputElement;
    inp.type = 'checkbox';
    inp.checked = on;
    inp.addEventListener('change', () => onToggle(inp.checked));
    lab.append(inp, document.createTextNode(label));
    const ctl = el('div', 'ms-ctl');
    ctl.append(control);
    row.append(lab, ctl);
    return row;
  }

  function worldPicker(r: RuleRow, rerender: () => void): HTMLElement {
    const box = el('div', 'ms-ctl');
    box.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;';
    for (const [id, on] of Object.entries(r.worlds)) {
      const w = el('span', 'ms-wchip');
      w.append(el('span', '', worldLabel(id)));
      const tg = el('button', on ? 'is-on' : '', on ? '开' : '关');
      tg.type = 'button';
      tg.title = '点一下切到相反状态';
      tg.addEventListener('click', (e) => {
        e.stopPropagation();
        r.worlds[id] = !r.worlds[id];
        rerender();
      });
      const del = el('button', 'is-x', '×');
      del.type = 'button';
      del.title = '从这条任务里移除';
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        delete r.worlds[id];
        rerender();
      });
      w.append(tg, del);
      box.append(w);
    }
    const avail = worlds.filter((w) => !(w.id in r.worlds)).map((w) => ({ v: w.id, label: `${w.label}${w.active ? '（在用）' : ''}` }));
    if (avail.length) {
      const add = makeSelect('', [{ v: '', label: '+ 添加插件' }, ...avail], (v) => {
        if (!v) return;
        r.worlds[v] = true;
        rerender();
      });
      add.classList.add('ms-add');
      box.append(add);
    }
    if (!Object.keys(r.worlds).length) box.append(el('span', 'ms-hint', '还没选插件'));
    return box;
  }

  function buildEditor(r: RuleRow): HTMLElement {
    const ed = el('div', 'ms-ed');
    const rerender = (): void => renderList();

    // 第一行：时间 / 启用 / 开机执行 / 删除
    const top = el('div', 'ms-ed-top');
    const timeLab = el('label', 'ms-field');
    const time = el('input', 'ms-input') as HTMLInputElement;
    time.type = 'time';
    time.value = r.at;
    time.addEventListener('change', () => { r.at = time.value; });
    timeLab.append(document.createTextNode('时间'), time);

    top.append(
      timeLab,
      check('启用', r.enabled, (v) => { r.enabled = v; renderList(); }, '不勾 = 保留任务但不执行'),
      check('开机执行', r.onStart, (v) => { r.onStart = v; }, '不管几点，Coo 一启动就执行这条'),
    );
    const del = el('button', 'ms-del', '删除任务');
    del.type = 'button';
    del.addEventListener('click', () => {
      const i = rows.indexOf(r);
      if (i >= 0) rows.splice(i, 1);
      renderList();
    });
    top.append(del);

    // 动作 1：切模型
    const provSel = makeSelect(
      r.provider || '',
      [{ v: '', label: '选一个供应商' }, ...providers.map((p) => ({ v: p, label: p }))],
      (v) => { r.provider = v; renderList(); },
    );
    const actProv = actionRow('切换模型', Boolean(r.provider), (on) => {
      r.provider = on ? (active || providers[0] || '') : '';
      renderList();
    }, provSel);

    // 动作 2：上下文窗口
    const winBox = el('div', 'ms-ctl');
    const win = el('input', 'ms-input') as HTMLInputElement;
    win.type = 'number';
    win.min = '0';
    win.step = '1000';
    win.style.width = '110px';
    win.value = r.window ? String(r.window) : '131072';
    win.addEventListener('change', () => { r.window = Number(win.value) || 0; });
    winBox.append(win, el('span', 'ms-hint', `作用于 ${r.provider || 'qianfan'}`));
    const actWin = actionRow('上下文窗口', Boolean(r.window), (on) => {
      r.window = on ? (Number(win.value) || 131072) : 0;
      renderList();
    }, winBox);

    // 动作 3：群消息
    const modeSeg = makeSeg(r.mode || 'hybrid', [
      { v: 'hybrid', label: '只 @ 才醒' },
      { v: 'passive', label: '每条都醒' },
      { v: 'active', label: '全进未读' },
    ], (v) => { r.mode = v; renderList(); });
    const actMode = actionRow('群消息接收', Boolean(r.mode), (on) => {
      r.mode = on ? 'hybrid' : '';
      renderList();
    }, modeSeg);

    // 动作 4：插件启停
    const actWorlds = actionRow('插件启停', r.worldsOn, (on) => {
      r.worldsOn = on;
      renderList();
    }, worldPicker(r, rerender));

    ed.append(top, actProv, actWin, actMode, actWorlds);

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
    head.append(el('span', 'ms-dot'), el('span', 'ms-time', r.at || '--:--'));
    const chips = el('div', 'ms-chips');
    const list = actionChips(r);
    if (r.onStart) list.unshift(chip('开机', 'is-boot', 'Coo 启动就执行'));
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

  // 顶部按钮
  tools.append(
    ui.button('新建任务', {
      size: 'sm',
      onClick: () => {
        rows.push({
          at: '12:00', provider: '', window: 0, mode: '', enabled: true, onStart: false,
          worlds: {}, worldsOn: false, extra: {}, open: true,
        });
        renderList();
      },
    }),
    ui.button('保存', { size: 'sm', onClick: () => void save() }),
    ui.button('刷新', { size: 'sm', onClick: () => void load() }),
    ui.button('立即对齐', { size: 'sm', onClick: () => void runNow() }),
  );

  async function load(): Promise<void> {
    try {
      const d = (await run('overview')) as Overview;
      rows = (d?.rules ?? []).map((r: any, i: number) => ({
        key: Number.isInteger(r.key) ? r.key : i,
        at: r.at,
        provider: r.provider || '',
        window: Number(r.window) || 0,
        mode: r.mode || '',
        enabled: r.enabled !== false,
        onStart: r.onStart === true,
        worlds: (r.worlds && typeof r.worlds === 'object') ? { ...r.worlds } : {},
        worldsOn: Boolean(r.worlds && Object.keys(r.worlds).length),
        extra: r.extra || {},
        open: false,
      }));
      providers = d?.providers ?? [];
      worlds = (d?.worlds ?? []) as WorldMeta[];
      active = d?.active ?? '';
      renderHero(d);
      renderList();
      renderTable(d?.items ?? []);
      if (d?.lastResult) msg.info(`上次结果：${d.lastResult}`);
    } catch {
      /* run() 已经报过错 */
    }
  }

  async function save(): Promise<void> {
    if (!rows.length) {
      msg.error('至少留一条任务，否则等于把这个插件关了');
      return;
    }
    for (const r of rows) {
      if (!/^\d{2}:\d{2}$/.test(r.at)) {
        msg.error(`时间格式不对：${r.at}（要 HH:MM）`);
        return;
      }
    }
    // key 一起回传：后端按 key 合并，删掉前面的行也不会把 launch/kill 串到别人身上
    const payload = rows.map((r) => ({
      key: r.key,
      at: r.at,
      provider: r.provider,
      window: r.window,
      mode: r.mode,
      enabled: r.enabled !== false,
      onStart: r.onStart === true,
      worlds: r.worldsOn ? (r.worlds || {}) : {},
      extra: r.extra || {},
    }));
    const d = (await run('saveRules', [payload])) as { ok: boolean; message: string };
    if (d?.ok) msg.info(d.message);
    else msg.error(d?.message || '保存失败');
    await load();
  }

  async function runNow(): Promise<void> {
    const d = (await run('runNow')) as { ok: boolean; message: string };
    if (d?.ok) msg.info(d.message);
    else msg.error(d?.message || '执行失败');
    await load();
  }

  void load();

  fixScheme(wrap);
  setTimeout(() => fixScheme(wrap), 50);
  setTimeout(() => fixScheme(wrap), 400);
  if (schemeTimer !== null) clearInterval(schemeTimer);
  schemeTimer = window.setInterval(() => fixScheme(wrap), 5000);
}

const bundle: WebUiClientBundle = {
  panels: {
    rules: { mount: mountRules },
  },
};

export default bundle;
