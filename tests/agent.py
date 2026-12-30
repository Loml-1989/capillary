"""Talks to the built browser over MCP, as an agent does."""
import json, os, subprocess, tempfile

BINARY = os.environ.get("CAPILLARY") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "capillary")
# Not the cookies that whoever runs the tests has chosen.
empty = tempfile.TemporaryDirectory()
PLAIN = dict(os.environ, XDG_CONFIG_HOME=empty.name, XDG_DATA_HOME=empty.name)

class Agent:
    def __init__(self, *flags, env=None):
        self.p = subprocess.Popen([BINARY, "mcp", *flags], stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=env or PLAIN)
        self.n = 0
    def raw(self, line):
        self.p.stdin.write(line.encode() + b"\n"); self.p.stdin.flush()
        return json.loads(self.p.stdout.readline())
    def ask(self, method, **params):
        self.n += 1
        r = self.raw(json.dumps({"jsonrpc": "2.0", "id": self.n, "method": method, "params": params}))
        assert r["id"] == self.n, r
        return r
    def do(self, tool, **args):
        r = self.ask("tools/call", name=tool, arguments=args)["result"]
        self.picture = next((c["data"] for c in r["content"] if c["type"] == "image"), None)
        return ("ERROR " if r.get("isError") else "") + r["content"][0]["text"]

def has(text, *parts):
    for part in parts: assert part in text, f"{part!r} is not in:\n{text[:1500]}"
