/**
 * model-schedule 的冒烟测试（2026-11-23 加）。
 *
 * 只覆盖「实际在用的路径」：默认规则的结构、时间格式、切换目标是否合法。
 * 不测定时器本身（它依赖宿主时钟，测起来价值不大）。
 *
 * 跑法：node --import tsx test/smoke.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_RULES, MODEL_SCHEDULE_DEFAULTS } from '../src/config.ts';

// 所有测试都写到临时数据目录，避免污染真实的 Coo 升级/执行记账
process.env.COOPANION_DATA = mkdtempSync(join(tmpdir(), 'sched-test-'));
const clearUpgradeState = (): void => {
  rmSync(join(String(process.env.COOPANION_DATA), 'home', 'companion', 'worlds', 'model-schedule', 'upgrade-state.json'), { force: true });
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

test('默认规则：至少 4 条，时间格式都合法', () => {
  assert.ok(DEFAULT_RULES.length >= 4, `规则数 ${DEFAULT_RULES.length}`);
  for (const r of DEFAULT_RULES) {
    assert.match(r.at, TIME_RE, `非法时间 ${r.at}`);
  }
});

test('默认规则：按时间递增（跨零点不要求）', () => {
  const mins = DEFAULT_RULES.map((r) => {
    const [h, m] = r.at.split(':').map(Number);
    return h * 60 + m;
  });
  for (let i = 1; i < mins.length; i++) {
    assert.ok(mins[i] > mins[i - 1], `第 ${i} 条时间没有递增：${DEFAULT_RULES[i - 1].at} → ${DEFAULT_RULES[i].at}`);
  }
});

test('默认规则：每条至少有一个动作（provider 或 set 或 restart）', () => {
  for (const r of DEFAULT_RULES) {
    const hasAction = Boolean(r.provider || (r.set && Object.keys(r.set).length) || (r.restart && r.restart.length));
    assert.ok(hasAction, `${r.at} 这条没有任何动作`);
  }
});

test('默认配置：modelSchedule 组的关键项存在且类型正确', () => {
  const d = MODEL_SCHEDULE_DEFAULTS as Record<string, unknown>;
  assert.equal(typeof d.enabled, 'boolean');
  assert.equal(typeof d.checkSec, 'number');
  assert.ok(Number(d.checkSec) >= 10, 'checkSec 太小会频繁唤醒');
  assert.equal(typeof d.rulesJson, 'string');
});

test('默认配置：rulesJson 能被 JSON.parse，且内容与 DEFAULT_RULES 一致', () => {
  const d = MODEL_SCHEDULE_DEFAULTS as Record<string, unknown>;
  const parsed = JSON.parse(String(d.rulesJson));
  assert.ok(Array.isArray(parsed));
  assert.equal(parsed.length, DEFAULT_RULES.length);
  for (let i = 0; i < parsed.length; i++) {
    assert.equal(parsed[i].at, DEFAULT_RULES[i].at);
  }
});

// ── 规则校验（2026-11-26 加）──────────────────────────────────

import { ModelScheduleWorld } from '../src/index.ts';

const mkWorld = () => new ModelScheduleWorld({ cfg: {} });
const validate = (raw: string) => (mkWorld() as any).validateRules(raw);

test('校验：JSON 语法错能指出', () => {
  const r = validate('{ bad json');
  assert.equal(r.rules.length, 0);
  assert.match(r.issues[0], /JSON 语法错误/);
});

test('校验：顶层非数组', () => {
  const r = validate('{"at":"22:00"}');
  assert.match(r.issues[0], /必须是数组/);
});

test('校验：缺 at 指出第几条', () => {
  const r = validate('[{"provider":"provider-a"}]');
  assert.match(r.issues[0], /第 1 条缺 at/);
});

test('校验：at 格式错', () => {
  const r = validate('[{"at":"22点"}]');
  assert.match(r.issues[0], /格式不对/);
});

test('校验：at 超范围', () => {
  const r = validate('[{"at":"25:00"}]');
  assert.match(r.issues[0], /超出范围/);
});

test('校验：正常规则无 issue', () => {
  const r = validate('[{"at":"22:00","provider":"provider-a"}]');
  assert.equal(r.issues.length, 0);
  assert.equal(r.rules.length, 1);
  assert.equal(r.rules[0].at, '22:00');
});

test('校验：set 类型不对会提示，但规则仍保留', () => {
  const r = validate('[{"at":"02:00","set":[]}]');
  assert.match(r.issues[0], /set 应该是对象/);
  assert.equal(r.rules.length, 1);
});

// ── 应用开关（2026-11-28 加）──────────────────────────────────

test('校验：launch/kill 支持字符串与数组', () => {
  const r = validate('[{"at":"09:00","launch":"C:/app/wps.exe","kill":["wps.exe"]}]');
  assert.equal(r.issues.length, 0);
  assert.deepEqual(r.rules[0].launch, ['C:/app/wps.exe']);
  assert.deepEqual(r.rules[0].kill, ['wps.exe']);
});

test('校验：launch 写成数字会提示', () => {
  const r = validate('[{"at":"09:00","launch":123}]');
  assert.match(r.issues[0], /launch 应该是字符串或字符串数组/);
});

test('校验：enabled 默认 true，可显式关闭', () => {
  const on = validate('[{"at":"09:00"}]');
  assert.equal(on.rules[0].enabled, true);
  const off = validate('[{"at":"09:00","enabled":false}]');
  assert.equal(off.rules[0].enabled, false);
});

test('校验：enabled 不是布尔会提示', () => {
  const r = validate('[{"at":"09:00","enabled":"yes"}]');
  assert.match(r.issues[0], /enabled 应该是 true\/false/);
});

test('启动：路径不存在时直接报错，不弹窗', async () => {
  const w = new ModelScheduleWorld({ cfg: {} }) as any;
  const out = await w.launchApps(['C://no//such//nowhere.exe']);
  assert.equal(out.length, 1);
  assert.match(out[0], /路径不存在/);
});

// ── World 插件开关（2026-11-28 加）────────────────────────────

test('校验：worlds 接受 id→布尔', () => {
  const r = validate('[{"at":"09:00","worlds":{"gpt-sovits":false,"singer":false}}]');
  assert.equal(r.issues.length, 0);
  assert.deepEqual(r.rules[0].worlds, { 'gpt-sovits': false, singer: false });
});

test('校验：worlds 值不是布尔会提示', () => {
  const r = validate('[{"at":"09:00","worlds":{"gpt-sovits":"off"}}]');
  assert.match(r.issues[0], /worlds 应该是对象/);
});

test('开关：已是目标状态不重复调用，未知 id 只记录', async () => {
  const w = new ModelScheduleWorld({ cfg: {} }) as any;
  w.get = async () => ({ worlds: [{ id: 'a', status: 'active' }, { id: 'b', status: 'inactive' }] });
  const calls: any[] = [];
  w.post = async (p: string, body: any) => { calls.push([p, body]); return { ok: true, status: 200, text: '' }; };
  const out = await w.setWorlds({ a: true, b: true, nope: true });
  assert.equal(calls.length, 1, '只有 b 需要切换');
  assert.deepEqual(calls[0], ['/api/worlds/activation', { id: 'b', enabled: true }]);
  assert.ok(out.some((x: string) => x.includes('a 已是开启')));
  assert.ok(out.some((x: string) => x.includes('nope 未安装')));
});

// ── 面板保存不能丢字段（2026-11-28）──────────────────────────

test('面板保存：保留 launch，写入 worlds/enabled', async () => {
  const json = JSON.stringify([{ at: '09:00', launch: ['C:/app/wps.exe'], enabled: false }]);
  const w: any = new ModelScheduleWorld({ cfg: { rulesJson: json } });
  let saved = '';
  w.ctx = { cfg: { rulesJson: json }, persist: (p: any) => { saved = p.rulesJson; } };

  const r = await w.invokePanel('rules', 'saveRules', [[{
    key: 0, at: '06:00', provider: '', window: 0, mode: '', enabled: true,
    onStart: false, worlds: { 'gpt-sovits': true, singer: true }, extra: { launch: ['C:/app/wps.exe'] },
  }]]);
  assert.equal(r.ok, true);
  const out = JSON.parse(saved);
  assert.equal(out.length, 1);
  assert.equal(out[0].at, '06:00');
  assert.deepEqual(out[0].worlds, { 'gpt-sovits': true, singer: true });
  assert.equal(out[0].enabled, true);
  assert.deepEqual(out[0].launch, ['C:/app/wps.exe']); // 面板没编辑，但不能丢
});

// ── 开机执行 / 启动对齐（2026-11-28）────────────────────────

test('校验：onStart 接受布尔，写错会提示', () => {
  const ok = validate('[{"at":"06:00","onStart":true}]');
  assert.equal(ok.issues.length, 0);
  assert.equal(ok.rules[0].onStart, true);
  const bad = validate('[{"at":"06:00","onStart":"yes"}]');
  assert.match(bad.issues[0], /onStart 应该是 true\/false/);
});

test('保存：onStart 能写入并回读', async () => {
  const json = JSON.stringify([{ at: '06:00' }]);
  const w: any = new ModelScheduleWorld({ cfg: { rulesJson: json } });
  let saved = '';
  w.ctx = { cfg: { rulesJson: json }, persist: (p: any) => { saved = p.rulesJson; } };
  await w.invokePanel('rules', 'saveRules', [[{
    key: 0, at: '06:00', provider: '', window: 0, mode: '', enabled: true,
    onStart: true, worlds: {}, extra: {},
  }]]);
  const out = JSON.parse(saved);
  assert.equal(out[0].onStart, true);
});

test('保存：删掉第一行不会把 launch 串到第二行', async () => {
  const json = JSON.stringify([
    { at: '09:00', launch: ['C:/app/wps.exe'] },
    { at: '10:00', kill: ['notepad.exe'] },
  ]);
  const w: any = new ModelScheduleWorld({ cfg: { rulesJson: json } });
  let saved = '';
  w.ctx = { cfg: { rulesJson: json }, persist: (p: any) => { saved = p.rulesJson; } };
  await w.invokePanel('rules', 'saveRules', [[
    { key: 1, at: '10:00', provider: '', window: 0, mode: '', enabled: true, onStart: false, worlds: {}, extra: { kill: ['notepad.exe'] } },
  ]]);
  const out = JSON.parse(saved);
  assert.equal(out.length, 1);
  assert.equal(out[0].launch, undefined, '第一行的 launch 不该跟过来');
  assert.deepEqual(out[0].kill, ['notepad.exe']);
});

test('启动对齐：语音先开后关，只合成最终状态（不会白加载一次）', () => {
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const rules = validate('[{"at":"06:00","worlds":{"gpt-sovits":true,"singer":true}},{"at":"21:00","worlds":{"gpt-sovits":false,"singer":false}}]').rules;
  const m = w.mergeState(rules, 22 * 60); // 22:00：当天最后一条是 21:00 关语音
  assert.ok(m);
  assert.deepEqual(m.rule.worlds, { 'gpt-sovits': false, singer: false });
  assert.deepEqual(m.from, ['06:00', '21:00']);
});

test('启动对齐：供应商取最晚一条，launch 不参与重放', () => {
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const rules = validate('[{"at":"08:00","provider":"a","launch":["C:/app/wps.exe"]},{"at":"22:00","provider":"b","context":{"b":131072}}]').rules;
  const m = w.mergeState(rules, 22 * 60);
  assert.equal(m.rule.provider, 'b');
  assert.equal(m.rule.context.b, 131072);
  assert.equal(m.rule.launch, undefined, '启动应用是一次性动作，开机对齐不该重放');
});

test('启动对齐：状态任务 + 开机任务各执行一次', async () => {
  const json = JSON.stringify([
    { at: '06:00', worlds: { 'gpt-sovits': true } },
    { at: '21:00', worlds: { 'gpt-sovits': false } },
    { at: '09:00', onStart: true, launch: ['C:/app/wps.exe'] },
  ]);
  const w: any = new ModelScheduleWorld({ cfg: { enabled: true, rulesJson: json, catchUpOnStart: true } });
  const calls: string[] = [];
  w.applyRule = async (_r: any, reason: string) => { calls.push(reason); };
  w.loadStartState = () => ({});
  w.saveStartState = () => {};
  const did = await w.alignStartup('启动对齐');
  assert.equal(did, true);
  assert.equal(calls.length, 2);
  assert.match(calls[0], /状态/);
  assert.match(calls[1], /开机/);
});


// ── 开机执行策略（2026-11-29）──────────────────────────────

test('校验：onStartPolicy 只接受 always/daily', () => {
  const ok = validate('[{"at":"06:00","onStart":true,"onStartPolicy":"daily"}]');
  assert.equal(ok.issues.length, 0);
  assert.equal(ok.rules[0].onStartPolicy, 'daily');
  const bad = validate('[{"at":"06:00","onStart":true,"onStartPolicy":"weekly"}]');
  assert.match(bad.issues[0], /onStartPolicy/);
});

test('保存：onStartPolicy 能写入并在关闭时清掉', async () => {
  const json = JSON.stringify([{ at: '06:00', onStart: true }]);
  const w: any = new ModelScheduleWorld({ cfg: { rulesJson: json } });
  let saved = '';
  w.ctx = { cfg: { rulesJson: json }, persist: (p: any) => { saved = p.rulesJson; } };
  await w.invokePanel('rules', 'saveRules', [[{
    key: 0, at: '06:00', provider: '', window: 0, mode: '', enabled: true,
    onStart: true, onStartPolicy: 'daily', worlds: {}, extra: {},
  }]]);
  let out = JSON.parse(saved);
  assert.equal(out[0].onStartPolicy, 'daily');
  await w.invokePanel('rules', 'saveRules', [[{
    key: 0, at: '06:00', provider: '', window: 0, mode: '', enabled: true,
    onStart: false, onStartPolicy: 'daily', worlds: {}, extra: {},
  }]]);
  out = JSON.parse(saved);
  assert.equal(out[0].onStartPolicy, undefined);
});

test('开机保护：定时状态说关，开机任务不能把它开回来', () => {
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const rules = validate('[{"at":"06:00","worlds":{"gpt-sovits":true}},{"at":"20:00","worlds":{"gpt-sovits":false}}]').rules;
  const merged = w.mergeState(rules, 21 * 60); // 21:00：当天最后一条是 20:00 关语音
  const boot = { at: '06:00', onStart: true, worlds: { 'gpt-sovits': true }, launch: ['C:/app/wps.exe'] };
  const g = w.guardOnStart(boot, merged.rule);
  assert.deepEqual(g.rule.worlds, {});
  assert.deepEqual(g.rule.launch, ['C:/app/wps.exe'], '一次性动作不受影响');
  assert.ok(g.skipped.some((x: string) => x.includes('gpt-sovits')));
});

test('开机保护：冲突时只对齐状态，不再拉起语音', async () => {
  const json = JSON.stringify([
    { at: '06:00', worlds: { 'gpt-sovits': true }, onStart: true },
    { at: '20:00', worlds: { 'gpt-sovits': false } },
  ]);
  const w: any = new ModelScheduleWorld({ cfg: { enabled: true, rulesJson: json } });
  const calls: string[] = [];
  w.applyRule = async (_r: any, reason: string) => { calls.push(reason); };
  w.loadStartState = () => ({});
  w.saveStartState = () => {};
  w.nowMinutes = () => 21 * 60; // 21:00：20:00 的「关语音」已生效
  await w.alignStartup('测试');
  assert.equal(calls.length, 1);
  assert.match(calls[0], /状态/);
});

test('开机策略：daily 当天只跑一次，第二次跳过', async () => {
  const json = JSON.stringify([
    { at: '09:00', onStart: true, onStartPolicy: 'daily', launch: ['C:/app/wps.exe'] },
  ]);
  const w: any = new ModelScheduleWorld({ cfg: { enabled: true, rulesJson: json } });
  const calls: string[] = [];
  let saved: Record<string, string> = {};
  w.applyRule = async (_r: any, reason: string) => { calls.push(reason); };
  w.loadStartState = () => saved;
  w.saveStartState = (s: Record<string, string>) => { saved = s; };
  await w.alignStartup('第一次');
  await w.alignStartup('第二次');
  assert.equal(calls.length, 1);
  assert.match(calls[0], /开机/);
  assert.equal(Object.keys(saved).length, 1);
});


test('启动对齐：同一组规则按当前时刻合成（07:00 开语音 / 21:00 关语音）', () => {
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const rules = validate('[{"at":"06:00","worlds":{"gpt-sovits":true}},{"at":"20:00","worlds":{"gpt-sovits":false}}]').rules;
  assert.deepEqual(w.mergeState(rules, 7 * 60).rule.worlds, { 'gpt-sovits': true });
  assert.deepEqual(w.mergeState(rules, 21 * 60).rule.worlds, { 'gpt-sovits': false });
});

test('插件升级动作：只安装宿主报告的 npm 更新，默认不重启', async () => {
  clearUpgradeState();
  const realFetch = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    const u = String(url);
    calls.push(u);
    if (u.endsWith('/api/extensions/updates')) {
      return { ok: true, status: 200, json: async () => ({
        updates: [{ name: 'cortico-world-demo', installedVersion: '1.0.0', latestVersion: '1.1.0' }],
        errors: [],
      }), text: async () => '' } as any;
    }
    if (u.endsWith('/api/extensions/install')) {
      const body = JSON.parse(String(init?.body || '{}'));
      assert.equal(body.name, 'cortico-world-demo');
      assert.equal(body.version, '1.1.0');
      return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '{}' } as any;
    }
    throw new Error(`unexpected fetch ${u}`);
  }) as any;
  try {
    const w: any = new ModelScheduleWorld({ cfg: {} });
    const out = await w.upgradeExtensions(false);
    assert.ok(out.some((x: string) => x.includes('cortico-world-demo 1.0.0→1.1.0=ok')));
    assert.ok(!calls.some((u) => u.includes('/api/run/restart')));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('手动开启语音不受定时管家低内存闸门影响', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: any) => {
    const u = String(url);
    if (u.endsWith('/api/worlds')) {
      return { ok: true, status: 200, json: async () => ({ worlds: [{ id: 'gpt-sovits', status: 'inactive' }] }), text: async () => '' } as any;
    }
    if (u.endsWith('/api/worlds/activation')) {
      return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '{}' } as any;
    }
    throw new Error(`unexpected fetch ${u}`);
  }) as any;
  try {
    const w: any = new ModelScheduleWorld({ cfg: {} });
    const out = await w.setWorlds({ 'gpt-sovits': true });
    assert.ok(out.some((x: string) => x.includes('gpt-sovits 开启')));
    assert.ok(!out.some((x: string) => x.includes('内存不足')));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('插件升级跳过名单：有本地补丁的包不自动升级', async () => {
  clearUpgradeState();
  const realFetch = globalThis.fetch;
  const installed: string[] = [];
  globalThis.fetch = (async (url: any, init: any) => {
    const u = String(url);
    if (u.endsWith('/api/extensions/updates')) {
      return { ok: true, status: 200, json: async () => ({
        updates: [
          { name: 'cortico-world-demo', installedVersion: '1.0.0', latestVersion: '1.1.0' },
          { name: 'cortico-world-qq-final', installedVersion: '0.6.56', latestVersion: '0.6.57' },
        ], errors: [],
      }), text: async () => '' } as any;
    }
    if (u.endsWith('/api/extensions/install')) {
      installed.push(JSON.parse(String(init?.body || '{}')).name);
      return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '{}' } as any;
    }
    throw new Error(`unexpected fetch ${u}`);
  }) as any;
  try {
    const w: any = new ModelScheduleWorld({ cfg: {} });
    const out = await w.upgradeExtensions(false, ['cortico-world-qq-final']);
    assert.deepEqual(installed, ['cortico-world-demo']);
    assert.ok(out.some((x: string) => x.includes('跳过 1 个')));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('已执行规则跨重启保留，避免 upgradeRestart 重复跑', async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const old = process.env.COOPANION_DATA;
  process.env.COOPANION_DATA = mkdtempSync(join(tmpdir(), 'sched-fired-'));
  try {
    const d = new Date();
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const w: any = new ModelScheduleWorld({ cfg: {} });
    w.firedDay = day;
    w.firedKeys.add('demo-key');
    w.saveFiredState();
    const w2: any = new ModelScheduleWorld({ cfg: {} });
    w2.loadFiredState();
    assert.equal(w2.firedDay, day);
    assert.ok(w2.firedKeys.has('demo-key'));
  } finally {
    if (old === undefined) delete process.env.COOPANION_DATA;
    else process.env.COOPANION_DATA = old;
  }
});


test('升级通知：拼装消息并推给宿主', async () => {
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const msg = w.buildUpgradeNotice([{ name: 'cortico-world-demo', from: '1.0.0', to: '1.1.0', note: '新增气泡通知' }]);
  assert.match(msg, /demo 1\.0\.0→1\.1\.0/);
  assert.match(msg, /新增气泡通知/);
  const pushed: any[] = [];
  w.host = { pushEvent: async (e: any) => { pushed.push(e); return e; } };
  assert.equal(await w.pushUpgradeNotice(msg), true);
  assert.equal(pushed[0].type, 'model-schedule.upgrade');
});

test('保存：自动升级开关能写入并支持关闭', async () => {
  const json = JSON.stringify([{ at: '19:00' }]);
  const w: any = new ModelScheduleWorld({ cfg: { rulesJson: json } });
  let saved = '';
  w.ctx = { cfg: { rulesJson: json }, persist: (p: any) => { saved = p.rulesJson; } };
  const base = { key: 0, at: '19:00', provider: '', window: 0, mode: '', enabled: true, onStart: true, worlds: {} };
  await w.invokePanel('rules', 'saveRules', [[{
    ...base, extra: { upgradeExtensions: true, upgradeRestart: true, upgradeNotify: false, upgradePatch: false },
  }]]);
  let out = JSON.parse(saved);
  assert.equal(out[0].upgradeExtensions, true);
  assert.equal(out[0].upgradeRestart, true);
  assert.equal(out[0].upgradeNotify, false);
  assert.equal(out[0].upgradePatch, undefined);

  await w.invokePanel('rules', 'saveRules', [[{ ...base, extra: {} }]]);
  out = JSON.parse(saved);
  assert.equal(out[0].upgradeExtensions, undefined);
});

test('开机执行：自动升级动作不会被当成「无事可做」跳过', () => {
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const r = validate('[{"at":"19:00","onStart":true,"upgradeExtensions":true,"upgradeRestart":true}]').rules[0];
  const g = w.guardOnStart(r, undefined);
  assert.equal(g.rule.upgradeExtensions, true);
  assert.equal(g.rule.upgradeRestart, true);
  assert.equal(w.hasAnyAction(g.rule), true);
});

// ── 仅开机 / 每日升级限流 / 统一重启（2026-12-02 加）──────────

test('校验：只写 onStart、不写 at = 仅开机任务，允许', () => {
  const r = validate('[{"onStart":true,"upgradeExtensions":true}]');
  assert.equal(r.issues.length, 0);
  assert.equal(r.rules.length, 1);
  assert.equal(r.rules[0].at, '');
  assert.equal(r.rules[0].onStart, true);
});

test('保存：仅开机任务可以不带时间', async () => {
  const json = JSON.stringify([{ at: '06:00' }]);
  const w: any = new ModelScheduleWorld({ cfg: { rulesJson: json } });
  let saved = '';
  w.ctx = { cfg: { rulesJson: json }, persist: (p: any) => { saved = p.rulesJson; } };
  const out = await w.invokePanel('rules', 'saveRules', [[{
    key: 0, at: '', provider: '', window: 0, mode: '', enabled: true,
    onStart: true, onStartPolicy: 'always', worlds: {}, extra: {},
  }]]);
  assert.equal(out.ok, true);
  assert.equal(JSON.parse(saved)[0].at, '');
  assert.equal(JSON.parse(saved)[0].onStart, true);
});

test('下次任务：仅开机任务不参与倒计时', () => {
  const w: any = new ModelScheduleWorld({ cfg: { rulesJson: JSON.stringify([{ onStart: true, launch: ['C:/app/wps.exe'] }]) } });
  assert.equal(w.nextRule(), null);
});

test('自动升级：同一天第二次直接跳过，不重复安装', async () => {
  clearUpgradeState();
  const w: any = new ModelScheduleWorld({ cfg: {} });
  let installs = 0;
  w.get = async () => ({ updates: [{ name: 'cortico-world-demo', installedVersion: '1.0.0', latestVersion: '1.1.0' }], errors: [] });
  w.post = async (p: string) => {
    if (p === '/api/extensions/install') installs += 1;
    return { ok: true, status: 200 };
  };
  const first = await w.upgradeExtensions(false);
  const second = await w.upgradeExtensions(false);
  assert.equal(installs, 1);
  assert.ok(first.some((x: string) => x.includes('1.0.0→1.1.0')));
  assert.ok(second.some((x: string) => x.includes('今天已自动升级过')));
});

test('自动升级：全部装完后只统一重启一次', async () => {
  clearUpgradeState();
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const posts: string[] = [];
  w.get = async () => ({ updates: [
    { name: 'cortico-world-a', installedVersion: '1.0.0', latestVersion: '1.1.0' },
    { name: 'cortico-world-b', installedVersion: '1.0.0', latestVersion: '1.1.0' },
  ], errors: [] });
  w.post = async (p: string) => { posts.push(p); return { ok: true, status: 200 }; };
  const out = await w.upgradeExtensions(true, [], false, false, 'detailed');
  assert.equal(posts.filter((p) => p === '/api/run/restart').length, 1, '只重启一次 Coo');
  assert.equal(posts.filter((p) => p === '/api/worlds/restart').length, 0, '不要逐个插件重启');
  assert.ok(out.some((x: string) => x.includes('统一重启一次')));
});

test('升级通知：详细模式列更新内容，简洁模式只说插件名', () => {
  const w: any = new ModelScheduleWorld({ cfg: {} });
  const done = [{ name: 'cortico-world-a', from: '1.0.0', to: '1.1.0', note: '新增：气泡通知' }];
  const detailed = w.buildUpgradeNotice(done, 'detailed', true);
  const simple = w.buildUpgradeNotice(done, 'simple', true);
  assert.match(detailed, /新增：气泡通知/);
  assert.match(detailed, /统一重启一次/);
  assert.match(simple, /刚统一升级了 1 个插件/);
  assert.doesNotMatch(simple, /新增：气泡通知/);
});
