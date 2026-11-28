# ARCHITECTURE — Kotoba 言葉

## 1. 背景与决策

原始方案（`语言平台1/2.docx`）建议 Flutter 客户端 + FastAPI + PostgreSQL + Redis + Docker，按 12 个阶段推进。实际开发环境只具备 Node.js、Python、Git 与浏览器：**没有 Flutter / Dart / Docker / PostgreSQL / Redis / ffmpeg**，安装完整跨端工具链需要数 GB 与管理员权限。

因此第一阶段做如下收敛，并保留向原方案演进的空间：

| 原方案 | 当前实现 | 理由 |
| --- | --- | --- |
| Flutter 手机 + 桌面 | React Web（响应式，桌面 + 手机浏览器） | 零安装即可验证学习闭环；API 可被未来 Flutter 客户端直接复用 |
| FastAPI + PostgreSQL | Express 5 + `node:sqlite` | 本机单人使用，SQLite 足够；Node 与前端同构，启动成本低 |
| Redis / Celery | 无 | 无后台任务；AI 调用同步执行 |
| 单一语言（日语） | 统一 `languages` / `exams` 模型 | 未来加英语、韩语只需加配置与内容 |
| 在线账号 | 本地游客 | 数据不出本机；账号与同步在路线图 |

这不改变原方案的核心原则：**学习引擎统一、语言能力插件化、考试体系配置化、AI 能力可替换。**

## 2. 总体结构

```text
┌──────────────────────────── 浏览器 ────────────────────────────┐
│  React 19 + TypeScript + Vite                                  │
│  Layout / Dashboard / Vocabulary / Study / Review / Quiz /     │
│  Stats / Tutor / Settings / SearchPalette / WordSheet          │
│  AppProvider（设置、主题、toast、dashboard 摘要）               │
└───────────────┬────────────────────────────────────────────────┘
                │ fetch /api/*  fetch /media/*
┌───────────────▼────────────────────────────────────────────────┐
│  Express 5（server/index.mjs）                                  │
│  ┌────────────┬────────────┬────────────┬─────────────────────┐ │
│  │ words      │ study      │ quiz       │ stats/dashboard     │ │
│  │ meta       │ settings   │ ai         │ media/export/reset  │ │
│  └────────────┴────────────┴────────────┴─────────────────────┘ │
│  lib: srs(ts-fsrs) · words · quiz · ai · kana                  │
│  db: node:sqlite（WAL） + seed（data/jlpt.json）               │
└───────────────┬────────────────────────────────────────────────┘
                │ 文件读取
        ┌───────▼────────┐        ┌──────────────────────┐
        │ data/app.db    │        │ deck-source/medias   │
        │ 内容 + 用户数据 │        │ 27,100 条音频        │
        └────────────────┘        └──────────────────────┘
```

## 3. 领域模型

```text
Language (ja)
└── Exam (JLPT N5…N1)
    └── Vocabulary (10,654)
        ├── Sentence × 1–4   （例 / 関 / 対）
        └── UserVocabulary   （FSRS 状态，每个用户/词一条）
              └── ReviewRecord × N
```

- **Language** 与 **Exam** 分离：考试是语言的配置，不是新的语言。
- **Vocabulary** 使用牌组原始 GUID 作为主键，重建词库不会打断学习记录。
- 日语特有字段（kana、pitch、segments、romaji、pos）通过 `metadata` 与专用列承载，不污染通用字段。
- 未来韩语可复用 `vocabulary` 主表，只增加韩语扩展字段；英语的 IPA/英美发音同理。

## 4. 学习引擎（FSRS）

- 依赖 `ts-fsrs`，参数：`enable_short_term: true`、learning steps `1m/5m/10m`、relearning `10m`、最大间隔 3650 天、目标保留率 0.9。
- 每个词在 `user_vocabulary` 中保存：state / stability / difficulty / due_at / reps / lapses / learning_steps / scheduled_days。
- 四档评分：1 忘记、2 有点难、3 记住、4 太简单；按钮显示下一次间隔。
- 新学队列：从未出现过的词，限制目标等级 + 每日上限（`study.dailyNew`）。
- 复习队列：`due_at <= now`，按到期时间升序，`study.dailyReview` 限制一次拉取量。
- 每次评分写入 `review_records`（前后状态、稳定度、难度、耗时），并更新卡片。
- 学习中的短时步骤会让卡片在 1–10 分钟后再次到期，符合 Anki 的当日巩固习惯；不接受短时复习的用户可在后续版本关闭 `enable_short_term`。

## 5. 出题引擎（服务端判分）

- 五种题型：`jp2cn`、`cn2jp`、`listening`、`spelling`、`fill`。
- 题目在服务端生成并写入内存 `Map`（30 分钟 TTL），返回给客户端的题目**不包含答案**。
- 干扰项来自同等级词库，过滤重复释义；每道题单独洗牌，避免整轮出现固定干扰项。
- 提交后返回正确性、正确选项、词条摘要与例句；答错写 `mistakes`。
- 拼写题接受平假名 / 片假名 / 罗马音；统一转平假名并忽略空白与标点。

## 6. AI Provider

```text
settings(ai.enabled, baseUrl, model, apiKey)
        │
        ▼
server/lib/ai.mjs  ──POST {baseUrl}/chat/completions──▶  任意 OpenAI 兼容服务
        │
        ├─ 成功：返回 content，写入 ai_messages
        └─ 失败：AI_NOT_CONFIGURED / AI_UPSTREAM / AI_TIMEOUT，前端显示可读错误
```

- 系统提示词限定：中文讲解、日语保留假名、先结论后例子、不编造真题与出处。
- 未配置或失败时，`/api/ai/explain/:wordId` 用本地词库拼出讲解，AI 页面也可退化为查词。
- 密钥只存在本机 SQLite；设置接口只返回掩码；导出时剔除密钥。

## 7. 音频与 TTS

- `/media/:name` 从 `MEDIA_ROOT`（settings > env > 默认路径）按文件名读取，带一年缓存头。
- 前端 `AudioButton` 优先播放牌组音频；文件缺失、加载失败或目录未配置时退回 Web Speech API（ja-JP）。
- 音色与语速来自设置；`SpeechSynthesisUtterance` 的 `lang` 固定 `ja-JP`。

## 8. 前端结构

```text
src/
├─ main.tsx / App.tsx        # Router + Provider
├─ lib/
│  ├─ api.ts                 # 类型化请求封装
│  ├─ types.ts               # 与 API 对齐的领域类型
│  ├─ app-context.tsx        # meta/settings/dashboard/theme/toast
│  ├─ audio.ts               # 本地音频 + TTS 降级
│  └─ utils.ts
├─ components/
│  ├─ Layout.tsx             # 侧栏折叠 / 顶栏 / 移动端底栏
│  ├─ WordSheet.tsx          # 词条抽屉 + 全局 openWord()
│  ├─ SearchPalette.tsx      # Ctrl/⌘+K 搜索
│  ├─ Heatmap.tsx            # SVG 日历热力图
│  ├─ ProgressRing.tsx / Ruby.tsx / AudioButton.tsx
│  └─ Modal.tsx / EmptyState.tsx
├─ pages/                    # 8 个一级页面
└─ styles/index.css          # 设计令牌 + 组件样式
```

- 路由：`/`、`/vocabulary`、`/study`、`/review`、`/quiz`、`/stats`、`/tutor`、`/settings`。
- 全局状态只放跨页共享的部分（设置、主题、dashboard 摘要、toast）；页面数据各自请求。
- 设计系统：CSS 变量控制浅/深色；玻璃卡片、樱花渐变、日文衬线体、克制动效；`prefers-reduced-motion` 与设置项都会关闭动画。

## 9. 离线安装模式

为了让 Windows / Android / PWA 能独立运行，前端在构建时切换后端：

| | `server`（默认） | `local`（打包） |
| --- | --- | --- |
| 开关 | `VITE_APP_MODE` 未设置 | `.env.desktop` / `.env.android` / `.env.web` 设为 `local` |
| 数据 | Express + SQLite | 内置 `data/jlpt.json` + IndexedDB |
| 复习 | 服务端 `ts-fsrs` | 浏览器内 `ts-fsrs` |
| 出题 | 服务端出题并判分 | 浏览器内出题并判分 |
| 发音 | 牌组音频 / TTS | 系统 TTS（Android 用原生插件） |
| 路由 | BrowserRouter | HashRouter（兼容 `file://` / 子路径） |
| AI | 可用 | 关闭，仅本地词条讲解 |
| 打包 | `npm start` | Electron / Capacitor / 静态 PWA |

实现位置：

```text
src/lib/http-api.ts          # 服务版
src/lib/local/backend.ts     # 离线版：查询、FSRS、统计、设置、导出
src/lib/local/db.ts          # IndexedDB
src/lib/local/quiz.ts        # 离线出题与判分
electron/main.cjs            # 临时端口静态服务 + BrowserWindow
android/                     # Capacitor 工程（TTS 插件、图标、启动图）
```

离线版与 HTTP 版共享同一套 `KotobaApi` 接口（`src/lib/api-types.ts`），新增能力时必须两边都实现，否则打包版会出现功能缺失。

## 10. 扩展点

1. **语言插件**：在 `server/lib` 增加 `languages/<code>.mjs`，提供分词、活用、音调、罗马音接口；`kana.mjs` 是日语实现的雏形。
2. **考试配置**：新增 `exams` 行 + 词库 `exam_id`，不需要改学习引擎。
3. **Flutter 客户端**：直接消费 `/api/v1`（当前 `/api` 加版本前缀即可），复用 FSRS 与出题接口。
4. **同步**：`user_vocabulary` / `review_records` 以 UUID + `updated_at` 作为增量同步基础；服务端为权威。
5. **内容后台 / MCP**：`/api/words` 已具备分页与筛选，可扩展为审核与发布接口。

## 11. 风险与权衡

- **单机 SQLite**：并发低、部署简单；多设备需要同步层。已通过导出 JSON 兜底。
- **短时学习步骤**：复习队列可能在 10 分钟后再次出现，对“每天只复习一次”的用户略吵；后续可加设置。
- **AI 依赖外部服务**：无 Key 时功能降级，不影响学习闭环。
- **内容许可**：CC BY-NC 4.0 限制商业使用；产品若转商业需替换词库或取得授权。
- **Web 而非原生**：移动端体验不如 Flutter，但可通过 PWA/Flutter 客户端逐步补齐。
