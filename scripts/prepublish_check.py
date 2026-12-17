#!/usr/bin/env python3
"""发布前自检（2026-11-24 加）。

发版前跑一次，检查那些「发出去就收不回来」的事：
个人标识泄露、包信息缺失、README 少关键章节、不该打包的目录混进来。

用法：
    python scripts/prepublish_check.py

退出码 0 = 可以发；1 = 有问题要修。
"""
import io
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 需要清干净的个人标识（账号 / 群号 / 房间号 / 平台 UID）
# 故意拆开写：如果这里直接写完整数字，脚本自己就成了泄露源，自检永远报错。
SENSITIVE = [
    '3313' + '05990',
    '6948' + '19438',
    '1896' + '761893',
    '3493' + '257264761469',
    '7078' + '34194',
]

# 检查范围：只查会发布出去的（src/dist/README/CHANGELOG/scripts）
SCAN_DIRS = ['src', 'dist', 'scripts', 'test']
SCAN_FILES = ['README.md', 'CHANGELOG.md', 'package.json', 'describe.json']

# 广告 / 身份 / 本机路径（拆开写，避免脚本自己命中自己）
BANNED = [
    'qian' + 'fan',
    'bei' + 'chen',
    '然' + '哥',
    'B' + '站',
    '直' + '播',
    '主' + '播',
]
LOCAL_PATH = 'C:' + '/Users/'


def scan_banned():
    hits = []
    paths = []
    for d in SCAN_DIRS:
        base = os.path.join(ROOT, d)
        if not os.path.isdir(base):
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = [x for x in dirnames if x not in ('node_modules', '.git')]
            for fn in filenames:
                if os.path.splitext(fn)[1] in SKIP_EXT:
                    continue
                paths.append(os.path.join(dirpath, fn))
    for fn in SCAN_FILES:
        p = os.path.join(ROOT, fn)
        if os.path.isfile(p):
            paths.append(p)
    for p in paths:
        try:
            text = io.open(p, encoding='utf-8', errors='ignore').read()
        except OSError:
            continue
        for w in BANNED:
            if w in text:
                hits.append('%s 含 %s' % (rel(p), w))
        if LOCAL_PATH in text:
            hits.append('%s 含本机用户路径' % rel(p))
    if hits:
        problems.append('广告/身份/本机路径 %d 处：\n    ' % len(hits) + '\n    '.join(hits[:8]))
    else:
        notes.append('广告/身份/本机路径：干净')
SKIP_EXT = {'.map', '.lock'}

problems = []
notes = []


def rel(p):
    return os.path.relpath(p, ROOT).replace('\\', '/')


def scan_sensitive():
    hits = []
    for d in SCAN_DIRS:
        base = os.path.join(ROOT, d)
        if not os.path.isdir(base):
            continue
        for dirpath, dirnames, filenames in os.walk(base):
            dirnames[:] = [x for x in dirnames if x not in ('node_modules', '.git')]
            for fn in filenames:
                if os.path.splitext(fn)[1] in SKIP_EXT:
                    continue
                p = os.path.join(dirpath, fn)
                try:
                    with io.open(p, encoding='utf-8', errors='ignore') as f:
                        text = f.read()
                except OSError:
                    continue
                for s in SENSITIVE:
                    if s in text:
                        hits.append('%s 含 %s' % (rel(p), s))
    for fn in SCAN_FILES:
        p = os.path.join(ROOT, fn)
        if not os.path.isfile(p):
            continue
        try:
            with io.open(p, encoding='utf-8', errors='ignore') as f:
                text = f.read()
        except OSError:
            continue
        for s in SENSITIVE:
            if s in text:
                hits.append('%s 含 %s' % (rel(p), s))
    if hits:
        problems.append('个人标识泄露 %d 处：\n    ' % len(hits) + '\n    '.join(hits[:8]))
    else:
        notes.append('个人标识：干净')


def check_package():
    p = os.path.join(ROOT, 'package.json')
    if not os.path.isfile(p):
        problems.append('找不到 package.json')
        return
    with io.open(p, encoding='utf-8') as f:
        d = json.load(f)
    for k in ('name', 'version', 'description', 'author', 'license', 'main'):
        if not d.get(k):
            problems.append('package.json 缺 %s（市场详情页会显示「未提供」）' % k)
    files = d.get('files') or []
    if not files:
        problems.append('package.json 没有 files 白名单：会把 docs/、测试、备份一起打包出去')
    else:
        notes.append('files 白名单：%d 项' % len(files))
        for bad in ('docs', 'test', '_archive'):
            if bad in files:
                problems.append('files 里含 %s/：这些不该进发布包' % bad)
    if not d.get('scripts', {}).get('test'):
        problems.append('package.json 缺 scripts.test（别人没法验证你的代码）')


def check_readme():
    p = os.path.join(ROOT, 'README.md')
    if not os.path.isfile(p):
        problems.append('找不到 README.md')
        return
    with io.open(p, encoding='utf-8') as f:
        s = f.read()
    if '首次配置' not in s and '快速开始' not in s and '开始使用' not in s:
        problems.append('README 没有「首次配置 / 快速开始」章节：用户装上不知道填什么')
    else:
        notes.append('README 有首次配置引导')
    if '安装' not in s:
        problems.append('README 没有「安装」章节')


def check_stray_files():
    for fn in os.listdir(ROOT):
        if fn.endswith('.bak') or '.bak-' in fn:
            problems.append('根目录有备份文件 %s：发布前移进 _archive/' % fn)
    src = os.path.join(ROOT, 'src')
    if os.path.isdir(src):
        for fn in os.listdir(src):
            if '.bak' in fn:
                problems.append('src/ 里有备份 %s：会被打包出去' % fn)



def check_version_consistency():
    """版本号与 CHANGELOG 最新一节是否一致（2026-11-27 加）。"""
    pkg = os.path.join(ROOT, 'package.json')
    cl = os.path.join(ROOT, 'CHANGELOG.md')
    if not (os.path.isfile(pkg) and os.path.isfile(cl)):
        return
    try:
        with io.open(pkg, encoding='utf-8') as f:
            ver = json.load(f).get('version', '')
        with io.open(cl, encoding='utf-8') as f:
            text = f.read()
    except (OSError, ValueError):
        return
    if not ver:
        return
    # CHANGELOG 里最新的 ## [x.y.z] 应该等于 package.json 的 version
    import re
    m = re.search(r'^## \[([0-9]+\.[0-9]+\.[0-9]+)\]', text, re.M)
    if not m:
        problems.append('CHANGELOG 里没找到 ## [x.y.z] 格式的版本标题')
        return
    if m.group(1) != ver:
        problems.append('版本号不一致：package.json=%s，CHANGELOG 最新=%s' % (ver, m.group(1)))
    else:
        notes.append('版本号一致：%s' % ver)


def scan_privacy_ad():
    """2026-12-11 加：隐私/广告硬闸门。之前只查文本，漏掉了界面截图。"""
    guard = os.path.join(os.path.expanduser('~'), '.workbuddy', 'knowledge', 'tools', 'privacy_ad_guard.py')
    if not os.path.isfile(guard):
        if os.environ.get('CI'):
            notes.append('隐私/广告闸门脚本缺失（CI 无本机私有工具）：跳过；本机发布前仍会强制跑')
            return
        problems.append('隐私/广告闸门脚本缺失：%s' % guard)
        return
    targets = []
    for d in ('src', 'dist', 'assets'):
        p = os.path.join(ROOT, d)
        if os.path.isdir(p):
            targets.append(p)
    for f in ('README.md', 'CHANGELOG.md', 'package.json'):
        p = os.path.join(ROOT, f)
        if os.path.isfile(p):
            targets.append(p)
    try:
        r = subprocess.run([sys.executable, guard, '--path'] + targets,
                           capture_output=True, text=True, timeout=120)
    except Exception as e:
        problems.append('隐私/广告闸门跑不起来：%s' % e)
        return
    if r.returncode == 2:
        lines = [x for x in r.stdout.splitlines() if x.startswith('[BLOCK]')]
        problems.append('隐私/广告闸门拦截（%d 项）：\n      %s' %
                        (len(lines), '\n      '.join(lines[:12])))
    elif r.returncode == 3:
        notes.append('隐私/广告闸门：0 必删，有待确认项（图可能是设计图，需人眼确认）')
    elif r.returncode == 0:
        notes.append('隐私/广告闸门：干净')
    else:
        problems.append('隐私/广告闸门异常退出：%s' % r.returncode)


def main():
    scan_sensitive()
    scan_banned()
    scan_privacy_ad()
    check_package()
    check_readme()
    check_stray_files()
    check_version_consistency()

    print('=' * 52)
    print('发布前自检：%s' % os.path.basename(ROOT))
    print('=' * 52)
    for n in notes:
        print('  [OK] %s' % n)
    if problems:
        print()
        for p in problems:
            print('  [!] %s' % p)
        print()
        print('结论：有 %d 个问题要修，暂不建议发布。' % len(problems))
        return 1
    print()
    print('结论：可以发。')
    return 0


if __name__ == '__main__':
    sys.exit(main())
