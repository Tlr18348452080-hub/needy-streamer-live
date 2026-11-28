# NEEDY STREAMER LIVE · 直播画面重演器

用《NEEDY STREAMER OVERDOSE（主播女孩重度依赖）》**游戏本体真实素材**
（全程真实 PNG，从 XCI 提取，无一张占位图）还原原版直播画面的网页重演器。

- **功能跟原版一致**：直播窗口 / 右侧聊天栏 / 顶栏 LIVE 计时与观众点赞 / 底栏情绪·压力·金钱 / 醒目留言横幅 / 结算画面
- **内容改 JSON 可调**：所有台词、评论、事件时间轴都在 `config.js`，改文本即可，不用动一行引擎代码
- **不需要代码基础**：配套 `editor.html` 可视化编辑器，点着改剧本、导出覆盖即可（见下）
- **纯静态**：起个本地服务器就能跑（见下方「运行」）

---

## 目录结构

```
needy-streamer-live/
├── index.html        页面骨架（直播间 + 控制台）
├── style.css         全部样式（含手机适配 / 原版亮色配色 / 去 AI 味）
├── config.js         ★ 剧本数据：改这里换内容（meta / pools / users / timeline）
├── assets.js         ★ 素材清单：改这里换素材 / 换表情映射
├── app.js            引擎：逐帧立绘 / 事件分发 / 主循环 / 录制
├── bgm.js            音频引擎：WebAudio 合成 BGM（5 主题）+ 录制音轨
├── editor.html       ★ 可视化编辑器（给不会代码的人改剧本用，见下）
├── asset_index.js    素材索引（自动生成：目录 / 帧数清单，供编辑器素材库）
├── asset_safety.js   素材安全清单（自动生成：全屏帧黑名单，防待机发黑）
├── scan_assets.py    重扫脚本：素材有变动时重跑它刷新 asset_safety.js
├── README.md         本文件
└── assets/           真实素材
    ├── cho/          角色立绘逐帧动画（236 个动画）
    ├── ame/          角色立绘逐帧动画（42 个动画）
    ├── bg/           直播间背景（20 张）
    ├── ui/           界面素材（28 张：头像、直播框、气泡…）
    └── icon/         图标库（53 张）
```

---

## 运行

```bash
cd needy-streamer-live
python3 -m http.server 8080
# 直播间：浏览器打开 http://localhost:8080
# 编辑器：浏览器打开 http://localhost:8080/editor.html
```

> ⚠️ **`editor.html` 必须用 http(s) 打开**（它要读取本地 js 数据源），
> 双击 `file://` 会因为浏览器本地读取限制而白屏。
> `index.html` 直接双击还能跑，但个别浏览器对本地读图有限制，同样推荐起服务器。

---

## 可视化编辑器（editor.html）

给「不想碰代码」的人用的三栏图形界面，左边选素材、中间排时间轴、右边调属性。

1. 起服务器，浏览器打开 `http://localhost:8080/editor.html`
2. 左栏「素材库」：5 个 tab（cho / ame / bg / ui / icon）+ 搜索框 + 缩略图网格；
   点开看详情，**全屏帧会被打红框标「全屏」**（这类不能接进表情，见下方纪律）
3. 左栏「表情映射」：16 种表情各一行，直接挑对应动画
4. 中栏「时间轴」：新增 / 删除 / 复制 / 排序 / 搜索事件；右侧「事件属性」表单会按
   `say / comment / burst / sc / stat / face / fx / system / title / bg / end`
   自动换字段
5. 中栏「粘贴台词自动生成事件」：一行一句台词，粘进去自动排时、自动算停留
6. 右栏「评论池 / 用户名」：编评论池与观众昵称
7. 右栏「检查与提示」：一键 lint，会报**时间倒流 / 空台词 / 表情指向全屏帧 / pool 未定义 / 缺 end** 等问题
8. 顶部「导出」：生成新的 `config.js` / `assets.js` 文本，复制或下载后**覆盖同名文件**即可

> 草稿自动存在浏览器 `localStorage`（key `ns_draft_v1`），刷新不丢。
> 快捷键：`Ctrl+Z` 撤销 / `Ctrl+S` 导出 / `Delete` 删选中事件。

---

## 改内容（核心用法）

打开 `config.js`，只认四个东西：

| 字段 | 作用 |
|------|------|
| `meta` | 平台名 / 主播名 / 标题 / 总时长 / 配色 |
| `pools` | 评论池：`hype`(热情) `love`(爱心) `weird`(迷惑) `hate`(黑子) `sc`(醒目留言) |
| `users` | 18 个观众昵称，`comment` / `sc` 事件不写 `user` 时从这里随机抽 |
| `timeline` | **时间轴**，按 `t`（秒）排序的完整剧本 |

### 事件类型

| type | 字段 | 说明 |
|------|------|------|
| `say` | `text, face, dur` | 主播台词（底部对话框，不写 `dur` 按字数自动算） |
| `comment` | `user, text` | 单条评论 |
| `burst` | `pool, count, dur` | 刷屏，从指定池连抽 `count` 条 |
| `sc` | `user, amount, text` | 醒目留言（顶部金横幅 + 聊天栏高亮） |
| `stat` | `viewers, likes, mood, stress, money` | 数值变化 |
| `face` | `face` | 换表情（16 种，见下） |
| `fx` | `kind` | 特效：`flash` / `shake` / `glitch` |
| `bg` | `bg` | **切换背景**（键名见 `assets.js > backgrounds`） |
| `title` | `text` | 改顶栏标题 |
| `system` | `text` | 系统消息 |
| `end` | — | 结算 |

### 可用表情（16）

`normal / smile / laugh / surprise / panic / angry / sad / cry / love / wink / dead / thinking / smug / sparkle / scared / serious`

### 换背景

`assets.js` 里已备好 20 张真实背景（`bg_stream.png`、`bg_stream_gold.png`、`bg_stream_horror.png`…）。
在 `timeline` 里插一条即可切换：

```js
{ t: 60, type: "bg", bg: "horror" }
```

### 换素材 / 换表情映射

改 `assets.js`：
- `backgrounds` —— 背景键名 → 文件路径
- `anims` —— 动画名 → 该动画实际存在的帧编号数组（帧文件 = `base + 动画名 + /NNN.png`）
- `faces` —— 16 种表情 → 真实动画名

> ⚠️ **立绘纪律：只能把「日常立绘」（348×227）接进 `faces`。**
> 部分目录（如 `b_idle` 系黑化病态、`g_express` / `grandend` / `horror_*` 全屏 CG）
> 首帧是**铺满整屏的不透明画面**，尺寸与明暗都跟日常立绘不一致 —— 接进去会导致
> **待机脸变黑化、「贴图跳变」**。
>
> 为此仓库用 `scan_assets.py` 扫出全部素材，产出了 `asset_safety.js`：
> - `safe`：189 个安全透明立绘（alpha 占比 26.7%~34.0%）
> - `full`：47 个全屏不透明帧（alpha 占比 100.0%）—— **禁止接进 `faces`**
>
> 编辑器会给 `full` 里的项打红框；改了 `faces` 若指向 `full`，lint 会直接报错挡住。
> 素材有变动时，重跑 `python3 scan_assets.py` 刷新清单即可。

---

## 录制（竖屏 · 含评论区）

点控制台的 **⏺ 录制画面**，会把当前直播画面重新合成一段**竖屏短视频**并自动下载。

- **比例 720×1280（9:16 竖屏）** —— 短视频平台友好，不再是原来的横屏舞台。
- **三层合成**：顶栏（LIVE 计时 / 观众 / 点赞）＋ 舞台卡片（背景 + 立绘 + 底部对话框）
  ＋ **聊天面板（评论区）** —— 评论区是**必须保留的**一部分。
- 评论区按类型分色：普通评论 / 系统消息 / 醒目留言（SC）。
- 停止后自动下载 `needy-stream-<时间戳>.webm`；优先 VP9，其次 VP8 / webm / mp4，码率 6 Mbps。

> 录制优先走离屏 `canvas` 合成（无需屏幕权限，手机端也能点）；
> 仅当浏览器不支持 `captureStream` 时才退回 `getDisplayMedia` 屏幕录制，
> 此时会弹窗让你框选区域。
> 两条轨都不支持时（例如 `file://` 打开），按钮会提示「请改用 http(s) 打开页面」。

---

## 素材与画面比例（重要）

游戏本体的立绘帧 / 背景帧全部是 **348×227**（≈1.533，不是 16:9）。
因此舞台 `.sb-stage` 用 `aspect-ratio: 348/227` 锁比例，背景层（`.stage-bg`）
与立绘层（`#uiCharImg`）都铺满同一坐标系 —— **叠加即自动对齐，无需手调坐标**。

> ⚠️ 不要给 `.stream` 加 `aspect-ratio:16/9`。那会把 348×227 的素材横向拉伸约 16%，
> 这就是「贴图变形」的根因。比例交给 `.sb-stage` 管。
> （录屏画布 720×1280 是**输出**尺寸，舞台在其中按 348/227 等比缩放，互不冲突。）

---

## 控制台按钮

| 按钮 | 作用 |
|------|------|
| ▶ PLAY / ↺ RESET | 播放 / 重置 |
| 0.5× 1× 2× 4× | 播放速度 |
| 进度条 | 拖动跳转（会静默重演到该时刻） |
| 载入 JSON | 导入自定义剧本 |
| 导出 JSON | 把当前剧本存成 `.json` |
| ✎ 编辑脚本 | 页面内直接改 JSON 并应用 |
| ⏺ 录制画面 | **录制竖屏画面（含评论区）**，停止后自动下载 `.webm` |

---

## 聊天栏 / 布局约束（重要）

聊天栏（`.sb-chat`）在宽屏下是**绝对定位**（`top/right/bottom:0`），高度完全由
`.sb-body`（＝舞台高度）决定，所以**评论再多也不会把画面撑长**；溢出的部分交给
`.chat-list` 的 `overflow-y:auto` 内部滚动。

- `.sb-stage` 的 `margin-right:clamp(118px,26%,300px)` 必须与 `.sb-chat` 的 `width` **同式**，否则会留缝或重叠。
- ⚠️ 不要把 `.sb-chat` 改回 `flex:none`（由内容定高）——那会让 `.chat-list` 的 `overflow-y:auto` 永远不触发，评论会把整个画面一路顶长。
- 滚动跟随：`app.js > pushChat` 只在用户已位于底部 48px 内时才自动滚底；手动上翻看历史时不会被拽回去。
- `≤920px` 聊天栏回归文档流（`position:relative`，高 168px）；`≤520px` 收紧到 140px 并隐藏输入行。

## 手机适配

- `≤920px`：控制台与直播间竖排，聊天栏移到画面下方（整宽，固定 168px，内部滚动）
- `≤520px`：进一步收紧留白、隐藏顶栏标题与聊天输入行

---

## 已知边界

- 录制走 canvas 竖屏合成，含评论区；仅在不支持 `captureStream` 时才退回屏幕录制
- 音效默认关闭（`Sfx.on = false`），是 WebAudio 合成音，不是游戏原声
- 立绘动画速度由 `assets.js > animFps` 控制（当前 **6 帧/秒**；数值越小越滞、越大越急，8~10 最自然）
- **逐帧循环的「节奏」**由 `assets.js > animHold` 控制（动画名 → 一轮播完后停几秒；缺省 0 = 连续循环，与旧版一致）。`cho/idle` 只有 2 帧，@6fps = 0.33 秒一轮 ≈180 次/分，加 4.6 秒停顿后 ≈12 次/分（真人 15~20 次/分）；想更慢就加大数字，公式 60 ÷ (帧数 ÷ 帧率 + animHold)。单动画调速用 animFpsByName；改完需 bash build.sh 重打包才对 APK 生效。
- `editor.html` 需 http(s) 打开；`asset_index.js` / `asset_safety.js` 均为脚本自动生成，勿手改
- 全部音频均为 WebAudio **程序化合成**，仓库内不含任何音频文件；BGM 需一次用户手势才能起播（浏览器 autoplay 策略）
- WebView 套壳（APK）内 `blob:` 录制下载受系统限制，录制保存建议在浏览器里做

---

## BGM 音频系统（`bgm.js`）

挂在 `index.html` 的 `config.js` 之后、桥脚本之前，导出两个全局对象：

| 对象 | 作用 |
| --- | --- |
| `window.NS_AUDIO` | WebAudio 底座：`ensure()` 建 ctx / `resume()` / `recordStream()` 返回混音轨 MediaStream / `hasCtx()` |
| `window.NS_BGM` | BGM 引擎：`boot()`（只设参数、不建 ctx）/ `play(tag)` / `stop()` / `toggle()` / `setVolume()` / `duck()` / `setMood(pressure, money)` / `themes` / `isOn()` / `theme()` |

- **5 个主题**：`calm / idol / dark / hype / end`，音色全部由振荡器 + 噪声 + 滤波器合成，零素材依赖
- **自动选曲**：`app.js > applyStat` 按情绪/压力/金钱调 `NS_BGM.setMood()` 自动换主题
- **闪避**：醒目留言（`addSC`）触发 `NS_BGM.duck()`，BGM 自动压低约 1.2 秒
- **autoplay**：`NS_BGM.play('auto')` 必须留在用户手势链内（`setPlaying` → `bgmSync()` 里同步调用），否则浏览器会拦截；暂停走 setTimeout 防抖
- 控制台提供 `♪ BGM 开/关` 按钮 + 音量滑杆 + 当前曲目 `#bgmNow` 实时显示
- **录制带音轨**：`canvas.captureStream(30)` 的视频流用 `stream.addTrack()` 混入 `NS_AUDIO.recordStream()` 的音轨，`MediaRecorder` 的 mimeType 必须带 `opus`

## 编辑器 → 直播页 桥接（localStorage）

`editor.html` 与 `index.html` 同源，用 `localStorage["ns_live_bundle"]` 做单向桥：

1. 编辑器改完 → 点「▶ 应用到直播」→ 写 `{script, faces, at}` 进 `ns_live_bundle`（按钮 `#btnApplyLive`）
2. 直播页启动脚本（`index.html` 内、`app.js` 之前）读到就覆盖 `window.STREAM_SCRIPT` 与 `window.STREAM_ASSETS.faces`，并置 `window.NS_LIVE_FROM_EDITOR = true`
3. 底部显示徽章 `● 剧本来自编辑器`（`#bridgeState`），标题 / 时间轴 / 表情映射全部换成编辑器版本
4. 点「⟲ 取消应用」（`#btnClearLive`）→ `removeItem` 掉该键，直播页刷新即回文件版

> 验证要点：改标题后应用 → 直播页**必须真刷新**才生效（切 tab 不算），带 `?bridge=1` 可绕开缓存。

## 打包成 APK（WebView 套壳）

`_build/apk/` 下是自包含的 WebView 套壳工程，用 JDK + aapt + dx 离线打包：

```
_build/apk/
├── AndroidManifest.xml           包名 com.needy.streamer / minSdk21 / targetSdk29 / 竖屏
├── src/com/needy/streamer/MainActivity.java   WebView 壳（DOM Storage 已开）
├── res/values/strings.xml
├── assets/www/                   ← index.html / *.js / *.css / assets 全量拷贝
└── gen/                          aapt 生成的 R.java
```

构建链（`_build/libs/` 已备 `android.jar` / `dx.jar` / `dx_rover.jar`）：

```bash
cd _build/apk
# 1) 编译（--release 7：dx 只吃 ≤v51 的 class）
javac --release 7 -classpath ../libs/android.jar -d classes src/com/needy/streamer/MainActivity.java
# 2) 转 dex（注意：必须用 dx_rover.jar，它是 dx 1.16，能收 v51）
java -cp ../libs/dx_rover.jar com.android.dx.command.Main --dex --output=classes.dex classes
# 3) 打资源 + 塞 dex
aapt package -f -M AndroidManifest.xml -S res -I ../libs/android.jar -A assets -F app.unsigned.apk -J gen
aapt add app.unsigned.apk classes.dex
# 4) 签名
keytool -genkeypair -keystore ns.jks -alias ns -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass android123 -keypass android123 -dname 'CN=NS, O=NS, C=CN'
jarsigner -keystore ns.jks -storepass android123 -keypass android123 \
  -signedjar app.signed.apk app.unsigned.apk ns
```

产物：`_build/apk/app.signed.apk`（≈17 MB，1177 条目）。安装前先把 apk 放到 `/data/local/tmp/`
再 `pm install`（`/sdcard` 是 FUSE，`system_server` 读不了，会报 `avc denied`）。

坑位备忘：
- 这份 `android.jar`（API16 stub）**不含 `java.lang`**，所以用 `--release 7 + -classpath`（标准类走 JDK），别用 `-bootclasspath`
- `dx1.7`（`dx.jar`）只接受 class ≤v50；`dx_rover.jar` 是 **dx 1.16**，能收 v51 —— 本项目打包的关键
- `setMediaPlaybackRequiresUserGesture(false)` 是 API17+，用反射调用，才不会被 API16 的 jar 卡住编译
- `jarsigner` v1 签名要求 `targetSdkVersion < 30`，故设 29
