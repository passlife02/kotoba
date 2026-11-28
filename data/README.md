# data/ 说明

这个目录同时存放**内容源**和**运行时数据**，两者用途不同：

| 文件 | 是否提交 | 说明 |
| --- | --- | --- |
| `jlpt.json` | ✅ 建议提交 | 从 Anki 牌组解析出的 10,654 词条 / 18,215 例句，种子导入的来源 |
| `media-manifest.json` | ✅ 建议提交 | 音频引用清单与缺失检查结果（27,097 条引用 / 0 缺失） |
| `dataset-report.txt` | ✅ 可提交 | 构建报告：等级分布、词性、标签统计 |
| `app.db` | ❌ 不提交 | SQLite 数据库，含内容与用户学习记录 |
| `app.db-shm` / `app.db-wal` | ❌ 不提交 | SQLite WAL 文件 |
| `docs/` | ❌ 不提交 | 从两份需求 docx 抽取的纯文本，仅作开发参考 |
| `build-log.txt` / `qa.txt` | ❌ 可删 | 构建与校验日志 |

## 重建词库

```bash
# 需要原始牌组目录 deck-source/
python tools/build_dataset.py

# 强制重建数据库内容表（会清空学习记录）
node server/seed.mjs --force
```

## 备份

- 推荐：应用内「设置 → 数据 → 导出 JSON」。
- 整库：停止服务后复制 `data/app.db`（以及 `-wal` / `-shm`）。
