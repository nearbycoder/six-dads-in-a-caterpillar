#!/usr/bin/env bash
# Derive only the lightweight film from the checked-in 30 fps master.
# Temp files include both x264 pass logs and the incomplete second pass.
# A single x264 thread makes VBV decisions repeatable with the same
# encoder build. The release used FFmpeg n9.0.2 and x264 165 r3222.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .build
work=$(mktemp -d .build/stream.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
video=(
  -hide_banner -loglevel warning -nostdin -y -threads 3
  -i site/media/trailer.mp4 -map 0:v:0 -map_metadata -1
  -c:v libx264 -preset slower -threads:v 1 -pix_fmt yuv420p
  -profile:v high -level:v 3.1 -fps_mode:v passthrough -g 60 -keyint_min 15
  -b:v 2260k -maxrate:v 2350k -bufsize:v 680k
  -x264-params 'nal-hrd=vbr:ref=5:aq-mode=2:aq-strength=0.7:rc-lookahead=90:psy-rd=0.7,0.0:subme=10:trellis=2'
  -passlogfile "$work/x264"
)
ffmpeg "${video[@]}" -pass 1 -an -f null /dev/null
# Stream-copy stereo AAC and use the site's external WebVTT as the only track.
ffmpeg "${video[@]}" -pass 2 -map 0:a:0 -c:a copy -movflags +faststart \
  -metadata 'title=Six Dads in a Caterpillar — Gameplay trailer (web)' "$work/film.mp4"
mv "$work/film.mp4" site/media/trailer-720.mp4
