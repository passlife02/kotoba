# DEV_STATUS — Kotoba 言葉

最后更新：2026-11-28  
版本：v0.1.0（Web + Windows + Android 离线版）

## 1. 已完成

### 工程
- [x] Vite 7 + React 19 + TypeScript（strict）前端；Express 5 + `node:sqlite` 后端。
- [x] 类型检查、生产构建、生产静态托管、SPA 回退。
- [x] 本地 npm 缓存与 `--ignore-scripts` 安装兼容（受限环境）。
- [x] 一键启动脚本 `start.ps1` / `start.bat`。
- [x] AGENTS.md、README、PRD、架构、数据库、API、路线图、环境检查、许可证审计。

### 内容
- [x] 解析 Anki 牌组：10,654 词（N5 807 / N4 757 / N3 1,818 / N2 3,214 / N1 4,058）。
- [x] 18,215 条例句（例 16,014 / 関 1,133 / 対 1,068）。
- [x] 27,097 条音频引用；逐条比对磁盘 **0 缺失**（磁盘 27,100 个文件）。
- [x] 振假名分段、目标词高亮、音调、词性、简繁释义、词频分层。
- [x] 种子导入约 0.3 秒，单事务。

### 学习闭环
- [x] 学习台：今日新词/复习环、等级进度、每日一句、半年热力图、近 7 天、正确率。
- [x] 词库：搜索、等级/词频/词性/状态筛选、排序、分页、收藏、词条抽屉、音频。
- [x] 新学：先测后学（四选一）、揭示、四档自评、键盘 1–4、总结。
- [x] 复习：到期队列、翻卡（WAAPI 550ms + 7° 过冲）、四档间隔、键盘。
- [x] 小测：5 种题型、服务端判分、随机选项、错题本、必须作答。
- [x] 统计：一年热力图、7 天预测、14 天趋势、记忆状态、等级进度、错题 Top。
- [x] AI：Provider Adapter、对话、历史、本地讲解降级、连接测试。
- [x] 设置：目标/上限/主题/振假名/音调/减少动效/发音/TTS/AI/导出/重置。
- [x] 浅色 + 深色；桌面 + 390px 移动端；减少动效。

### 打包与离线
- [x] 离线后端 `src/lib/local/`：内置词库、IndexedDB、FSRS、题库、统计、本地讲解。
- [x] Windows Electron 便携版（`release/Kotoba-0.1.0-win-x64.exe`）。
- [x] Android Capacitor 工程 + 原生 TTS 插件 + 自定义图标/启动图 + debug APK。
- [x] PWA：Manifest、Service Worker、图标，可部署 GitHub Pages 并「添加到主屏幕」。
- [x] GitHub Actions：CI、Pages、Release（tag 自动上传 exe/APK/web zip）。
- [x] 修复 `start.ps1` 无 BOM 导致 Windows PowerShell 解析中文失败的问题。
- [x] Android SDK 36 安装到工作区 `.android-sdk`，绕过 `Program Files` 不可写与 AGP 中文路径限制。

## 2. 真实验证记录

| 项 | 命令 / 方式 | 结果 |
| --- | --- | --- |
| 词库构建 | `python tools/build_dataset.py` | 10,654 词 / 18,215 例句；0 缺失音频 |
| 种子导入 | 首次启动 | 267ms（10,654 词 + 18,215 例句） |
| 类型检查 | `node node_modules/typescript/bin/tsc --noEmit` | 退出码 0 |
| 生产构建 | `npm run build` | 服务版 JS 415.66 kB（gzip 130.40），CSS 63.50 kB（gzip 12.41） |
| 离线构建 | `npm run build:web` | 相对路径资源；JS 437.31 kB（gzip 138.23）；`dist/data/jlpt.json` 11.2MB |
| 单元测试 | `node tests/srs.test.mjs` | 4/4 通过 |
| 单元测试 | `node tests/kana.test.mjs` | 3/3 通过 |
| API 冒烟 | `/api/health`、`/api/meta`、`/api/words`、`/api/dashboard`、`/api/study/queue`、`/api/study/grade`、`HEAD /media/...` | 全部 200 / 正常 JSON |
| 音频 | `HEAD /media/高校_コーコー━_0_NHK-2016-260118.mp3` | 200 |
| 交互验收 | CDP（`tools/probe.mjs`） | 移动端 `innerWidth=390, scrollWidth=390`；先测/揭示/评分、翻卡、小测作答、词条抽屉、Ctrl+K 搜索、深色切换均可用；控制台 0 错误 |
| 视觉验收 | `screenshots/` | 桌面浅色/深色、词库、新学、复习、小测、统计、词条、移动端 |
| 离线模式 | CDP（`tools/probe-local.mjs`，5180 静态服务） | 加载 10,654 词；新学→评分；刷新后 IndexedDB 进度保留（1 词）；小测作答；Service Worker=1；390px 无溢出；控制台 0 错误 |
| Windows 打包 | `npm run desktop:build` | `release/Kotoba-0.1.0-win-x64.exe` 107MB；asar 内含 `dist/index.html`、`data/jlpt.json`、`electron/main.cjs` |
| Android 打包 | `gradlew assembleDebug` | `app-debug.apk` 7.4MB；package `app.kotoba.japanese`；versionName `0.1.0`；label `Kotoba 言葉`；targetSdk 36；APK 内 `assets/public/data/jlpt.json` 11.2MB |
| 服务版回归 | CDP（`tools/probe.mjs`） | 重构后全页面与移动端通过，控制台 0 错误 |
| GitHub 发布 | `git push` + Actions | 仓库 `passlife02/kotoba`；CI / Release 成功；`v0.1.0` 三个附件已上传；Pages #5 部署成功：<https://passlife02.github.io/kotoba/> |

## 3. 未完成 / 已知问题

| 问题 | 影响 | 计划 |
| --- | --- | --- |
| 没有 Flutter 原生客户端 | 已有 Electron / Android WebView 包装，但不是 Flutter | M4 |
| 无账号、无多设备同步 | 安装版进度只在本机 IndexedDB | M4 |
| 安装包不含 27k 牌组音频 | 使用设备 TTS；音色依赖系统语音包 | 后续做分级音频包下载 |
| Android 是 debug 签名 | 可侧载，不能直接上架应用商店 | 配置 release keystore / AAB |
| Windows exe 未签名 | SmartScreen 提示 | 购买代码签名证书 |
| Electron GUI 未在开发会话中运行 | 沙箱无桌面，无法截图确认窗口 | 在真实桌面双击验证 |
| APK 未在真机/模拟器安装 | 只验证了构建与包内容 | 用 `adb install` 做真机冒烟 |
| 无语法 / 听力精听 / 阅读 / 口语 / 作文 | 不是完整应试课程 | M2 |
| 无官方真题与模拟考 | 不能替代考试训练 | M3（需授权内容） |
| AI 只在服务版可用 | 离线版只有本地词条讲解 | M2/M5 |
| AI 无流式输出、无内容校验流水线 | 生成内容质量靠提示词 | M2/M5 |
| 学习步骤为分钟级（1/5/10m） | 10 分钟内可能再次到期 | 后续设置项 |
| 服务版音频默认路径为本机牌组目录 | 换机需改设置或 `MEDIA_ROOT` | 文档已说明 |
| 受限沙箱下无法直接 `npm run dev` / 构建 | 需要完整权限或先构建再 `npm start` | 与产品无关，见环境检查 |
| 数据库无版本化迁移 | 升级结构需手工处理 | 多用户前补齐 |

## 4. 风险

- **许可风险**：内容 CC BY-NC 4.0，任何商业化（售卖、付费墙、广告）都不合规。
- **内容质量**：词库来自社区整理，个别释义/音调可能有误；界面上未做逐条人工校对标记。
- **AI 风险**：模型输出可能不准确；已在 UI 写明「AI 回答只是练习参考，不要当作官方真题或评分」。
- **数据风险**：无云备份；用户需自行导出 JSON 或复制 `data/app.db`。

## 5. 下一步（按优先级）

1. KOT-101 语法知识点 + N5 语法练习（M2）。
2. KOT-103 听力播放器与听写（复用 27k 例句音频）。
3. KOT-104 阅读与点词查询。
4. KOT-105 AI 出题 + JSON Schema 校验。
5. KOT-201 Flutter 客户端骨架 + `/api/v1` 契约。
6. KOT-202 账号与 Outbox 同步。

## 6. 变更记录

### v0.1.0 · 2026-11-28
- 首个可运行版本：词库、先测后学、FSRS 复习、五类小测、统计、AI 适配器、设置。
- 修复：先测干扰项释义丢失、答错时正确项未高亮、翻卡内容溢出、带文字音频按钮挤压、热力图月份标签重叠、移动端底栏透明度。
- 验证：tsc / build / 7 个单元测试 / CDP 交互验收 / 9 张截图。
