/* Between Blood and QuickJS: runs scripts, and hands what they ask of the page to cap_host.
   Also the few system calls that Blood has no function for. */
#include "quickjs.h"
#include <errno.h>
#include <fcntl.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <sys/prctl.h>
#include <sys/resource.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <sys/un.h>
#include <time.h>
#include <unistd.h>
#include <poll.h>
#include <malloc.h>
#include <signal.h>

#define NONE INT64_MIN
#define TEXT (INT64_MIN + 1)

int64_t cap_host(uint64_t box, int32_t op, int64_t a, int64_t b, int64_t c, const uint8_t *s, size_t n);

static const char prelude[] = {
#embed "prelude.js"
, 0};

static JSRuntime *rt;
static JSContext *cx;
static uint64_t box;
static char *ret;
static size_t ret_n;
static int64_t deadline;

static int64_t now_ms(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1000 + t.tv_nsec / 1000000; }
static int stop(JSContext *r, void *o) { return deadline && now_ms() > deadline; }

/* The text that the host answers with; it is copied. */
void cap_ret(const uint8_t *s, size_t n) {
    free(ret);
    ret = malloc(n + 1);
    if (!ret) { ret_n = 0; return; }
    memcpy(ret, s, n);
    ret[n] = 0;
    ret_n = n;
}

void cap_js_jobs(void);

static JSValue answer(JSContext *c, int64_t r) {
    if (r == NONE) return JS_NULL;
    if (r == TEXT) { JSValue v = JS_NewStringLen(c, ret ? ret : "", ret ? ret_n : 0); free(ret); ret = 0; ret_n = 0; return v; }
    return JS_NewInt64(c, r);
}

/* H(op, a, b, c, text) */
static JSValue host(JSContext *c, JSValueConst t, int argc, JSValueConst *v) {
    int32_t op = 0;
    int64_t a[3] = {0, 0, 0};
    size_t n = 0;
    const char *s = 0;
    JS_ToInt32(c, &op, v[0]);
    for (int i = 0; i < 3; i++) if (!JS_IsUndefined(v[i + 1])) JS_ToInt64(c, &a[i], v[i + 1]);
    if (!JS_IsUndefined(v[4])) { s = JS_ToCStringLen(c, &n, v[4]); if (!s) return JS_EXCEPTION; }
    if (op == 48) { cap_js_jobs(); return JS_UNDEFINED; }
    int64_t r = cap_host(box, op, a[0], a[1], a[2], (const uint8_t *)(s ? s : ""), n);
    if (s) JS_FreeCString(c, s);
    return answer(c, r);
}

static void complain(void) {
    JSValue e = JS_GetException(cx);
    size_t n, m = 0;
    const char *s = JS_ToCStringLen(cx, &n, e), *k = 0;
    JSValue st = JS_IsObject(e) ? JS_GetPropertyStr(cx, e, "stack") : JS_UNDEFINED;
    if (JS_IsString(st)) k = JS_ToCStringLen(cx, &m, st);
    char out[2048];
    int len = snprintf(out, sizeof out, "%.600s\n%.1200s", s ? s : "?", k ? k : "");
    if (len > (int)sizeof out - 1) len = sizeof out - 1;
    cap_host(box, 32, 1, 0, 0, (const uint8_t *)out, len);
    if (s) JS_FreeCString(cx, s);
    if (k) JS_FreeCString(cx, k);
    JS_FreeValue(cx, st);
    JS_FreeValue(cx, e);
}

static char *same(JSContext *c, const char *base, const char *name, void *o) {
    size_t a = strlen(base), b = strlen(name);
    char *both = malloc(a + b + 2);
    memcpy(both, base, a); both[a] = 0; memcpy(both + a + 1, name, b + 1);
    int64_t r = cap_host(box, 31, 2, 0, 0, (const uint8_t *)both, a + b + 1);
    free(both);
    if (r != TEXT || !ret) return js_strdup(c, name);
    char *out = js_strdup(c, ret);
    free(ret); ret = 0;
    return out;
}

static JSModuleDef *load(JSContext *c, const char *name, void *o) {
    int64_t r = cap_host(box, 41, 0, 0, 0, (const uint8_t *)name, strlen(name));
    if (r != TEXT || !ret) { JS_ThrowReferenceError(c, "module %s is not there", name); return 0; }
    char *src = ret; size_t n = ret_n; ret = 0;
    JSValue f = JS_Eval(c, src, n, name, JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY);
    free(src);
    if (JS_IsException(f)) return 0;
    JSModuleDef *m = JS_VALUE_GET_PTR(f);
    JSValue meta = JS_GetImportMeta(c, m);
    JS_DefinePropertyValueStr(c, meta, "url", JS_NewString(c, name), JS_PROP_C_W_E);
    JS_FreeValue(c, meta);
    JS_FreeValue(c, f);
    return m;
}

static void lost(JSContext *c, JSValueConst p, JSValueConst why, bool handled, void *o) {
    if (handled) return;
    size_t n; const char *s = JS_ToCStringLen(c, &n, why);
    if (s) { cap_host(box, 32, 2, 0, 0, (const uint8_t *)s, n > 1000 ? 1000 : n); JS_FreeCString(c, s); }
}

/* Runs what promises have waiting. */
void cap_js_jobs(void) {
    JSContext *c;
    if (!rt) return;
    for (int i = 0; i < 200000; i++) { int r = JS_ExecutePendingJob(rt, &c); if (r == 0) break; if (r < 0) complain(); if (deadline && now_ms() > deadline) break; }
}

void cap_js_close(void) {
    if (!rt) return;
    /* The page goes as a whole, so finalizers have nothing left to do. */
    JS_FreeContext(cx);
    JS_FreeRuntime(rt);
    rt = 0; cx = 0;
    malloc_trim(0);
}

int32_t cap_js_open(uint64_t b, uint64_t limit) {
    cap_js_close();
    box = b;
    rt = JS_NewRuntime();
    if (!rt) return -1;
    JS_SetMemoryLimit(rt, limit);
    JS_SetGCThreshold(rt, 2 << 20);
    JS_SetMaxStackSize(rt, 700 << 10);
    JS_SetInterruptHandler(rt, stop, 0);
    JS_SetModuleLoaderFunc(rt, same, load, 0);
    JS_SetHostPromiseRejectionTracker(rt, lost, 0);
    cx = JS_NewContext(rt);
    if (!cx) return -1;
    JSValue g = JS_GetGlobalObject(cx);
    JS_SetPropertyStr(cx, g, "__H", JS_NewCFunction(cx, host, "H", 5));
    JS_FreeValue(cx, g);
    JSValue v = JS_Eval(cx, prelude, sizeof prelude - 1, "prelude", JS_EVAL_TYPE_GLOBAL);
    int bad = JS_IsException(v);
    if (bad) complain();
    JS_FreeValue(cx, v);
    return bad ? -1 : 0;
}

/* Runs a script; returns 1 if it failed. The text needs a 0 behind its end. */
int32_t cap_js_run(const uint8_t *src, size_t n, const uint8_t *name, size_t name_n, int32_t module, int32_t limit_ms) {
    if (!cx) return 1;
    deadline = now_ms() + limit_ms;
    char *at = strndup((const char *)name, name_n), *own = malloc(n + 1);
    memcpy(own, src, n); own[n] = 0;
    JSValue v;
    if (module) {
        v = JS_Eval(cx, own, n, at, JS_EVAL_TYPE_MODULE | JS_EVAL_FLAG_COMPILE_ONLY);
        if (!JS_IsException(v)) {
            JSValue meta = JS_GetImportMeta(cx, JS_VALUE_GET_PTR(v));
            JS_DefinePropertyValueStr(cx, meta, "url", JS_NewString(cx, at), JS_PROP_C_W_E);
            JS_FreeValue(cx, meta);
            v = JS_EvalFunction(cx, v);
        }
    } else v = JS_Eval(cx, own, n, at, JS_EVAL_TYPE_GLOBAL);
    free(own);
    int bad = JS_IsException(v);
    if (bad) complain();
    JS_FreeValue(cx, v);
    cap_js_jobs();
    free(at);
    deadline = 0;
    return bad;
}

/* Calls __cap(what, a, b, text) in the page and gives back its number. */
double cap_js_call(int32_t what, int64_t a, int64_t b, const uint8_t *s, size_t n, int32_t limit_ms) {
    if (!cx) return -1;
    int64_t before = deadline;
    deadline = now_ms() + limit_ms;
    JSValue g = JS_GetGlobalObject(cx), f = JS_GetPropertyStr(cx, g, "__cap");
    JSValue v[4] = {JS_NewInt32(cx, what), JS_NewInt64(cx, a), JS_NewInt64(cx, b), JS_NewStringLen(cx, (const char *)s, n)};
    JSValue r = JS_Call(cx, f, g, 4, v);
    double out = -1;
    if (JS_IsException(r)) complain(); else JS_ToFloat64(cx, &out, r);
    JS_FreeValue(cx, r); JS_FreeValue(cx, v[3]); JS_FreeValue(cx, f); JS_FreeValue(cx, g);
    cap_js_jobs();
    deadline = before;
    return out;
}

uint64_t cap_js_bytes(void) { JSMemoryUsage u; if (!rt) return 0; JS_ComputeMemoryUsage(rt, &u); return u.malloc_size; }
void cap_js_gc(void) { if (rt) JS_RunGC(rt); malloc_trim(0); }

/* ---- the system ---- */

int32_t cap_memfd(uint64_t size) {
    int fd = memfd_create("capillary", MFD_CLOEXEC);
    if (fd >= 0 && ftruncate(fd, size) < 0) { close(fd); return -1; }
    return fd;
}

int32_t cap_write_at(int32_t fd, const uint8_t *s, size_t n, uint64_t at) {
    while (n) { ssize_t k = pwrite(fd, s, n, at); if (k < 0) { if (errno == EINTR) continue; return -1; } s += k; n -= k; at += k; }
    return 0;
}

/* Sends bytes and, if `pass` isn't below 0, a file along with them. */
int64_t cap_send(int32_t fd, const uint8_t *s, size_t n, int32_t pass) {
    struct iovec v = {(void *)s, n};
    union { char b[CMSG_SPACE(sizeof(int))]; struct cmsghdr h; } u = {{0}};
    struct msghdr m = {.msg_iov = &v, .msg_iovlen = 1};
    if (pass >= 0) {
        m.msg_control = u.b; m.msg_controllen = sizeof u.b;
        struct cmsghdr *h = CMSG_FIRSTHDR(&m);
        h->cmsg_level = SOL_SOCKET; h->cmsg_type = SCM_RIGHTS; h->cmsg_len = CMSG_LEN(sizeof(int));
        memcpy(CMSG_DATA(h), &pass, sizeof(int));
    }
    ssize_t k;
    do k = sendmsg(fd, &m, MSG_NOSIGNAL); while (k < 0 && errno == EINTR);
    return k;
}

/* Files that came along and wait for the message they belong to. */
static int files[16], filed;
int32_t cap_file(void) { if (!filed) return -1; int f = files[0]; memmove(files, files + 1, --filed * sizeof(int)); return f; }

/* Receives without waiting: -2 if there is nothing. */
int64_t cap_recv(int32_t fd, uint8_t *s, size_t n) {
    struct iovec v = {s, n};
    union { char b[CMSG_SPACE(sizeof(int) * 8)]; struct cmsghdr h; } u;
    struct msghdr m = {.msg_iov = &v, .msg_iovlen = 1, .msg_control = u.b, .msg_controllen = sizeof u.b};
    ssize_t k;
    do k = recvmsg(fd, &m, MSG_DONTWAIT | MSG_CMSG_CLOEXEC); while (k < 0 && errno == EINTR);
    if (k < 0) return errno == EAGAIN ? -2 : -1;
    for (struct cmsghdr *h = CMSG_FIRSTHDR(&m); h; h = CMSG_NXTHDR(&m, h)) if (h->cmsg_type == SCM_RIGHTS) {
        int c = (h->cmsg_len - CMSG_LEN(0)) / sizeof(int), f[8];
        memcpy(f, CMSG_DATA(h), c * sizeof(int));
        for (int i = 0; i < c; i++) if (filed < 16) files[filed++] = f[i]; else close(f[i]);
    }
    return k;
}

/* The two ends of a pipe: where to read, and in the upper half where to write. */
int64_t cap_pipe(void) { int p[2]; return pipe2(p, O_CLOEXEC) ? -1 : (int64_t)p[1] << 32 | p[0]; }
/* Reads until the other end closes, but not longer than `ms`. */
int64_t cap_read_all(int32_t fd, uint8_t *s, size_t n, int32_t ms) {
    size_t got = 0; int64_t end = now_ms() + ms;
    while (got < n) {
        int64_t left = end - now_ms(); struct pollfd p = {fd, POLLIN, 0};
        if (left <= 0 || poll(&p, 1, left) < 1) break;
        ssize_t k = read(fd, s + got, n - got);
        if (k <= 0) break;
        got += k;
    }
    return got;
}
/* Writes to a program that may be slow or gone, but not longer than a second. */
int32_t cap_give(int32_t fd, const uint8_t *s, size_t n) {
    signal(SIGPIPE, SIG_IGN);
    fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) | O_NONBLOCK);
    int64_t end = now_ms() + 1000;
    while (n) {
        int64_t left = end - now_ms(); struct pollfd p = {fd, POLLOUT, 0};
        if (left <= 0 || poll(&p, 1, left) < 1) return -1;
        ssize_t k = write(fd, s, n);
        if (k <= 0) return -1;
        s += k; n -= k;
    }
    return 0;
}

/* Reads what is there without waiting for more: -2 if there is nothing yet. */
int64_t cap_read(int32_t fd, uint8_t *s, size_t n) {
    struct pollfd p = {fd, POLLIN, 0};
    if (poll(&p, 1, 0) < 1) return -2;
    ssize_t k = read(fd, s, n);
    return k < 0 ? (errno == EINTR || errno == EAGAIN ? -2 : -1) : k;
}

int32_t cap_write(int32_t fd, const uint8_t *s, size_t n) {
    while (n) { ssize_t k = write(fd, s, n); if (k < 0) { if (errno == EINTR) continue; return -1; } s += k; n -= k; }
    return 0;
}

int32_t cap_read_at(int32_t fd, uint8_t *s, size_t n) { return pread(fd, s, n, 0); }

/* Opens the socket at `path`, or answers -1. */
int32_t cap_connect(const uint8_t *path, size_t n) {
    struct sockaddr_un a = {.sun_family = AF_UNIX};
    if (n >= sizeof a.sun_path) return -1;
    memcpy(a.sun_path, path, n);
    int fd = socket(AF_UNIX, SOCK_STREAM | SOCK_CLOEXEC, 0);
    if (fd >= 0 && connect(fd, (struct sockaddr *)&a, sizeof a) < 0) { close(fd); return -1; }
    return fd;
}

/* Writes rows of `w` pixels to a file at byte `at`. */
int32_t cap_write_pixels(int32_t fd, const uint32_t *p, size_t n, uint64_t at) { return cap_write_at(fd, (const uint8_t *)p, n * 4, at); }

void cap_trim(void) { malloc_trim(0); }

void cap_shut(int32_t fd) { if (fd >= 0) close(fd); }

/* From here on this process can read nothing but fonts and what name lookup and certificates need, write
   no file and start no program. Returns 0 if the kernel agreed. */
int32_t cap_confine(void) {
    struct { uint64_t fs, net, scope; } rules = {0x1fff, 0, 0};
    struct rlimit none = {0, 0};
    setrlimit(RLIMIT_CORE, &none);
    if (prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0)) return -1;
    int abi = syscall(SYS_landlock_create_ruleset, 0, 0, 1);
    if (abi < 1) return -1;
    if (abi >= 3) rules.fs |= 1 << 14;
    if (abi < 2) rules.fs &= ~(1ull << 13); else rules.fs |= 1 << 13;
    int set = syscall(SYS_landlock_create_ruleset, &rules, 8, 0);
    if (set < 0) return -1;
    static const char *const may[] = {"/usr/share/fonts", "/usr/share/zoneinfo", "/usr/share/ca-certificates", "/usr/lib", "/etc/ssl", "/etc/ca-certificates", "/etc/pki", "/etc/hosts", "/etc/host.conf", "/etc/nsswitch.conf", "/etc/resolv.conf", "/etc/gai.conf", "/etc/localtime", "/etc/services", "/run/systemd/resolve", "/dev/urandom", "/dev/null"};
    for (unsigned i = 0; i < sizeof may / sizeof *may; i++) {
        struct __attribute__((packed)) { uint64_t allowed; int32_t parent; } r = {4, open(may[i], O_PATH | O_CLOEXEC)};
        if (r.parent < 0) continue;
        syscall(SYS_landlock_add_rule, set, 1, &r, 0);
        close(r.parent);
    }
    int bad = syscall(SYS_landlock_restrict_self, set, 0);
    close(set);
    return bad ? -1 : 0;
}

/* How many bytes the page's scripts take. */
int64_t cap_js_used(void) { if (!rt) return 0; JSMemoryUsage m; JS_ComputeMemoryUsage(rt, &m); return m.malloc_size; }
int64_t cap_heap(int32_t what) { struct mallinfo2 m = mallinfo2(); return what ? m.fordblks : m.uordblks + m.hblkhd; }

/* Writes a file that only its owner can read, as a whole or not at all. */
int32_t cap_save(const uint8_t *path, size_t pn, const uint8_t *s, size_t n) {
    char to[4096], tmp[4200];
    if (pn >= sizeof to || memchr(path, 0, pn)) return -1;
    memcpy(to, path, pn); to[pn] = 0;
    snprintf(tmp, sizeof tmp, "%s.%d", to, (int)getpid());
    unlink(tmp);
    int fd = open(tmp, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW | O_CLOEXEC, 0600);
    if (fd < 0) return -1;
    int bad = 0;
    while (n && !bad) { ssize_t k = write(fd, s, n); if (k < 0) { if (errno != EINTR) bad = 1; } else { s += k; n -= k; } }
    if (fsync(fd)) bad = 1;
    if (close(fd)) bad = 1;
    if (!bad && !rename(tmp, to)) return 0;
    unlink(tmp);
    return -1;
}

/* AES-128 in CBC mode, only backwards: this is how Chrome and its relatives lock cookies on Linux. The
   first block is a row of spaces. Returns how many bytes are left without the padding, or -1. */
static uint8_t twice(uint8_t x) { return x << 1 ^ (x >> 7) * 0x1b; }
int32_t cap_unlock(const uint8_t *key, size_t kn, uint8_t *d, size_t n) {
    uint8_t box[256], back[256], w[176], last[16];
    if (kn != 16 || !n || n % 16 || n > 1 << 20) return -1;
    uint8_t p = 1, q = 1;
    do {
        p ^= twice(p);
        q ^= q << 1; q ^= q << 2; q ^= q << 4; if (q & 0x80) q ^= 9;
        box[p] = q ^ (uint8_t)(q << 1 | q >> 7) ^ (uint8_t)(q << 2 | q >> 6) ^ (uint8_t)(q << 3 | q >> 5) ^ (uint8_t)(q << 4 | q >> 4) ^ 0x63;
    } while (p != 1);
    box[0] = 0x63;
    for (int i = 0; i < 256; i++) back[box[i]] = i;
    memcpy(w, key, 16);
    for (int i = 16, r = 1; i < 176; i += 4) {
        uint8_t t[4]; memcpy(t, w + i - 4, 4);
        if (i % 16 == 0) { uint8_t f = t[0]; t[0] = box[t[1]] ^ r; t[1] = box[t[2]]; t[2] = box[t[3]]; t[3] = box[f]; r = twice(r); }
        for (int k = 0; k < 4; k++) w[i + k] = w[i + k - 16] ^ t[k];
    }
    memset(last, ' ', 16);
    for (size_t at = 0; at < n; at += 16) {
        uint8_t s[16], was[16], t[16];
        memcpy(was, d + at, 16);
        for (int i = 0; i < 16; i++) s[i] = was[i] ^ w[160 + i];
        for (int r = 9; r >= 0; r--) {
            for (int i = 0; i < 16; i++) t[(i + 4 * (i % 4)) % 16] = back[s[i]];
            for (int i = 0; i < 16; i++) t[i] ^= w[16 * r + i];
            if (r) for (int c = 0; c < 16; c += 4) {
                uint8_t *a = t + c, u = twice(twice(a[0] ^ a[2])), v = twice(twice(a[1] ^ a[3]));
                a[0] ^= u; a[1] ^= v; a[2] ^= u; a[3] ^= v;
                uint8_t e = a[0] ^ a[1] ^ a[2] ^ a[3], f = a[0];
                for (int k = 0; k < 4; k++) a[k] ^= e ^ twice(a[k] ^ (k < 3 ? a[k + 1] : f));
            }
            memcpy(s, t, 16);
        }
        for (int i = 0; i < 16; i++) d[at + i] = s[i] ^ last[i];
        memcpy(last, was, 16);
    }
    uint8_t pad = d[n - 1];
    if (!pad || pad > 16) return -1;
    for (size_t i = n - pad; i < n; i++) if (d[i] != pad) return -1;
    return n - pad;
}
