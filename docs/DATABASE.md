# DATABASE — Kotoba 言葉

数据库：`data/app.db`（SQLite，WAL 模式，`node:sqlite` 同步 API）。  
首次启动自动建表并从 `data/jlpt.json` 导入内容；用户数据与内容同库，但表级分离。

## 1. 表一览

| 表 | 类型 | 用途 |
| --- | --- | --- |
| `languages` | 内容 | 语言定义（当前 `ja`） |
| `exams` | 内容 | 考试等级（JLPT N5–N1） |
| `content_sources` | 内容 | 内容来源与许可证 |
| `vocabulary` | 内容 | 词条（10,654） |
| `sentences` | 内容 | 例句 / 关联 / 反义（18,215） |
| `settings` | 用户 | 设置键值（JSON） |
| `user_vocabulary` | 用户 | FSRS 卡片状态（每词一条） |
| `review_records` | 用户 | 每次评分日志 |
| `study_sessions` | 用户 | 学习/复习会话汇总 |
| `mistakes` | 用户 | 小测错题 |
| `favorites` | 用户 | 收藏 |
| `ai_messages` | 用户 | AI 对话历史 |

## 2. 内容表

### languages

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | TEXT PK | `ja` |
| `code` | TEXT UNIQUE | `ja` |
| `name` | TEXT | 中文名「日语」 |
| `native_name` | TEXT | 「日本語」 |
| `script_direction` | TEXT | `ltr` |

### exams

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | TEXT PK | `jlpt-n5`…`jlpt-n1` |
| `language_id` | TEXT FK | 指向 `languages` |
| `code` | TEXT UNIQUE | `JLPT_N5` |
| `name` | TEXT | `JLPT N5` |
| `level_label` | TEXT | `N5` |
| `sort_order` | INTEGER | N5=1 … N1=5 |
| `description` | TEXT | 等级说明 |
| `config_json` | TEXT | 词数等配置 |

### content_sources

| 字段 | 说明 |
| --- | --- |
| `id` | `eggrolls-jlpt10k` |
| `name` / `source_url` | 牌组名与原仓库 |
| `license_name` / `license_url` | `CC BY-NC 4.0` |
| `attribution` | 署名文本 |
| `commercial_use_allowed` | 0（禁止商业使用） |
| `redistribution_allowed` | 1（允许非商业再分发） |
| `verification_status` | `verified` |

### vocabulary

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | TEXT PK | 牌组 GUID |
| `language_id` / `exam_id` | TEXT | 语言与考试等级 |
| `headword` | TEXT | 汉字/书写形式 |
| `kana` | TEXT | 假名 |
| `romaji` | TEXT | 罗马音（种子时生成） |
| `pitch` | TEXT | 音调标记（①②③ / ⓪） |
| `pos` | TEXT | 原始词性（名 / [他動1]…） |
| `pos_labels` | TEXT JSON | 解析后的词性数组 |
| `def_sc` / `def_tc` | TEXT | 简/繁释义 |
| `plus` | TEXT | 补充说明 |
| `segments` | TEXT JSON | 带振假名的 headword 分段 |
| `plus_segments` | TEXT JSON | 补充说明的分段 |
| `audio` | TEXT | 单词音频文件名 |
| `frequency_class` | TEXT | 高频 / 中频 / 低频（N3+） |
| `jlpt_level` | TEXT | N5…N1 |
| `sort_order` | INTEGER | 全局顺序（等级内保持牌组顺序） |
| `deck_idx` | INTEGER | 牌组内序号 |
| `tags` | TEXT JSON | 原始标签 |
| `metadata` | TEXT JSON | sortKey 等 |
| `source_id` | TEXT | 指向内容来源 |

索引：`(exam_id, sort_order)`、`jlpt_level`、`headword`、`kana`、`frequency_class`、`sort_order`。

### sentences

| 字段 | 说明 |
| --- | --- |
| `id` | INTEGER PK |
| `vocabulary_id` | 指向词条 |
| `seq` | 顺序（1–4） |
| `type` | `例` / `関` / `対` |
| `kanji` | 例句原文 |
| `segments` | JSON，含 `t` / `r`（振假名）/ `hi`（目标词高亮） |
| `def_sc` / `def_tc` | 简/繁译文 |
| `audio` | 例句音频文件名 |

索引：`(vocabulary_id, seq)`。

## 3. 用户表

### user_vocabulary（FSRS 卡片）

| 字段 | 说明 |
| --- | --- |
| `vocabulary_id` | PK，指向词条 |
| `state` | 0 新 / 1 学习中 / 2 复习中 / 3 重学 |
| `stability` / `difficulty` | FSRS 参数 |
| `due_at` | 下次到期（ms） |
| `last_review_at` | 上次评分（ms） |
| `reps` / `lapses` | 复习次数 / 遗忘次数 |
| `learning_steps` | 短时步骤索引 |
| `scheduled_days` / `elapsed_days` | 计划间隔 / 实际间隔 |
| `introduced_at` | 首次学习时间 |
| `updated_at` | 更新时间 |

索引：`due_at`、`state`。

### review_records

一次评分一行：`vocabulary_id`、`rating`（1–4）、`mode`（study/review）、`reviewed_at`、`duration_ms`、评分前后 `state` / `stability` / `difficulty`、`scheduled_days`、`elapsed_days`。

索引：`reviewed_at`、`vocabulary_id`。统计、热力图、正确率都基于此表。

### study_sessions

`kind`（study/review）、`started_at`、`ended_at`、`total`、`correct`、`new_count`、`review_count`、`duration_ms`。

### mistakes

`vocabulary_id`、`question_type`、`created_at`、`resolved_at`（NULL 表示未解决）。小测答错时写入。

### favorites

`vocabulary_id` PK、`created_at`。

### settings

`key` TEXT PK、`value` TEXT（JSON 序列化）。默认值在 `server/db.mjs` 的 `DEFAULT_SETTINGS`：

```text
profile.name, study.targetLevels, study.dailyNew, study.dailyReview,
study.autoAudio, display.theme, display.ruby, display.pitch,
display.reduceMotion, audio.ttsVoice, audio.ttsRate,
ai.enabled, ai.baseUrl, ai.model, ai.apiKey, media.root
```

### ai_messages

`id`、`role`（user/assistant）、`content`、`created_at`。仅保留本机历史。

## 4. 种子与重建

```bash
# 从原始牌组生成 data/jlpt.json（需要牌组目录）
python tools/build_dataset.py

# 强制重建内容表（会清空学习记录）
node server/seed.mjs --force
```

- 词条主键沿用牌组 GUID，重建不会改变用户卡片的关联。
- `seedIfEmpty()` 在首次启动时自动执行；已有词条时跳过。
- 导入在单个事务中完成；10,654 词 + 18,215 例句约 0.3 秒。

## 5. 导出、重置与备份

- `GET /api/export`：导出设置（剔除 API Key）、`user_vocabulary`、`review_records`、`study_sessions`、`favorites`、`mistakes`。
- `POST /api/reset {scope}`：
  - `progress`：清空卡片、复习记录、会话、错题；保留收藏与设置。
  - `all`：额外清空收藏、AI 对话、设置。
- 备份：直接复制 `data/app.db`（先停服务）或使用导出 JSON。

## 6. 迁移策略

当前为内联 `CREATE TABLE IF NOT EXISTS` + 建表后补索引，适合单人本地版本。进入多设备/多用户前需要：

1. 引入版本化迁移（如 `PRAGMA user_version` + 迁移脚本）。
2. 加入 `users` 与 `user_id` 隔离。
3. `sync_events`（Outbox）与幂等键。
4. 内容与用户数据分库（内容库可重建，用户库需备份）。
