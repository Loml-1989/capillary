#!/usr/bin/env python3
"""Checks that pages in the engine can't reach this computer or its network: not by a link, a redirect,
a script, a picture or a frame. The page itself comes from the outside, so this needs the internet."""
import http.server, json, os, socket, struct, subprocess, threading

BINARY = os.environ.get("CAPILLARY") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "capillary")
hits = []

class Private(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def do_GET(self):
        hits.append(self.path); self.send_response(200); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers(); self.wfile.write(b"<p>private")

class Server(http.server.ThreadingHTTPServer):
    address_family = socket.AF_INET6

server = Server(("::", 0), Private)
threading.Thread(target=server.serve_forever, daemon=True).start()

class Engine:
    def __init__(self, *flags): self.p = subprocess.Popen([BINARY, "tab", *flags], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    def ask(self, *fields):
        b = "\0".join(fields).encode(); self.p.stdin.write(struct.pack("<I", len(b)) + b); self.p.stdin.flush()
        r = self.p.stdout.read(struct.unpack("<I", self.p.stdout.read(4))[0]); return r[0] == 1, r[1:].decode("utf-8", "replace")
    def close(self): self.p.stdin.close(); assert self.p.wait(5) == 0

hosts = ["127.0.0.1", "localhost", "x.localhost", "[::1]", "[::ffff:127.0.0.1]", "2130706433", "0.0.0.0", "0x7f.1"]
with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
    try: s.connect(("192.0.2.1", 9)); hosts.append(s.getsockname()[0])  # Sends nothing.
    except OSError: pass

open_one = Engine("--local")
assert open_one.ask("go", f"http://127.0.0.1:{server.server_port}/control")[0] and "/control" in hits, "the check itself doesn't work"
open_one.close(); hits.clear()

e = Engine()
for i, h in enumerate(hosts): assert not e.ask("go", f"http://{h}:{server.server_port}/typed{i}")[0], h
assert e.ask("go", "https://react.dev/")[0], "the outside page didn't open"
e.ask("eval", "for(const h of " + json.dumps([f"http://{h}:{server.server_port}/" for h in hosts]) + "){fetch(h+'fetch').catch(()=>{});new Image().src=h+'img';const s=document.createElement('script');s.src=h+'script';document.head.append(s);const l=document.createElement('link');l.rel='stylesheet';l.href=h+'css';document.head.append(l)}")
e.ask("eval", f"location.href='http://127.0.0.1:{server.server_port}/moved'")
e.ask("scroll", "1"); e.close()
assert not hits, f"these were reached: {hits}"
print("ok")
