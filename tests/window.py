#!/usr/bin/env python3
"""Checks the engine against pages that need one, as an agent uses it. Nothing appears on the screen."""
import base64, http.server, os, sys, threading, time
from agent import Agent, has

PAGES = {
"/": """<title>App</title><div id=app></div><script>
setTimeout(()=>{app.innerHTML='<h1>Drawn by a script</h1><button id=b>Count 0</button><div role=button id=d>Div button</div><p style="display:none">evil</p><p class=x>evil too</p><style>.x{display:none}</style><a href="#" id=j>Script link</a><a href=/two target=_blank>New tab</a><a href=/slow>Slow</a>';
let n=0;b.onclick=e=>{b.textContent='Count '+ ++n+(e.isTrusted?' trusted':'')};d.onclick=()=>{d.textContent='Div done'};j.onclick=()=>{document.title='Linked';j.textContent='Link done'}},400)</script>""",
"/two": "<title>Two</title><p>second tab</p><button onclick=window.close()>Close me</button>",
"/slow": "<title>Slow page</title><p>slow but here",
"/redraws": """<title>Redraws</title><form action=/got><input name=a id=a><button>Send</button></form><p id=p></p>
<script>let v="";a.onfocus=()=>a.value=v;a.oninput=()=>{v=a.value;p.textContent="kept "+v}</script>""",
"/delegated": """<title>Delegated</title><form action=/got><label><input type=checkbox name=c id=c>Save by itself</label></form><p id=p></p>
<script>const own=Object.getOwnPropertyDescriptor(Event.prototype,"currentTarget"),put=(e,get)=>{if(own)Object.defineProperty(e,"currentTarget",{configurable:true,enumerable:true,get})};
document.addEventListener("change",e=>{const f=e.target.closest("form");put(e,()=>f);p.append(e.currentTarget===f?"form ":"wrong ");put(e,own&&own.get);p.append(e.currentTarget===document?"document ":"wrong ")});
addEventListener("change",e=>p.append(e.currentTarget===window?"window":"wrong"))</script>""",
"/form": """<title>Form</title><form action=/got><input name=a id=a value=old><input type=password name=p><select name=s id=s><option>Red<option>Blue</select><input type=date name=d>
<label><input type=checkbox name=c style=display:none>Agree</label><div contenteditable id=e>edit me</div><button>Send</button></form><p id=log></p>
<script>a.oninput=()=>log.append('i');s.onchange=()=>log.append('s:'+s.value)</script>""",
"/cover": "<button onclick=\"document.body.append('pressed')\">Under</button><div id=c style='position:fixed;inset:0;background:#fff' onclick=this.remove()>Cookie wall</div>",
"/alert": "<button onclick=\"alert('hello');document.body.append(' after')\">Ask</button>",
"/tall": "<button id=t style='position:absolute;left:200px;top:100px;width:100px;height:50px' onclick=\"this.textContent='hit'\">Aim</button><div style='height:5000px'></div><p>bottom<p id=y></p><script>onscroll=()=>{y.textContent='at '+Math.round(scrollY)}</script>",
"/who": "<title>Who</title><div id=o></div><script>o.textContent='scripts see '+document.cookie+' and the server sees '; fetch('/echo').then(r=>r.text()).then(t=>o.append(t.replace('got','server sees')))</script>",
"/trap": "<p data-cap=0>x</p><a data-cap=0 href=/two>real</a><script>Node.prototype.cloneNode=JSON.stringify=()=>'broken'</script>",
}
class Site(http.server.BaseHTTPRequestHandler):
    def log_message(self, *_): pass
    def do_GET(self):
        path = self.path.split("?")[0]
        if path == "/slow": time.sleep(1.5)
        if path == "/echo": body = "server sees " + (self.headers.get("Cookie") or "nothing")
        body = body.encode() if path == "/echo" else PAGES.get(path, f"<title>Got</title><p>got {self.path}").encode()
        # Nearly empty pages are waited for longer, which would make this slow.
        if path not in ("/", "/who", "/echo"): body += b"<p>Enough words that the page counts as drawn."
        self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
        if path == "/cookie": self.send_header("Set-Cookie", "a=1; Path=/")
        self.send_header("Content-Security-Policy", "style-src 'unsafe-inline'; img-src 'none'")
        self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Site)
server.handle_error = lambda *_: None
threading.Thread(target=server.serve_forever, daemon=True).start()
root = f"http://127.0.0.1:{server.server_port}"

def number(text, words):
    """The number in front of the words."""
    has(text, words)
    return int(text[:text.index(words)].rsplit("[", 1)[1].split()[0])

def pages(a):
    a.do("open", url=root + "/two"); a.do("look"); assert a.picture
    t = a.do("open", url=root); has(t, "Drawn by a script", "Count 0"); assert "evil" not in t, t
    t = a.do("click", n=number(t, "button Count 0")); has(t, "Count 1 trusted")
    t = a.do("click", n=number(t, "button Div button")); has(t, "Div done")
    t = a.do("click", n=number(t, "Script link")); has(t, "Linked", "Link done")
    t = a.do("click", n=number(t, "Slow")); has(t, "slow but here")
    t = a.do("back"); has(t, "Drawn by a script")
    t = a.do("click", n=number(t, "New tab")); has(t, "second tab", "/two")
    a.do("click", n=number(t, "button Close me")); has(a.do("read", **{"from": 0}), "Drawn by a script")

def forms(a):
    a.do("open", url=root + "/two"); a.do("look")
    t = a.do("open", url=root + "/form"); has(t, "a = old", "edit me", "of Red, Blue")
    n = {w: number(t, w) for w in ("text a", "password p", "select s", "date d", "button Agree", "textarea", "button Send")}
    t = a.do("fill", n=n["text a"], text="né w"); has(t, "a = né w", "\ni")
    assert "hunter2" not in a.do("fill", n=n["password p"], text="hunter2")
    has(a.do("fill", n=n["select s"], text="Green"), "ERROR", "Red, Blue")
    has(a.do("fill", n=n["select s"], text="blue"), "s:Blue")
    a.do("fill", n=n["date d"], text="2026-12-31")
    a.do("click", n=n["button Agree"])
    has(a.do("fill", n=n["textarea"], text="edited"), "= edited")
    has(a.do("fill", n=n["button Send"], text="x"), "ERROR", "can't be filled")
    has(a.do("fill", n=n["text a"], text="last", enter=True), "got /got?a=last&p=hunter2&s=Blue&d=2026-12-31&c=on")

def redraws(a):
    """A page may set a field back when it gets the focus."""
    t = a.do("open", url=root + "/redraws"); a.do("look"); t = a.do("read", **{"from": 0})
    has(a.do("fill", n=number(t, "text a"), text="one"), "a = one", "kept one")
    has(a.do("fill", n=number(t, "text a"), text="two", enter=True), "got /got?a=two")

def delegated(a):
    """Many sites listen on the document and say themselves which element an event is for."""
    a.do("open", url=root + "/delegated"); a.do("look"); t = a.do("read", **{"from": 0})
    has(a.do("click", n=number(t, "checkbox c")), "form document window")

def sights(a):
    a.do("open", url=root + "/two"); a.do("look")
    t = a.do("open", url=root + "/cover"); has(a.do("click", n=number(t, "button Under")), "ERROR something covers it")
    a.do("tap", x=300, y=300); assert a.picture
    has(a.do("click", n=number(a.do("read", **{"from": 0}), "button Under")), "pressed")
    t = a.do("open", url=root + "/alert"); has(a.do("click", n=1), "(hello)", "after")
    a.do("open", url=root + "/tall"); a.do("tap", x=250, y=125); has(a.do("read", **{"from": 0}), "hit")
    jpeg = base64.b64decode(a.picture or a.do("look") and a.picture); assert jpeg[:3] == b"\xff\xd8\xff" and len(jpeg) > 2000
    a.do("scroll", by=700); has(a.do("read", **{"from": 0}), "at 700")
    a.do("type", key="End"); assert "at 700" not in a.do("read", **{"from": 0})
    has(a.do("type", key="F13"), "ERROR the keys are")
    t = a.do("open", url=root + "/trap"); has(a.do("click", n=1), "second tab")
    has(a.do("window", open=False), "closed"); has(a.do("open", url=root + "/two"), "second tab")

def by_itself(a):
    """A page that is empty without its scripts goes to the engine unasked, and leaves with the site."""
    t = a.do("open", url=root); has(t, "Drawn by a script", "Count 0")
    has(a.do("click", n=number(t, "button Count 0")), "Count 1")
    has(a.do("open", url=root.replace("127.0.0.1", "localhost") + "/two"), "second tab"); assert not children(a)
    has(a.do("open", url=root + "/cookie"), "Got"); has(a.do("open", url=root + "/who"), "scripts see a=1", "server sees a=1")

def shut(a):
    a.do("open", url="https://example.com/"); a.do("look")
    for host in (root, root.replace("127.0.0.1", "localhost"), root.replace("127.0.0.1", "[::1]")): has(a.do("open", url=host), "ERROR")
    has(a.do("open", url="file:///etc/passwd"), "ERROR")

def killed(a):
    a.do("open", url=root); [os.kill(p, 9) for p in children(a)]; time.sleep(.2)
    has(a.do("read", **{"from": 0}), "ERROR the page broke down"); has(a.do("open", url=root), "App", "Count 0")

def children(a): return [int(p) for p in open(f"/proc/{a.p.pid}/task/{a.p.pid}/children").read().split()]

failed = []
def check(test, flags):
    a = Agent(*flags)
    start = time.time()
    try: test(a); print(f"ok {test.__name__} {time.time() - start:.1f} s")
    except BaseException as e: failed.append(test); print(f"FAILED {test.__name__}: {type(e).__name__} {str(e)[:900]}")
    a.p.stdin.close()
    try: assert a.p.wait(12) == 0
    except BaseException as e: failed.append(test); print(f"FAILED to end {test.__name__}: {e!r}"); a.p.kill()

jobs = [(pages, ["--local"]), (forms, ["--local"]), (sights, ["--local"]), (redraws, ["--local"]), (delegated, ["--local"]), (by_itself, ["--local"]), (shut, []), (killed, ["--local"])]
jobs = [j for j in jobs if not sys.argv[1:] or j[0].__name__ in sys.argv[1:]]
lock = threading.Lock()
def work():
    while True:
        with lock:
            if not jobs: return
            job = jobs.pop(0)
        check(*job)
threads = [threading.Thread(target=work) for _ in range(8)]
for t in threads: t.start()
for t in threads: t.join()
sys.exit(1 if failed else 0)
