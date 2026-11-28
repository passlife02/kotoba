# PACKAGING — 把 Kotoba 发到 PC、Android 和 GitHub

Kotoba 有两套运行模式，同一份前端代码，通过构建模式切换：

| 模式 | 构建命令 | 数据 | 音频 | 适用 |
| --- | --- | --- | --- | --- |
| **离线安装版** | `build:desktop` / `build:android` / `build:web` | 内置 `data/jlpt.json` + IndexedDB | 设备系统 TTS | Windows exe、Android APK、PWA |
| **本地服务版** | `build`（默认） | Express + SQLite | 牌组 27,000 条音频 | 开发机浏览器 `npm start` |

离线版不依赖后端：第一次打开时读取内置 11MB 词库，学习进度写入 IndexedDB（Electron 也用 IndexedDB，文件在用户数据目录），刷新/重开不丢。AI 对话在离线版不可用，但词库、新学、复习、小测、统计、本地词条讲解全部可用。

## 1. Windows 桌面版（Electron）

环境：Node.js 24+（本机 26），Windows。

```bash
npm ci
npm run desktop:build
```

产物：

```text
release/Kotoba-0.1.0-win-x64.exe      # 便携版，双击运行
release/win-unpacked/Kotoba.exe       # 未打包目录，便于调试
```

- 便携版首次启动会解压到临时目录，约 107MB。
- **未做代码签名**：Windows 可能弹 SmartScreen，选择「更多信息 → 仍要运行」。正式分发请购买代码签名证书，配置 `CSC_LINK` / `CSC_KEY_PASSWORD` 后重新构建。
- 主进程在 `electron/main.cjs`，用 127.0.0.1 的临时端口托管 `dist` 与 `data`，不暴露外网。
- 应用图标：`build/icon.ico`；菜单已移除；外部链接交给系统浏览器。

**当前开发环境的限制**：DSH 会话没有可创建窗口的桌面，Electron GUI 无法在会话里截图验证；构建、asar 内容与离线前端都已单独验证。请在你的桌面双击 exe 确认。

## 2. Android APK

### 2.1 环境

- JDK 21
- Android SDK：`platforms;android-36`、`build-tools;36.0.0`、`platform-tools`
- Node.js 24+
- 接受 SDK 许可证：`yes | sdkmanager --licenses`

本机已把 SDK 复制到项目内 `.android-sdk`（避免写 `Program Files`），构建时：

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"
$env:ANDROID_HOME = "$PWD\.android-sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
```

> `.android-sdk/` 已在 `.gitignore`，不要提交；CI 使用 GitHub 提供的新 SDK。

### 2.2 构建

```bash
npm run android:sync          # 构建离线前端 + cap sync
cd android
./gradlew assembleDebug       # Windows 用 gradlew.bat
```

产物：

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

安装到已连接设备：

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

- 包名 `app.kotoba.japanese`，显示名 `Kotoba 言葉`，minSdk 24，targetSdk 36。
- 当前是 **debug 签名**，可以直接侧载，但不能上架 Google Play。
- 项目路径含中文时，AGP 会拦截；`android/gradle.properties` 已加 `android.overridePathCheck=true`（官方开关），本机构建已验证可用。CI 路径是 ASCII，无需担心。
- 词库 11MB 会打进 APK（压缩后约 7.4MB）。
- 音频通过 `@capacitor-community/text-to-speech` 调用 Android 系统 TTS；设备需安装日语语音包（设置 → 语言 → 文字转语音 → 日语）。

### 2.3 上架 / 正式签名

1. 生成 keystore（不要提交）：

```bash
keytool -genkeypair -v -keystore kotoba-release.keystore -alias kotoba \
  -keyalg RSA -keysize 2048 -validity 10000
```

2. 在 `android/app/build.gradle` 增加 `signingConfigs.release`，从环境变量读取密码；或在 CI 用 `secrets` 写入。
3. 构建 AAB：

```bash
cd android
./gradlew bundleRelease
# android/app/build/outputs/bundle/release/app-release.aab
```

4. Play Console 上架需要隐私政策、内容分级与 targetSdk 要求；本项目含 CC BY-NC 内容，**不能用于商业售卖**。

## 3. PWA / 静态网页

```bash
npm run build:web
# dist/ 可直接放到任意静态托管
```

- 使用相对路径 + HashRouter，可以部署在 `<user>.github.io/<repo>/` 子路径。
- `public/manifest.webmanifest`、`public/sw.js`、`public/icons/*` 会被复制到 `dist`。
- Android Chrome：打开站点 → 菜单 →「添加到主屏幕」，即可作为独立应用运行；首次访问后离线可用（Service Worker 缓存）。
- iOS Safari：分享 →「添加到主屏幕」。
- 修改静态资源后请提升 `public/sw.js` 的 `CACHE` 版本号，避免用户拿到旧缓存。

## 4. GitHub Actions

三个工作流：

| 工作流 | 触发 | 产物 |
| --- | --- | --- |
| `.github/workflows/ci.yml` | push main / PR | 类型检查、单元测试、服务版与离线版构建 |
| `.github/workflows/pages.yml` | push main / 手动 | GitHub Pages（PWA） |
| `.github/workflows/release.yml` | 推送 `v*` 标签 / 手动 | Windows exe、Android APK、Web zip，并创建 Release |

### 首次发布步骤

1. 在 GitHub 新建仓库（建议 Public；内容是非商业许可，公开可读没问题）。
2. 推送代码：

```bash
git init
git add .
git commit -m "Kotoba 言葉: offline-first JLPT study app"
git branch -M main
git remote add origin https://github.com/<你>/<repo>.git
git push -u origin main
```

3. **Settings → Pages → Build and deployment → Source: GitHub Actions**，再运行一次 Pages 工作流。
4. 打标签发布：

```bash
git tag v0.1.0
git push origin v0.1.0
```

`release.yml` 会自动构建并上传：

- `Kotoba-0.1.0-win-x64.exe`
- `Kotoba-v0.1.0-android-debug.apk`
- `Kotoba-v0.1.0-web.zip`

> 如果只想本地出包，`release/` 已包含当前构建的 exe 与 APK；该目录在 `.gitignore` 中，不会进仓库。

## 5. 音频策略

| 场景 | 音频来源 |
| --- | --- |
| 服务版（`npm start`） | 优先 `MEDIA_ROOT` 下牌组音频；缺失时 TTS |
| Electron / APK / PWA | 设备系统日语 TTS（无 27k 音频文件） |

不在安装包里放 0.37GB 音频，是因为 GitHub 单文件限制、安装包体积和音频许可再分发都需要单独处理。后续可做「按等级下载音频包」的增量方案。

## 6. 常见问题

| 现象 | 处理 |
| --- | --- |
| 构建时报 `spawn EPERM` | 需要允许 esbuild 启动子进程；在普通终端或 CI 构建，不要在受限沙箱里构建 |
| Electron 报 `Electron failed to install correctly` | npm 11 可能拦截 postinstall；`npm run desktop:build` 已内置 `node node_modules/electron/install.js`，也可手动执行 |
| 白屏 / 词库加载失败 | 确认 `dist/data/jlpt.json` 存在（`build:local` 会复制）；检查静态服务器是否支持 11MB 文件 |
| Android 构建报 non-ASCII path | 已加 `android.overridePathCheck=true`；仍失败则把项目复制到纯英文路径 |
| Gradle 找不到 SDK | 设置 `ANDROID_HOME`，或创建 `android/local.properties` 写 `sdk.dir=...`（不要提交） |
| APK 没声音 | 安装日语 TTS 语音包；或改用服务版播放牌组音频 |
| exe 被 SmartScreen 拦截 | 未签名；选择仍要运行，或配置代码签名证书 |
| PWA 更新不生效 | 提升 `public/sw.js` 的 `CACHE` 版本并重新部署 |

## 7. 已完成的验证

- Windows 便携版构建成功（107MB），asar 内含 `dist/index.html`、`data/jlpt.json`、图标与主进程。
- Android debug APK 构建成功（7.4MB），`aapt2` 确认包名、`versionName 0.1.0`、label `Kotoba 言葉`、targetSdk 36；APK 内 `assets/public/data/jlpt.json` 完整。
- 离线前端在浏览器中完成：加载 10,654 词、新学评分、刷新后进度保留、小测、Service Worker 注册、390px 无横向溢出、控制台 0 错误。
- 服务版在重构后再次通过全页面交互验收。
- Electron GUI 未在无桌面会话中运行（环境限制）；APK 未在真机/模拟器上安装（无设备）。
