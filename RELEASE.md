# RELEASE · 定时管家

## 发布顺序

1. `npm run prepublish-check`（脱敏 / 包信息 / README / 版本）
2. `npm run typecheck`
3. `npm test`（当前 40 个用例）
4. `npm run build:webui`
5. `npm pack --dry-run` 看文件数与体积
6. `npm publish --access public`
7. 发布后 `npm view cortico-world-model-schedule version`
8. 在 Coo「扩展市场」搜「定时管家」，安装/更新后验证面板与任务执行

## npm 登录

本机当前没有 npm 凭据。发布前需要：

```bash
npm login
npm whoami
```

登录后再执行 `npm publish`。`prepublishOnly` 会自动再跑一遍自检 + 类型 + 测试，不过就中止。

## 市场索引

Coo 扩展市场读 npm registry，索引由官方 Action 扫描 `cortico-world` 关键词与 `cortico` 元数据生成。

包内需要：

- `keywords` 含 `cortico-world`
- `cortico.kind = "world"`、`cortico.api = 6`
- `cortico.displayName`、`cortico.icon`、`cortico.tags`
- `cortico.webUiClient` 指向实际产物

图标：`assets/icon.svg`（源）+ `assets/icon.png`（512×512，透明底）。
`files` 必须包含 `assets`。

## 包内容白名单

```
dist/  src/  assets/  README.md  LICENSE  CHANGELOG.md
```

不打包：`test/`、`scripts/`、`docs/`、`_archive/`、`.bak*`、本机路径、个人脚本。

## 脱敏检查

- 作者名用公开 handle，不写个人昵称
- 示例 provider 用 `provider-a` / `provider-b`，不写真实供应商
- 不写平台账号、房间号、群号、UID、邮箱
- 不写本机用户名/绝对路径
- 本地补丁脚本只放用户数据目录，不进 npm 包
- `npm pack --dry-run` 后再看一遍文件清单

## 回滚

- npm 包发布 72 小时内可 `npm unpublish cortico-world-model-schedule@0.3.12`
- 已安装用户可回退上一版本：`npm install @0.3.11` 或市场里选旧版
- 发布前保留 `npm pack` 的 tarball，便于对照
