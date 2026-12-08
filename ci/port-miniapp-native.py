#!/usr/bin/env python3
"""Replay the reviewed native Rust/Bevy port against a freshly extracted source archive."""
from pathlib import Path
import base64
import lzma

payload_dir = Path("ci/native-port-payload")
parts = [payload_dir.joinpath(f"{number:02d}.txt").read_text(encoding="ascii").strip() for number in range(1, 7)]
payload = "".join(parts)
if len(payload) != 15920:
    raise SystemExit(f"Native port payload is incomplete: expected 15920 chars, got {len(payload)}")
raw = lzma.decompress(base64.b64decode(payload, validate=True))
first, second = raw.split(b"\0", 1)
namespace = {"__name__": "__main__"}
exec(compile(first, "port-miniapp-native-core.py", "exec"), namespace)
exec(compile(second, "port-miniapp-native-layout.py", "exec"), namespace)
