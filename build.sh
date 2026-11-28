#!/usr/bin/env bash
# ============================================================
#  NEEDY STREAMER LIVE · 一键可复现构建
#  用法:  bash build.sh
#  产物:  /sdcard/Download/NeedyStreamerLive-v1.0.apk
#
#  依赖:  aapt / javac / java / jarsigner / python3
#         _build/libs/android.jar  (android-16 桩 jar)
#         _build/libs/dx.jar       (老 dx，本环境没有 d8)
#  说明:  本环境缺 d8 / apksigner / zipalign，
#         因此走「dx + jarsigner」经典路线（与 05:50 那版一致）。
# ============================================================
set -u

PROJ="/sdcard/Download/needy-streamer-live"
BUILD="$PROJ/_build"
B="$BUILD/apk"
LIBS="$BUILD/libs"
SDKJAR="$LIBS/android.jar"
# 注意：dx.jar 是老 dx（ochafik 版，只认 ≤Java6 的 0x32 字节码），
# 吃不下 JDK17 产出的 Java7 字节码（0x33），会报 bad class file magic。
# 必须用 dx_rover.jar —— 放宽了 class 版本检查的那只。
DXJAR="$LIBS/dx_rover.jar"
SRC="$B/src/com/needy/streamer/MainActivity.java"
KS="$B/ns.jks"
KSPASS="android123"
ALIAS="ns"
FINAL="/sdcard/Download/NeedyStreamerLive-v1.0.apk"

# 进包的 web 资源白名单（其余 .py/.md/_build 一律不进包）
WEB_FILES="index.html editor.html shell.html style.css app.js bgm_ui.js ns_io.js assets.js ns_stickers.js bgm.js config.js library.js settings.js asset_index.js asset_safety.js api_key.js ai.js bili.js"

step(){ printf '\n===== %s =====\n' "$*"; }
die(){ printf '\n!! 构建中断: %s\n' "$*"; exit 1; }

# ---------- 0. 清理 ----------
step "0/7  清理旧产物"
rm -rf "$B/assets/www" "$B/classes" "$B/gen" \
       "$B/classes.dex" "$B/app.unsigned.apk" "$B/app.signed.apk"
mkdir -p "$B/assets/www" "$B/classes" "$B/gen"
[ -f "$SDKJAR" ] || die "缺少 $SDKJAR"
[ -f "$DXJAR" ]  || die "缺少 $DXJAR"
[ -f "$KS" ]     || die "缺少签名库 $KS"

# ---------- 1. 同步 www ----------
step "1/7  同步 web 资源到 assets/www"
for f in $WEB_FILES; do
  [ -f "$PROJ/$f" ] || die "源码缺文件: $f"
  cp -f "$PROJ/$f" "$B/assets/www/$f" || die "拷贝失败: $f"
done
cp -a "$PROJ/assets" "$B/assets/www/assets" || die "拷贝 assets/ 素材目录失败"
echo "www 文件总数: $(find "$B/assets/www" -type f | wc -l)"
echo "顶层清单:"; ls -1 "$B/assets/www" | sed 's/^/  /'

# 进包脚本的引用完整性自查：html 里 <script src> 指向的文件必须存在
echo "--- 引用自查 ---"
for h in index.html editor.html shell.html; do
  for s in $(grep -o 'src="[^"]*\.js"' "$B/assets/www/$h" 2>/dev/null | sed 's/src="//;s/"//'); do
    if [ -f "$B/assets/www/$s" ]; then echo "  OK   $h -> $s"; else echo "  MISS $h -> $s"; fi
  done
done

# ---------- 2. javac ----------
step "2/7  javac 编译 MainActivity"
if javac --release 7 -Xlint:-options -classpath "$SDKJAR" -d "$B/classes" "$SRC" 2>"$BUILD/javac.log"; then
  echo "javac --release 7 通过"
else
  echo "release 7 失败，回落 release 8："
  sed -n '1,10p' "$BUILD/javac.log"
  rm -rf "$B/classes"; mkdir -p "$B/classes"
  javac --release 8 -Xlint:-options -classpath "$SDKJAR" -d "$B/classes" "$SRC" 2>>"$BUILD/javac.log" \
    || { sed -n '1,30p' "$BUILD/javac.log"; die "javac 编译失败"; }
  echo "javac --release 8 通过"
fi
[ -f "$B/classes/com/needy/streamer/MainActivity.class" ] || die "没有产出 MainActivity.class"

# ---------- 3. dx -> classes.dex ----------
step "3/7  dx 转 dex"
java -cp "$DXJAR" com.android.dx.command.Main --dex --output="$B/classes.dex" "$B/classes" 2>&1 | sed -n '1,20p'
[ -s "$B/classes.dex" ] || die "classes.dex 未产出"
echo "classes.dex: $(stat -c%s "$B/classes.dex") bytes"

# ---------- 4. aapt package ----------
step "4/7  aapt 打包（含 res/mipmap 图标）"
cd "$B" || die "无法进入 $B"
aapt package -f -M AndroidManifest.xml -S res -I "$SDKJAR" -A assets -F app.unsigned.apk -J gen 2>&1 | sed -n '1,30p'
[ -s app.unsigned.apk ] || die "aapt package 未产出 unsigned apk"
aapt add app.unsigned.apk classes.dex 2>&1 | sed -n '1,10p'

# ---------- 5. 签名 ----------
step "5/7  jarsigner 签名"
jarsigner -keystore "$KS" -storepass "$KSPASS" -keypass "$KSPASS" \
          -signedjar app.signed.apk app.unsigned.apk "$ALIAS" 2>&1 | sed -n '1,12p'
[ -s app.signed.apk ] || die "签名失败"
jarsigner -verify app.signed.apk 2>&1 | sed -n '1,5p'

# ---------- 6. 产物校验 ----------
step "6/7  产物校验"
echo "--- badging ---"
aapt dump badging app.signed.apk 2>&1 | sed -n '1,14p'
echo "--- 包内图标 ---"
aapt list app.signed.apk 2>/dev/null | grep -i 'ic_launcher' | sed 's/^/  /'
echo "--- 包内 web 资源 / dex ---"
python3 - app.signed.apk <<'PY'
import sys, zipfile
z = zipfile.ZipFile(sys.argv[1])
names = z.namelist()
web = [n for n in names if n.startswith('assets/www/') and n.count('/') == 2]
print("  assets/www 顶层文件 %d 个:" % len(web))
for n in sorted(web):
    print("    %-28s %8d B" % (n.replace('assets/www/', ''), z.getinfo(n).file_size))
for key in ('classes.dex', 'resources.arsc', 'AndroidManifest.xml'):
    print("  %-22s %s" % (key, "OK" if key in names else "缺失!"))
PY

# ---------- 7. 输出 ----------
step "7/7  输出"
cp -f app.signed.apk "$FINAL" || die "拷贝到 $FINAL 失败"
ls -la "$FINAL"
printf '\n>>> BUILD OK  %s\n' "$FINAL"
