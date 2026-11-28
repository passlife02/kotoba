# GitHub 发布清单

目标仓库：[`passlife02/kotoba`](https://github.com/passlife02/kotoba)（已创建，Public）。  
当前状态（2026-11-28）：代码已推送，`v0.1.0` Release 已发布；Pages 已启用并成功部署到 <https://passlife02.github.io/kotoba/>；Topics / Discussions 仍建议在仓库设置里补齐。

这份文档是发布到 GitHub 时的操作清单，技术细节见 [PACKAGING.md](PACKAGING.md)。

## 1. 仓库 About

**Description（英文，建议优先）**

```text
Offline-first JLPT vocabulary study app with FSRS review, quizzes, and native Windows / Android / PWA builds.
```

**Description（中文可选）**

```text
离线优先的日语 JLPT 学习台：10,654 词、FSRS 复习、五类小测，支持 Windows / Android / PWA。
```

**Website**

部署 Pages 后填写：

```text
https://passlife02.github.io/kotoba/
```

## 2. Topics

在仓库首页右侧 About → 齿轮中添加（建议 10–15 个）：

```text
japanese
jlpt
language-learning
vocabulary
flashcards
spaced-repetition
fsrs
anki
react
typescript
electron
capacitor
android
pwa
offline-first
```

可按需增减；不要添加与项目无关的流行标签。

## 3. 仓库设置

| 设置 | 建议 |
| --- | --- |
| Visibility | Public（内容为 CC BY-NC，公开可读没有问题） |
| Issues | 开启 |
| Discussions | 开启（问题、学习反馈、方向讨论） |
| Pages → Source | **GitHub Actions**（已启用，线上地址 <https://passlife02.github.io/kotoba/>） |
| Actions → General | 允许仓库内的 workflow |
| Social preview | 上传 `screenshots/social-preview.png`（1280×640） |
| Releases | 使用 `v*` 标签触发自动打包，或手动上传本地 `release/` 文件 |

Social preview 图片已经生成在 `screenshots/social-preview.png`，并同步到 `public/social-preview.png` 供网页 OG 卡片使用。仓库首页 **About → 齿轮 → Social preview** 上传即可。

## 4. 推送代码

```bash
cd "C:\Users\36213\Desktop\自动开发语言平台"
git remote add origin https://github.com/passlife02/kotoba.git
git push -u origin main
```

> 本地已初始化 git 并提交；`node_modules/`、`dist/`、`release/`、`.android-sdk/`、`data/app.db`、`.env` 都不会被推送。
> 如果之前添加过 remote，先执行 `git remote set-url origin ...`。

首次 push 后：

1. 打开 **Settings → Pages → Source: GitHub Actions**；
2. 在 **Actions** 里手动运行一次 `Pages` 工作流（或等下一次 push main）；
3. 打开 **Discussions**，创建 `Announcements` / `Q&A` 分类（可选）。

## 5. 发布 v0.1.0

```bash
git tag v0.1.0
git push origin v0.1.0
```

`Release` 工作流会：

1. 在 Windows runner 上构建 `Kotoba-0.1.0-win-x64.exe`；
2. 在 Ubuntu runner 上安装 Android SDK 36，构建 `Kotoba-v0.1.0-android-debug.apk`；
3. 生成 `Kotoba-v0.1.0-web.zip`；
4. 创建 GitHub Release 并附加三个文件。

发布说明可以参考 [docs/releases/v0.1.0.md](releases/v0.1.0.md)。当前已发布的 Release：

```text
https://github.com/passlife02/kotoba/releases/tag/v0.1.0

Kotoba-0.1.0-win-x64.exe        107.02 MB
Kotoba-v0.1.0-android-debug.apk   7.23 MB
Kotoba-v0.1.0-web.zip             2.31 MB
```

SHA-256 校验值见 [releases/v0.1.0.md](releases/v0.1.0.md)。后续 Release 工作流会自动生成并附上 `SHA256SUMS.txt`。

如果只想手动发布：

1. 打 tag 并 push；
2. 在 GitHub **Releases → Draft a new release** 选择该 tag；
3. 上传本机 `release/` 下的 exe 与 APK；
4. 粘贴发布说明，勾选 “Set as the latest release”。

## 6. 发布前检查

- [ ] README 中文 / 英文都能打开，截图路径正确（`screenshots/`）。
- [ ] `LICENSE` 同时说明代码 MIT 与内容 CC BY-NC 4.0。
- [ ] `.gitignore` 覆盖 `node_modules/`、`dist/`、`release/`、`.android-sdk/`、`data/app.db`、`.env`。
- [ ] 仓库中没有 API Key、Token、个人绝对路径、用户数据。
- [ ] `npm run check`、`node tests/srs.test.mjs`、`node tests/kana.test.mjs` 通过。
- [ ] Actions 的 CI / Pages / Release 三个 workflow 都在。
- [ ] About 的 Description、Topics、Website 已填写。
- [ ] Release 附件与版本号一致（当前 0.1.0）。
- [ ] 应用内「设置 → 关于与许可」保留 egg rolls 署名与 CC BY-NC 链接。
- [ ] 发布说明写清离线 TTS、debug APK、未签名 exe 等边界。

## 7. 关于目录结构

本项目采用「Web + 离线打包」结构，和通用模板的差异：

| 模板 | 本项目 | 原因 |
| --- | --- | --- |
| `screenshots/` | ✅ 根目录 | 截图直接给 README 用 |
| `src/` | ✅ | React 前端 |
| `tests/` | ✅ | Node 原生测试 |
| `docs/` | ✅ | PRD / 架构 / 数据库 / API / 打包 |
| `scripts/` | `tools/` | 放词库构建、截图、CDP 验收脚本 |
| `docker-compose.yml` | 未提供 | 服务版本机运行，无 Docker 依赖；需要时自行加 Dockerfile |
| `CHANGELOG.md` / `CONTRIBUTING.md` / `SECURITY.md` / 行为准则 | ✅ | 本次补齐 |
| `.env.example` | ✅ | 端口、音频目录、数据库路径 |

## 8. 内容授权提醒

- 词库、例句、释义、音频来自 egg rolls 的 JLPT 一万词牌组，**CC BY-NC 4.0**。
- 代码 MIT，但**安装包和 PWA 也只能免费、非商业分享**。
- 不要移除应用内署名与许可页；不要把词库拆出来单独售卖。
- 不要上传官方真题、教材、未授权词典或音频。
