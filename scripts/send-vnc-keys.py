#!/usr/bin/env python3
# Gui phim that vao x11vnc (127.0.0.1:5907) qua RFB: Alt+Shift+P mo picker
import socket, struct, sys, time

s = socket.create_connection(("127.0.0.1", int(__import__("os").environ.get("MLS_VNC_PORT", "5907"))), timeout=10)
ver = s.recv(12)
s.sendall(b"RFB 003.008\n")
n = s.recv(1)[0]
types = s.recv(n)
assert 1 in types, types  # None
s.sendall(bytes([1]))
res = s.recv(4)
assert struct.unpack(">I", res)[0] == 0, "security failed"
s.sendall(bytes([1]))  # shared
init = s.recv(24)
w, h = struct.unpack(">HH", init[:4])
name_len = struct.unpack(">I", init[20:24])[0]
name = s.recv(name_len)
print("VNC:", w, h, name.decode(errors="replace"))

def key(keysym, down):
    s.sendall(struct.pack(">BBHI", 4, 1 if down else 0, 0, keysym))

ALT, SHIFT, P = 0xFFE9, 0xFFE1, 0x50
key(ALT, True); key(SHIFT, True); time.sleep(0.15)
key(P, True); time.sleep(0.15); key(P, False)
key(SHIFT, False); key(ALT, False)
time.sleep(0.5)
s.close()
print("da gui Alt+Shift+P")
