#!/usr/bin/env bash
# Publish one finished advert.
#
#   bash Media_advert/Source/kit/finish.sh <slug>
#
# <slug> is the spec's folder path, e.g. 03-welcome-team/01-check-in-a-member.
#
# Reads `published` and `posterAt` from the spec, then:
#   1. grabs the poster frame
#   2. bakes it in as frame 0, so a paused player shows a designed frame
#   3. copies the video, poster and caption into Media_advert/Videos/<role>/
#   4. writes build/<slug>/render.json — the cut hash, the probe, the commit —
#      so the index can tell a stale render from a fresh one
#
# There is no audio path: these videos ship silent by choice (see CATALOG.md).
#
# Nothing is deleted and nothing is overwritten. Every intermediate is written
# with a timestamp, so a second run sits beside the first rather than on top of
# it, and a published name that already exists gets a -v2, -v3 suffix.
set -euo pipefail

SLUG="${1:?usage: finish.sh <slug> [render-file]}"
RENDER="${2:-video.mp4}"
M="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"   # Media_advert
SRC="$M/Source"
SPEC="$SRC/specs/$SLUG.json"
D="$SRC/build/$SLUG"

[ -f "$SPEC" ]        || { echo "no spec: $SPEC" >&2; exit 1; }
[ -f "$D/$RENDER" ] || { echo "no render: $D/$RENDER" >&2; exit 1; }

SPECW="$(cygpath -w "$SPEC" 2>/dev/null || echo "$SPEC")"
KITW="$(cygpath -w "$SRC/kit/cuthash.mjs" 2>/dev/null || echo "$SRC/kit/cuthash.mjs")"

read_spec () {
  node -e "const j=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));process.stdout.write(String(j[process.argv[2]] ?? ''))" "$SPECW" "$1"
}

PUB=$(read_spec published)
AT=$(read_spec posterAt); AT=${AT:-4.2}
ROUTE=$(read_spec route)
[ -n "$PUB" ] || { echo "spec has no 'published' path" >&2; exit 1; }

# The composition records the cut it was built from. Refuse to publish a render
# whose composition predates the current spec: that is the one case where the
# stamp would otherwise claim a fresh cut for an old picture.
BUILDW="$(cygpath -w "$D/build.json" 2>/dev/null || echo "$D/build.json")"
CUT=$(node -e "const {pathToFileURL}=require('url');import(pathToFileURL(process.argv[1]).href).then(m=>{const fs=require('fs');const j=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));process.stdout.write(m.cutHash(j))})" "$KITW" "$SPECW")
BUILT=$(node -e "const fs=require('fs');try{process.stdout.write(JSON.parse(fs.readFileSync(process.argv[1],'utf8')).cutHash||'')}catch{process.stdout.write('')}" "$BUILDW")
[ -n "$BUILT" ] || { echo "no build stamp: $D/build.json — run build.mjs first" >&2; exit 1; }
[ "$BUILT" = "$CUT" ] || { echo "composition is older than the spec (built $BUILT, spec $CUT) — rebuild and re-render before publishing" >&2; exit 1; }

STAMP=$(date +%Y%m%d-%H%M%S)
cd "$D"

# 1 — poster frame. 1920x1080, q=2.
ffmpeg -hide_banner -loglevel error -y -ss "$AT" -i "$RENDER" -frames:v 1 "_poster-src-$STAMP.png"
ffmpeg -hide_banner -loglevel error -y -i "_poster-src-$STAMP.png" -vf scale=1920:1080 -q:v 2 "_poster-$STAMP.jpg"

# 2 — bake the poster as frame 0 so the paused state is designed, not arbitrary.
# The source has no audio stream; -map 0:v:0 keeps it that way.
ffmpeg -hide_banner -loglevel error -y -i "$RENDER" -i "_poster-src-$STAMP.png" \
  -filter_complex "[1:v]scale=1920:1080[p];[0:v][p]overlay=0:0:enable='eq(n,0)'[v]" \
  -map "[v]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -movflags +faststart \
  "_final-$STAMP.mp4"

# 3 — publish, suffixing on collision.
FINAL_NAME="$(basename "$PUB")"
FINAL_DIR="$(dirname "$PUB")"
OUT="$M/Videos/$FINAL_DIR"
mkdir -p "$OUT"
NAME="$FINAL_NAME"
n=2
while [ -e "$OUT/$NAME.mp4" ]; do NAME="$FINAL_NAME-v$n"; n=$((n + 1)); done

cp "_final-$STAMP.mp4" "$OUT/$NAME.mp4"
cp "_poster-$STAMP.jpg" "$OUT/$NAME.poster.jpg"

CAP="$SRC/captions/$SLUG.txt"
if [ -f "$CAP" ]; then cp "$CAP" "$OUT/$NAME.txt"; fi

# 4 — stamp. CUT was checked against the composition's build stamp above; any
# later edit to a cut field changes it and the index reports the video stale.
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$OUT/$NAME.mp4")
PROBE=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,pix_fmt -of default=nw=1:nk=1 "$OUT/$NAME.mp4" | tr '\n' ' ')
COMMIT=$(cd "$M/.." && git rev-parse --short HEAD 2>/dev/null || echo "unknown")
node -e '
const fs = require("fs");
const stamp = {
  cutHash: process.argv[2],
  renderedAt: new Date().toISOString(),
  commit: process.argv[3],
  published: process.argv[4],
  render: process.argv[7],
  duration: Number(process.argv[5]),
  probe: process.argv[6].trim(),
};
fs.writeFileSync(process.argv[1], JSON.stringify(stamp, null, 2) + "\n");
' "$(cygpath -w "$D/render.json" 2>/dev/null || echo "$D/render.json")" "$CUT" "$COMMIT" "$FINAL_DIR/$NAME" "$DUR" "$PROBE" "$RENDER"

printf "  published %s.mp4  (%.1fs, cut %s, commit %s)\n" "$FINAL_DIR/$NAME" "$DUR" "$CUT" "$COMMIT"
