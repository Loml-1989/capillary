# Capillary

[![Tests](https://github.com/Loml-1989/capillary/actions/workflows/ci.yml/badge.svg)](https://github.com/Loml-1989/capillary/actions/workflows/ci.yml)

A very small browser for AI agents, with an engine of its own, written in [Blood](https://github.com/anomalyco/blood). One 11 MB program for Linux; no Chromium, no Firefox, no WebKit.

It reads pages as text and numbers everything that can be clicked or filled:

    [2 text q] [3 button Search]

Simple pages are read without scripts, in about 12 MB. When a page needs JavaScript, or the agent wants to see it, a second process starts: the **engine**, which does HTML, CSS, layout, pictures and scripts. You can have it shown in a **window** and watch, or use it yourself. It ends when it is no longer needed.

| Page in the engine | Memory | At most | Processor time |
|---|---|---|---|
| example.com | 22 MB | 26 MB | 0.01 s |
| Hacker News | 20 MB | 24 MB | 0.04 s |
| Wikipedia, an article | 42 MB | 45 MB | 0.4 s |
| BBC News | 48 MB | 51 MB | 0.4 s |
| GitHub, a project | 75 MB | 128 MB | 3.2 s |

The engine is Blood, apart from JavaScript itself: that is [QuickJS](https://github.com/quickjs-ng/quickjs), in C, in `vendor`. What pages expect of a browser is in `vendor/prelude.js`.

## Download

Each [release](https://github.com/Loml-1989/capillary/releases) has a Linux program for x86-64, `capillary-linux-x86_64`, and a `SHA256SUMS` file to check it. It needs glibc 2.38 or newer, as on Ubuntu 24.04. Make it executable:

    chmod +x capillary-linux-x86_64
    ./capillary-linux-x86_64 --version

## Use it

You need Linux, clang 19 or newer and [Blood](https://github.com/anomalyco/blood); it fetches the version this project wants (0.0.26). The window needs a Wayland desktop. Everything else works without one. To draw pages it uses the fonts on the system: Liberation, Noto or DejaVu, and for Chinese, Japanese, Korean and emoji, Noto CJK and Noto Color Emoji.

    git clone https://github.com/Loml-1989/capillary
    cd capillary
    blood build -o capillary

    capillary mcp                 # for agents: MCP over standard input and output
    capillary archlinux.org       # prints a page
    capillary sh                  # commands, one on each line

| Tool | Does |
|---|---|
| `open` | opens an address |
| `click` | follows a link, presses a button, switches a check box |
| `fill` | writes into a field or picks an option; `enter` also sends the form |
| `read` | goes on in a long page |
| `find` | finds lines on the page |
| `links` | lists where links lead |
| `back` | goes back |
| `window` | shows the page in a window, or closes it |
| `look` | takes a picture of the page, with its scripts run |
| `tap` | clicks at a place in the picture |
| `type` | types text or presses a key |
| `scroll` | scrolls the page |

For Claude Code:

    claude mcp add --scope user capillary --env RES_OPTIONS="timeout:1 attempts:3" -- "$PWD/capillary" mcp

`RES_OPTIONS` makes a lost DNS answer cost 1 second instead of 5.

## Cookies and logins

You choose which cookies Capillary uses. It gives agents no tool to change that.

    capillary cookies                      # shows the choice
    capillary cookies none                 # none, and those it gets are forgotten (the usual)
    capillary cookies own                  # its own: logins made in Capillary are kept
    capillary login github.com             # opens a window to log in, and keeps the login
    capillary cookies firefox github.com   # those that Firefox has for github.com
    capillary cookies file cookies.txt github.com
    capillary cookies forget               # deletes its own

It reads `firefox`, `zen`, `librewolf`, `chrome`, `chromium`, `brave`, `edge`, `vivaldi` and `opera`. It was tried with Zen, Brave and Chromium; the others keep their cookies in the same way, but are untested. For a profile that isn't the usual one, write `"chrome:Profile 1"`.

- You name the sites, and only their cookies are used. `all` stands for every site; think twice before you give an agent that.
- **Whoever uses this Capillary acts as you on those sites, agents too.**
- The other browser's files are only read, anew at each start, and never changed. Nothing of them is stored.
- Chrome and its relatives lock cookies with a key in your keyring. That needs `secret-tool` (libsecret). KWallet doesn't work.
- Its own cookies are in `~/.local/share/capillary/cookies.txt`, not encrypted, readable only by you. Those meant for one session are kept for a day.
- A Capillary that already runs keeps its cookies until it is started again.

## In the window

The page is painted in the pixels of your screen, also when the desktop is scaled.

| Keys | |
|---|---|
| Ctrl+C, X, V, A, Z | copy, cut, paste, select all, undo in fields |
| Ctrl+F, Enter, Shift+Enter, Esc | find on the page, next, previous, close |
| Ctrl + and -, Ctrl+0, Ctrl+wheel | zoom |
| Alt+Left, Alt+Right, or the mouse's side buttons | back and forward, to where you had scrolled |
| F5 or Ctrl+R, F11, Ctrl+W | reload, full screen, close |

Drag to select; two clicks take a word, three a paragraph. A page can only put something on the clipboard just after you clicked or typed in it, and can never read it.

## Safety

- Addresses on this computer and its network are refused unless it is started with `--local`.
- Text that a page hides is left out, since it may be meant to mislead an agent. Without the engine this catches the `hidden` attribute and inline styles, not style sheets. Visible text can mislead too.
- A form on one site is sent to another without cookies.
- Unless you choose otherwise, cookies live in memory and are gone when it stops, and nothing is written to disk.
- You can use the window too, for example to solve a CAPTCHA or to log in. Closing it stops the agent's work there.
- The engine is a process of its own, but not a sandbox: a flaw in it could be used by a hostile page.
- Blood's TLS has not been audited. Don't use Capillary for banking or accounts that matter.

## Limits

- In the window: text the page itself lets you edit (such as rich editors) has no visible cursor or selection inside it, and there is no right-click menu.
- No video or sound, web fonts, embedded frames, drawing on a canvas, WebSockets, file uploads, or right-to-left and joined scripts such as Arabic.
- YouTube shows its header but no results. OpenStreetMap shows no map. Bing shows no results.
- Sites with bot checks, such as Google search and Stack Overflow, refuse it.
- Of a login only cookies are kept, not what a page keeps in local storage.
- TLS 1.3 only. Files up to 12 MB.
- On large pages that measure themselves all the time, scripts get sizes that are a moment old.

## Tests

    blood test                    # the reader, forms and commands
    python3 tests/e2e.py          # the built program over MCP, against its own web server
    python3 tests/window.py       # the engine, without showing its window
    python3 tests/guard.py        # that the engine can't reach the local network; needs internet
    python3 tests/cookies.py      # which cookies are sent, with made-up browsers; needs openssl

GitHub runs the same tests on each push.

## Licence

MIT, see [LICENSE](LICENSE). QuickJS is by its own authors, also under the MIT licence: [vendor/LICENSE-quickjs](vendor/LICENSE-quickjs).
