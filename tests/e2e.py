#!/usr/bin/env python3
"""Drives the built browser as an agent would, against a web server of its own on this computer."""
import gzip, http.server, json, threading
from agent import Agent, has

seen = []

class Site(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def reply(self, body, status=200, kind="text/html", **headers):
        body = body if isinstance(body, bytes) else body.encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        for k, v in headers.items(): self.send_header(k.replace("_", "-"), v)
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        seen.append(("GET", self.path, self.headers.get("Cookie"), None))
        p = self.path
        if p == "/": self.reply("<title>Home</title><a href='sub/two?x=1#frag'>Two</a><form action=/login method=post><input name=user><input type=password name=pw><button>Log in</button></form><form action='/s?old=1'><input name=q><select name=c><option value=r>Red<option value=b>Blue</select></form>", Set_Cookie="seen=yes; Path=/")
        elif p == "/hop": self.reply("", 302, Location="/")
        elif p == "/loop": self.reply("", 302, Location="/loop")
        elif p == "/gz": self.reply(gzip.compress(b"<p>unpacked"), Content_Encoding="gzip")
        elif p == "/bomb": self.reply(gzip.compress(b"a" * 50_000_000), Content_Encoding="gzip")
        elif p == "/latin": self.reply("<p>caf\xe9".encode("latin-1"))
        elif p == "/long": self.reply("".join(f"<p>line {i} é" for i in range(3000)))
        elif p == "/png": self.reply(b"\x89PNG\0\xff", kind="image/png")
        elif p == "/huge": self.reply(b"x" * 5_000_000)
        elif p == "/deep": self.reply("<div hidden>" * 100_000 + "<b><a href=x>" * 50_000)
        elif p.startswith(("/sub/", "/s?", "/in")): self.reply(f"<p>at {p} with {self.headers.get('Cookie')}")
        else: self.reply("<p>nothing here", 404)
    def do_POST(self):
        data = self.rfile.read(int(self.headers["Content-Length"])).decode()
        seen.append(("POST", self.path, self.headers.get("Cookie"), data))
        self.reply("", 303, Location="/in", Set_Cookie="who=me; HttpOnly; Path=/")

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site)
server.handle_error = lambda *_: None  # The browser hangs up on pages that are too large.
threading.Thread(target=server.serve_forever, daemon=True).start()
root = f"http://127.0.0.1:{server.server_port}"

a = Agent("--local")
has(json.dumps(a.ask("initialize", protocolVersion="2025-03-26")), "2025-03-26", "capillary")
a.p.stdin.write(b'{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
assert len(a.ask("tools/list")["result"]["tools"]) == 12
assert a.ask("nope")["error"]["code"] == -32601
assert a.raw("{broken")["error"]["code"] == -32600
assert a.raw('{"jsonrpc":"2.0","id":"s","method":"ping"}') == {"jsonrpc": "2.0", "id": "s", "result": {}}

has(a.do("read", **{"from": 0}), "ERROR no page is open")
has(a.do("open", url=root + "/hop"), "Home", "[1 Two]", "[2 text user]", "[3 password pw]", "[4 button Log in]", "[6 select c = r of Red, Blue]")
has(a.do("links"), f"1 {root}/sub/two?x=1")
has(a.do("click", n=1), "at /sub/two?x=1 with seen=yes")
has(a.do("back"), "Home")
has(a.do("click", n=99), "ERROR there is no [99]")
has(a.do("fill", n=1, text="x"), "ERROR [1] is a link")
has(a.do("fill", n=2, text="än&n"), "[2] = än&n")
has(a.do("fill", n=3, text="s3cret"), "[3] is filled in")
has(a.do("click", n=4), "at /in with seen=yes; who=me")
assert ("POST", "/login", "seen=yes", "user=%C3%A4n%26n&pw=s3cret") in seen, seen
a.do("open", url=root)
has(a.do("fill", n=6, text="green"), "ERROR", "Red, Blue")
a.do("fill", n=6, text="blue")
has(a.do("fill", n=5, text="hi there", enter=True), "at /s?q=hi%20there&c=b with")
has(a.do("open", url=root + "/loop"), "ERROR the site redirects in circles")
has(a.do("open", url=root + "/gz"), "unpacked")
has(a.do("open", url=root + "/bomb"), "ERROR", "larger than 8 MB")
has(a.do("open", url=root + "/huge"), "ERROR", "larger than 4 MB")
has(a.do("open", url=root + "/latin"), "café")
has(a.do("open", url=root + "/none"), "(status 404)", "nothing here")
has(a.do("open", url=root + "/png"), "not text but image/png")
has(a.do("open", url="ftp://x/"), "ERROR")
has(a.do("open", url="file:///etc/passwd"), "ERROR")
a.do("open", url=root + "/deep")
first = a.do("open", url=root + "/long")
has(first, "To go on, read from ")
at = int(first.rsplit("read from ", 1)[1].split(".")[0])
has(a.do("read", **{"from": at}), f"(Bytes {at} to ")
has(a.do("find", text="LINE 2999"), "line 2999 é")
has(a.do("find", text="zebra"), "not on this page")
a.p.stdin.close(); assert a.p.wait(5) == 0

shut = Agent()
for host in (root, root.replace("127.0.0.1", "localhost"), root.replace("127.0.0.1", "[::1]")):
    has(shut.do("open", url=host), "ERROR that address is on this computer")
shut.p.stdin.close(); assert shut.p.wait(5) == 0
print("ok")
