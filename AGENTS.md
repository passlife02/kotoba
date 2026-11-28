# AGENTS.md — Kotoba 言葉

本文件是这个项目的长期开发规则。任何 AI 开发代理（Codex / Claude Code / DSH 等）在修改代码前都必须先读它，再读 `README.md`、`docs/PRD.md`、`docs/ARCHITECTURE.md`、`docs/DEV_STATUS.md` 和 `docs/ROADMAP.md`。

## 1. 项目身份

Kotoba 是一个**本地优先**的日语 JLPT 学习平台：

- 内容：egg rolls JLPT 一万词 v3.5（10,654 词 / 18,215 条例句 / 27,097 条音频引用），CC BY-NC 4.0。
- 当前形态：Web（React + Express + SQLite），桌面与手机浏览器可用。
- 当前范围：日语词汇学习闭环（词库、先测后学、FSRS 复习、小测、统计、本地词条讲解、可选 AI 私教）。
- 目标形态：统一语言学习引擎 + 语言插件 + 考试配置，后续扩展英语、韩语与 Flutter 客户端。

## 2. 架构原则

必须遵守：

1. **学习引擎统一，语言能力插件化，考试体系配置化。** 不要把日语逻辑硬编码进词汇、复习、统计等通用模块。
2. **语言与考试解耦。** `languages` → `exams` → `vocabulary`，考试等级是配置而不是新的词表。
3. **日语特有能力放扩展层。** 振假名、音高、罗马音、活用、分词都应通过 `server/lib/kana.mjs` 或未来的 `language_plugins/japanese` 提供，不污染通用字段语义。
4. **AI 与语音都走 Provider Adapter。** 业务代码不得直接依赖某一家模型或 TTS 服务。
5. **本地优先。** 没有网络时，词库、复习、小测、统计必须可用；AI 失败不得阻塞学习。
6. **内容与用户数据分离。** 词库可重建，用户学习记录不可丢。
7. **答案不提前泄露。** 小测由服务端保留答案并判分，题目接口不返回 `answerKey`。

## 3. 开发纪律

开始前：

- 读 `docs/DEV_STATUS.md` 了解已完成与未完成项。
- 检查 `git status`，不要覆盖用户未提交的修改。
- 搜索现有实现，禁止重复造同一个模块。

开发时：

- 一次只聚焦一个任务；不顺手重构无关模块。
- 不伪造测试结果、构建结果或截图。
- 不把 Mock 数据写成真实数据，不把 AI 生成题目标注成官方真题。
- 不把 API Key、Token 或个人路径写进源码、提交记录或日志。
- 不引入未经许可证审查的内容或素材。
- 数据库结构变更必须同步更新 `docs/DATABASE.md` 并考虑迁移。

每次交付必须说明：完成项、修改文件、真实执行的命令与结果、未解决问题、风险、下一步。

## 4. 技术规范

### 前端

- React 19 + TypeScript strict；组件放 `src/components`，页面放 `src/pages`。
- 样式集中在 `src/styles/index.css` 的设计令牌与组件类中；新组件先复用已有类，避免散落内联魔法值。
- 所有 API 调用走 `src/lib/api.ts`，类型放 `src/lib/types.ts`。
- 交互必须可键盘操作；图表与热力图要有 `aria-label`；支持 `prefers-reduced-motion` 与设置里的「减少动效」。
- 中文界面用词统一：新学 / 复习 / 小测 / 词库 / 学习台。

### 后端

- Express 5，路由按资源分段；输入必须校验，错误统一返回 `{ error }`。
- 使用 `node:sqlite` 同步 API；写操作使用事务。
- 所有时间戳存毫秒整数（UTC 语义），日期展示在前端本地化。
- 用户数据以 `vocabulary_id` 为键；不允许在路由里直接拼 SQL 值。

### 内容

- 词条 ID 使用牌组原始 GUID；重建词库不得改变已学习卡片的关联。
- 重建数据集：`python tools/build_dataset.py`（需要原始牌组目录）。
- 种子导入：`node server/seed.mjs --force` 会清空词库与学习记录，仅用于初始化。

### 打包与运行模式

- 两套模式共用前端：
  - `server`（默认）：Express + SQLite，`npm start`，可用牌组音频与 AI。
  - `local`：内置 `data/jlpt.json` + IndexedDB + `ts-fsrs`，`VITE_APP_MODE=local`，用于 exe / APK / PWA。
- 新增 API 时必须同时实现 `src/lib/http-api.ts` 与 `src/lib/local/backend.ts`，否则打包版会功能缺失。
- 本地模式不得依赖 `/api`、`/media` 或 Node 专有模块；音频统一走 `playOrSpeak`（原生 TTS / Web Speech）。
- 打包构建：
  - `npm run build:desktop` / `build:android` / `build:web`；
  - `release/`、`.android-sdk/`、`android/app/build/`、`android/app/src/main/assets/public/` 都是生成物，不要提交。
- Android：
  - 需要 JDK 21、SDK platform 36 / build-tools 36；
  - 已设置 `android.overridePathCheck=true` 兼容中文路径；
  - 默认产出 debug APK，正式发布需自行配置 release keystore，禁止把密钥提交进仓库。
- Electron：
  - `electron/main.cjs` 用临时端口的本地静态服务加载 `dist`；不要开启 `nodeIntegration`。
  - 打包版为未签名便携 exe；正式分发需配置代码签名。
- PWA：更新离线资源时提升 `public/sw.js` 的 `CACHE` 版本，避免用户拿到旧缓存。
- CI：`.github/workflows/ci.yml`、`pages.yml`、`release.yml`；发布用 `git tag v*` 触发。

## 5. 数据与许可

- 内容：CC BY-NC 4.0，**仅限个人非商业使用**；界面与 README 必须保留署名与原仓库链接。
- 代码：MIT。
- 新增依赖前先看许可证；AGPL / GPL 代码不得直接并入。
- 不得分发官方真题、教材或未授权的词典、音频。
- 分发 exe / APK / PWA 同样受 CC BY-NC 约束：可免费分享，不得售卖或放进付费产品。

## 6. 测试与验收

最低要求：

```bash
node tests/srs.test.mjs
node tests/kana.test.mjs
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vite/bin/vite.js build
```

接口冒烟（服务启动后）：

```bash
curl http://127.0.0.1:5178/api/health
curl "http://127.0.0.1:5178/api/study/queue?kind=new&limit=3"
```

验收标准：

- 新学一轮可以完成（先测 → 揭示 → 四档自评）。
- 复习队列能到期、翻面、评分并更新 `due_at`。
- 小测答对 / 答错都有反馈，答错进入错题本。
- 统计页热力图、预测、趋势、等级进度有真实数据。
- 浅色 / 深色、桌面 / 390px 移动端无横向溢出。
- 浏览器控制台无未捕获异常。

## 7. 权限边界

允许：读代码、写代码、加测试、跑本地构建与测试、更新文档与任务状态。

需要人工确认：删除用户数据、重建词库、批量内容导入、修改许可证、推送主分支、发布构建。

禁止：把密钥写入源码、伪造测试结论、绕过许可证审查、把 AI 内容标成官方真题。

## 8. 常用命令

```bash
npm run dev        # Vite 5173 + API 5178
npm run build      # 服务版：类型检查 + 构建
npm start          # 生产服务（需先 build）
npm run build:web  # 离线 PWA
npm run build:desktop && npm run desktop:build
npm run android:sync
node server/seed.mjs --force
node tools/probe.mjs        # 需要完整权限；服务版 CDP 验收
node tools/probe-local.mjs  # 需要完整权限；离线版 CDP 验收
```

## 9. 完成标准

代码实现 + 验收标准满足 + 测试真实通过 + 文档更新 + 无明显安全 / 许可问题 + 已检查 diff + `docs/DEV_STATUS.md` 更新，才能标记完成。
