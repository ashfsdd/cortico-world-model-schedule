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
function makeSelect(value, options, onChange) {
  const dark = schemeOf() === "dark";
  const popBg = dark ? "#1b1d21" : "#ffffff";
  const popFg = dark ? "#eceae6" : "#20242c";
  const hover = dark ? "rgba(122,162,247,.18)" : "rgba(70,120,220,.12)";
  const wrap = el("div", "ms-sel");
  wrap.style.cssText = "position:relative;min-width:0;";
  const btn = el("button", "ms-input");
  btn.type = "button";
  btn.style.cssText = "width:100%;text-align:left;cursor:pointer;display:flex;align-items:center;gap:6px;";
  const label = el("span");
  label.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
  const arrow = el("span", "", "\u25BE");
  arrow.style.cssText = "opacity:.45;font-size:9px;flex:none;";
  btn.append(label, arrow);
  const list = el("div", "ms-pop");
  list.style.cssText = `position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:200;display:none;background:${popBg};color:${popFg};border:1px solid rgba(150,150,150,.35);border-radius:8px;box-shadow:0 10px 28px rgba(0,0,0,.35);max-height:240px;overflow:auto;padding:4px 0;`;
  const setLabel = (v) => {
    const hit = options.find((o) => o.v === v);
    label.textContent = hit ? hit.label : "\u2014";
    label.style.opacity = hit && hit.v ? "1" : ".55";
  };
  setLabel(value);
  for (const o of options) {
    const item = el("div", "", o.label);
    item.style.cssText = `padding:6px 10px;font-size:13px;cursor:pointer;color:${popFg};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
    item.addEventListener("mouseenter", () => {
      item.style.background = hover;
    });
    item.addEventListener("mouseleave", () => {
      item.style.background = "transparent";
    });
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      list.style.display = "none";
      setLabel(o.v);
      onChange(o.v);
    });
    list.append(item);
  }
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = list.style.display === "block";
    for (const p of document.querySelectorAll(".ms-pop")) p.style.display = "none";
    list.style.display = open ? "none" : "block";
  });
  wrap.append(btn, list);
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
function check(label, checked, onChange, title = "") {
  const lab = el("label", "ms-check");
  if (title) lab.title = title;
  const inp = el("input");
  inp.type = "checkbox";
  inp.checked = checked;
  inp.addEventListener("change", () => onChange(inp.checked));
  lab.append(inp, document.createTextNode(label));
  return lab;
}
function mountRules(ctx) {
  const ui = ctx.ui;
  ensureStyle(ctx.root);
  const wrap = el("div", "ms-wrap");
  ctx.root.append(wrap);
  const hero = el("div", "ms-hero");
  const listBox = el("div", "ms-list");
  const msg = ui.msgline();
  const tools = el("div", "ms-tools");
  const bannerBox = el("div", "ms-list");
  const logBox = el("details", "ms-log");
  const logSum = el("summary", "", "\u6267\u884C\u8BB0\u5F55");
  const table = ui.table({ head: ["\u65F6\u95F4", "\u4EFB\u52A1", "\u7ED3\u679C"], maxHeight: 240 });
  logBox.append(logSum, table.el);
  wrap.append(hero, bannerBox, tools, msg, listBox, logBox);
  const g = window;
  if (!g.__msPopBound2) {
    g.__msPopBound2 = true;
    document.addEventListener("click", () => {
      for (const p of document.querySelectorAll(".ms-pop")) p.style.display = "none";
    });
  }
  let rows = [];
  let providers = [];
  let worlds = [];
  let active = "";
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
  function actionRow(label, on, onToggle, control) {
    const row = el("div", "ms-act");
    row.dataset.on = on ? "1" : "0";
    const lab = el("label", "ms-act-label");
    const inp = el("input");
    inp.type = "checkbox";
    inp.checked = on;
    inp.addEventListener("change", () => onToggle(inp.checked));
    lab.append(inp, document.createTextNode(label));
    const ctl = el("div", "ms-ctl");
    ctl.append(control);
    row.append(lab, ctl);
    return row;
  }
  function worldPicker(r, rerender) {
    const box = el("div", "ms-ctl");
    box.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;align-items:center;";
    for (const [id, on] of Object.entries(r.worlds)) {
      const w = el("span", "ms-wchip");
      w.append(el("span", "", worldLabel(id)));
      const tg = el("button", on ? "is-on" : "", on ? "\u5F00" : "\u5173");
      tg.type = "button";
      tg.title = "\u70B9\u4E00\u4E0B\u5207\u5230\u76F8\u53CD\u72B6\u6001";
      tg.addEventListener("click", (e) => {
        e.stopPropagation();
        r.worlds[id] = !r.worlds[id];
        rerender();
      });
      const del = el("button", "is-x", "\xD7");
      del.type = "button";
      del.title = "\u4ECE\u8FD9\u6761\u4EFB\u52A1\u91CC\u79FB\u9664";
      del.addEventListener("click", (e) => {
        e.stopPropagation();
        delete r.worlds[id];
        rerender();
      });
      w.append(tg, del);
      box.append(w);
    }
    const avail = worlds.filter((w) => !(w.id in r.worlds)).map((w) => ({ v: w.id, label: `${w.label}${w.active ? "\uFF08\u5728\u7528\uFF09" : ""}` }));
    if (avail.length) {
      const add = makeSelect("", [{ v: "", label: "+ \u6DFB\u52A0\u63D2\u4EF6" }, ...avail], (v) => {
        if (!v) return;
        r.worlds[v] = true;
        rerender();
      });
      add.classList.add("ms-add");
      box.append(add);
    }
    if (!Object.keys(r.worlds).length) box.append(el("span", "ms-hint", "\u8FD8\u6CA1\u9009\u63D2\u4EF6"));
    return box;
  }
  function buildEditor(r) {
    const ed = el("div", "ms-ed");
    const rerender = () => renderList();
    const top = el("div", "ms-ed-top");
    const timeLab = el("label", "ms-field");
    const time = el("input", "ms-input");
    time.type = "time";
    time.value = r.at;
    time.addEventListener("change", () => {
      r.at = time.value;
    });
    timeLab.append(document.createTextNode("\u65F6\u95F4"), time);
    top.append(
      timeLab,
      check("\u542F\u7528", r.enabled, (v) => {
        r.enabled = v;
        renderList();
      }, "\u4E0D\u52FE = \u4FDD\u7559\u4EFB\u52A1\u4F46\u4E0D\u6267\u884C"),
      check("\u5F00\u673A\u6267\u884C", r.onStart, (v) => {
        r.onStart = v;
      }, "\u4E0D\u7BA1\u51E0\u70B9\uFF0CCoo \u4E00\u542F\u52A8\u5C31\u6267\u884C\u8FD9\u6761")
    );
    const del = el("button", "ms-del", "\u5220\u9664\u4EFB\u52A1");
    del.type = "button";
    del.addEventListener("click", () => {
      const i = rows.indexOf(r);
      if (i >= 0) rows.splice(i, 1);
      renderList();
    });
    top.append(del);
    const provSel = makeSelect(
      r.provider || "",
      [{ v: "", label: "\u9009\u4E00\u4E2A\u4F9B\u5E94\u5546" }, ...providers.map((p) => ({ v: p, label: p }))],
      (v) => {
        r.provider = v;
        renderList();
      }
    );
    const actProv = actionRow("\u5207\u6362\u6A21\u578B", Boolean(r.provider), (on) => {
      r.provider = on ? active || providers[0] || "" : "";
      renderList();
    }, provSel);
    const winBox = el("div", "ms-ctl");
    const win = el("input", "ms-input");
    win.type = "number";
    win.min = "0";
    win.step = "1000";
    win.style.width = "110px";
    win.value = r.window ? String(r.window) : "131072";
    win.addEventListener("change", () => {
      r.window = Number(win.value) || 0;
    });
    winBox.append(win, el("span", "ms-hint", `\u4F5C\u7528\u4E8E ${r.provider || "qianfan"}`));
    const actWin = actionRow("\u4E0A\u4E0B\u6587\u7A97\u53E3", Boolean(r.window), (on) => {
      r.window = on ? Number(win.value) || 131072 : 0;
      renderList();
    }, winBox);
    const modeSeg = makeSeg(r.mode || "hybrid", [
      { v: "hybrid", label: "\u53EA @ \u624D\u9192" },
      { v: "passive", label: "\u6BCF\u6761\u90FD\u9192" },
      { v: "active", label: "\u5168\u8FDB\u672A\u8BFB" }
    ], (v) => {
      r.mode = v;
      renderList();
    });
    const actMode = actionRow("\u7FA4\u6D88\u606F\u63A5\u6536", Boolean(r.mode), (on) => {
      r.mode = on ? "hybrid" : "";
      renderList();
    }, modeSeg);
    const actWorlds = actionRow("\u63D2\u4EF6\u542F\u505C", r.worldsOn, (on) => {
      r.worldsOn = on;
      renderList();
    }, worldPicker(r, rerender));
    ed.append(top, actProv, actWin, actMode, actWorlds);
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
    head.append(el("span", "ms-dot"), el("span", "ms-time", r.at || "--:--"));
    const chips = el("div", "ms-chips");
    const list = actionChips(r);
    if (r.onStart) list.unshift(chip("\u5F00\u673A", "is-boot", "Coo \u542F\u52A8\u5C31\u6267\u884C"));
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
  tools.append(
    ui.button("\u65B0\u5EFA\u4EFB\u52A1", {
      size: "sm",
      onClick: () => {
        rows.push({
          at: "12:00",
          provider: "",
          window: 0,
          mode: "",
          enabled: true,
          onStart: false,
          worlds: {},
          worldsOn: false,
          extra: {},
          open: true
        });
        renderList();
      }
    }),
    ui.button("\u4FDD\u5B58", { size: "sm", onClick: () => void save() }),
    ui.button("\u5237\u65B0", { size: "sm", onClick: () => void load() }),
    ui.button("\u7ACB\u5373\u5BF9\u9F50", { size: "sm", onClick: () => void runNow() })
  );
  async function load() {
    try {
      const d = await run("overview");
      rows = (d?.rules ?? []).map((r, i) => ({
        key: Number.isInteger(r.key) ? r.key : i,
        at: r.at,
        provider: r.provider || "",
        window: Number(r.window) || 0,
        mode: r.mode || "",
        enabled: r.enabled !== false,
        onStart: r.onStart === true,
        worlds: r.worlds && typeof r.worlds === "object" ? { ...r.worlds } : {},
        worldsOn: Boolean(r.worlds && Object.keys(r.worlds).length),
        extra: r.extra || {},
        open: false
      }));
      providers = d?.providers ?? [];
      worlds = d?.worlds ?? [];
      active = d?.active ?? "";
      renderHero(d);
      renderList();
      renderTable(d?.items ?? []);
      if (d?.lastResult) msg.info(`\u4E0A\u6B21\u7ED3\u679C\uFF1A${d.lastResult}`);
    } catch {
    }
  }
  async function save() {
    if (!rows.length) {
      msg.error("\u81F3\u5C11\u7559\u4E00\u6761\u4EFB\u52A1\uFF0C\u5426\u5219\u7B49\u4E8E\u628A\u8FD9\u4E2A\u63D2\u4EF6\u5173\u4E86");
      return;
    }
    for (const r of rows) {
      if (!/^\d{2}:\d{2}$/.test(r.at)) {
        msg.error(`\u65F6\u95F4\u683C\u5F0F\u4E0D\u5BF9\uFF1A${r.at}\uFF08\u8981 HH:MM\uFF09`);
        return;
      }
    }
    const payload = rows.map((r) => ({
      key: r.key,
      at: r.at,
      provider: r.provider,
      window: r.window,
      mode: r.mode,
      enabled: r.enabled !== false,
      onStart: r.onStart === true,
      worlds: r.worldsOn ? r.worlds || {} : {},
      extra: r.extra || {}
    }));
    const d = await run("saveRules", [payload]);
    if (d?.ok) msg.info(d.message);
    else msg.error(d?.message || "\u4FDD\u5B58\u5931\u8D25");
    await load();
  }
  async function runNow() {
    const d = await run("runNow");
    if (d?.ok) msg.info(d.message);
    else msg.error(d?.message || "\u6267\u884C\u5931\u8D25");
    await load();
  }
  void load();
  fixScheme(wrap);
  setTimeout(() => fixScheme(wrap), 50);
  setTimeout(() => fixScheme(wrap), 400);
  if (schemeTimer !== null) clearInterval(schemeTimer);
  schemeTimer = window.setInterval(() => fixScheme(wrap), 5e3);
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
