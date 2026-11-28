# API — Kotoba 言葉

Base URL：`http://127.0.0.1:5178`  
格式：JSON；时间戳为毫秒整数；错误统一 `{ "error": "可读信息", "code"?: "..." }`。

## 1. 约定

- 所有内容接口无需鉴权（单用户本地服务）。
- `POST` / `PUT` 请求体为 JSON。
- 列表接口返回 `{ items, total, page, pageSize, hasMore? }` 或带 `meta`。
- 媒体接口返回二进制，不经过 JSON。
- 当前没有 `/v1` 前缀；为未来 Flutter 客户端保留加前缀的空间。

## 2. 元信息

### `GET /api/health`

```json
{ "ok": true, "uptimeMs": 12345, "app": "Kotoba" }
```

### `GET /api/meta`

返回应用信息、语言、考试与统计：

```json
{
  "app": { "name": "Kotoba", "nativeName": "言葉", "version": "0.1.0" },
  "languages": [{ "id": "ja", "name": "日语" }],
  "exams": [{ "id": "jlpt-n5", "level_label": "N5", "words": 807 }],
  "counts": { "words": 10654, "sentences": 18215 },
  "media": { "root": "...", "configured": true },
  "source": { "name": "egg rolls · JLPT N1-N5 一万词 v3.5", "license_name": "CC BY-NC 4.0" }
}
```

## 3. 词库

### `GET /api/words`

| 参数 | 说明 |
| --- | --- |
| `q` | 匹配 headword / kana / romaji / 简繁释义 |
| `level` | `N5`…`N1`（默认 all） |
| `freq` | `高频` / `中频` / `低频` |
| `pos` | 词性关键词（JSON 内匹配） |
| `status` | `new` / `learning` / `review` / `relearning` / `favorite` |
| `tag` | 标签关键词（如 `カタカナ語`） |
| `sort` | `default` / `frequency` / `kana` / `newest` |
| `page`, `pageSize` | 默认 1 / 40，最大 100 |

返回：

```json
{
  "items": [{ "id": "...", "headword": "高校", "kana": "こうこう", "defSC": "高中", "level": "N5", "state": 0, "favorite": false }],
  "total": 10654,
  "page": 1,
  "pageSize": 40,
  "hasMore": true
}
```

### `GET /api/words/facets`

返回等级、词频、词性的计数，用于筛选器。

### `GET /api/words/:id`

完整词条：segments、sentences（含 audio）、plus、tags、收藏状态；已学习时附带 `schedule`（四档预览）。

### `POST /api/words/:id/favorite`

切换收藏，返回 `{ "favorite": true }`。

## 4. 学习

### `GET /api/study/queue?kind=new|review&limit=20`

- `new`：从未学过的词，受目标等级与每日上限约束；每项带 `pretest`（四选一）与 `promptSentence`。
- `review`：`due_at <= now` 的卡片，每项带 `preview`（四档间隔文案）。

```json
{
  "kind": "new",
  "items": [
    {
      "id": "...", "headword": "高校", "kana": "こうこう", "defSC": "高中",
      "pretest": { "options": [{ "key": "0", "label": "高中" }], "answerKey": "0" },
      "promptSentence": { "kanji": "妹は高校に通っています", "segments": [] }
    }
  ],
  "meta": { "dailyNew": 20, "newToday": 3, "remaining": 17 }
}
```

### `POST /api/study/grade`

```json
{ "wordId": "...", "rating": 3, "mode": "study", "durationMs": 4200 }
```

返回：

```json
{ "wordId": "...", "rating": 3, "dueAt": 1795848194547, "label": "5 分钟", "state": 1, "stability": 2.3, "difficulty": 2.1, "scheduledDays": 0 }
```

### `POST /api/study/session`

```json
{ "kind": "study", "startedAt": 0, "endedAt": 0, "total": 20, "correct": 15, "newCount": 20, "reviewCount": 0, "durationMs": 600000 }
```

## 5. 学习台与统计

### `GET /api/dashboard`

返回：

```json
{
  "plan": { "dailyNew": 20, "newToday": 3, "newRemaining": 17, "due": 12, "reviewToday": 8 },
  "targets": ["N5"],
  "accuracy30": 82,
  "totalWords": 10654,
  "totalLearned": 120,
  "streak": 5,
  "maxStreak": 9,
  "activeDays": 22,
  "heatmap": [{ "date": "2026-11-28", "count": 12 }],
  "recent": [{ "date": "2026-11-28", "total": 20, "correct": 17 }],
  "levels": [{ "level": "N5", "total": 807, "learned": 120, "pct": 15 }],
  "dailySentence": { "word": {}, "sentence": {} },
  "mediaReady": true
}
```

### `GET /api/stats`

返回累计复习、正确率、学习时长、一年热力图、7 天预测、14 天趋势、记忆状态、等级进度、错题 Top。

## 6. 小测

### `GET /api/quiz?levels=N5,N4&count=10&types=jp2cn,cn2jp,listening,spelling,fill`

题目不含答案：

```json
{
  "questions": [
    { "id": "uuid", "type": "jp2cn", "wordId": "...", "prompt": { "title": "这个单词是什么意思？", "text": "高校" }, "options": [{ "key": "0", "label": "高中" }] }
  ],
  "meta": { "levels": ["N5"], "count": 10 }
}
```

### `POST /api/quiz/grade`

```json
{ "id": "uuid", "answer": "0" }
```

返回 `correct`、`answerKey`、`word`（含例句）与拼写题的 `revealed`；答错写错题本。

## 7. AI

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/ai/status` | 是否已配置、模型名 |
| POST | `/api/ai/chat` | `{ messages: [{role, content}] }` → `{ content, model }` |
| GET | `/api/ai/history` | 最近 50 条对话 |
| DELETE | `/api/ai/history` | 清空对话 |
| GET | `/api/ai/explain/:wordId` | 本地讲解（不调用模型） |

错误码：`AI_NOT_CONFIGURED`（未配置）、`AI_UPSTREAM`（上游错误）、`AI_TIMEOUT`（45s 超时）、`AI_BAD_RESPONSE`。

## 8. 设置与数据

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/settings` | 设置 + 密钥掩码 + 媒体路径 |
| PUT | `/api/settings` | 部分更新；`ai.apiKey = "••••••"` 表示不修改 |
| POST | `/api/settings/test-ai` | 先保存 AI 配置，再发一条最小请求 |
| GET | `/api/export` | 下载 JSON 备份（不含密钥） |
| POST | `/api/reset` | `{ scope: "progress" \| "all" }` |
| GET | `/api/media/status` | 音频目录、文件数 |

## 9. 媒体

### `GET /media/:name`

按文件名读取 `MEDIA_ROOT` 下的音频，`Cache-Control: public, max-age=31536000, immutable`。文件名中的空格、`#`、日文等由前端 `encodeURIComponent` 处理；服务端只取 basename，防目录穿越。

## 10. 限制

- 无鉴权：默认只监听 `127.0.0.1`；如需局域网访问，必须自行加反向代理与访问控制。
- 无版本前缀：接入 Flutter 客户端时建议加 `/api/v1`。
- 小测答案保存在进程内存，重启后旧题失效（30 分钟 TTL）。
