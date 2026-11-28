<p align="center">
  <img src="screenshots/dashboard-light.png" width="880" alt="Kotoba 言葉 学习台" />
</p>

<h1 align="center">Kotoba 言葉</h1>

<p align="center">
  <b>离线优先的日语 JLPT 学习台</b><br />
  10,654 词 · 18,215 条例句 · FSRS 间隔复习 · 五类小测 · Windows / Android / PWA
</p>

<p align="center">
  <img alt="license" src="https://img.shields.io/badge/license-MIT%20%2B%20CC%20BY--NC%204.0-blue" />
  <img alt="version" src="https://img.shields.io/badge/version-0.1.0-green" />
  <img alt="platforms" src="https://img.shields.io/badge/platform-Windows%20%7C%20Android%20%7C%20Web-8a5cf5" />
  <img alt="status" src="https://img.shields.io/badge/status-active-brightgreen" />
  <br />
  <img alt="CI" src="https://github.com/passlife02/kotoba/actions/workflows/ci.yml/badge.svg" />
  <img alt="Pages" src="https://github.com/passlife02/kotoba/actions/workflows/pages.yml/badge.svg" />
  <img alt="Release" src="https://img.shields.io/github/v/release/passlife02/kotoba" />
</p>

<p align="center">
  <a href="README.en.md">English</a> ·
  <a href="https://passlife02.github.io/kotoba/">在线体验</a> ·
  <a href="https://github.com/passlife02/kotoba/releases/latest">下载最新版</a> ·
  <a href="docs/PACKAGING.md">打包发布</a> ·
  <a href="docs/ROADMAP.md">Roadmap</a> ·
  <a href="CONTRIBUTING.md">参与贡献</a>
</p>

| 词库 | 复习翻卡 |
| --- | --- |
| ![词库](screenshots/vocabulary.png) | ![复习](screenshots/review.png) |

| 新学 · 先测后学 | 小测 · 即时反馈 |
| --- | --- |
| ![新学](screenshots/study.png) | ![小测](screenshots/quiz.png) |

| 学习统计 | 深色主题 |
| --- | --- |
| ![统计](screenshots/stats.png) | ![深色](screenshots/dashboard-dark.png) |

> 移动端截图见 [`screenshots/mobile.png`](screenshots/mobile.png)。

## 三种安装形态

| 形态 | 产物 | 说明 |
| --- | --- | --- |
| Windows 便携版 | Release 附件 `Kotoba-0.1.0-win-x64.exe` | Electron，无需安装 Node；双击即用，离线可用 |
| Android | Release 附件 `Kotoba-v0.1.0-android-debug.apk` | Capacitor，debug 签名可直接侧载；离线可用 |
| Web / PWA | [在线体验](https://passlife02.github.io/kotoba/) 或 `npm run build:web` | 可「添加到主屏幕」，首次访问后离线缓存 |
| 源码服务版 | `npm start` | 可播放牌组 27,000 条音频、连接 AI 私教 |

下载入口：[最新 Release](https://github.com/passlife02/kotoba/releases/latest)。

离线安装版内置 11MB 词库，学习进度存在 IndexedDB，FSRS 在浏览器内计算，发音调用设备系统 TTS。牌组音频与在线 AI 只在服务版可用。完整构建、签名与发布步骤见 [docs/PACKAGING.md](docs/PACKAGING.md)。

## 项目背景

日语学习者通常有三类工具：Anki 牌组内容扎实但查词、统计和移动端体验割裂；背单词 App 交互顺滑但词库封闭、广告和订阅多；在线课程完整但需要持续联网。

Kotoba 想解决的是「**内容可控 + 复习科学 + 跨端可安装 + 数据不出本机**」这四件事：

- 词库直接来自开放的 JLPT 一万词牌组，释义、例句、振假名和音调都保留；
- 复习交给 FSRS，而不是简单的「认识/不认识」；
- 同一份前端可出 Windows 便携版、Android APK 和可离线 PWA；
- 服务版与安装版都不需要账号，学习记录只存在本机。

这个项目不是要替代 Anki 或 Duolingo，而是给「想认真背词、又不想被平台绑定」的人一个顺手的工作台。

## 为什么是它

- **内容现成、可追溯**：词条、例句、简繁释义和真人 / VOICEPEAK 音频来自 egg rolls 的 JLPT 一万词牌组（CC BY-NC 4.0），导入后即可学。
- **真的会安排复习**：每个词是一张 FSRS 卡片，四档自评决定下次到期时间；学习中的卡片会用分钟级步骤巩固。
- **日语专属体验**：振假名、音调标记、罗马音、点词看例句与关联词、单词/例句音频，缺失音频时自动退回日语 TTS。
- **本地优先**：服务版写入本机 SQLite，安装版写入 IndexedDB；没有账号、没有云端，AI 密钥只保存在本机。
- **AI 可替换**：任何 OpenAI 兼容接口都能接入；未配置时词库、复习、统计、本地讲解照常可用。
- **可打包、可离线**：同一套前端可出 Windows exe、Android APK 与 PWA，内置词库不依赖服务器。

## 功能

### 学习台
今日新词 / 待复习双进度环、连续学习天数、JLPT 等级进度、每日一句（按日期轮换）、半年热力图、近 7 天节奏、近 30 天正确率。

### 词库
10,654 个词条，支持关键词（汉字 / 假名 / 罗马音 / 中文释义）、JLPT 等级、词频（高 / 中 / 低）、词性、学习状态、收藏筛选与多种排序；点击打开词条抽屉，查看读音、音调、词性、简繁释义、补充说明、例句、近义 / 反义与发音。

### 新学（先测后学）
先看例句空格和四个释义选项猜词义，再核对词条，最后四档自评交给 FSRS；键盘 `1–4` 选择，`1–4` 自评；一轮结束显示先测正确率与用时。

### 复习
到期队列 + 空格翻面卡片（WAAPI 翻转、7° 回弹、减少动效时直接切换）；翻面后按 `1–4` 评分，按钮上直接显示下次间隔。

### 小测
五种题型：看日选中、看中选日、听音选义、拼写读音、例句填空。服务端出题与判分，答错进入错题本；必须作答才能进入下一题。

### 统计
一年热力图（全年记录 / 有记录天数 / 最长连续 / 单日最高）、未来 7 天复习预测、近 14 天节奏、记忆状态分布、等级进度、错题本。

### AI 私教（可选）
OpenAI 兼容 Provider Adapter（Base URL / 模型 / API Key），支持对话、单词讲解与学习计划；未配置时提供**本地词条讲解**（词义、词性、例句、关联词），不消耗 token。

### 设置
昵称、目标等级、每日新词/复习上限、主题（跟随系统 / 浅色 / 深色）、振假名、音调、减少动效、自动发音、TTS 语速与音色、AI 配置与连接测试、JSON 导出、重置进度 / 全部数据。

### 离线安装版
Windows / Android / PWA 共用离线后端：内置 `data/jlpt.json`、IndexedDB 保存卡片与复习记录、`ts-fsrs` 在浏览器内调度、系统 TTS 朗读。第一次打开后即可断网学习；不再需要启动本地服务。

## 源码运行（服务版）

需要 **Node.js 24+**（`ts-fsrs` 要求，内置 `node:sqlite`）。

```bash
npm install
npm run build
npm start
```

打开 <http://127.0.0.1:5178>。首次启动会自动建表并导入词库（约 1 秒）。

开发模式：

```bash
npm run dev
# 前端 http://127.0.0.1:5173
# API  http://127.0.0.1:5178
```

一键启动（Windows）：双击 `start.bat`，或运行 `.\start.ps1`。

> 如果 `npm install` 因环境限制在安装脚本处失败，可改用 `npm install --ignore-scripts`。
> 如果所在环境禁止 Vite 启动 esbuild 子进程，请先在有权限的终端执行 `npm run build`，再用 `npm start` 只跑 Node 服务。

### 音频

服务版优先读取牌组音频目录，按以下顺序解析：

1. 应用内「设置 → 数据 → 音频目录」（`media.root`）；
2. 环境变量 `MEDIA_ROOT`；
3. 项目下的 `media/` 目录。

例如把自己的牌组目录指过去：

```powershell
$env:MEDIA_ROOT = "D:\anki-jlpt-decks-main\deck-source\medias"
npm start
```

音频不会被复制进项目，服务端按文件名直接读取并缓存。目录不可用时，单词与例句会退回浏览器日语 TTS（建议 Edge）。离线安装包（exe/APK/PWA）不读取这些文件，统一使用设备 TTS。

## 配置说明

### 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | `5178` | 服务版监听端口 |
| `HOST` | `127.0.0.1` | 只监听本机；改成 `0.0.0.0` 前请自行加访问控制 |
| `MEDIA_ROOT` | `media/` | 牌组音频目录 |
| `DB_PATH` | `data/app.db` | SQLite 路径 |

复制 `.env.example` 为 `.env` 后修改；应用不会自动加载 `.env`，请在启动命令前设置环境变量。

### AI 私教

服务版在「设置 → AI 私教」填写 OpenAI 兼容的 Base URL、模型和 API Key 后启用：

- 例如 `https://api.deepseek.com/v1` + `deepseek-chat`；
- 密钥只存本机 SQLite，导出备份时会被剔除；
- 离线安装版不连接在线模型，保留本地词条讲解。

### 离线 / 服务模式

不需要手动配置。构建脚本通过 `VITE_APP_MODE=local` 切换：

- `npm start` / `npm run build` → 服务版；
- `npm run build:web` / `build:desktop` / `build:android` → 离线版。

## 打包

```bash
# Windows 便携版（Electron）
npm run desktop:build        # release/Kotoba-0.1.0-win-x64.exe

# Android（需要 JDK 21 + Android SDK 36，见 docs/PACKAGING.md）
npm run android:sync
cd android && ./gradlew assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk

# Web / PWA（相对路径 + HashRouter）
npm run build:web            # dist/ 可直接静态托管
```

推送到 GitHub 后：

- `main` 分支自动跑 CI 和 GitHub Pages；
- 打 `v0.1.0` 标签会触发 Release 工作流，自动上传 exe、APK 和 web zip。

详细步骤、签名、SmartScreen、Android 中文路径与常见问题都在 [docs/PACKAGING.md](docs/PACKAGING.md)。

## 技术栈

- 前端：React 19 · TypeScript 5.9 · Vite 7 · 原生 CSS 设计系统（`src/styles/index.css`）
- 后端：Express 5 · `node:sqlite`（WAL）
- 复习算法：`ts-fsrs`（FSRS，四档评分、短时学习步骤）
- 内容：Anki JLPT 一万词 v3.5（CC BY-NC 4.0），由 `tools/build_dataset.py` 解析
- AI：OpenAI 兼容 `/chat/completions`，Provider Adapter 隔离
- 桌面 / 移动：Electron 45 · Capacitor 8 · `@capacitor-community/text-to-speech`
- 离线数据：内置 `data/jlpt.json` + IndexedDB；PWA 使用 Manifest + Service Worker

## 目录

```text
.
├─ server/                  # Express API、SQLite、FSRS、题库、AI 适配器
│  ├─ index.mjs
│  ├─ db.mjs / seed.mjs
│  └─ lib/                  # srs / quiz / words / kana / ai
├─ src/                     # React 前端（服务版 / 离线版共用）
│  ├─ components/           # 布局、词条抽屉、热力图、搜索面板、翻卡…
│  ├─ pages/                # 学习台、词库、新学、复习、小测、统计、AI、设置
│  ├─ lib/                  # API、类型、音频/TTS、应用上下文
│  │  ├─ local/             # 离线后端：IndexedDB、FSRS、出题、统计
│  │  └─ http-api.ts        # 服务版 API
│  └─ styles/index.css      # 设计令牌与组件样式
├─ electron/                # Electron 主进程（静态服务 + 窗口）
├─ android/                 # Capacitor Android 工程
├─ .github/workflows/       # CI / Pages / Release
├─ data/                    # jlpt.json、app.db（运行时生成）、媒体清单
├─ docs/                    # PRD、架构、数据库、API、打包、路线图、许可证…
├─ tests/                   # FSRS 与假名罗马音单元测试
├─ tools/                   # 词库构建、截图、CDP 交互验收脚本
├─ release/                 # 本机构建产物（gitignore）
└─ dist/                    # 当前构建产物
```

## 数据结构（词条）

```json
{
  "headword": "高校",
  "kana": "こうこう",
  "pitch": "⓪",
  "posLabels": ["名词"],
  "defSC": "高中",
  "defTC": "高中",
  "plus": "「高等学校」の略",
  "audio": "高校_コーコー━_0_NHK-2016-260118.mp3",
  "segments": [{ "t": "高校" }],
  "sentences": [
    {
      "type": "例",
      "kanji": "妹は高校に通っています",
      "segments": [
        { "t": "妹", "r": "いもうと" },
        { "t": " 高校", "r": "こうこう", "hi": true }
      ],
      "defSC": "妹妹在上高中",
      "audio": "voicepeak-…-260118.mp3"
    }
  ],
  "level": "N5"
}
```

## 快捷键

| 键 | 作用 |
| --- | --- |
| `Ctrl/⌘ + K` | 全局搜索（词条 + 页面） |
| `1–4` | 新学：选释义 / 自评；复习：评分；小测：选项 |
| `Space` | 复习翻面 |
| `Enter` | 小测提交 / 下一题；复习翻面 |
| `Esc` | 关闭抽屉、搜索面板、弹窗 |

## 测试

```bash
node tests/srs.test.mjs
node tests/kana.test.mjs
# 或 npm test（需要允许 node --test 启动子进程）
```

真实执行结果见 [`docs/DEV_STATUS.md`](docs/DEV_STATUS.md)。

## 内容来源与许可

- 词条、例句、释义、音频：**egg rolls · JLPT N1-N5 一万词 v3.5**，[原仓库](https://github.com/5mdld/anki-jlpt-decks)，**CC BY-NC 4.0**。
- 本项目代码：MIT。
- 因为内容是非商业许可，**整个项目仅限个人、非商业学习使用**；不得直接售卖牌组或把内容整合进付费产品。
- 界面语言参考 Sakurairo（GPL-2.0）与 VerbaGather（MIT），但未复制其代码或受保护素材；详见 [`docs/LICENSE_AUDIT.md`](docs/LICENSE_AUDIT.md)。

## 已知边界

- 安装包是**离线版**：不内置 27,000 条牌组音频，发音使用设备系统 TTS；牌组音频只在服务版可用。
- Android 当前为 **debug 签名 APK**，可侧载但不能直接上架；上架需自行配置 release 签名与 AAB。
- Windows exe **未做代码签名**，首次运行可能触发 SmartScreen；正式分发请配置证书。
- 没有官方真题、语法库、听力精听与口语评测；词库是 JLPT 词汇，不等于完整应试课程。
- AI 只在服务版可用；离线版保留本地词条讲解。
- 单用户、无账号、无多设备同步；服务版默认只监听 `127.0.0.1`。
- Electron GUI 未能在开发沙箱中启动验证（无桌面会话）；产物、asar 内容与离线前端已分别验证。

## 文档

- [GitHub 发布清单](docs/GITHUB_PUBLISH.md)：仓库 Description、Topics、Pages、Release 步骤
- [使用手册](docs/USAGE.md) · [FAQ](docs/FAQ.md)
- [打包发布](docs/PACKAGING.md)：Windows / Android / PWA 构建、签名、常见问题
- [PRD](docs/PRD.md) · [架构](docs/ARCHITECTURE.md) · [数据库](docs/DATABASE.md) · [API](docs/API.md)
- [Roadmap](docs/ROADMAP.md) · [开发状态](docs/DEV_STATUS.md) · [环境检查](docs/ENVIRONMENT_CHECK.md)
- [许可证审计](docs/LICENSE_AUDIT.md) · [v0.1.0 发布说明](docs/releases/v0.1.0.md)
- [贡献指南](CONTRIBUTING.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全政策](SECURITY.md)

## Roadmap

见 [`docs/ROADMAP.md`](docs/ROADMAP.md)：语法 / 听力 / 阅读 → 真题与模拟考 → Flutter 客户端 → 账号与同步 → 内容后台与 MCP 自动开发。

## 参与贡献

欢迎提交 Issue、Bug 反馈、内容校对和 Pull Request。

- 开始前请读 [CONTRIBUTING.md](CONTRIBUTING.md)、[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)；
- 安全问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要公开贴 API Key 或用户数据；
- 适合第一次参与的方向：N5 语法条目、听力听写、更多测试、移动端细节、文档校对；
- Issue / PR 模板已放在 [.github](.github)。

## 支持项目

如果 Kotoba 对你的日语学习有帮助：

- 在 GitHub 上点一个 **Star**；
- 把仓库分享给正在备考 JLPT 的朋友；
- 提交真实使用反馈、词条勘误或 Pull Request；
- 在 Release 页面下载对应平台版本并试用。

## 联系方式

- Bug / 功能建议：[GitHub Issues](https://github.com/passlife02/kotoba/issues)
- 使用讨论与方向：[GitHub Discussions](https://github.com/passlife02/kotoba/discussions)

## 致谢

- egg rolls 与所有牌组贡献者（词条、例句、音频、模板）。
- FSRS 与 `ts-fsrs` 社区。
- Sakurairo、VerbaGather 两个开源项目提供的设计参考。
