#!/bin/sh
# Rebuilds vendor/trackbear/ from the TrackBear Stats source (github.com/bearbaitdesigns/obsidian_trackbear).
#   sh scripts/vendor-trackbear.sh /path/to/obsidian_trackbear
# Needs esbuild (npx esbuild works). The Storyguild build itself has no dependencies:
# it reads the prebuilt vendor/trackbear/main.js, the same way it reads Plot Weaver's main.js.
set -e
SRC="${1:?path to obsidian_trackbear}"; OUT="$(dirname "$0")/../vendor/trackbear"
npx esbuild "$SRC/main.ts" --bundle --format=cjs --platform=browser --target=es2020 --external:obsidian --outfile="$OUT/main.js" --log-level=warning
cp "$SRC/manifest.json" "$SRC/styles.css" "$SRC/LICENSE" "$OUT/"
echo "from $(git -C "$SRC" rev-parse --short HEAD)" > "$OUT/SOURCE"
