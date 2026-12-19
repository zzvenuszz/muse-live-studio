#!/bin/bash
# Muse Live Studio: Xvfb (portrait 720x1280 by default) + virtual PulseAudio
# + persistent Chromium + x11vnc (localhost) + noVNC control gateway.
# Configure via environment variables, see .env.example. The control gateway
# has NO authentication: keep MLS_BIND_HOST on localhost or a private
# overlay network (e.g. Tailscale), never on a public interface.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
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
mkdir -p "$ROOT/output" "$ROOT/profile" "$ROOT/extensions"
cd "$ROOT"

# Stop only this project's previous processes.
pkill -f "Xvfb $DISPLAY" 2>/dev/null; pkill -f "x11vnc.*$VNC_PORT" 2>/dev/null
pkill -f "websockify.*$WEBSOCKIFY_PORT" 2>/dev/null
pkill -f "src/browser.js" 2>/dev/null; pkill -f "src/server.js" 2>/dev/null
sleep 1; rm -f "/tmp/.X${DISPLAY#:}-lock"

Xvfb "$DISPLAY" -screen 0 "${W}x${H}x24" > "$ROOT/output/xvfb.log" 2>&1 &
sleep 1

# Virtual audio: loaao = speaker (record from loaao.monitor),
# microao = fake microphone fed via scripts/play-into-mic.sh.
pulseaudio --start --exit-idle-time=-1 2>/dev/null || true
sleep 1
pactl list short sinks | grep -q loaao  || pactl load-module module-null-sink sink_name=loaao sink_properties=device.description=LoaAo
pactl list short sinks | grep -q micphat || pactl load-module module-null-sink sink_name=micphat sink_properties=device.description=PhatVaoMic
pactl list short sources | grep -q microao || pactl load-module module-remap-source master=micphat.monitor source_name=microao source_properties=device.description=MicroAo
pactl set-default-sink loaao
pactl set-default-source microao

x11vnc -display "$DISPLAY" -rfbport "$VNC_PORT" -listen 127.0.0.1 -noipv6 -nopw \
  -forever -shared -noxdamage -wait 20 -defer 20 > "$ROOT/output/x11vnc.log" 2>&1 &
websockify "127.0.0.1:$WEBSOCKIFY_PORT" "127.0.0.1:$VNC_PORT" > "$ROOT/output/websockify.log" 2>&1 &
node "$ROOT/src/server.js" > "$ROOT/output/server.log" 2>&1 &

echo "Muse Live Studio control: http://$BIND_HOST:$PORT/ (private network only)"
exec node "$ROOT/src/browser.js"
