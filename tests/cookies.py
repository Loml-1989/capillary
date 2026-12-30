#!/usr/bin/env python3
"""Checks which cookies are sent, with made-up browsers in a home of their own. Needs openssl.
With --window it also logs in in a window, which shows for a moment and needs Hyprland."""
import hashlib, http.server, json, os, sqlite3, stat, subprocess, sys, tempfile, threading, time
from agent import BINARY, Agent, has

tmp = tempfile.TemporaryDirectory(); T = tmp.name
os.mkdir(T + "/run", 0o700); os.mkdir(T + "/bin")
open(T + "/bin/secret-tool", "w").write('#!/bin/sh\n[ "$1 $4 $5" = "search application brave" ] && printf "[/1]\\nsecret = stale\\n[/2]\\nsecret = hush\\n"\n'); os.chmod(T + "/bin/secret-tool", 0o755)
real = os.environ.get("XDG_RUNTIME_DIR", "/run/user/%d" % os.getuid())
env = {k: v for k, v in os.environ.items() if not k.startswith("XDG_")}
env.update(HOME=T, XDG_RUNTIME_DIR=T + "/run", PATH=T + "/bin:" + env["PATH"])

class Site(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def do_GET(self):
        self.send_response(200); self.send_header("Content-Type", "text/html")
        if self.path == "/in":
            for c in ("own=1; Max-Age=900; HttpOnly", "brief=2", "gone=3; Max-Age=900"): self.send_header("Set-Cookie", c + "; Path=/")
        if self.path == "/out": self.send_header("Set-Cookie", "gone=; Max-Age=0; Path=/")
        self.end_headers()
        self.wfile.write(f"<title>t</title><p>got {'; '.join(sorted((self.headers.get('Cookie') or 'nothing').split('; ')))}.".encode() + (b"<script>document.cookie='js=4; max-age=900; path=/'</script>" if self.path == "/js" else b""))
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site); threading.Thread(target=server.serve_forever, daemon=True).start()
root = f"http://127.0.0.1:{server.server_port}"

def run(*a, ok=True):
    r = subprocess.run([BINARY, *a], env=env, capture_output=True, text=True, timeout=30)
    assert (r.returncode == 0) == ok, r
    return r.stdout + r.stderr
def visit(*pages, look=False):
    a = Agent("--local", env=env); out = []
    for p in pages:
        t = a.do("open", url=root + p)
        if look: a.do("look"); t = a.do("open", url=root + p)
        out.append(t)
    a.p.stdin.close(); assert a.p.wait(8) == 0
    return out

# A relative of Firefox that is running, so that what is new only stands in its journal.
fox = T + "/.config/zen/p"; os.makedirs(fox); open(T + "/.config/zen/profiles.ini", "w").write("[Install1]\nDefault=p\n")
db = sqlite3.connect(fox + "/cookies.sqlite"); db.execute("pragma journal_mode=wal")
db.execute("create table moz_cookies (id integer primary key, originAttributes text, name text, value text, host text, path text, expiry integer, isSecure integer, isHttpOnly integer)")
later = int(time.time()) + 900
for box, name, host, until in (("", "fox", "127.0.0.1", later * 1000), ("", "secs", "127.0.0.1", later), ("^userContextId=2", "boxed", "127.0.0.1", later), ("", "past", "127.0.0.1", 9), ("", "bank", "bank.example", later)):
    db.execute("insert into moz_cookies (originAttributes, name, value, host, path, expiry, isSecure, isHttpOnly) values (?,?,'v',?,'/',?,0,1)", (box, name, host, until))
db.commit(); assert os.path.getsize(fox + "/cookies.sqlite-wal") > 0
# Firefox lets its file grow in large steps, so what the file says of its size is too small. Here too: the
# cookies of this one stand behind the end that its first page tells of.
def grown(folder):
    os.makedirs(folder); d = sqlite3.connect(folder + "/cookies.sqlite"); d.execute("pragma page_size=32768"); d.execute("pragma journal_mode=wal")
    d.execute(db.execute("select sql from sqlite_master").fetchone()[0])
    for i in range(900): d.execute("insert into moz_cookies (originAttributes, name, value, host, path, expiry, isSecure, isHttpOnly) values ('',?,?,?,'/',?,0,1)", (f"n{i}", "v" * 900, "127.0.0.1" if i > 890 else "x.example", later))
    d.commit(); d.execute("pragma wal_checkpoint(truncate)"); d.execute("update moz_cookies set value='new' where id=900"); d.commit()
    with open(folder + "/cookies.sqlite", "r+b") as f: f.seek(28); f.write((9).to_bytes(4, "big"))
    return d
big = grown(T + "/.config/zen/big")
# A relative of Chrome, with values locked by the key that all know and by one in the keyring.
def lock(mark, word, text, hashed=True):
    key = hashlib.pbkdf2_hmac("sha1", word, b"saltysalt", 1, 16).hex()
    data = (hashlib.sha256(b"127.0.0.1").digest() if hashed else b"") + text
    return mark + subprocess.run(["openssl", "enc", "-aes-128-cbc", "-K", key, "-iv", "20" * 16], input=data, capture_output=True, check=True).stdout
os.makedirs(T + "/.config/BraveSoftware/Brave-Browser/Default"); cr = sqlite3.connect(T + "/.config/BraveSoftware/Brave-Browser/Default/Cookies")
cr.execute("create table cookies (creation_utc integer, host_key text, top_frame_site_key text, name text, value text, encrypted_value blob, path text, expires_utc integer, is_secure integer, is_httponly integer)")
for name, value in (("known", lock(b"v10", b"peanuts", b"a")), ("ring", lock(b"v11", b"hush", b"b")), ("older", lock(b"v10", b"peanuts", b"c", False)), ("lost", lock(b"v11", b"other", b"d"))):
    cr.execute("insert into cookies values (1,'127.0.0.1','',?,'',?,'/',?,0,0)", (name, value, (later + 11644473600) * 1000000))
cr.commit()
before = {p: open(p, "rb").read() for p in (fox + "/cookies.sqlite", fox + "/cookies.sqlite-wal")}

# Nothing without being asked, and nothing kept.
has(run("cookies"), "none"); visit("/in"); has(visit("/")[0], "got nothing."); assert not os.path.exists(T + "/.local")
# What can't be is refused, and changes nothing.
for bad in (["zen"], ["zen", "com"], ["netscape", "a.example"], ["none", "a.example"], ["file", T + "/none", "a.example"], ["firefox", "a.example"]): run("cookies", *bad, ok=False)
has(run("cookies"), "none")
# From browsers: only the site that was named, in the reader and in the engine.
has(run("cookies", "zen", "127.0.0.1"), "from zen, for 127.0.0.1. There are 2 now", "acts as you")
for look in (False, True): has(visit("/", look=look)[0], "got fox=v; secs=v.")
has(run("cookies", "brave", "127.0.0.1"), "There are 3 now. Another 1 can't be unlocked"); has(visit("/")[0], "got known=a; older=c; ring=b.")
has(run("cookies", "zen:big", "127.0.0.1"), "from zen (big)", "There are 9 now"); has(visit("/")[0], "n899=new.")
has(run("cookies", "zen", "bank.example"), "is 1 now"); has(visit("/")[0], "got nothing.")
open(T + "/c.txt", "w").write("127.0.0.1\tFALSE\t/\tFALSE\t0\ttxt\t5\nother.example\tFALSE\t/\tFALSE\t0\tx\t5\n")
has(run("cookies", "file", T + "/c.txt", "127.0.0.1"), "is 1 now"); has(visit("/")[0], "got txt=5.")
assert not os.path.exists(T + "/.local") and not os.listdir(T + "/run"), "something was left behind"
assert before == {p: open(p, "rb").read() for p in before}, "the browser's files were changed"
# Its own: they last, those that a site deletes don't, and nobody else can read them.
run("cookies", "own"); visit("/in"); has(visit("/", "/out")[0], "got brief=2; gone=3; own=1.")
has(visit("/")[0], "got brief=2; own=1."); visit("/js", look=True); has(visit("/")[0], "got brief=2; js=4; own=1.")
kept = T + "/.local/share/capillary/cookies.txt"
assert stat.S_IMODE(os.stat(kept).st_mode) == 0o600 and stat.S_IMODE(os.stat(os.path.dirname(kept)).st_mode) == 0o700
# Two at once don't undo each other's logins.
a, b = Agent("--local", env=env), Agent("--local", env=env)
a.do("open", url=root + "/in"); b.do("open", url=root + "/js"); b.do("look"); a.do("open", url=root + "/in")
for x in (b, a): x.p.stdin.close(); assert x.p.wait(8) == 0
has(visit("/")[0], "got brief=2; gone=3; js=4; own=1.")
run("cookies", "forget"); assert not os.path.exists(kept)
# The agent has no tool for any of this.
a = Agent(env=env); assert not [t for t in a.ask("tools/list")["result"]["tools"] if "cookie" in json.dumps(t)]; has(a.do("cookies", text="zen"), "ERROR"); a.p.stdin.close(); a.p.wait(8)

if "--window" in sys.argv:
    run("cookies", "none"); env["XDG_RUNTIME_DIR"] = real
    p = subprocess.Popen([BINARY, "--local", "login", root + "/in"], env=env, stdout=subprocess.PIPE, text=True)
    try:
        time.sleep(3); assert p.poll() is None
        at = [c["address"] for c in json.loads(subprocess.run(["hyprctl", "clients", "-j"], capture_output=True, text=True).stdout) if c["class"] == "capillary" and c["pid"] in [int(k) for k in open(f"/proc/{p.pid}/task/{p.pid}/children").read().split()]]
        assert len(at) == 1, at
        subprocess.run(["hyprctl", "dispatch", f'hl.dsp.window.close({{ window = "address:{at[0]}" }})'], capture_output=True)
        has(p.communicate(timeout=10)[0], "3 cookies of its own")
    finally:
        if p.poll() is None: p.kill()
    has(run("cookies"), "its own"); has(visit("/")[0], "got brief=2; gone=3; own=1.")
print("ok")
