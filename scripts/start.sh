#!/bin/bash
# Start ONE isolated session. The manager (src/manager.js) starts/stops many
# sessions from one app; running this script directly keeps the legacy
# single-session behaviour and defaults.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SESSION_NAME="${MLS_SESSION_NAME:-main}"
INSTANCE_DIR="${MLS_INSTANCE_DIR:-$ROOT}"
PROFILE_DIR="${MLS_PROFILE_DIR:-$INSTANCE_DIR/profile}"
EXTENSIONS_DIR="${MLS_EXTENSIONS_DIR:-$INSTANCE_DIR/extensions}"
OUTPUT_DIR="${MLS_OUTPUT_DIR:-$INSTANCE_DIR/output}"
export MLS_SESSION_NAME="$SESSION_NAME" MLS_INSTANCE_DIR="$INSTANCE_DIR"
export MLS_PROFILE_DIR="$PROFILE_DIR" MLS_EXTENSIONS_DIR="$EXTENSIONS_DIR"
export MLS_OUTPUT_DIR="$OUTPUT_DIR"
export MLS_STATE_FILE="${MLS_STATE_FILE:-$INSTANCE_DIR/control-state.json}"
export DISPLAY="${MLS_DISPLAY:-:97}"
export LANG="${MLS_LANG:-en_US.UTF-8}"
export LANGUAGE="${MLS_LANGUAGE:-en_US:en}"
export TZ="${MLS_TIMEZONE:-UTC}"
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
W="${MLS_W:-${AO_W:-720}}"; H="${MLS_H:-${AO_H:-1280}}"
VNC_PORT="${MLS_VNC_PORT:-5907}"
WEBSOCKIFY_PORT="${MLS_WEBSOCKIFY_PORT:-6081}"
BIND_HOST="${MLS_BIND_HOST:-127.0.0.1}"
PORT="${MLS_PORT:-6080}"
SPEAKER_SINK="${MLS_SPEAKER_SINK:-loaao}"
MIC_SINK="${MLS_MIC_SINK:-micphat}"
MIC_SOURCE="${MLS_MIC_SOURCE:-microao}"
SET_DEFAULT_AUDIO="${MLS_SET_DEFAULT_AUDIO:-$([ "$SESSION_NAME" = main ] && echo 1 || echo 0)}"
mkdir -p "$OUTPUT_DIR" "$PROFILE_DIR" "$EXTENSIONS_DIR"
chmod 700 "$PROFILE_DIR" 2>/dev/null || true
cd "$ROOT"
# Stop only this exact session.
pkill -f "^Xvfb $DISPLAY( |$)" 2>/dev/null
pkill -f "x11vnc -display $DISPLAY -rfbport $VNC_PORT( |$)" 2>/dev/null
pkill -f "websockify 127.0.0.1:$WEBSOCKIFY_PORT 127.0.0.1:$VNC_PORT( |$)" 2>/dev/null
pkill -f "node $ROOT/src/browser.js --mls-session=$SESSION_NAME( |$)" 2>/dev/null
pkill -f "node $ROOT/src/server.js --mls-session=$SESSION_NAME( |$)" 2>/dev/null
sleep 1; rm -f "/tmp/.X${DISPLAY#:}-lock"
Xvfb "$DISPLAY" -screen 0 "${W}x${H}x24" > "$OUTPUT_DIR/xvfb.log" 2>&1 &
sleep 1
pulseaudio --start --exit-idle-time=-1 2>/dev/null || true
sleep 1
pactl list short sinks | awk '{print $2}' | grep -qx "$SPEAKER_SINK" || pactl load-module module-null-sink "sink_name=$SPEAKER_SINK" "sink_properties=device.description=MLS-$SESSION_NAME-speaker" >/dev/null
pactl list short sinks | awk '{print $2}' | grep -qx "$MIC_SINK" || pactl load-module module-null-sink "sink_name=$MIC_SINK" "sink_properties=device.description=MLS-$SESSION_NAME-mic-feed" >/dev/null
pactl list short sources | awk '{print $2}' | grep -qx "$MIC_SOURCE" || pactl load-module module-remap-source "master=$MIC_SINK.monitor" "source_name=$MIC_SOURCE" "source_properties=device.description=MLS-$SESSION_NAME-microphone" >/dev/null
if [ "$SET_DEFAULT_AUDIO" = 1 ]; then
  pactl set-default-sink "$SPEAKER_SINK"
  pactl set-default-source "$MIC_SOURCE"
fi
# -no6 prevents x11vnc from also listening on IPv6 [::]:5900.
x11vnc -display "$DISPLAY" -rfbport "$VNC_PORT" -listen 127.0.0.1 -no6 -noipv6 -nopw -forever -shared -noxdamage -wait 20 -defer 20 > "$OUTPUT_DIR/x11vnc.log" 2>&1 &
websockify "127.0.0.1:$WEBSOCKIFY_PORT" "127.0.0.1:$VNC_PORT" > "$OUTPUT_DIR/websockify.log" 2>&1 &
node "$ROOT/src/server.js" --mls-session="$SESSION_NAME" > "$OUTPUT_DIR/server.log" 2>&1 &
echo "Muse Live Studio session $SESSION_NAME control: http://$BIND_HOST:$PORT/ (private network only)"
PULSE_SINK="$SPEAKER_SINK" PULSE_SOURCE="$MIC_SOURCE" exec node "$ROOT/src/browser.js" --mls-session="$SESSION_NAME"
