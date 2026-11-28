# LICENSE AUDIT — Kotoba 言葉

审查日期：2026-11-28  
范围：代码、内容、依赖、参考项目、字体与素材。

## 1. 结论

- **代码**：MIT，可自由修改与再分发（保留版权与许可声明）。
- **内容**：CC BY-NC 4.0，**仅限个人非商业使用**；必须署名 egg rolls 与原仓库，说明是否修改。
- **组合分发**：由于内容是非商业许可，整个项目不得用于售卖、付费墙、广告或其他商业用途。
- **未复制** GPL / AGPL 代码；Sakurairo 仅作视觉参考。

## 2. 内容来源

| 资源 | 来源 | 许可 | 使用方式 | 义务 |
| --- | --- | --- | --- | --- |
| 词条 / 释义 / 例句 / 标签 | egg rolls · JLPT N1-N5 一万词 v3.5（[GitHub](https://github.com/5mdld/anki-jlpt-decks)） | CC BY-NC 4.0 | 解析为 `data/jlpt.json` 并入库 | 署名 egg rolls + 仓库链接；注明修改；不得商业使用 |
| 单词音频 | 同上（真人播音 / NHK 等来源，随牌组分发） | CC BY-NC 4.0 | 按文件名从本机目录读取，不复制进仓库 | 同上；不得单独再分发 |
| 例句音频 | 同上（VOICEPEAK 生成并校对的音频） | CC BY-NC 4.0 | 同上 | 同上 |
| 牌组模板（HTML/CSS/JS） | 同上 | CC BY-NC 4.0 | **未复制**；仅参考字段语义与高亮规则 | — |

署名已出现在：

- `README.md`「内容来源与许可」
- 应用内「设置 → 关于与许可」
- `LICENSE` 文件末尾
- `data/app.db` 的 `content_sources` 表

## 3. 代码许可

| 代码 | 许可 |
| --- | --- |
| Kotoba 自有代码 | MIT（见 `LICENSE`） |
| 词库构建脚本 `tools/build_dataset.py` | MIT |
| 交互验收脚本 `tools/probe.mjs`、`tools/capture.ps1` | MIT（仅开发用） |

## 4. 依赖许可

| 依赖 | 许可 | 用途 |
| --- | --- | --- |
| react / react-dom | MIT | UI |
| react-router-dom | MIT | 路由 |
| express | MIT | API（服务版） |
| ts-fsrs | MIT | FSRS 调度（服务版与离线版） |
| lucide-react | ISC | 图标 |
| clsx | MIT | className 组合 |
| vite | MIT | 构建 |
| typescript | Apache-2.0 | 类型系统 |
| tailwindcss / @tailwindcss/vite | MIT | 样式工具链（本项目主要用自定义 CSS） |
| concurrently | MIT | 开发脚本 |
| @types/* | MIT | 类型声明 |
| electron | MIT | Windows 桌面壳 |
| electron-builder | MIT | Windows 打包（NSIS / 7zip 运行时） |
| @capacitor/core / cli / android | MIT | Android WebView 壳 |
| @capacitor-community/text-to-speech | MIT | Android 原生日语 TTS |
| AndroidX（Capacitor 模板） | Apache-2.0 | Android 基础库 |
| Android SDK platform/build-tools | Google Android SDK License | 仅本机构建工具，不随应用分发 |
| node:sqlite | Node.js 内置（MIT） | 数据库 |

结论：所有直接依赖均为宽松许可，无 AGPL/GPL 传染风险。Electron 打包内含 Chromium 与 Node.js，分发时需保留 Electron 的 LICENSE 与版权声明（electron-builder 默认会把相关许可放入安装包资源）。

## 5. 参考项目（未复制代码）

| 项目 | 许可 | 使用方式 | 审查结论 |
| --- | --- | --- | --- |
| Sakurairo | GPL-2.0 | 视觉语言参考（樱花渐变、玻璃、日文排版） | **未复制代码/图片/字体**；仅借鉴风格，不构成衍生 |
| VerbaGather（拾词） | MIT | 学习站架构与交互参考 | **未复制代码**；功能与数据模型另行实现 |
| Anki JLPT 一万词 | CC BY-NC 4.0 | 内容来源 | 已按 CC 要求署名，非商业 |

> 如果未来要直接复用 GPL 项目代码，必须重新评估整体分发许可；AGPL 还需提供网络服务源码。

## 6. 字体与图标

- 日文使用系统衬线字体栈（Yu Mincho / Hiragino Mincho ProN / Noto Serif JP / Source Han Serif JP / Songti SC），不随项目分发字体文件。
- 界面无衬线使用系统字体栈。
- 图标来自 lucide-react（ISC），未使用品牌图标或第三方插画。
- 花瓣、渐变、玻璃效果均为 CSS 绘制，无外部图片素材。

## 7. 风险与待办

| 风险 | 说明 | 缓解 |
| --- | --- | --- |
| 商业使用 | CC BY-NC 禁止商业化 | 产品定位个人免费；如需商业化，必须替换词库或取得授权 |
| 内容准确性 | 社区词库可能存在释义/音调错误 | 保留来源字段；后续加校对与反馈入口 |
| 音频再分发 | 音频随牌组分发，单独打包需遵守 CC BY-NC | 当前只读本机目录，不复制进仓库 |
| 官方真题 | 未包含任何官方真题 | 考试模块上线前需取得授权或只用自建题 |
| AI 生成内容 | 可能不准确 | 标记为 AI 练习；不冒充官方真题；加入校验流水线 |

## 8. 分发检查清单

发布前确认：

- [ ] README 与应用内保留 egg rolls 署名与仓库链接
- [ ] 不包含 `data/app.db` 中的个人学习记录
- [ ] 不包含 API Key（导出接口已剔除）
- [ ] 不包含未授权的真题、教材、词典或图片
- [ ] 不加入付费/广告入口
- [ ] 依赖许可证未变化（升级依赖时复查）

## 9. 安装包分发（exe / APK / PWA）

- 安装包内置词库（`data/jlpt.json`，CC BY-NC 4.0），因此**安装包本身也只能免费、非商业分发**。
- 允许：个人学习、免费分享、放在公开 GitHub 仓库与 Releases。
- 不允许：售卖安装包、在付费课程/会员产品中分发、把词库拆出单独售卖。
- 应用内「设置 → 关于与许可」已展示署名、许可与限制；分发时不要移除该页面。
- Windows 未签名 exe 与 debug APK 仅便于个人安装；正式上架商店前需按 `docs/PACKAGING.md` 配置签名，并再次确认内容许可。
- Electron 包含 Chromium/Node.js，electron-builder 会在安装包内附带其许可文件；不要手动删除。
