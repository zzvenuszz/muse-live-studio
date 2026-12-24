#!/bin/bash
# Record the virtual screen + system audio: scripts/record.sh <seconds> <file.mp4>
# 60 FPS, cursor hidden (-draw_mouse 0), H.264 (libx264) + AAC 128k.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
SECONDS_TO_RECORD="${1:-30}"
OUT="${2:-${MLS_OUTPUT_DIR:-$ROOT/output}/record-$(date +%Y%m%d-%H%M%S).mp4}"
mkdir -p "$(dirname "$OUT")"
ffmpeg -nostdin -y -f x11grab -draw_mouse 0 \
  -video_size "${MLS_W:-${AO_W:-720}}x${MLS_H:-${AO_H:-1280}}" -framerate "${MLS_FPS:-60}" \
  -i "${MLS_DISPLAY:-:97}" \
  -f pulse -i "${MLS_AUDIO_SOURCE:-${MLS_SPEAKER_SINK:-loaao}.monitor}" -t "$SECONDS_TO_RECORD" \
  -c:v libx264 -pix_fmt yuv420p -preset "${MLS_X264_PRESET:-veryfast}" \
  -c:a aac -b:a 128k "$OUT"
echo "DONE: $OUT"
