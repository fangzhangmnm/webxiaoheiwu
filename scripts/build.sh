#!/usr/bin/env bash
# scripts/build.sh —— src/app.ts → dist/xiaoheiwu-<hash>.mjs；in-place 改 index.html 引新 hash。created 2026-09-03 by Claude Fable 5.1
# （bundle 名 xiaoheiwu-；service-worker.js 的 install regex 必须跟它一致。）
# 用法：编辑 src/ → bash scripts/build.sh → git commit && git push origin main（main→/dev/；prod 另说）
set -euo pipefail
cd "$(dirname "$0")/.."

ENTRY="./src/app.ts"
OUT_DIR="./dist"
ESBUILD_VER="0.24.0"
ESBUILD="./tools/esbuild/esbuild"

if [ ! -x "$ESBUILD" ]; then
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64)   plat="linux-x64" ;;
    Linux-aarch64)  plat="linux-arm64" ;;
    Darwin-arm64)   plat="darwin-arm64" ;;
    Darwin-x86_64)  plat="darwin-x64" ;;
    *) echo "[build] unknown platform $(uname -s)-$(uname -m); vendor esbuild into $ESBUILD by hand" >&2; exit 1 ;;
  esac
  echo "[build] fetching esbuild $plat-$ESBUILD_VER…"
  mkdir -p tools/esbuild
  TMP=$(mktemp -d)
  curl -sL "https://registry.npmjs.org/@esbuild/${plat}/-/${plat}-${ESBUILD_VER}.tgz" | tar -xz -C "$TMP"
  mv "$TMP/package/bin/esbuild" "$ESBUILD"; chmod +x "$ESBUILD"; rm -rf "$TMP"
fi

# 0. 类型门（tsc --noEmit 是构建前置硬门；esbuild 只 strip 不检查）
TSC="./node_modules/.bin/tsc"
if [ -x "$TSC" ]; then
  echo "[build] tsc --noEmit…"
  "$TSC" --noEmit -p tsconfig.json || { echo "[build] ✗ type check failed — build blocked" >&2; exit 1; }
  echo "[build] ✓ types ok"
else
  echo "[build] ⚠ tsc not installed (npm install) — skipping type check" >&2
fi

# 0.5 接缝 lint（红线封口的真守卫）：
#   ① @internal/store 值级 import 只准 src/app-store.ts；@internal/encryption 只准 src/encryption.ts；别处 `import type`。
#   ② 禁 deep import 包内部（exports 门牌之外）与旧 baked 路径。
echo "[build] seam lint…"
HITS=$(grep -rnE "(from|import)[[:space:]]*\(?[[:space:]]*['\"]@internal/store['\"]" src --include='*.ts' | grep -v "^src/app-store.ts" | grep -v "^src/identifiers.ts" | grep -v "import type" || true)   # identifiers.ts：只拿纯函数 createIdentifiers（0.16，见该文件头注释）
if [ -n "$HITS" ]; then echo "[build] ✗ value-level @internal/store import outside src/app-store.ts / src/identifiers.ts:" >&2; echo "$HITS" >&2; exit 1; fi
HITS=$(grep -rnE "(from|import)[[:space:]]*\(?[[:space:]]*['\"]@internal/encryption['\"]" src --include='*.ts' | grep -v "^src/encryption.ts" | grep -v "import type" || true)
if [ -n "$HITS" ]; then echo "[build] ✗ value-level @internal/encryption import outside src/encryption.ts:" >&2; echo "$HITS" >&2; exit 1; fi
HITS=$(grep -rnE "(from|import)[[:space:]]*\(?[[:space:]]*['\"](@internal/(store|encryption)/[^'\"]+|(\.{1,2}/)+store/[^'\"]*)['\"]" src test --include='*.ts' --include='*.mjs' | grep -vE "@internal/store/testing['\"]" || true)
if [ -n "$HITS" ]; then echo "[build] ✗ deep import into package internals / legacy baked store path:" >&2; echo "$HITS" >&2; exit 1; fi
echo "[build] ✓ seams clean"

# 0.6 图标 sprite 内联对账 + 裸中文扫描（毕业级：用户可见文案全走 i18n SSoT）
python3 tools/inline-sprites.py --check || { echo "[build] ✗ icon sprite not inlined — run: python3 tools/inline-sprites.py" >&2; exit 1; }
if [ -x "./node_modules/.bin/tsc" ]; then
  RAW=$(node tools/hunt-raw-cjk.mjs 2>/dev/null || true)
  if [ -n "$RAW" ]; then echo "[build] ✗ raw CJK string literals outside i18n SSoT:" >&2; echo "$RAW" >&2; exit 1; fi
  echo "[build] ✓ no raw CJK literals"
fi

mkdir -p "$OUT_DIR"

# 0.9 ASR worker（第二入口；classic worker 脚本，content-hash，URL 经 index.html <meta name="asr-worker"> 交给主 bundle）
WORKER_TMP="$OUT_DIR/asr-worker-tmp.js"
"$ESBUILD" ./src/asr/worker.ts --bundle --format=iife --target=es2020 --minify --sourcemap=linked --outfile="$WORKER_TMP"
WHASH=$(sha256sum "$WORKER_TMP" | awk '{print substr($1, 1, 12)}')
WOUT="$OUT_DIR/asr-worker-$WHASH.js"
mv "$WORKER_TMP" "$WOUT"; mv "$WORKER_TMP.map" "$WOUT.map"
sed -i "s|sourceMappingURL=$(basename "$WORKER_TMP").map|sourceMappingURL=asr-worker-$WHASH.js.map|" "$WOUT"
find "$OUT_DIR" -maxdepth 1 -name 'asr-worker-*.js' -not -name "asr-worker-$WHASH.js" -delete
find "$OUT_DIR" -maxdepth 1 -name 'asr-worker-*.js.map' -not -name "asr-worker-$WHASH.js.map" -delete
sed -i -E "s|<meta name=\"asr-worker\" content=\"\./dist/asr-worker-[a-z0-9-]+\.js\" />|<meta name=\"asr-worker\" content=\"./dist/asr-worker-$WHASH.js\" />|" index.html
grep -q "asr-worker-$WHASH.js" index.html || { echo "[build] ✗ index.html asr-worker meta not updated" >&2; exit 1; }
echo "[build] $WOUT ($(stat -c%s "$WOUT") bytes)"

# 0.95 用到才取的模块包：入口 → dist/<name>-<hash>.mjs，URL 经 index.html <meta name="<name>"> 交给主 bundle（src/load-script.ts lazyModule）
lazy_bundle() {
  local name="$1" entry="$2" tmp="$OUT_DIR/$1-tmp.mjs" hash out
  "$ESBUILD" "$entry" --bundle --format=esm --target=es2020 --minify --sourcemap=linked --tree-shaking=true --outfile="$tmp"
  hash=$(sha256sum "$tmp" | awk '{print substr($1, 1, 12)}'); out="$OUT_DIR/$name-$hash.mjs"
  mv "$tmp" "$out"; mv "$tmp.map" "$out.map"
  sed -i "s|sourceMappingURL=$name-tmp.mjs.map|sourceMappingURL=$name-$hash.mjs.map|" "$out"
  find "$OUT_DIR" -maxdepth 1 -name "$name-*.mjs" -not -name "$name-$hash.mjs" -delete
  find "$OUT_DIR" -maxdepth 1 -name "$name-*.mjs.map" -not -name "$name-$hash.mjs.map" -delete
  sed -i -E "s|<meta name=\"$name\" content=\"\./dist/$name-[a-z0-9-]+\.mjs\" />|<meta name=\"$name\" content=\"./dist/$name-$hash.mjs\" />|" index.html
  grep -q "$name-$hash.mjs" index.html || { echo "[build] ✗ index.html $name meta not updated" >&2; exit 1; }
  echo "[build] $out ($(stat -c%s "$out") bytes)"
}
lazy_bundle markdown-view ./src/markdown/bundle.ts   # Markdown 的画法：成品、所见即所得、公式预览 + CodeMirror 6
lazy_bundle whiteboard ./src/whiteboard/bundle.ts    # 白板的窗口 + 引擎 @internal/whiteboard（v4.0.26）

TMP_OUT="$OUT_DIR/xiaoheiwu-tmp.mjs"

# 1. esbuild bundle
"$ESBUILD" "$ENTRY" --bundle --format=esm --target=es2020 --minify --sourcemap=linked --tree-shaking=true --outfile="$TMP_OUT"

# 2. content hash → 文件名
HASH=$(sha256sum "$TMP_OUT" | awk '{print substr($1, 1, 12)}')
OUT="$OUT_DIR/xiaoheiwu-$HASH.mjs"
mv "$TMP_OUT" "$OUT"
mv "$TMP_OUT.map" "$OUT.map"
sed -i "s|sourceMappingURL=$(basename "$TMP_OUT").map|sourceMappingURL=xiaoheiwu-$HASH.mjs.map|" "$OUT"
find "$OUT_DIR" -maxdepth 1 -name 'xiaoheiwu-*.mjs' -not -name "xiaoheiwu-$HASH.mjs" -delete
find "$OUT_DIR" -maxdepth 1 -name 'xiaoheiwu-*.mjs.map' -not -name "xiaoheiwu-$HASH.mjs.map" -delete

# 3. index.html 指向新 hash
sed -i -E "s|src=\"\./dist/xiaoheiwu-[a-z0-9-]+\.mjs\"|src=\"./dist/xiaoheiwu-$HASH.mjs\"|" index.html
grep -q "xiaoheiwu-$HASH.mjs" index.html || { echo "[build] ✗ index.html bundle reference not updated" >&2; exit 1; }

echo "[build] $OUT ($(stat -c%s "$OUT") bytes, hash=$HASH)"
