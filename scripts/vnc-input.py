#!/usr/bin/env python3
# Dieu khien chuot/phim that qua RFB x11vnc: vnc-input.py click X Y | key KEYSYM_HEX | altshiftp
import socket, struct, sys, time

s = socket.create_connection(("127.0.0.1", int(__import__("os").environ.get("MLS_VNC_PORT", "5907"))), timeout=10)
s.recv(12); s.sendall(b"RFB 003.008\n")
n = s.recv(1)[0]; s.recv(n); s.sendall(bytes([1])); s.recv(4); s.sendall(bytes([1]))
init = s.recv(24); nl = struct.unpack(">I", init[20:24])[0]; s.recv(nl)

def pointer(mask, x, y):
    s.sendall(struct.pack(">BBHH", 5, mask, x, y))
def click(x, y, btn=1):
    pointer(0, x, y); time.sleep(0.1)
    pointer(btn, x, y); time.sleep(0.12); pointer(0, x, y)
def key(ks, down):
    s.sendall(struct.pack(">BBHI", 4, 1 if down else 0, 0, ks))

cmd = sys.argv[1]
if cmd == "move":
    pointer(0, int(sys.argv[2]), int(sys.argv[3]))
elif cmd == "click":
    click(int(sys.argv[2]), int(sys.argv[3]))
elif cmd == "rclick":
    click(int(sys.argv[2]), int(sys.argv[3]), btn=4)
elif cmd == "key":
    ks = int(sys.argv[2], 16); key(ks, True); time.sleep(0.12); key(ks, False)
elif cmd == "altshiftp":
    key(0xFFE9, True); key(0xFFE1, True); time.sleep(0.15)
    key(0x50, True); time.sleep(0.15); key(0x50, False)
    key(0xFFE1, False); key(0xFFE9, False)
time.sleep(0.4); s.close()
print("ok", cmd)
