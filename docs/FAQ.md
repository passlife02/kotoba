# FAQ

## 和 Anki 有什么区别？

Kotoba 使用同一套 JLPT 词库（10,654 词 / 18,215 例句 / 27,097 条音频引用），但把「查词 → 先测 → 揭示 → FSRS 复习 → 小测 → 统计」做成了一个连续界面，并提供 Windows / Android / PWA 安装包。它不是 Anki 插件，也不支持导入 `.apkg`。

## 为什么安装包没有 27,000 条音频？

音频共约 0.37GB，放进 APK/exe 会让体积、下载和内容再分发都变得不现实。离线安装版改用设备系统日语 TTS；服务版（`npm start`）可以读取本机牌组音频。后续计划做「按等级下载音频包」。

## 没有声音怎么办？

- 离线版：在系统设置里安装日语 TTS 语音包。
  - Windows：设置 → 时间和语言 → 语言 → 添加日语 → 语音。
  - Android：设置 → 系统 → 语言和输入法 → 文字转语音 → 安装日语语音。
- 服务版：设置 → 数据 → 音频目录，指向牌组 `medias` 文件夹，或设置 `MEDIA_ROOT`。
- 例句朗读依赖 TTS；听音选义题需要能播放声音。

## AI 私教怎么配置？

服务版 → 设置 → AI 私教：

1. 打开「启用 AI」；
2. Base URL 填 OpenAI 兼容地址，例如 `https://api.deepseek.com/v1`；
3. 模型填供应商的模型名，例如 `deepseek-chat`；
4. 填 API Key，点「测试连接」。

密钥只保存本机 SQLite，导出备份会剔除。离线安装版不连接在线模型，保留本地词条讲解。

## Android 安装提示「未安装应用」/「未知来源」？

APK 是 debug 签名，需要在系统里允许「安装未知来源应用」。如果仍然失败：

- 确认下载完整（7.2MB）；
- 卸载旧版本后再装；
- 确认 Android 版本 ≥ 7.0（minSdk 24）。

商店上架需要自行配置 release keystore 并构建 AAB，见 [PACKAGING.md](PACKAGING.md)。

## Windows 提示「Windows 已保护你的电脑」？

exe 未做代码签名，SmartScreen 会拦截。点「更多信息 → 仍要运行」。正式分发建议购买代码签名证书。

## 进度保存在哪里？

- 服务版：`data/app.db`。
- 离线版：浏览器 / Electron / Android 的 IndexedDB。
- 没有账号和云同步；换设备请用「导出 JSON」手动迁移。

## 为什么网页版能离线，手机也能装？

Web 构建会把词库放进 `data/jlpt.json`，用 IndexedDB 存进度，用 Service Worker 缓存应用。部署到 GitHub Pages 后，第一次打开会缓存；之后断网也能学（音频仍是系统 TTS）。

## 可以商用吗？

代码 MIT，但词条、例句、释义、音频来自 egg rolls 的 JLPT 一万词牌组，许可为 **CC BY-NC 4.0**：

- 可以免费分享、个人学习；
- 不能售卖安装包、放进付费产品、挂广告；
- 必须保留 egg rolls 署名与原仓库链接。

## 为什么是 Web / Electron，不是 Flutter？

第一阶段环境只有 Node.js 和浏览器，没有 Flutter / Android SDK；为了让学习闭环先跑起来，用了 React + 本地离线后端，再把同一套前端装进 Electron 和 Capacitor。Flutter 原生客户端仍在路线图里。

## 可以加英语、韩语吗？

架构上可以：`Language → Exam → Vocabulary` 是分离的，新增语言需要内容、语言插件和考试配置。当前只有日语 JLPT；CET / TOPIK 在路线图中。

## 为什么服务版端口是 5178，打不开？

- 先运行 `npm start`（或 `start.bat`），不要直接双击 `index.html`；
- 端口可能被占用，终端会打印实际地址；
- 服务默认只监听 `127.0.0.1`，局域网访问需要改 `HOST` 并自行加访问控制。

## 构建时 `spawn EPERM` / Electron 安装失败？

受限沙箱/杀毒软件可能阻止 esbuild 或 Electron 子进程。请在普通终端或 CI 构建；Electron 可手动执行：

```bash
node node_modules/electron/install.js
```

## 词条释义 / 音调有误怎么办？

词库来自社区整理，允许勘误。请在 Issue 中提供：单词、当前内容、建议修改、来源。不要提交未授权的词典或真题内容。

## 如何参与贡献？

见 [CONTRIBUTING.md](../CONTRIBUTING.md)；安全问题见 [SECURITY.md](../SECURITY.md)。适合第一次参与的方向：N5 语法、听力、测试、文档和移动端细节。
