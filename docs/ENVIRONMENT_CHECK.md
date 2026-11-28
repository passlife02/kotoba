# ENVIRONMENT CHECK — Kotoba 言葉

检查日期：2026-11-28  
检查目的：确认原方案（Flutter + FastAPI + PostgreSQL + Redis + Docker）在本机是否可执行，并决定第一阶段的交付形态。

## 1. 工具清单

| 工具 | 结果 | 备注 |
| --- | --- | --- |
| Node.js | ✅ v26.13.1 | 满足 `node:sqlite` 与 Vite 7 |
| npm | ✅ 11.20.0 | 安装时需把 cache / tmp 指到工作区 |
| Git | ✅ 2.50.1 | |
| Java | ✅ 存在（Oracle javapath） | 未用于本项目 |
| Python | ✅ 3.15（系统）+ DSH 内置运行时 | 用于词库构建脚本 |
| 浏览器 | ✅ Microsoft Edge（headless 可用） | 截图与 CDP 验收 |
| Flutter / Dart | ❌ 未安装 | 原方案客户端 |
| Docker / Docker Compose | ❌ 未安装 | 原方案部署 |
| PostgreSQL / Redis | ❌ 未安装 | 原方案数据库与队列 |
| ffmpeg | ❌ 未安装 | 音频处理（当前不需要） |

## 2. 平台与权限

- Windows 桌面，工作区为项目根目录（路径可包含中文）。
- DSH 文件策略：`workspace-write`；写入仅限工作区。
- 沙箱限制：
  - npm 默认缓存写入 `%LOCALAPPDATA%` 会被拒绝，需 `--cache .npm-cache` 并把 `TEMP/TMP` 指向工作区。
  - `npm install` 的生命周期脚本（esbuild postinstall）会因 `spawn EPERM` 失败；用 `npm install --ignore-scripts` 可完成安装。
  - Vite 构建需要启动 esbuild 子进程，受限沙箱下 `spawn EPERM`；需要在具备完整权限的终端执行一次构建。
  - Edge headless 内部使用命名管道（mojo），受限沙箱下同样 EPERM；截图与 CDP 验收需要完整权限。
- 以上限制只影响“构建/验收工具”，不影响 `npm start` 运行成品。

## 3.1 打包工具链（补充检查）

| 工具 | 结果 | 说明 |
| --- | --- | --- |
| Node.js | ✅ v26.13.1 | 要求 24+（`ts-fsrs`）；GitHub Actions 用 Node 24 |
| JDK | ✅ 21.0.8（另有 17） | `JAVA_HOME=C:\Program Files\Java\jdk-21` |
| Android SDK | ✅ 已复制到项目 `.android-sdk` | 原 SDK 在 `Program Files` 不可写 |
| Android platform | ✅ 36 / build-tools 36.0.0 | 通过 sdkmanager 安装；license 已接受 |
| Gradle | ✅ 8.14.3（wrapper） | AGP 8.13.0 |
| Electron | ✅ 45.5.0（v24.22.3 运行时） | 二进制需单独执行 `node node_modules/electron/install.js` |
| electron-builder | ✅ 26.18.0 | 下载 7zip / NSIS 资源；未签名 |
| Capacitor | ✅ 8.6.3 + TTS 8.0.2 | Android 工程已生成 |

### 打包相关坑与处理

- `start.ps1` 必须是 **UTF-8 with BOM**，否则 Windows PowerShell 5.1 按 GBK 解析中文会报 `Unexpected token`。已修复。
- AGP 拒绝含中文的工程路径。已在 `android/gradle.properties` 加入官方开关 `android.overridePathCheck=true`，本机构建通过；CI 使用 ASCII 路径。
- `android/local.properties` 用 ASCII 写入时会把中文 SDK 路径变成 `????`；已删除该文件，改用 `ANDROID_HOME` 环境变量。
- Electron 在 DSH 会话中无法创建窗口（无交互桌面），最小应用也直接退出；这是会话限制，不是构建产物问题。桌面 GUI 请在真实桌面验证。
- esbuild/Edge 的子进程与命名管道在受限沙箱下会 `EPERM`；构建、截图与 CDP 验收需要完整权限或 CI。

## 3.2 决策

| 方案 | 可行性 | 结论 |
| --- | --- | --- |
| Flutter + FastAPI + PostgreSQL + Docker | 需安装 5–10GB 工具链、管理员权限；无法在本次快速验证 | 暂缓，保留为 M4 |
| FastAPI + SQLite + React | 需要 pip 安装 FastAPI/uvicorn，且仍要维护 Python 与 Node 两套服务 | 不作为首选 |
| **React + Express + SQLite（Web）** | 现有工具链直接可跑，学习闭环当天可验收 | **采用** |

## 4. 选定技术栈

- 运行时：Node.js 24+（开发机为 v26.13.1）
- 前端：React 19、TypeScript 5.9、Vite 7、原生 CSS 设计系统
- 后端：Express 5、`node:sqlite`（WAL）
- 复习：`ts-fsrs`（FSRS）
- 构建：`vite build` → `dist/`
- 测试：`node:test`（SRS / 假名）
- 验收：TypeScript 编译 + 生产构建 + API 冒烟 + CDP 交互 + 截图

## 5. 复现步骤（普通开发机）

```bash
# 1. 安装 Node.js 24+（建议 LTS）
node -v

# 2. 安装依赖（受限环境加 --ignore-scripts）
npm install

# 3. 构建并启动
npm run build
npm start
# http://127.0.0.1:5178

# 4. 开发
npm run dev
```

音频目录：

```powershell
# 可选：覆盖默认牌组目录
$env:MEDIA_ROOT = "D:\anki-jlpt-decks-main\deck-source\medias"
npm start
```

## 6. 后续补齐 Flutter 的检查清单

- [ ] Flutter SDK（stable）与 Dart
- [ ] Android Studio / SDK / JDK 17
- [ ] Visual Studio C++ 工作负载（Windows 桌面构建）
- [ ] Xcode（仅 macOS 构建 iOS）
- [ ] Flutter `flutter doctor -v` 通过
- [ ] 与现有 `/api` 契约对齐（建议加 `/api/v1`）
- [ ] 离线 SQLite（Drift）与同步策略

## 7. 已知环境坑

- Windows 中文路径（`自动开发语言平台`）对 npm/esbuild 无影响，但部分命令行工具需 UTF-8 输出。
- PowerShell 5.1 的 `Invoke-WebRequest` 在非交互模式需要 `-UseBasicParsing`。
- Edge headless 在 Windows 上窗口宽度存在最小值；移动端验收应使用 CDP `Emulation.setDeviceMetricsOverride`，而不是仅靠 `--window-size=390`。
- 截图脚本（`tools/capture.ps1`）需要在完整权限下运行，并逐页清理 headless Edge 进程。
