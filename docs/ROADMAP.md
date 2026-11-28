# ROADMAP — Kotoba 言葉

当前版本：v0.1（Web MVP）  
目标：从「能背日语词」走到「可扩展的多语言学习平台」。

## 里程碑总览

| 里程碑 | 内容 | 状态 |
| --- | --- | --- |
| M0 | 资料研究与许可证审查 | ✅ 完成 |
| M1 | Web MVP：词汇 + FSRS + 小测 + 统计 | ✅ 完成 |
| M1.5 | 安装包：Electron + Capacitor + PWA + CI | ✅ 完成 |
| M2 | 语言技能扩展：语法、听力、阅读 | 下一步 |
| M3 | 考试系统：专项训练与模拟考 | 规划中 |
| M4 | Flutter 客户端 + 账号 + 同步 | 规划中 |
| M5 | 内容后台 + MCP 自动开发 | 规划中 |

---

## M0 · 研究（完成）

- [x] 解析 Anki JLPT 一万词 v3.5：字段映射、振假名、例句类型、音调、音频清单。
- [x] 研究 VerbaGather 的本地学习站架构（React + Express + SQLite）与学习闭环。
- [x] 研究 Sakurairo 的视觉语言（樱花渐变、玻璃、日文排版），仅作设计参考。
- [x] 许可证审查：内容 CC BY-NC 4.0、代码 MIT、依赖许可证清单（见 `LICENSE_AUDIT.md`）。
- [x] 环境检查：Flutter / Docker / PostgreSQL 缺失，决定 Web 优先。

## M1 · Web MVP（完成）

- [x] 工程骨架（Vite + React + TS + Express + SQLite）。
- [x] 内容模型与种子导入（10,654 词 / 18,215 例句）。
- [x] 词库：搜索、筛选、分页、抽屉、收藏、音频。
- [x] 新学：先测后学 + 四档自评。
- [x] 复习：FSRS 队列 + 翻卡 + 四档间隔。
- [x] 小测：5 种题型 + 服务端判分 + 错题本。
- [x] 统计：热力图、预测、趋势、等级进度。
- [x] AI Provider Adapter + 本地讲解降级。
- [x] 设置、导出、重置、深浅色、移动端响应式。
- [x] 单元测试与 CDP 交互验收。

## M1.5 · 安装包（完成）

- [x] 离线后端：内置词库、IndexedDB、浏览器内 FSRS / 出题 / 统计。
- [x] Windows Electron 便携版（107MB，未签名）。
- [x] Android Capacitor 工程 + 原生日语 TTS + debug APK（7.4MB）。
- [x] PWA：Manifest、Service Worker、图标、相对路径 + HashRouter。
- [x] GitHub Actions：CI、Pages、Release（tag 自动上传 exe/APK/web zip）。
- [x] 修复 Windows PowerShell 启动脚本 BOM 编码问题。
- [ ] 正式签名（Windows 代码签名证书、Android release keystore）。
- [ ] 真机 APK 冒烟与 Electron 桌面截图验收。
- [ ] 按等级下载音频包（替代纯 TTS）。

## M2 · 语言技能（下一步）

1. **语法**
   - 语法知识点表（`grammar_points`）、接续、例句、常见错误。
   - 语法练习（选择/填空）与 AI 讲解。
   - 日语 N5：助词、动词活用、形容词、名词句型。
2. **听力**
   - 音频资产表（`audio_assets`，记录来源/许可/哈希/时长）。
   - 逐句播放、听写、倍速、原文隐藏。
   - 复用现有 27k 条例句音频作为 N5 听力素材。
3. **阅读**
   - 短文与逐句解析、点词查询、生词入库。
   - 阅读理解题。
4. **AI 增强**
   - 选中即译、例句生成、错题专项练习。
   - 内容生成流水线：JSON Schema 校验 → 词典校验 → 去重 → 人工抽查。

## M3 · 考试系统

- CET 词汇内容接入（复用 VerbaGather 的 ECDICT 词库，MIT）。
- 套卷结构、计时、自动评分、成绩分析。
- 题目来源与授权字段；AI 生成题必须标记 `ai_generated`。
- 专项训练：文字词汇、语法、阅读、听力。

## M4 · 客户端与账号

- 提取 `/api/v1` 契约（OpenAPI），供 Flutter 客户端使用。
- Flutter 客户端：词汇/复习/小测/统计，本地 SQLite 缓存。
- 账号：邮箱登录、Token、用户隔离。
- 同步：Outbox + 幂等事件，服务端权威；冲突策略（以 `updated_at` 为准 + 人工合并）。
- 离线：下载词库与音频包；联网后增量同步。
- 构建：Android APK/AAB、Windows EXE，后续 macOS/iOS。

## M5 · 内容后台与自动开发

- Web 管理后台：词条、例句、题目、音频、来源审核。
- Project MCP：任务、进度、测试、决策记录（对应原方案 §7.3）。
- Content MCP：词库导入/校验/发布。
- CI：类型检查、单元测试、构建、许可证检查。
- 发布：版本化迁移、备份、回滚。

---

## 对应原始 12 阶段

| 原方案阶段 | 当前状态 |
| --- | --- |
| Phase 0 开源研究与许可 | ✅ 完成（改用本地三份资料 + 许可证审查） |
| Phase 1 工程初始化 | ✅ Web 版完成 |
| Phase 2 UI | ✅ 完成 |
| Phase 3 用户与语言系统 | 🟡 语言/考试完成；用户为本地游客 |
| Phase 4 词汇与 FSRS | ✅ 完成 |
| Phase 5 语法/听力/阅读 | ⏳ M2 |
| Phase 6 考试题库 | ⏳ M3 |
| Phase 7 AI 教学 | 🟡 Provider + 对话 + 本地讲解；出题/批改待做 |
| Phase 8 日语插件 | 🟡 假名/罗马音/音调/振假名；活用/分词待做 |
| Phase 9 离线与同步 | 🟡 本地 SQLite 完成；多设备同步待做 |
| Phase 10 MCP | ⏳ M5 |
| Phase 11 多平台构建 | ✅ Web / Windows / Android 壳完成；Flutter 待做 |

## 建议的下一批任务

| ID | 任务 | 依赖 | 验收 |
| --- | --- | --- | --- |
| KOT-101 | 语法知识点表 + N5 语法 40 条 | M1 | 列表/详情/练习可跑 |
| KOT-102 | 语法练习接入小测引擎 | KOT-101 | 选择题与填空题判分 |
| KOT-103 | 听力播放器（逐句/倍速/隐藏原文） | M1 | 用现有例句音频听写 |
| KOT-104 | 阅读文章与点词查询 | KOT-103 | 生词可入库 |
| KOT-105 | AI 出题（JSON Schema + 校验） | M1 | 生成题带 `ai_generated` |
| KOT-106 | 错题专项复习 | KOT-105 | 从 mistakes 生成练习 |
| KOT-201 | Flutter 客户端骨架 + API 契约 | M1 | 能登录/拉词/复习 |
| KOT-202 | 账号与同步 | KOT-201 | 两设备进度一致 |
| KOT-301 | 管理后台词条审核 | M5 | 导入/编辑/发布 |

## 明确暂缓

- 社区、排行榜、直播课。
- 付费订阅与广告（内容许可也不允许商业使用）。
- 自训练模型。
- 未经授权的真题、教材、词典与音频。
