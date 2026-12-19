#!/bin/bash
# Play an audio file into the virtual microphone (the call hears it as speech):
# scripts/play-into-mic.sh <file.wav/mp3>
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
ffmpeg -re -i "$1" -f pulse -device "${MLS_MIC_SINK:-micphat}" "play-into-mic"
