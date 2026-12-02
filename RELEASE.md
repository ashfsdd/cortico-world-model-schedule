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

## 发布方式：GitHub Actions 可信发布

已配置 npm 可信发布（Trusted publishing）。正常情况下不需要本机 `npm login`：

1. 改好版本号、CHANGELOG 和插件简介（`package.json` 的 `description`）。
2. 跑完本页第 1–5 步的本地检查。
3. 提交并推送 `master`，然后打标签并推送：`git push origin vX.Y.Z`。
4. GitHub Actions 的 `Publish to npm` 会自动发布；到 Actions 页面确认成功。
5. 发布后在 npm 包设置页确认可信发布状态已从「待验证」变为已验证。

注意：可信发布绑定的是仓库、用户、工作流文件名 `publish.yml`。如果以后改工作流文件名或换仓库，必须同步更新 npm 包设置里的可信发布配置。

如果可信发布暂时不可用，才使用本机 `npm login` + `npm publish` 作为回退。

## 市场索引

Coo 扩展市场读 npm registry，索引由官方 Action 扫描 `cortico-world` 关键词与 `cortico` 元数据生成。

**同步频率（2026-12-03 起）**：同一个包每天最多提一次 `[sync]` issue；多个包同一天发布时，合并成一条 issue（官方最多支持 10 个包名）。不要每个版本都刷一条。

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
