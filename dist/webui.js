// src/webui/client.ts
var CSS = `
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
.ms-offbox summary::before,.ms-log summary::before{content:"\u25B8";display:inline-block;margin-right:6px;opacity:.45;transition:transform .15s;}
.ms-offbox[open] summary::before,.ms-log[open] summary::before{transform:rotate(90deg);}
.ms-log[open] summary{margin-bottom:8px;}
.ms-hint{font-size:11.5px;opacity:.5;}
`;
function ensureStyle(root) {
  if (root.querySelector("#ms-style")) return;
  const s = document.createElement("style");
  s.id = "ms-style";
  s.textContent = CSS;
  root.append(s);
}
function el(tag, cls = "", text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== void 0) n.textContent = text;
  return n;
}
function shortTime(ts) {
  if (!ts) return "\u2014";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts.slice(0, 16);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function inText(min) {
  if (!Number.isFinite(min) || min <= 0) return "\u4E0D\u5230 1 \u5206\u949F";
  if (min < 60) return `${min} \u5206\u949F\u540E`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} \u5C0F\u65F6 ${m} \u5206\u540E` : `${h} \u5C0F\u65F6\u540E`;
}
function baseName(p) {
  const s = String(p);
  if (s.toLowerCase().startsWith("appsfolder:")) {
    const id = s.slice("appsfolder:".length);
    return id.split(".").filter(Boolean).pop() || id;
  }
  return s.split(/[\\/]/).filter(Boolean).pop() || s;
}
function schemeOf() {
  const root = document.documentElement;
  const marks = [root.dataset.theme, root.dataset.colorMode, root.className, document.body?.className].filter(Boolean).join(" ").toLowerCase();
  if (marks.includes("dark")) return "dark";
  if (marks.includes("light")) return "light";
  const bg = getComputedStyle(document.body).backgroundColor || "";
  const mb = bg.match(/[\d.]+/g);
  if (mb && mb.length >= 3) {
    const [r, g, b] = mb.map(Number);
    const a = mb.length >= 4 ? Number(mb[3]) : 1;
    if (a > 0.1) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum > 8) return lum > 140 ? "light" : "dark";
    }
  }
  const fg = getComputedStyle(document.body).color || "";
  const mf = fg.match(/\d+/g);
  if (mf && mf.length >= 3) {
    const lum = 0.2126 * Number(mf[0]) + 0.7152 * Number(mf[1]) + 0.0722 * Number(mf[2]);
    if (lum > 140) return "dark";
    if (lum < 60) return "light";
  }
  return "dark";
}
function fixScheme(root) {
  const dark = schemeOf() === "dark";
  for (const n of root.querySelectorAll("input,button")) n.style.colorScheme = dark ? "dark" : "light";
}
var schemeTimer = null;
var popEl = null;
var popAnchor = null;
var popBound = false;
function closePop() {
  if (popEl) popEl.style.display = "none";
  popAnchor = null;
}
function ensurePop() {
  if (popEl) return popEl;
  popEl = document.createElement("div");
  popEl.className = "ms-pop";
  popEl.style.cssText = "position:fixed;z-index:10000;display:none;max-height:240px;overflow:auto;overscroll-behavior:contain;padding:4px 0;border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.4);";
  document.body.append(popEl);
  if (!popBound) {
    popBound = true;
    document.addEventListener("click", (e) => {
      const t = e.target;
      if (popEl && t instanceof Node && popEl.contains(t)) return;
      closePop();
    });
    window.addEventListener("scroll", (e) => {
      const t = e.target;
      if (popEl && t instanceof Node && popEl.contains(t)) return;
      closePop();
    }, true);
    window.addEventListener("resize", closePop);
    popEl.addEventListener("wheel", (e) => {
      const dy = e.deltaY;
      if (!dy) return;
      popEl.scrollTop += dy;
      e.preventDefault();
      e.stopPropagation();
    }, { passive: false });
  }
  return popEl;
}
function openPop(anchor, options, onPick) {
  const pop = ensurePop();
  if (popAnchor === anchor && pop.style.display === "block") {
    closePop();
    return;
  }
  closePop();
  const dark = schemeOf() === "dark";
  const fg = dark ? "#eceae6" : "#20242c";
  const hover = dark ? "rgba(122,162,247,.18)" : "rgba(70,120,220,.12)";
  pop.style.background = dark ? "#1b1d21" : "#ffffff";
  pop.style.color = fg;
  pop.style.border = "1px solid rgba(150,150,150,.35)";
  pop.textContent = "";
  for (const o of options) {
    const item = el("div", "", o.label);
    item.style.cssText = `padding:6px 10px;font-size:13px;cursor:pointer;color:${fg};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
    item.addEventListener("mouseenter", () => {
      item.style.background = hover;
    });
    item.addEventListener("mouseleave", () => {
      item.style.background = "transparent";
    });
    item.addEventListener("click", (e) => {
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
  pop.style.display = "block";
  popAnchor = anchor;
}
function makeSelect(value, options, onChange) {
  const wrap = el("div");
  wrap.style.cssText = "min-width:0;width:100%;";
  const btn = el("button", "ms-input");
  btn.type = "button";
  btn.style.cssText = "width:100%;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;";
  const label = el("span");
  label.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
  const arrow = el("span", "", "\u25BE");
  arrow.style.cssText = "opacity:.45;font-size:9px;flex:none;";
  btn.append(label, arrow);
  const setLabel = (v) => {
    const hit = options.find((o) => o.v === v);
    label.textContent = hit ? hit.label : "\u2014";
    label.style.opacity = hit && hit.v ? "1" : ".55";
  };
  setLabel(value);
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    openPop(btn, options, (v) => {
      setLabel(v);
      onChange(v);
    });
  });
  wrap.append(btn);
  return wrap;
}
function makeSeg(value, options, onChange) {
  const wrap = el("div", "ms-seg");
  for (const o of options) {
    const b = el("button", o.v === value ? "is-on" : "", o.label);
    b.type = "button";
    b.title = o.v;
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      onChange(o.v);
    });
    wrap.append(b);
  }
  return wrap;
}
function makeSwitch(label, checked, onChange, title = "") {
  const lab = el("label", "ms-switch");
  if (title) lab.title = title;
  const inp = el("input");
  inp.type = "checkbox";
  inp.checked = checked;
  inp.addEventListener("change", () => onChange(inp.checked));
  lab.append(inp, el("i"), el("span", "", label));
  return lab;
}
function mountRules(ctx) {
  const ui = ctx.ui;
  ensureStyle(ctx.root);
  const wrap = el("div", "ms-wrap");
  const rootEl = ctx.root;
  rootEl.style.minHeight = "0";
  rootEl.style.overflow = "hidden";
  const hostSlot = rootEl.closest(".panelslot");
  if (hostSlot) {
    hostSlot.style.overflow = "hidden";
    hostSlot.style.scrollbarGutter = "auto";
  }
  wrap.style.height = "100%";
  wrap.style.maxHeight = "100%";
  wrap.style.overflowY = "auto";
  wrap.style.overflowX = "hidden";
  wrap.style.overscrollBehavior = "contain";
  wrap.style.scrollbarGutter = "auto";
  wrap.style.paddingRight = "0";
  const fitHeight = () => {
    const rect = rootEl.getBoundingClientRect();
    const viewport = Math.max(260, window.innerHeight - Math.max(0, rect.top) - 18);
    const rootH = rootEl.clientHeight > 120 ? rootEl.clientHeight : viewport;
    wrap.style.height = `${Math.min(viewport, rootH)}px`;
    wrap.style.maxHeight = "none";
  };
  fitHeight();
  setTimeout(fitHeight, 60);
  setTimeout(fitHeight, 500);
  wrap.tabIndex = 0;
  wrap.style.outline = "none";
  wrap.addEventListener("wheel", (e) => {
    const dy = e.deltaY;
    if (!dy) return;
    wrap.scrollTop += dy;
    e.preventDefault();
    e.stopPropagation();
  }, { passive: false });
  ctx.root.append(wrap);
  const hero = el("div", "ms-hero");
  const listBox = el("div", "ms-list");
  const msg = ui.msgline();
  const tools = el("div", "ms-tools");
  const bannerBox = el("div", "ms-list");
  const saveHint = el("span", "ms-dirty", "\u5DF2\u4FDD\u5B58");
  const logBox = el("details", "ms-log");
  const logSum = el("summary", "", "\u6267\u884C\u8BB0\u5F55");
  const table = ui.table({ head: ["\u65F6\u95F4", "\u4EFB\u52A1", "\u7ED3\u679C"], maxHeight: 240 });
  logBox.append(logSum, table.el);
  wrap.append(hero, bannerBox, tools, msg, listBox, logBox);
  let rows = [];
  let providers = [];
  let worlds = [];
  let active = "";
  let saveTimer = null;
  let saving = false;
  let pendingSave = false;
  const worldLabel = (id) => worlds.find((w) => w.id === id)?.label || id;
  const run = async (method, args) => {
    try {
      return await ctx.invoke(method, args);
    } catch (e) {
      msg.error(`\u8C03\u7528\u5931\u8D25\uFF1A${String(e?.message || e).slice(0, 120)}`);
      throw e;
    }
  };
  function chip(text, kind = "", title = "") {
    const s = el("span", `ms-chip${kind ? ` ${kind}` : ""}`);
    s.textContent = text;
    if (title) s.title = title;
    return s;
  }
  function actionChips(r) {
    const out = [];
    if (r.provider) out.push(chip(`\u5207 ${r.provider}`, "is-accent", "\u5230\u70B9\u5207\u6362\u6A21\u578B\u4F9B\u5E94\u5546"));
    if (r.window) out.push(chip(`\u7A97\u53E3 ${r.window}`, "", "\u4E0A\u4E0B\u6587\u7A97\u53E3\uFF08\u8D8A\u5927\u8BB0\u5F97\u8D8A\u591A\uFF0C\u4E5F\u8D8A\u8D39 token\uFF09"));
    if (r.mode) out.push(chip(`\u7FA4\u6D88\u606F ${r.mode}`, "", "QQ \u7FA4\u6D88\u606F\u63A5\u6536\u6A21\u5F0F"));
    if (r.worldsOn) {
      for (const [id, on] of Object.entries(r.worlds)) {
        out.push(chip(`${on ? "\u5F00" : "\u5173"} ${worldLabel(id)}`, on ? "" : "", `\u63D2\u4EF6 ${id}`));
      }
    }
    const ex = r.extra || {};
    if (ex.upgradeExtensions) {
      const flags = [ex.upgradeRestart ? "\u91CD\u542F" : "", ex.upgradeNotify === false ? "" : "\u901A\u77E5", ex.upgradePatch === false ? "" : "\u8865\u4E01"].filter(Boolean).join("/");
      out.push(chip(`\u81EA\u52A8\u5347\u7EA7${flags ? ` ${flags}` : ""}`, "is-accent", "\u68C0\u67E5\u5E76\u5B89\u88C5\u53EF\u5347\u7EA7\u7684 npm \u63D2\u4EF6"));
    }
    for (const p of ex.launch || []) out.push(chip(`\u542F\u52A8 ${baseName(p)}`, "", p));
    for (const p of ex.kill || []) out.push(chip(`\u5173\u95ED ${baseName(p)}`, "", p));
    return out;
  }
  function renderHero(d) {
    hero.textContent = "";
    const stat = (k, v, sub) => {
      const box = el("div", "ms-stat");
      box.append(el("div", "ms-k", k), el("div", "ms-v", v), el("div", "ms-sub", sub));
      return box;
    };
    hero.append(
      stat("\u5F53\u524D\u6A21\u578B", d.active || "\u672A\u8BFB\u53D6", d.enabled ? d.running ? "\u7BA1\u5BB6\u8FD0\u884C\u4E2D" : "\u5DF2\u542F\u7528\u4F46\u672A\u8FD0\u884C" : "\u7BA1\u5BB6\u5DF2\u5173\u95ED"),
      stat("\u4E0B\u4E00\u6B21", d.next || "\u2014", d.next ? inText(d.nextInMin) : "\u6CA1\u6709\u542F\u7528\u7684\u4EFB\u52A1"),
      stat("\u4E0A\u6B21\u6267\u884C", d.lastRunAt ? shortTime(d.lastRunAt) : "\u2014", d.lastResult ? d.lastResult.slice(0, 46) : "\u8FD8\u6CA1\u6709\u6267\u884C\u8FC7")
    );
    bannerBox.textContent = "";
    if (!d.enabled) {
      const b = el("div", "ms-banner is-warn");
      b.append(el("span", "", "\u23F8"), el("span", "", "\u5B9A\u65F6\u7BA1\u5BB6\u5DF2\u5173\u95ED\u3002\u5230\u300C\u8BBE\u7F6E\u300D\u52FE\u9009\u300C\u542F\u7528\u5B9A\u65F6\u7BA1\u5BB6\u300D\u540E\u624D\u4F1A\u6267\u884C\u4EFB\u52A1\u3002"));
      bannerBox.append(b);
    }
    if (d.issues && d.issues.length) {
      const b = el("div", "ms-banner is-warn");
      b.append(el("span", "", "\u26A0"), el("span", "", `\u6709 ${d.issues.length} \u6761\u4EFB\u52A1\u5199\u5F97\u4E0D\u5B8C\u6574\uFF1A${d.issues.slice(0, 3).join("\uFF1B")}${d.issues.length > 3 ? " \u2026" : ""}`));
      bannerBox.append(b);
    }
  }
  function actionBlock(label, onRemove, control) {
    const box = el("div", "ms-action");
    const head = el("div", "ms-action-head");
    head.append(el("span", "", label));
    const x = el("button", "ms-x", "\xD7");
    x.type = "button";
    x.title = "\u79FB\u9664\u8FD9\u4E2A\u52A8\u4F5C";
    x.addEventListener("click", (e) => {
      e.stopPropagation();
      onRemove();
    });
    head.append(x);
    const body = el("div", "ms-action-body");
    body.append(control);
    box.append(head, body);
    return box;
  }
  function worldPicker(r, commit) {
    const box = el("div", "ms-ctl");
    for (const [id, on] of Object.entries(r.worlds)) {
      const w = el("span", "ms-wchip");
      w.append(el("span", "", worldLabel(id)));
      const tg = el("button", on ? "is-on" : "", on ? "\u5F00" : "\u5173");
      tg.type = "button";
      tg.title = "\u70B9\u4E00\u4E0B\u5207\u5230\u76F8\u53CD\u72B6\u6001";
      tg.addEventListener("click", (e) => {
        e.stopPropagation();
        r.worlds[id] = !r.worlds[id];
        commit();
      });
      const del = el("button", "is-x", "\xD7");
      del.type = "button";
      del.title = "\u4ECE\u8FD9\u6761\u4EFB\u52A1\u91CC\u79FB\u9664";
      del.addEventListener("click", (e) => {
        e.stopPropagation();
        delete r.worlds[id];
        commit();
      });
      w.append(tg, del);
      box.append(w);
    }
    const avail = worlds.filter((w) => !(w.id in r.worlds)).map((w) => ({ v: w.id, label: `${w.label}${w.active ? "\uFF08\u5728\u7528\uFF09" : ""}` }));
    if (avail.length) {
      const add = makeSelect("", [{ v: "", label: "+ \u6DFB\u52A0\u63D2\u4EF6" }, ...avail], (v) => {
        if (!v) return;
        r.worlds[v] = true;
        commit();
      });
      add.classList.add("ms-add");
      add.style.width = "150px";
      box.append(add);
    }
    if (!Object.keys(r.worlds).length) box.append(el("span", "ms-hint", "\u8FD8\u6CA1\u9009\u63D2\u4EF6"));
    return box;
  }
  function buildEditor(r) {
    const ed = el("div", "ms-ed");
    const commit = () => {
      markDirty();
      renderList();
    };
    const top = el("div", "ms-ed-top");
    const timeLab = el("label", "ms-field");
    const time = el("input", "ms-input");
    time.type = "time";
    time.value = r.at;
    time.style.width = "96px";
    time.addEventListener("change", () => {
      r.at = time.value;
      if (!r.at) r.onStart = true;
      markDirty();
      renderList();
    });
    timeLab.append(document.createTextNode("\u65F6\u95F4"), time, el("span", "ms-hint", "\u7559\u7A7A=\u4EC5\u5F00\u673A"));
    top.append(
      timeLab,
      makeSwitch("\u542F\u7528", r.enabled, (v) => {
        r.enabled = v;
        markDirty();
        renderList();
      }, "\u4E0D\u542F\u7528 = \u4FDD\u7559\u4EFB\u52A1\u4F46\u4E0D\u6267\u884C"),
      makeSwitch("\u5F00\u673A\u6267\u884C", r.onStart, (v) => {
        r.onStart = v;
        markDirty();
        renderList();
      }, "Coo \u542F\u52A8\u65F6\u6267\u884C\u8FD9\u6761")
    );
    if (r.onStart) {
      top.append(makeSeg(r.onStartPolicy, [
        { v: "always", label: "\u6BCF\u6B21\u542F\u52A8" },
        { v: "daily", label: "\u6BCF\u5929\u4E00\u6B21" }
      ], (v) => {
        r.onStartPolicy = v === "daily" ? "daily" : "always";
        markDirty();
        renderList();
      }));
    }
    const del = el("button", "ms-del", "\u5220\u9664");
    del.type = "button";
    del.title = "\u5220\u9664\u8FD9\u6761\u4EFB\u52A1";
    del.addEventListener("click", (e) => {
      e.stopPropagation();
      const i = rows.indexOf(r);
      if (i >= 0) rows.splice(i, 1);
      markDirty();
      renderList();
    });
    top.append(del);
    ed.append(top);
    let count = 0;
    if (r.provider) {
      count += 1;
      const sel = makeSelect(
        r.provider,
        [{ v: "", label: "\u9009\u4E00\u4E2A\u4F9B\u5E94\u5546" }, ...providers.map((p) => ({ v: p, label: p }))],
        (v) => {
          r.provider = v;
          commit();
        }
      );
      ed.append(actionBlock("\u5207\u6362\u6A21\u578B", () => {
        r.provider = "";
        commit();
      }, sel));
    }
    if (r.window) {
      count += 1;
      const box = el("div", "ms-ctl");
      const win = el("input", "ms-input");
      win.type = "number";
      win.min = "0";
      win.step = "1000";
      win.style.width = "110px";
      win.value = String(r.window);
      win.addEventListener("change", () => {
        r.window = Number(win.value) || 0;
        markDirty();
      });
      box.append(win, el("span", "ms-hint", `\u4F5C\u7528\u4E8E ${r.provider || "provider"}`));
      ed.append(actionBlock("\u4E0A\u4E0B\u6587\u7A97\u53E3", () => {
        r.window = 0;
        commit();
      }, box));
    }
    if (r.mode) {
      count += 1;
      const seg = makeSeg(r.mode, [
        { v: "hybrid", label: "\u53EA @ \u624D\u9192" },
        { v: "passive", label: "\u6BCF\u6761\u90FD\u9192" },
        { v: "active", label: "\u5168\u8FDB\u672A\u8BFB" }
      ], (v) => {
        r.mode = v;
        commit();
      });
      ed.append(actionBlock("\u7FA4\u6D88\u606F\u63A5\u6536", () => {
        r.mode = "";
        commit();
      }, seg));
    }
    if (r.upgradeOn) {
      count += 1;
      const box = el("div", "ms-ctl");
      const adds = el("div", "ms-acts");
      adds.append(
        makeSwitch("\u5347\u7EA7\u540E\u91CD\u542F Coo", r.upgradeRestart, (v) => {
          r.upgradeRestart = v;
          markDirty();
          renderList();
        }, "\u6240\u6709\u63D2\u4EF6\u88C5\u5B8C\u540E\u7EDF\u4E00\u91CD\u542F\u4E00\u6B21\uFF0C\u8BA9\u65B0\u7248\u672C\u7ACB\u5373\u751F\u6548"),
        makeSwitch("\u5347\u7EA7\u540E\u901A\u77E5 COO", r.upgradeNotify, (v) => {
          r.upgradeNotify = v;
          markDirty();
          renderList();
        }, "\u8BA9 Coo \u7528\u6C14\u6CE1\u544A\u8BC9\u4E3B\u4EBA\u5347\u4E86\u54EA\u4E9B\u63D2\u4EF6")
      );
      if (r.upgradeNotify) {
        const noteRow = el("div", "ms-ctl");
        noteRow.append(
          el("span", "ms-hint", "\u901A\u77E5\u5185\u5BB9"),
          makeSeg(r.upgradeNotifyMode, [
            { v: "detailed", label: "\u8BE6\u7EC6" },
            { v: "simple", label: "\u7B80\u6D01" }
          ], (v) => {
            r.upgradeNotifyMode = v === "simple" ? "simple" : "detailed";
            markDirty();
            renderList();
          })
        );
        adds.append(noteRow);
      }
      adds.append(
        makeSwitch("\u672C\u5730\u8865\u4E01\u811A\u672C", r.upgradePatch, (v) => {
          r.upgradePatch = v;
          markDirty();
          renderList();
        }, "\u9700\u628A\u811A\u672C\u653E\u5728 worlds/model-schedule/patches\uFF1B\u6CA1\u6709\u811A\u672C\u4F1A\u81EA\u52A8\u8DF3\u8FC7")
      );
      box.append(adds, el("div", "ms-hint", "\u53EA\u5904\u7406 npm \u6765\u6E90\uFF1Bfile:/link: \u672C\u5730\u63D2\u4EF6\u7531\u5BBF\u4E3B\u81EA\u52A8\u8DF3\u8FC7\u3002"));
      ed.append(actionBlock("\u81EA\u52A8\u5347\u7EA7", () => {
        r.upgradeOn = false;
        r.upgradeRestart = false;
        commit();
      }, box));
    }
    if (r.worldsOn) {
      count += 1;
      ed.append(actionBlock("\u63D2\u4EF6\u542F\u505C", () => {
        r.worldsOn = false;
        r.worlds = {};
        commit();
      }, worldPicker(r, commit)));
    }
    if (!count) ed.append(el("div", "ms-hint", "\u8FD8\u6CA1\u6709\u52A8\u4F5C\u3002\u70B9\u4E0B\u9762\u300C\u6DFB\u52A0\u52A8\u4F5C\u300D\u9009\u4E00\u4E2A\u3002"));
    const avail = [];
    if (!r.provider) avail.push({ v: "provider", label: "\u5207\u6362\u6A21\u578B" });
    if (!r.window) avail.push({ v: "window", label: "\u4E0A\u4E0B\u6587\u7A97\u53E3" });
    if (!r.mode) avail.push({ v: "mode", label: "\u7FA4\u6D88\u606F\u63A5\u6536" });
    if (!r.upgradeOn) avail.push({ v: "upgrade", label: "\u81EA\u52A8\u5347\u7EA7" });
    if (!r.worldsOn) avail.push({ v: "worlds", label: "\u63D2\u4EF6\u542F\u505C" });
    if (avail.length) {
      const add = makeSelect("", [{ v: "", label: "+ \u6DFB\u52A0\u52A8\u4F5C" }, ...avail], (v) => {
        if (!v) return;
        if (v === "provider") r.provider = active || providers[0] || "";
        if (v === "window") r.window = 131072;
        if (v === "mode") r.mode = "hybrid";
        if (v === "upgrade") {
          r.upgradeOn = true;
          r.upgradeRestart = true;
          r.upgradeNotify = true;
          r.upgradeNotifyMode = "detailed";
          r.upgradePatch = false;
        }
        if (v === "worlds") r.worldsOn = true;
        commit();
      });
      add.style.width = "160px";
      const box = el("div", "ms-ed-add");
      box.append(add);
      ed.append(box);
    }
    const ex = r.extra || {};
    const extras = [];
    for (const p of ex.launch || []) extras.push(`\u542F\u52A8 ${baseName(p)}`);
    for (const p of ex.kill || []) extras.push(`\u5173\u95ED ${baseName(p)}`);
    if (extras.length) {
      const line = el("div", "ms-extra");
      line.append(el("span", "", "\u5E94\u7528\uFF1A"), el("span", "", extras.join(" \xB7 ")), el("span", "ms-hint", "\uFF08\u5728\u914D\u7F6E JSON \u91CC\u6539\uFF09"));
      ed.append(line);
    }
    return ed;
  }
  function buildTask(r) {
    const card = el("div", "ms-task");
    card.dataset.open = r.open ? "1" : "0";
    card.dataset.off = r.enabled ? "0" : "1";
    const head = el("div", "ms-head");
    head.append(el("span", "ms-dot"), el("span", "ms-time", r.at || (r.onStart ? "\u4EC5\u5F00\u673A" : "--:--")));
    const chips = el("div", "ms-chips");
    const list = actionChips(r);
    if (r.onStart) {
      list.unshift(chip(
        `\u5F00\u673A\xB7${r.onStartPolicy === "daily" ? "\u6BCF\u5929" : "\u6BCF\u6B21"}`,
        "is-boot",
        r.onStartPolicy === "daily" ? "Coo \u542F\u52A8\u65F6\u6267\u884C\uFF0C\u6BCF\u4E2A\u81EA\u7136\u65E5\u53EA\u8DD1\u4E00\u6B21" : "Coo \u6BCF\u6B21\u542F\u52A8\u90FD\u6267\u884C"
      ));
    }
    if (!list.length) list.push(chip("\u672A\u914D\u7F6E\u52A8\u4F5C", "is-warn", "\u8FD9\u6761\u4EFB\u52A1\u5230\u70B9\u4EC0\u4E48\u4E5F\u4E0D\u505A"));
    chips.append(...list);
    head.append(chips);
    const edit = el("button", "ms-edit", r.open ? "\u6536\u8D77" : "\u7F16\u8F91");
    edit.type = "button";
    head.append(edit);
    head.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("button")) return;
      r.open = !r.open;
      renderList();
    });
    edit.addEventListener("click", (e) => {
      e.stopPropagation();
      r.open = !r.open;
      renderList();
    });
    card.append(head);
    if (r.open) card.append(buildEditor(r));
    return card;
  }
  function renderList() {
    closePop();
    listBox.textContent = "";
    const activeRows = rows.filter((r) => r.enabled);
    const offRows = rows.filter((r) => !r.enabled);
    if (!rows.length) {
      listBox.append(el("div", "ms-hint", "\u8FD8\u6CA1\u6709\u4EFB\u52A1\u3002\u70B9\u300C\u65B0\u5EFA\u4EFB\u52A1\u300D\u52A0\u4E00\u6761\u3002"));
      return;
    }
    if (!activeRows.length) {
      listBox.append(el("div", "ms-hint", "\u6240\u6709\u4EFB\u52A1\u90FD\u505C\u7528\u4E86\uFF0C\u5230\u70B9\u4E0D\u4F1A\u6267\u884C\u4EFB\u4F55\u64CD\u4F5C\u3002"));
    }
    for (const r of activeRows) listBox.append(buildTask(r));
    if (offRows.length) {
      const box = el("details", "ms-offbox");
      box.append(el("summary", "", `\u5DF2\u505C\u7528 ${offRows.length} \u6761`));
      for (const r of offRows) box.append(buildTask(r));
      listBox.append(box);
    }
    fixScheme(listBox);
  }
  function renderTable(items) {
    const list = items || [];
    logSum.textContent = list.length ? `\u6267\u884C\u8BB0\u5F55\uFF08\u6700\u8FD1 ${list.length} \u6761\uFF09` : "\u6267\u884C\u8BB0\u5F55";
    table.clear(list.length ? `\u5171 ${list.length} \u6761` : "\u8FD8\u6CA1\u6709\u6267\u884C\u8BB0\u5F55");
    for (const it of list) table.addRow([shortTime(it.ts), it.rule || "\u2014", it.result || "\u2014"]);
  }
  function markDirty() {
    saveHint.textContent = "\u6709\u6539\u52A8\uFF0C\u81EA\u52A8\u4FDD\u5B58\u4E2D\u2026";
    saveHint.style.opacity = ".8";
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      void save(true);
    }, 800);
  }
  tools.append(
    ui.button("\u65B0\u5EFA\u4EFB\u52A1", {
      size: "sm",
      onClick: () => {
        rows.push({
          at: "12:00",
          provider: active || providers[0] || "",
          window: 0,
          mode: "",
          enabled: true,
          onStart: false,
          onStartPolicy: "always",
          worlds: {},
          worldsOn: false,
          upgradeOn: false,
          upgradeRestart: false,
          upgradeNotify: true,
          upgradeNotifyMode: "detailed",
          upgradePatch: false,
          extra: {},
          open: true
        });
        markDirty();
        renderList();
      }
    }),
    ui.button("\u4FDD\u5B58", { size: "sm", onClick: () => void save(false) }),
    ui.button("\u5237\u65B0", { size: "sm", onClick: () => void load(false) }),
    ui.button("\u7ACB\u5373\u5BF9\u9F50", { size: "sm", onClick: () => void runNow() }),
    saveHint
  );
  async function load(preserveOpen = false, quiet = false) {
    try {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const openAts = new Set(rows.filter((r) => r.open).map((r) => r.at));
      const d = await run("overview");
      rows = (d?.rules ?? []).map((r, i) => ({
        key: Number.isInteger(r.key) ? r.key : i,
        at: r.at,
        provider: r.provider || "",
        window: Number(r.window) || 0,
        mode: r.mode || "",
        enabled: r.enabled !== false,
        onStart: r.onStart === true,
        onStartPolicy: r.onStartPolicy === "daily" ? "daily" : "always",
        worlds: r.worlds && typeof r.worlds === "object" ? { ...r.worlds } : {},
        worldsOn: Boolean(r.worlds && Object.keys(r.worlds).length),
        upgradeOn: Boolean((r.extra || {}).upgradeExtensions),
        upgradeRestart: Boolean((r.extra || {}).upgradeRestart),
        upgradeNotify: (r.extra || {}).upgradeNotify !== false,
        upgradeNotifyMode: (r.extra || {}).upgradeNotifyMode === "simple" ? "simple" : "detailed",
        upgradePatch: (r.extra || {}).upgradePatch === true,
        extra: r.extra || {},
        open: preserveOpen ? openAts.has(r.at) : false
      }));
      providers = d?.providers ?? [];
      worlds = d?.worlds ?? [];
      active = d?.active ?? "";
      renderHero(d);
      renderList();
      renderTable(d?.items ?? []);
      saveHint.textContent = "\u5DF2\u4FDD\u5B58";
      saveHint.style.opacity = ".5";
      if (!quiet && d?.lastResult) msg.info(`\u4E0A\u6B21\u7ED3\u679C\uFF1A${d.lastResult}`);
    } catch {
    }
  }
  async function save(silent = false) {
    if (saving) {
      pendingSave = true;
      return;
    }
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    for (const r of rows) {
      if (!r.at && !r.onStart) {
        msg.error("\u65F6\u95F4\u7559\u7A7A\u65F6\uFF0C\u8BF7\u6253\u5F00\u300C\u5F00\u673A\u6267\u884C\u300D\uFF1B\u5426\u5219\u8FD9\u6761\u4EFB\u52A1\u4E0D\u4F1A\u6267\u884C");
        saveHint.textContent = "\u672A\u4FDD\u5B58\uFF1A\u4EC5\u5F00\u673A\u4EFB\u52A1\u7F3A\u5F00\u673A\u6267\u884C";
        return;
      }
      if (r.at && !/^\d{2}:\d{2}$/.test(r.at)) {
        msg.error(`\u65F6\u95F4\u683C\u5F0F\u4E0D\u5BF9\uFF1A${r.at}\uFF08\u8981 HH:MM\uFF1B\u53EA\u5F00\u673A\u6267\u884C\u53EF\u7559\u7A7A\uFF09`);
        saveHint.textContent = "\u672A\u4FDD\u5B58\uFF1A\u65F6\u95F4\u683C\u5F0F\u4E0D\u5BF9";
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
        onStartPolicy: r.onStartPolicy === "daily" ? "daily" : "always",
        worlds: r.worldsOn ? r.worlds || {} : {},
        extra: (() => {
          const base = { ...r.extra || {} };
          delete base.upgradeExtensions;
          delete base.upgradeRestart;
          delete base.upgradeNotify;
          delete base.upgradePatch;
          delete base.upgradeSkip;
          if (!r.upgradeOn) return base;
          return {
            ...base,
            upgradeExtensions: true,
            ...r.upgradeRestart ? { upgradeRestart: true } : {},
            ...r.upgradeNotify === false ? { upgradeNotify: false } : {},
            ...r.upgradeNotifyMode === "simple" ? { upgradeNotifyMode: "simple" } : {},
            ...r.upgradePatch ? { upgradePatch: true } : {}
          };
        })()
      }));
      const d = await run("saveRules", [payload]);
      if (!d?.ok) {
        msg.error(d?.message || "\u4FDD\u5B58\u5931\u8D25");
        saveHint.textContent = "\u4FDD\u5B58\u5931\u8D25";
        return;
      }
      await load(true, true);
      msg.info(silent ? "\u5DF2\u81EA\u52A8\u4FDD\u5B58" : d.message);
      saveHint.textContent = "\u5DF2\u4FDD\u5B58";
      saveHint.style.opacity = ".5";
    } finally {
      saving = false;
      if (pendingSave) {
        pendingSave = false;
        void save(true);
      }
    }
  }
  async function runNow() {
    const d = await run("runNow");
    if (d?.ok) msg.info(d.message);
    else msg.error(d?.message || "\u6267\u884C\u5931\u8D25");
    await load(true, true);
  }
  void load(false);
  fixScheme(wrap);
  setTimeout(() => fixScheme(wrap), 50);
  setTimeout(() => fixScheme(wrap), 400);
  if (schemeTimer !== null) clearInterval(schemeTimer);
  schemeTimer = window.setInterval(() => {
    fixScheme(wrap);
    fitHeight();
  }, 5e3);
}
var bundle = {
  panels: {
    rules: { mount: mountRules }
  }
};
var client_default = bundle;
export {
  client_default as default
};
