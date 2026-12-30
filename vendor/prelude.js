'use strict';
// What a page's scripts find: the DOM, events, timers and so on. All of it rests on H(op, a, b, c, text),
// which asks the engine. Nodes are known by number there; here each has one object.
(() => {
const G = globalThis, H = G.__H; delete G.__H;
const nodes = new Map(), S = String, noop = () => {};
const def = (o, props) => { for (const k of Reflect.ownKeys(props)) { const d = Object.getOwnPropertyDescriptor(props, k); d.enumerable = false; Object.defineProperty(o, k, d); } return o; };
const hide = (o, k, v) => Object.defineProperty(o, k, { value: v, writable: true, configurable: true, enumerable: false });
const report = e => { let t; try { t = (e && e.message ? (e.name || 'Error') + ': ' + e.message : S(e)) + '\n' + (e && e.stack || ''); } catch { t = '?'; } H(32, 1, 0, 0, t); };
const guard = (f, self, ...a) => { try { return f.apply(self, a); } catch (e) { report(e); const ev = new ErrorEvent('error', { message: S(e && e.message || e), error: e }); if (!guard.busy) { guard.busy = 1; try { fire(G, ev); } finally { guard.busy = 0; } } } };

// ---- events ----
class Event {
  constructor(type, o) { o = o || {}; this.type = S(type); this.bubbles = !!o.bubbles; this.cancelable = !!o.cancelable; this.composed = !!o.composed; this.defaultPrevented = false; this.target = null; this.eventPhase = 0; this.timeStamp = performance.now(); this.isTrusted = false; hide(this, '_s', 0); hide(this, '_c', null); }
  // Pages put their own getter over this one and later go back to it, so it can't be a plain value.
  get currentTarget() { return this._c; }
  preventDefault() { if (this.cancelable && !this._p) this.defaultPrevented = true; }
  stopPropagation() { this._s |= 1; }
  stopImmediatePropagation() { this._s |= 3; }
  composedPath() { return this._path || []; }
  get srcElement() { return this.target; }
  get returnValue() { return !this.defaultPrevented; }
  set returnValue(v) { if (!v) this.preventDefault(); }
  get cancelBubble() { return !!(this._s & 1); }
  set cancelBubble(v) { if (v) this._s |= 1; }
  initEvent(t, b, c) { this.type = t; this.bubbles = !!b; this.cancelable = !!c; }
}
Object.assign(Event, { NONE: 0, CAPTURING_PHASE: 1, AT_TARGET: 2, BUBBLING_PHASE: 3 });
const kinds = (base, name, fields) => { const C = { [name]: class extends base { constructor(t, o) { super(t, o); o = o || {}; for (const k in fields) this[k] = o[k] !== undefined ? o[k] : fields[k]; } } }[name]; G[name] = C; return C; };
G.Event = Event;
const CustomEvent = kinds(Event, 'CustomEvent', { detail: null });
CustomEvent.prototype.initCustomEvent = function (t, b, c, d) { this.initEvent(t, b, c); this.detail = d; };
const UIEvent = kinds(Event, 'UIEvent', { detail: 0, view: null, which: 0 });
const MouseEvent = kinds(UIEvent, 'MouseEvent', { clientX: 0, clientY: 0, pageX: 0, pageY: 0, screenX: 0, screenY: 0, x: 0, y: 0, offsetX: 0, offsetY: 0, movementX: 0, movementY: 0, button: 0, buttons: 0, relatedTarget: null, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false });
MouseEvent.prototype.getModifierState = () => false;
kinds(MouseEvent, 'PointerEvent', { pointerId: 1, pointerType: 'mouse', isPrimary: true, width: 1, height: 1, pressure: 0 });
kinds(MouseEvent, 'WheelEvent', { deltaX: 0, deltaY: 0, deltaZ: 0, deltaMode: 0 });
kinds(MouseEvent, 'DragEvent', { dataTransfer: null });
const KeyboardEvent = kinds(UIEvent, 'KeyboardEvent', { key: '', code: '', location: 0, repeat: false, isComposing: false, keyCode: 0, charCode: 0, ctrlKey: false, shiftKey: false, altKey: false, metaKey: false });
KeyboardEvent.prototype.getModifierState = () => false;
kinds(UIEvent, 'InputEvent', { data: null, inputType: '', isComposing: false });
kinds(UIEvent, 'FocusEvent', { relatedTarget: null });
kinds(UIEvent, 'CompositionEvent', { data: '' });
kinds(UIEvent, 'TouchEvent', { touches: [], targetTouches: [], changedTouches: [] });
kinds(Event, 'SubmitEvent', { submitter: null });
kinds(Event, 'MessageEvent', { data: null, origin: '', lastEventId: '', source: null, ports: [] });
kinds(Event, 'PopStateEvent', { state: null });
kinds(Event, 'HashChangeEvent', { oldURL: '', newURL: '' });
kinds(Event, 'PageTransitionEvent', { persisted: false });
kinds(Event, 'ProgressEvent', { lengthComputable: false, loaded: 0, total: 0 });
kinds(Event, 'AnimationEvent', { animationName: '', elapsedTime: 0, pseudoElement: '' });
kinds(Event, 'TransitionEvent', { propertyName: '', elapsedTime: 0, pseudoElement: '' });
kinds(Event, 'StorageEvent', { key: null, oldValue: null, newValue: null, url: '' });
kinds(Event, 'PromiseRejectionEvent', { promise: null, reason: undefined });
kinds(Event, 'CloseEvent', { wasClean: false, code: 1006, reason: '' });
kinds(Event, 'ToggleEvent', { oldState: '', newState: '' });
const ErrorEvent = kinds(Event, 'ErrorEvent', { message: '', filename: '', lineno: 0, colno: 0, error: null });

const listeners = new WeakMap();
class EventTarget {
  addEventListener(type, fn, o) {
    if (!fn) return;
    const capture = typeof o === 'object' && o ? !!o.capture : !!o, self = this === undefined ? G : this;
    let m = listeners.get(self); if (!m) listeners.set(self, m = new Map());
    let l = m.get(type); if (!l) m.set(type, l = []);
    if (l.some(x => x.fn === fn && x.capture === capture)) return;
    const x = { fn, capture, once: !!(o && o.once), passive: !!(o && o.passive) };
    l.push(x);
    if ((type === 'click' || type === 'mousedown' || type === 'pointerdown') && self instanceof Element) H(51, self._);
    if (o && o.signal) { if (o.signal.aborted) l.pop(); else o.signal.addEventListener('abort', () => self.removeEventListener(type, fn, capture)); }
  }
  removeEventListener(type, fn, o) {
    const capture = typeof o === 'object' && o ? !!o.capture : !!o, m = listeners.get(this === undefined ? G : this), l = m && m.get(type);
    if (l) { const i = l.findIndex(x => x.fn === fn && x.capture === capture); if (i >= 0) { l[i].gone = 1; m.set(type, l.filter((_, k) => k !== i)); } }
  }
  dispatchEvent(e) { return fire(this === undefined ? G : this, e); }
}
G.EventTarget = EventTarget;
function run1(t, e, phase) {
  e._c = t; e.eventPhase = phase;
  const m = listeners.get(t), l = m && m.get(e.type);
  if (l) for (const x of l) {
    if (x.gone || (phase === 1 && !x.capture) || (phase === 3 && x.capture)) continue;
    if (x.once) t.removeEventListener(e.type, x.fn, x.capture);
    e._p = x.passive;
    if (typeof x.fn === 'function') guard(x.fn, t, e); else if (x.fn && x.fn.handleEvent) guard(x.fn.handleEvent, x.fn, e);
    e._p = 0;
    if (e._s & 2) return;
  }
  if (phase !== 1) {
    const f = handler(t, 'on' + e.type);
    if (f) { const r = e.type === 'error' && t === G ? guard(f, t, e.message, e.filename, e.lineno, e.colno, e.error) : guard(f, t, e); if (r === false && e.type !== 'error') e.preventDefault(); }
  }
}
function handler(t, name) {
  if (t._on && name in t._on) return t._on[name];
  if (t instanceof Element) { const s = t.getAttribute(name); if (s) { let f = null; try { f = new Function('event', s); } catch (e) { report(e); } (t._on || hide(t, '_on', {})._on)[name] = f; return f; } }
  return null;
}
function fire(t, e) {
  e.target = t; e._s &= ~3;
  const path = [t];
  if (t instanceof Node) { let n = t; let shady = false; for (let m; ; n = m) { m = slotOf(n); if (!m && !(m = n.parentNode) && n instanceof ShadowRoot && (e.composed || n !== t.getRootNode())) m = n.host; if (!m) break; if (m instanceof ShadowRoot) shady = true; path.push(m); } if (shady) hide(e, '_real', t); if (path[path.length - 1] === document && e.type !== 'load') path.push(G); }
  hide(e, '_path', path);
  // Outside of a shadow the element that has it stands for what is in it.
  const real = e._real ? path.map(p => { let x = t; const top = p instanceof Node ? p.getRootNode() : document; for (let q; (q = x.getRootNode()) instanceof ShadowRoot && q !== top && !q.contains(top.host || null); ) x = q.host; return x; }) : null, run = (p, e, k) => { if (real) e.target = real[path.indexOf(p)]; run1(p, e, k); };
  for (let i = path.length - 1; i > 0 && !(e._s & 1); i--) run(path[i], e, 1);
  if (!(e._s & 1)) run(t, e, 2);
  if (e.bubbles) for (let i = 1; i < path.length && !(e._s & 1); i++) run(path[i], e, 3);
  e.eventPhase = 0; e._c = null;
  return !e.defaultPrevented;
}
const onevents = (o, names) => { for (const n of names.split(' ')) Object.defineProperty(o, 'on' + n, { get() { return handler(this === undefined ? G : this, 'on' + n); }, set(f) { const t = this === undefined ? G : this; (t._on || hide(t, '_on', {})._on)['on' + n] = typeof f === 'function' ? f : null; }, configurable: true, enumerable: true }); };
class DOMException extends Error { constructor(m, n) { super(m); hide(this, 'name', n || 'Error'); hide(this, 'code', { NotFoundError: 8, SyntaxError: 12, AbortError: 20, HierarchyRequestError: 3 }[n] || 0); } }
G.DOMException = DOMException;

// ---- nodes ----
let making = null;
const wrap = id => {
  if (!id) return null;
  let n = nodes.get(id);
  if (n) return n;
  const kind = H(12, id, 9);
  let C;
  if (kind === 1) { const tag = H(13, id); C = classes[tag] || (tag === 'svg' || isSvg(id) ? SVGElement : HTMLElement); } else C = kind === 3 ? Text : kind === 8 ? Comment : kind === 9 ? HTMLDocument : DocumentFragment;
  n = Object.create(C.prototype);
  hide(n, '_', id);
  nodes.set(id, n);
  if (registry.size && kind === 1 && !n._tag) n._tag = 1;
  return n;
};
const isSvg = id => { for (let p = id, i = 0; p && i < 60; i++, p = H(12, p, 0)) { if (H(12, p, 9) !== 1) return false; const t = H(13, p); if (t === 'svg') return true; if (t === 'foreignObject') return false; } return false; };
const list = s => { const a = s ? s.split(',').map(x => wrap(+x)) : []; return nodeList(a); };
const nodeList = a => { hide(a, 'item', i => a[i] || null); hide(a, 'namedItem', n => a.find(e => e.id === n || e.getAttribute('name') === n) || null); Object.setPrototypeOf(a, NodeList.prototype); return a; };
class NodeList extends Array { static get [Symbol.species]() { return Array; } }
G.NodeList = NodeList; G.HTMLCollection = NodeList;
// A list that is always as the page is now.
const live = get => new Proxy(nodeList([]), {
  get(t, k) { const l = get(); if (k === 'length') return l.length; if (k === Symbol.iterator) return l[Symbol.iterator].bind(l); if (k === 'item') return i => l[i] || null; if (k === 'namedItem') return n => l.find(e => e.id === n || e.getAttribute('name') === n) || null; if (typeof k === 'string' && /^\d+$/.test(k)) return l[k]; const v = l[k]; if (v !== undefined) return typeof v === 'function' ? v.bind(l) : v; return typeof k === 'string' ? l.find(e => e.id === k || (e.getAttribute && e.getAttribute('name') === k)) : undefined; },
  has(t, k) { return typeof k === 'string' && /^\d+$/.test(k) ? k < get().length : k in t; },
  ownKeys() { return [...Object.keys([...get()]), 'length']; },
  getOwnPropertyDescriptor(t, k) { if (k === 'length') return Object.getOwnPropertyDescriptor(t, k); const l = get(); return k in l ? { value: l[k], enumerable: true, configurable: true } : undefined; },
});
const near = (id, w) => wrap(H(12, id, w));
const toNode = x => x instanceof Node ? x : document.createTextNode(S(x));
const pack = a => { if (a.length === 1) return toNode(a[0]); const f = document.createDocumentFragment(); for (const x of a) f.appendChild(toNode(x)); return f; };
// Told about every change: observers and custom elements.
const observers = new Set();
let watching = 0;
const record = (type, target, more) => { if (!watching) return; for (const o of observers) o._see(type, target, more); };
const inserted = n => { if (registry.size && n.isConnected) walk(n, e => { const C = registry.get(e.localName); if (C) { if (!(e instanceof C) && !e._bad) upgrade(e._, C); if (e._bad) return; if (!e._in) { hide(e, '_in', 1); if (e.connectedCallback) guard(e.connectedCallback, e); } } }); };
// Elements in a template are only markup until they are copied out of it.
const enliven = n => { if (registry.size) walk(n, e => { const C = registry.get(e.localName); if (C && !(e instanceof C) && !e._bad) upgrade(e._, C); }); return n; };
const taken = n => { if (registry.size) walk(n, e => { if (e._in) { e._in = 0; if (e.disconnectedCallback) guard(e.disconnectedCallback, e); } }); };
const walk = (n, f) => { if (n instanceof Element) { f(n); shade(n, f); } if (!H(12, n._, 1)) return; for (const s of (H(14, n._, 1, 0, '*') || '').split(',')) if (s) { const e = wrap(+s); f(e); shade(e, f); } };
// The shadow of an element, which the page's HTML may have brought along.
const shadowOf = e => { if (e._shadow) return e._shadow; const id = H(54, e._); if (!id) return null; const f = wrap(id); Object.setPrototypeOf(f, ShadowRoot.prototype); hide(f, 'host', e); f.mode = 'open'; return hide(e, '_shadow', f)._shadow; };
const shade = (e, f) => { const s = shadowOf(e); if (s) walk(s, f); };
const slotOf = n => { const h = n.parentNode, s = h instanceof Element && shadowOf(h); if (!s || !(n instanceof Element || n instanceof Text)) return null; const w = n instanceof Element && n.getAttribute('slot') || ''; return s.querySelectorAll('slot').find(x => (x.getAttribute('name') || '') === w) || null; };

class Node extends EventTarget {
  get nodeType() { return H(12, this._, 9); }
  get nodeName() { const t = this.nodeType; return t === 1 ? this.tagName : t === 3 ? '#text' : t === 8 ? '#comment' : t === 9 ? '#document' : '#document-fragment'; }
  get parentNode() { return near(this._, 0) || (this._host ? null : null); }
  get parentElement() { const p = near(this._, 0); return p instanceof Element ? p : null; }
  get firstChild() { return near(this._, 1); }
  get lastChild() { return near(this._, 2); }
  get previousSibling() { return near(this._, 3); }
  get nextSibling() { return near(this._, 4); }
  get childNodes() { return live(() => { const a = []; for (let i = H(12, this._, 1); i; i = H(12, i, 4)) a.push(wrap(i)); return a; }); }
  hasChildNodes() { return !!H(12, this._, 1); }
  get isConnected() { return !!H(12, this._, 10); }
  get ownerDocument() { return this === document ? null : document; }
  get baseURI() { return document.baseURI; }
  get textContent() { const t = this.nodeType; return t === 9 ? null : t === 3 || t === 8 ? H(10, this._) : H(8, this._); }
  set textContent(v) { v = v == null ? '' : S(v); if (this instanceof CharacterData) { this.data = v; return; } const old = watching ? [...this.childNodes] : []; if (registry.size) for (const c of [...this.childNodes]) taken(c); H(9, this._, 0, 0, v); record('childList', this, { removedNodes: old, addedNodes: v && watching ? [...this.childNodes] : [] }); }
  get nodeValue() { return this instanceof CharacterData ? H(10, this._) : null; }
  set nodeValue(v) { if (this instanceof CharacterData) this.data = v; }
  appendChild(n) { return this.insertBefore(n, null); }
  insertBefore(n, ref) {
    if (!(n instanceof Node)) throw new TypeError('not a Node');
    const added = n.nodeType === 11 ? [...n.childNodes] : [n], from = n.parentNode;
    if (from && registry.size) taken(n);
    if (from && from.nodeType !== 11) record('childList', from, { removedNodes: [n], addedNodes: [] });
    if (!H(2, this._, n._, ref ? ref._ : 0)) throw new DOMException('the node can not be inserted there', ref && ref.parentNode !== this ? 'NotFoundError' : 'HierarchyRequestError');
    record('childList', this, { addedNodes: added, removedNodes: [], previousSibling: added.length ? added[0].previousSibling : null, nextSibling: ref || null });
    for (const a of added) inserted(a);
    return n;
  }
  removeChild(n) { if (!n || n.parentNode !== this) throw new DOMException('the node is not a child of this one', 'NotFoundError'); const next = watching ? n.nextSibling : null, prev = watching ? n.previousSibling : null; taken(n); H(3, n._); record('childList', this, { removedNodes: [n], addedNodes: [], nextSibling: next, previousSibling: prev }); return n; }
  replaceChild(n, old) { const next = old.nextSibling; this.removeChild(old); this.insertBefore(n, next === n ? n.nextSibling : next); return old; }
  cloneNode(deep) { const n = wrap(H(19, this._, deep ? 1 : 0)); if (!(n instanceof DocumentFragment)) enliven(n); return n; }
  contains(n) { return !!n && !!(H(37, this._, n._) & 1); }
  compareDocumentPosition(n) { if (n === this) return 0; const r = H(37, this._, n._); return r & 1 ? 20 : r & 2 ? 10 : r & 4 ? 4 : r & 8 ? 2 : 1; }
  isSameNode(n) { return n === this; }
  isEqualNode(n) { return !!n && n.nodeType === this.nodeType && (n.outerHTML || n.data) === (this.outerHTML || this.data); }
  getRootNode(o) { let n = this, p; while ((p = n.parentNode || (o && o.composed && n instanceof ShadowRoot ? n.host : null))) n = p; return n; }
  normalize() {}
  lookupNamespaceURI() { return null; }
}
Object.assign(Node, { ELEMENT_NODE: 1, ATTRIBUTE_NODE: 2, TEXT_NODE: 3, CDATA_SECTION_NODE: 4, COMMENT_NODE: 8, DOCUMENT_NODE: 9, DOCUMENT_TYPE_NODE: 10, DOCUMENT_FRAGMENT_NODE: 11, DOCUMENT_POSITION_DISCONNECTED: 1, DOCUMENT_POSITION_PRECEDING: 2, DOCUMENT_POSITION_FOLLOWING: 4, DOCUMENT_POSITION_CONTAINS: 8, DOCUMENT_POSITION_CONTAINED_BY: 16 });
Object.assign(Node.prototype, { ELEMENT_NODE: 1, TEXT_NODE: 3, COMMENT_NODE: 8, DOCUMENT_NODE: 9, DOCUMENT_FRAGMENT_NODE: 11, DOCUMENT_POSITION_PRECEDING: 2, DOCUMENT_POSITION_FOLLOWING: 4, DOCUMENT_POSITION_CONTAINS: 8, DOCUMENT_POSITION_CONTAINED_BY: 16 });
G.Node = Node;

const parentish = {
  get children() { return live(() => { const a = []; for (let i = H(12, this._, 5); i; i = H(12, i, 8)) a.push(wrap(i)); return a; }); },
  get firstElementChild() { return near(this._, 5); },
  get lastElementChild() { return near(this._, 6); },
  get childElementCount() { return H(12, this._, 11); },
  querySelector(q) { const r = H(14, this._, 0, 0, S(q)); if (r === null) throw new DOMException("'" + q + "' is not a valid selector", 'SyntaxError'); return r ? wrap(+r) : null; },
  querySelectorAll(q) { const r = H(14, this._, 1, 0, S(q)); if (r === null) throw new DOMException("'" + q + "' is not a valid selector", 'SyntaxError'); return list(r); },
  append(...a) { if (a.length) this.appendChild(pack(a)); },
  prepend(...a) { if (a.length) this.insertBefore(pack(a), this.firstChild); },
  replaceChildren(...a) { this.textContent = ''; if (a.length) this.appendChild(pack(a)); },
  getElementsByTagName(t) { t = S(t); return live(() => list(H(14, this._, 1, 0, t === '*' ? '*' : t.replace(':', '\\:')))); },
  getElementsByTagNameNS(_, t) { return this.getElementsByTagName(t); },
  getElementsByClassName(c) { const q = S(c).trim().split(/\s+/).map(x => '.' + CSS.escape(x)).join(''); return live(() => list(H(14, this._, 1, 0, q))); },
};
const childish = {
  remove() { const p = this.parentNode; if (p) p.removeChild(this); },
  before(...a) { const p = this.parentNode; if (p) p.insertBefore(pack(a), this); },
  after(...a) { const p = this.parentNode; if (p) p.insertBefore(pack(a), this.nextSibling); },
  replaceWith(...a) { const p = this.parentNode; if (p) { const next = this.nextSibling; p.removeChild(this); if (a.length) p.insertBefore(pack(a), next); } },
  get nextElementSibling() { return near(this._, 8); },
  get previousElementSibling() { return near(this._, 7); },
};
class CharacterData extends Node {
  get data() { return H(10, this._); }
  set data(v) { const old = watching ? this.data : ''; H(11, this._, 0, 0, v == null ? '' : S(v)); record('characterData', this, { oldValue: old }); }
  get length() { return this.data.length; }
  appendData(s) { this.data += s; }
  substringData(a, n) { return this.data.substr(a, n); }
  deleteData(a, n) { const d = this.data; this.data = d.slice(0, a) + d.slice(a + n); }
  insertData(a, s) { const d = this.data; this.data = d.slice(0, a) + s + d.slice(a); }
  replaceData(a, n, s) { const d = this.data; this.data = d.slice(0, a) + s + d.slice(a + n); }
}
def(CharacterData.prototype, childish);
const fresh = (C, id) => { hide(C, '_', id); nodes.set(id, C); return C; };
class Text extends CharacterData {
  constructor(t) { super(); fresh(this, H(1, 3, 0, 0, t === undefined ? '' : S(t))); }
  splitText(i) { const d = this.data, t = new Text(d.slice(i)); this.data = d.slice(0, i); if (this.parentNode) this.parentNode.insertBefore(t, this.nextSibling); return t; }
  get wholeText() { return this.data; }
}
class Comment extends CharacterData { constructor(t) { super(); fresh(this, H(1, 8, 0, 0, t === undefined ? '' : S(t))); } }
class DocumentFragment extends Node { constructor() { super(); fresh(this, H(1, 11, 0, 0, '')); } getElementById(i) { return this.querySelector('#' + CSS.escape(i)); } }
def(DocumentFragment.prototype, parentish);
class ShadowRoot extends DocumentFragment {
  get innerHTML() { return H(17, this._, 0); }
  set innerHTML(v) { H(18, this._, 0, 0, S(v)); inserted(this); }
  get activeElement() { return document.activeElement; }
  get styleSheets() { return []; }
  get isConnected() { return this.host.isConnected; }
  elementFromPoint(x, y) { return document.elementFromPoint(x, y); }
}
class Attr { constructor(o, n, v) { this.ownerElement = o; this.name = n; this.localName = n; this._v = v; this.specified = true; } get value() { return this.ownerElement ? this.ownerElement.getAttribute(this.name) ?? this._v : this._v; } set value(v) { this._v = v; if (this.ownerElement) this.ownerElement.setAttribute(this.name, v); } get nodeValue() { return this.value; } get nodeName() { return this.name; } get nodeType() { return 2; } }
Object.assign(G, { CharacterData, Text, Comment, DocumentFragment, ShadowRoot, Attr });

class DOMTokenList {
  constructor(e, a) { hide(this, 'e', e); hide(this, 'a', a); }
  _get() { const v = this.e.getAttribute(this.a); return v ? v.split(/\s+/).filter(Boolean) : []; }
  _set(l) { this.e.setAttribute(this.a, [...new Set(l)].join(' ')); }
  get length() { return this._get().length; }
  get value() { return this.e.getAttribute(this.a) || ''; }
  set value(v) { this.e.setAttribute(this.a, v); }
  item(i) { return this._get()[i] ?? null; }
  contains(c) { return this._get().includes(S(c)); }
  add(...c) { const l = this._get(), n = l.length; for (const x of c) if (!l.includes(S(x))) l.push(S(x)); if (l.length !== n) this._set(l); }
  remove(...c) { const l = this._get(), m = l.filter(x => !c.includes(x)); if (m.length !== l.length) this._set(m); }
  toggle(c, f) { const has = this.contains(c); if (f === undefined ? has : !f) { if (has) this.remove(c); return false; } if (!has) this.add(c); return true; }
  replace(a, b) { const l = this._get(), i = l.indexOf(a); if (i < 0) return false; l[i] = b; this._set(l); return true; }
  forEach(f, t) { this._get().forEach(f, t); }
  entries() { return this._get().entries(); }
  keys() { return this._get().keys(); }
  values() { return this._get().values(); }
  supports() { return true; }
  toString() { return this.value; }
  [Symbol.iterator]() { return this._get()[Symbol.iterator](); }
}
G.DOMTokenList = DOMTokenList;

const dash = k => k.startsWith('--') ? k : k === 'cssFloat' ? 'float' : k.replace(/^(webkit|moz|ms)(?=[A-Z])/, '-$1').replace(/[A-Z]/g, c => '-' + c.toLowerCase());
const readStyle = t => { const m = new Map(); let i = 0, d = 0, q = '', s = 0; const put = e => { const p = t.slice(s, e), c = p.indexOf(':'); if (c > 0) { const k = p.slice(0, c).trim(); m.set(k.startsWith('--') ? k : k.toLowerCase(), p.slice(c + 1).trim()); } s = e + 1; }; for (; i < t.length; i++) { const c = t[i]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(') d++; else if (c === ')') d--; else if (c === ';' && !d) put(i); } if (s < t.length) put(t.length); return m; };
const styleProxy = (read, write) => {
  const api = {
    getPropertyValue(k) { return (read().get(k) || '').replace(/\s*!important$/, ''); },
    getPropertyPriority(k) { return /!important$/.test(read().get(k) || '') ? 'important' : ''; },
    setProperty(k, v, p) { const m = read(); if (v == null || v === '') m.delete(k); else m.set(k, S(v) + (p ? ' !important' : '')); write(m); },
    removeProperty(k) { const m = read(), v = m.get(k) || ''; if (m.delete(k)) write(m); return v; },
    item(i) { return [...read().keys()][i] || ''; },
  };
  return new Proxy(Object.create(CSSStyleDeclaration.prototype), {
    get(t, k) { if (k in api) return api[k]; if (typeof k === 'symbol') return k === Symbol.iterator ? () => read().keys() : t[k]; if (k === 'cssText') return [...read()].map(([a, b]) => a + ': ' + b + ';').join(' '); if (k === 'length') return read().size; if (/^\d+$/.test(k)) return api.item(k); if (k === 'parentRule') return null; if (k in Object.prototype) return t[k]; return api.getPropertyValue(dash(k)); },
    set(t, k, v) { if (k === 'cssText') write(readStyle(S(v))); else { const n = dash(S(k)); v = v == null ? '' : typeof v === 'number' && v ? S(v) : S(v); if (v && !v.includes('var(') && !n.startsWith('-') && H(39, 0, 0, 0, n + ':' + v) === 0) return true; api.setProperty(n, v); } return true; },
    has(t, k) { return typeof k === 'string' && (k in api || H(39, 0, 0, 0, dash(k) + ':inherit') !== 0); },
  });
};
class CSSStyleDeclaration {} G.CSSStyleDeclaration = CSSStyleDeclaration;

const reflect = (C, names, bool) => { for (const n of names.split(' ')) { const [p, a = p.toLowerCase()] = n.split('='); Object.defineProperty(C.prototype, p, bool ? { get() { return this.hasAttribute(a); }, set(v) { this.toggleAttribute(a, !!v); }, configurable: true } : { get() { return this.getAttribute(a) || ''; }, set(v) { this.setAttribute(a, v); }, configurable: true }); } };
const reflectNumber = (C, names, or = 0) => { for (const n of names.split(' ')) Object.defineProperty(C.prototype, n, { get() { const v = parseInt(this.getAttribute(n.toLowerCase())); return isNaN(v) ? or : v; }, set(v) { this.setAttribute(n.toLowerCase(), v); }, configurable: true }); };
const reflectUrl = (C, names) => { for (const n of names.split(' ')) Object.defineProperty(C.prototype, n, { get() { const v = this.getAttribute(n.toLowerCase()); return v === null ? '' : H(31, 0, 0, 0, document.baseURI + '\0' + v) ?? v; }, set(v) { this.setAttribute(n.toLowerCase(), v); }, configurable: true }); };

class DOMRect { constructor(x = 0, y = 0, w = 0, h = 0) { this.x = x; this.y = y; this.width = w; this.height = h; } get left() { return this.x; } get top() { return this.y; } get right() { return this.x + this.width; } get bottom() { return this.y + this.height; } toJSON() { const { x, y, width, height, left, top, right, bottom } = this; return { x, y, width, height, left, top, right, bottom }; } static fromRect(r) { return new DOMRect(r.x, r.y, r.width, r.height); } }
G.DOMRect = G.DOMRectReadOnly = DOMRect;
const metrics = (e, w) => H(35, e._, w);

G.CDATASection = class CDATASection extends Text {}; G.ProcessingInstruction = class ProcessingInstruction extends CharacterData {};
class Element extends Node {
  get tagName() { const n = H(13, this._); return this instanceof SVGElement ? n : n.toUpperCase(); }
  get localName() { return H(13, this._); }
  get namespaceURI() { return this instanceof SVGElement ? 'http://www.w3.org/2000/svg' : 'http://www.w3.org/1999/xhtml'; }
  get prefix() { return null; }
  getAttribute(n) { return H(4, this._, 0, 0, this instanceof SVGElement ? S(n) : S(n).toLowerCase()); }
  setAttribute(n, v) {
    n = this instanceof SVGElement ? S(n) : S(n).toLowerCase(); v = S(v);
    if (!n || /[\s\/>=]/.test(n)) throw new DOMException('not a name for an attribute', 'InvalidCharacterError');
    const C = registry.size && this.constructor.observedAttributes, tell = watching || (C && C.includes(n)), old = tell ? this.getAttribute(n) : null;
    H(5, this._, 0, 0, n + '\0' + v);
    if (n.startsWith('on') && this._on) delete this._on[n];
    if (tell) { record('attributes', this, { attributeName: n, oldValue: old }); if (C && C.includes(n) && this.attributeChangedCallback) guard(this.attributeChangedCallback, this, n, old, v, null); }
  }
  removeAttribute(n) {
    n = this instanceof SVGElement ? S(n) : S(n).toLowerCase(); const old = this.getAttribute(n); if (old === null) return;
    H(6, this._, 0, 0, n); if (this._on) delete this._on[n];
    record('attributes', this, { attributeName: n, oldValue: old });
    const C = this.constructor.observedAttributes; if (C && C.includes(n) && this.attributeChangedCallback) guard(this.attributeChangedCallback, this, n, old, null, null);
  }
  hasAttribute(n) { return this.getAttribute(n) !== null; }
  hasAttributes() { return !!H(7, this._); }
  toggleAttribute(n, f) { const has = this.hasAttribute(n); if (f === undefined ? has : !f) { if (has) this.removeAttribute(n); return false; } if (!has) this.setAttribute(n, ''); return true; }
  getAttributeNames() { const s = H(7, this._); return s ? s.split('\0') : []; }
  getAttributeNS(_, n) { return this.getAttribute(n.includes(':') ? n : n) ?? this.getAttribute('xlink:' + n); }
  setAttributeNS(_, n, v) { this.setAttribute(n, v); }
  removeAttributeNS(_, n) { this.removeAttribute(n); }
  hasAttributeNS(_, n) { return this.hasAttribute(n); }
  getAttributeNode(n) { const v = this.getAttribute(n); return v === null ? null : new Attr(this, n, v); }
  setAttributeNode(a) { this.setAttribute(a.name, a.value); a.ownerElement = this; }
  removeAttributeNode(a) { this.removeAttribute(a.name); const l = a._list, i = l ? l.indexOf(a) : -1; if (i >= 0) l.splice(i, 1); return a; }
  get attributes() { const a = this.getAttributeNames().map(n => new Attr(this, n, this.getAttribute(n))); for (const x of [...a]) { x._list = a; if (!(x.name in a)) hide(a, x.name, x); } hide(a, 'item', i => a[i] || null); hide(a, 'getNamedItem', n => a.find(x => x.name === n) || null); return a; }
  get classList() { return this._cl || hide(this, '_cl', new DOMTokenList(this, 'class'))._cl; }
  set classList(v) { this.className = v; }
  get part() { return new DOMTokenList(this, 'part'); }
  get innerHTML() { return H(17, this._, 0); }
  set innerHTML(v) { const old = watching || registry.size ? [...this.childNodes] : []; for (const c of old) taken(c); H(18, this._, 0, 0, v == null ? '' : S(v)); if (watching) record('childList', this, { removedNodes: old, addedNodes: [...this.childNodes] }); inserted(this instanceof HTMLTemplateElement ? this.content : this); }
  get outerHTML() { return H(17, this._, 1); }
  set outerHTML(v) { const t = document.createElement('template'); t.innerHTML = v; this.replaceWith(t.content); }
  setHTMLUnsafe(v) { this.innerHTML = v; }
  getHTML() { return this.innerHTML; }
  insertAdjacentHTML(w, v) { const t = document.createElement('template'); t.innerHTML = v; this.insertAdjacentElement(w, t.content); }
  insertAdjacentText(w, v) { this.insertAdjacentElement(w, document.createTextNode(v)); }
  insertAdjacentElement(w, n) { switch (S(w).toLowerCase()) { case 'beforebegin': this.parentNode && this.parentNode.insertBefore(n, this); break; case 'afterbegin': this.insertBefore(n, this.firstChild); break; case 'beforeend': this.appendChild(n); break; case 'afterend': this.parentNode && this.parentNode.insertBefore(n, this.nextSibling); break; default: throw new DOMException('no such place', 'SyntaxError'); } return n; }
  matches(q) { const r = H(15, this._, 0, 0, S(q)); if (r === null) throw new DOMException("'" + q + "' is not a valid selector", 'SyntaxError'); return !!r; }
  webkitMatchesSelector(q) { return this.matches(q); }
  closest(q) { const r = H(16, this._, 0, 0, S(q)); if (r === null) throw new DOMException("'" + q + "' is not a valid selector", 'SyntaxError'); return wrap(r); }
  getBoundingClientRect() { const r = H(20, this._); return r ? new DOMRect(...r.split(',').map(Number)) : new DOMRect(); }
  getClientRects() { const r = H(20, this._); return r ? [this.getBoundingClientRect()] : []; }
  get clientWidth() { return metrics(this, 0); }
  get clientHeight() { return metrics(this, 1); }
  get scrollWidth() { return metrics(this, 2); }
  get scrollHeight() { return metrics(this, 3); }
  get clientLeft() { return metrics(this, 8); }
  get clientTop() { return metrics(this, 9); }
  get scrollTop() { return metrics(this, 10); }
  set scrollTop(v) { H(25, this._, Math.round(+v) || 0); }
  get scrollLeft() { return 0; }
  set scrollLeft(v) {}
  scrollIntoView(o) { H(25, this._, 0, 1); }
  scrollIntoViewIfNeeded() { H(25, this._, 0, 1); }
  scrollTo(x, y) { this.scrollTop = typeof x === 'object' ? x.top ?? this.scrollTop : y; }
  scroll(x, y) { this.scrollTo(x, y); }
  scrollBy(x, y) { this.scrollTop += (typeof x === 'object' ? x.top : y) || 0; }
  checkVisibility() { return !!H(20, this._); }
  attachShadow(o) { const was = shadowOf(this); if (was) { was.replaceChildren(); return was; } const f = new DocumentFragment(); Object.setPrototypeOf(f, ShadowRoot.prototype); hide(f, 'host', this); f.mode = o && o.mode || 'open'; hide(this, '_shadow', f); H(42, this._, f._); return f; }
  get shadowRoot() { const s = shadowOf(this); return s && s.mode === 'open' ? s : null; }
  get assignedSlot() { return slotOf(this); }
  animate(frames, o) { const last = Array.isArray(frames) ? frames[frames.length - 1] : null; const a = new EventTarget(); Object.assign(a, { playState: 'finished', currentTime: 0, effect: null, cancel: noop, finish: noop, pause: noop, play: noop, reverse: noop, commitStyles: noop, persist: noop, updatePlaybackRate: noop, onfinish: null, oncancel: null }); a.finished = Promise.resolve(a); a.ready = Promise.resolve(a); setTimeout(() => { if (a.onfinish) guard(a.onfinish, a, new Event('finish')); a.dispatchEvent(new Event('finish')); }, 0); return a; }
  getAnimations() { return []; }
  setPointerCapture() {} releasePointerCapture() {} hasPointerCapture() { return false; }
  requestFullscreen() { return Promise.reject(new TypeError('not supported')); }
  computedStyleMap() { return new Map(); }
}
def(Element.prototype, parentish); def(Element.prototype, childish);
reflect(Element, 'id className=class slot');
for (const a of 'ariaLabel=aria-label ariaHidden=aria-hidden ariaExpanded=aria-expanded ariaChecked=aria-checked ariaSelected=aria-selected ariaDisabled=aria-disabled ariaPressed=aria-pressed ariaCurrent=aria-current role'.split(' ')) { const [p, n = p] = a.split('='); Object.defineProperty(Element.prototype, p, { get() { return this.getAttribute(n); }, set(v) { v == null ? this.removeAttribute(n) : this.setAttribute(n, v); }, configurable: true }); }
G.Element = Element;

class HTMLElement extends Element {
  constructor() { super(); const C = new.target; if (making) { const id = making, old = nodes.get(id); making = null; if (old) { Object.setPrototypeOf(old, C.prototype); return old; } hide(this, '_', id); nodes.set(id, this); return; } for (const [n, K] of registry) if (K === C) { fresh(this, H(1, 1, 0, 0, n)); return; } throw new TypeError('Illegal constructor'); }
  get style() { return this._st || hide(this, '_st', styleProxy(() => readStyle(this.getAttribute('style') || ''), m => { this.setAttribute('style', [...m].map(([a, b]) => a + ': ' + b + ';').join(' ')); }))._st; }
  set style(v) { this.setAttribute('style', v); }
  get dataset() { return this._ds || hide(this, '_ds', new Proxy({}, { get: (_, k) => typeof k === 'string' ? this.getAttribute('data-' + dash(k)) ?? undefined : undefined, set: (_, k, v) => { this.setAttribute('data-' + dash(k), v); return true; }, deleteProperty: (_, k) => { this.removeAttribute('data-' + dash(k)); return true; }, has: (_, k) => typeof k === 'string' && this.hasAttribute('data-' + dash(k)), ownKeys: () => this.getAttributeNames().filter(n => n.startsWith('data-')).map(n => n.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())), getOwnPropertyDescriptor: (_, k) => { const v = this.getAttribute('data-' + dash(S(k))); return v === null ? undefined : { value: v, enumerable: true, configurable: true, writable: true }; } }))._ds; }
  get innerText() { return H(8, this._, 1); }
  set innerText(v) { this.textContent = v; }
  get outerText() { return this.innerText; }
  get offsetWidth() { return metrics(this, 4); }
  get offsetHeight() { return metrics(this, 5); }
  get offsetLeft() { return metrics(this, 6); }
  get offsetTop() { return metrics(this, 7); }
  get offsetParent() { return wrap(H(35, this._, 11)); }
  get isContentEditable() { const e = this.closest('[contenteditable]'); return !!e && e.getAttribute('contenteditable') !== 'false'; }
  get contentEditable() { return this.getAttribute('contenteditable') ?? 'inherit'; }
  set contentEditable(v) { this.setAttribute('contenteditable', v); }
  get tabIndex() { const v = parseInt(this.getAttribute('tabindex')); return isNaN(v) ? (/^(a|button|input|select|textarea)$/.test(this.localName) ? 0 : -1) : v; }
  set tabIndex(v) { this.setAttribute('tabindex', v); }
  focus() { setFocus(this); }
  blur() { if (document.activeElement === this) setFocus(null); }
  click() { if (!this.disabled) H(50, this._), H(43, this._, fire(this, new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: G })) ? 1 : 0); }
  attachInternals() { return { setFormValue: noop, setValidity: noop, states: new Set(), form: null, shadowRoot: shadowOf(this), checkValidity: () => true, reportValidity: () => true }; }
  showPopover() { this.setAttribute('data-popover-open', ''); } hidePopover() { this.removeAttribute('data-popover-open'); } togglePopover() { this.toggleAttribute('data-popover-open'); }
}
reflect(HTMLElement, 'title lang dir accessKey nonce enterKeyHint inputMode autocapitalize popover');
reflect(HTMLElement, 'hidden inert autofocus draggable spellcheck translate', 1);
const EVENTS = 'click dblclick mousedown mouseup mousemove mouseover mouseout mouseenter mouseleave contextmenu wheel keydown keyup keypress input change submit reset focus blur focusin focusout load error scroll resize toggle touchstart touchmove touchend touchcancel pointerdown pointerup pointermove pointerover pointerout pointerenter pointerleave pointercancel animationstart animationend animationiteration transitionend transitionstart transitionrun transitioncancel drag dragstart dragend dragover dragenter dragleave drop copy cut paste select invalid beforeinput play pause ended canplay loadedmetadata loadeddata timeupdate volumechange abort progress loadend cancel close selectionchange readystatechange visibilitychange';
onevents(Element.prototype, EVENTS);
G.HTMLElement = HTMLElement;
class SVGElement extends Element { get className() { const e = this; return { get baseVal() { return e.getAttribute('class') || ''; }, set baseVal(v) { e.setAttribute('class', v); }, toString() { return this.baseVal; } }; } set className(v) { this.setAttribute('class', v); } get ownerSVGElement() { return this.closest('svg'); } get viewportElement() { return this.ownerSVGElement; } getBBox() { return this.getBoundingClientRect(); } getTotalLength() { return 100; } getPointAtLength() { return { x: 0, y: 0 }; } createSVGPoint() { return { x: 0, y: 0, matrixTransform() { return this; } }; } getScreenCTM() { return null; } getCTM() { return null; } focus() { setFocus(this); } blur() {} }
for (const k of ['style', 'dataset', 'tabIndex']) Object.defineProperty(SVGElement.prototype, k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k));
G.SVGElement = SVGElement; G.SVGGraphicsElement = G.SVGSVGElement = G.SVGPathElement = SVGElement; G.MathMLElement = class extends Element {};

const classes = {};
const element = (name, tags, body = {}, base = HTMLElement) => { const C = { [name]: class extends base {} }[name]; def(C.prototype, body); for (const t of tags.split(' ')) if (t) classes[t] = C; G[name] = C; return C; };
const formOf = { get form() { const i = this.getAttribute('form'); return i ? document.getElementById(i) : this.closest('form'); }, get labels() { return document.querySelectorAll('label').filter(l => l.control === this); }, checkValidity() { return valid(this); }, reportValidity() { return valid(this); }, setCustomValidity(m) { hide(this, '_bad', S(m)); }, get validationMessage() { return this._bad || ''; }, get willValidate() { return !this.disabled; }, get validity() { const ok = valid(this, 1); return { valid: ok, valueMissing: !!this.required && !this.value, customError: !!this._bad, typeMismatch: false, patternMismatch: false, tooLong: false, tooShort: false, rangeUnderflow: false, rangeOverflow: false, stepMismatch: false, badInput: false }; } };
const valid = (e, quiet) => { let ok = !e._bad; if (ok && e.required && !e.disabled) ok = /^(checkbox|radio)$/.test(e.type) ? e.type === 'radio' ? !!document.querySelector(`input[type=radio][name="${CSS.escape(e.name)}"]:checked`) : e.checked : !!e.value; if (ok && e.value && e.pattern) try { ok = new RegExp('^(?:' + e.pattern + ')$', 'u').test(e.value); } catch {} if (ok && e.value && e.type === 'email') ok = /^[^\s@]+@[^\s@]+$/.test(e.value); if (!ok && !quiet) fire(e, new Event('invalid', { cancelable: true })); return ok; };
const valued = { get value() { return H(22, this._); }, set value(v) { H(23, this._, 0, 0, v == null ? '' : S(v)); }, select() { H(60, this._, 2, 0, '0\0' + this.value.length); }, setSelectionRange(a, b) { a = Math.max(0, a | 0); H(60, this._, 2, 0, a + '\0' + Math.max(a, b | 0)); }, get selectionStart() { return H(60, this._, 0); }, set selectionStart(v) { this.setSelectionRange(v, Math.max(v, this.selectionEnd)); }, get selectionEnd() { return H(60, this._, 1); }, set selectionEnd(v) { this.setSelectionRange(Math.min(v, this.selectionStart), v); }, get selectionDirection() { return 'none'; }, get textLength() { return this.value.length; } };
const Input = element('HTMLInputElement', 'input', { get type() { return (this.getAttribute('type') || 'text').toLowerCase(); }, set type(v) { this.setAttribute('type', v); }, get checked() { return !!H(24, this._, -1); }, set checked(v) { H(24, this._, v ? 1 : 0); }, get valueAsNumber() { return parseFloat(this.value); }, set valueAsNumber(v) { this.value = v; }, get valueAsDate() { return this.value ? new Date(this.value) : null; }, get files() { return this.type === 'file' ? this._files || [] : null; }, set files(v) { this._files = v; }, get list() { return document.getElementById(this.getAttribute('list') || ''); }, stepUp() { this.value = (+this.value || 0) + (+this.step || 1); }, stepDown() { this.value = (+this.value || 0) - (+this.step || 1); }, showPicker() {}, indeterminate: false });
def(Input.prototype, valued); def(Input.prototype, formOf);
reflect(Input, 'name placeholder pattern min max step accept autocomplete alt src defaultValue=value formAction formMethod'); reflect(Input, 'disabled required readOnly multiple defaultChecked=checked', 1); reflectNumber(Input, 'maxLength minLength', -1); reflectNumber(Input, 'size width height', 20);
const Area = element('HTMLTextAreaElement', 'textarea', { get type() { return 'textarea'; }, get defaultValue() { return this.textContent; }, set defaultValue(v) { this.textContent = v; } }); def(Area.prototype, valued); def(Area.prototype, formOf); reflect(Area, 'name placeholder autocomplete wrap'); reflect(Area, 'disabled required readOnly', 1); reflectNumber(Area, 'maxLength minLength', -1); reflectNumber(Area, 'rows cols', 2);
const Select = element('HTMLSelectElement', 'select', { get type() { return this.multiple ? 'select-multiple' : 'select-one'; }, get options() { const s = this; const l = live(() => s.querySelectorAll('option')); return l; }, get length() { return this.options.length; }, get value() { return H(22, this._); }, set value(v) { H(23, this._, 0, 0, S(v)); }, get selectedIndex() { return this.querySelectorAll('option').findIndex(o => o.selected); }, set selectedIndex(i) { const o = this.querySelectorAll('option')[i]; H(23, this._, 0, 0, o ? o.value : ''); }, get selectedOptions() { return this.querySelectorAll('option').filter(o => o.selected); }, add(o, b) { this.insertBefore(o, typeof b === 'number' ? this.options[b] : b || null); }, item(i) { return this.options[i] || null; }, [Symbol.iterator]() { return this.querySelectorAll('option')[Symbol.iterator](); } }); def(Select.prototype, formOf); reflect(Select, 'name autocomplete'); reflect(Select, 'disabled required multiple', 1); reflectNumber(Select, 'size');
const Opt = element('HTMLOptionElement', 'option', { get value() { return this.getAttribute('value') ?? this.text; }, set value(v) { this.setAttribute('value', v); }, get text() { return this.textContent.trim().replace(/\s+/g, ' '); }, set text(v) { this.textContent = v; }, get label() { return this.getAttribute('label') || this.text; }, get selected() { return !!H(24, this._, -1); }, set selected(v) { H(24, this._, v ? 1 : 0); }, get index() { const s = this.closest('select'); return s ? s.querySelectorAll('option').indexOf(this) : 0; }, get form() { return this.closest('form'); } }); reflect(Opt, 'disabled defaultSelected=selected', 1);
const Button = element('HTMLButtonElement', 'button', { get type() { const t = (this.getAttribute('type') || 'submit').toLowerCase(); return t; }, set type(v) { this.setAttribute('type', v); }, get value() { return this.getAttribute('value') || ''; }, set value(v) { this.setAttribute('value', v); } }); def(Button.prototype, formOf); reflect(Button, 'name formAction formMethod'); reflect(Button, 'disabled', 1);
const Form = element('HTMLFormElement', 'form', { get elements() { const f = this; return live(() => { const id = f.id, own = f.querySelectorAll('button,fieldset,input,object,output,select,textarea').filter(e => !e.hasAttribute('form') || e.getAttribute('form') === id); if (id) for (const e of document.querySelectorAll(`[form="${CSS.escape(id)}"]`)) if (!own.includes(e)) own.push(e); return own; }); }, get length() { return this.elements.length; }, get method() { return (this.getAttribute('method') || 'get').toLowerCase(); }, set method(v) { this.setAttribute('method', v); }, get action() { return H(31, 0, 0, 0, document.baseURI + '\0' + (this.getAttribute('action') || '')); }, set action(v) { this.setAttribute('action', v); }, submit() { H(44, this._, 0); }, requestSubmit(b) { if (this.noValidate || this.checkValidity()) if (fire(this, new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: b || null }))) H(44, this._, b ? b._ : 0); }, reset() { if (fire(this, new Event('reset', { bubbles: true, cancelable: true }))) H(45, this._); }, checkValidity() { return [...this.elements].every(e => !e.checkValidity || e.disabled || e.checkValidity()); }, reportValidity() { return this.checkValidity(); } }); reflect(Form, 'name target enctype encoding=enctype acceptCharset=accept-charset autocomplete rel'); reflect(Form, 'noValidate', 1);
const urlParts = (C, a) => { reflectUrl(C, a); const get = e => { try { return new URL(e[a]); } catch { return null; } }; for (const p of ['protocol', 'host', 'hostname', 'port', 'pathname', 'search', 'hash', 'username', 'password']) Object.defineProperty(C.prototype, p, { get() { const u = get(this); return u ? u[p] : ''; }, set(v) { const u = get(this); if (u) { u[p] = v; this[a] = u.href; } }, configurable: true }); Object.defineProperty(C.prototype, 'origin', { get() { const u = get(this); return u ? u.origin : ''; } }); C.prototype.toString = function () { return this[a]; }; };
const Anchor = element('HTMLAnchorElement', 'a area', { get text() { return this.textContent; }, get relList() { return new DOMTokenList(this, 'rel'); } }); urlParts(Anchor, 'href'); reflect(Anchor, 'target rel download hreflang type name referrerPolicy');
const Img = element('HTMLImageElement', 'img', { get complete() { return !!H(46, this._, 2); }, get naturalWidth() { return H(46, this._, 0); }, get naturalHeight() { return H(46, this._, 1); }, get width() { return this.isConnected ? this.offsetWidth : parseInt(this.getAttribute('width')) || H(46, this._, 0); }, set width(v) { this.setAttribute('width', v); }, get height() { return this.isConnected ? this.offsetHeight : parseInt(this.getAttribute('height')) || H(46, this._, 1); }, set height(v) { this.setAttribute('height', v); }, get currentSrc() { return this.src; }, decode() { return Promise.resolve(); } }); reflectUrl(Img, 'src'); reflect(Img, 'alt srcset sizes loading decoding crossOrigin useMap referrerPolicy fetchPriority'); reflect(Img, 'isMap', 1);
G.Image = function (w, h) { const e = document.createElement('img'); if (w) e.width = w; if (h) e.height = h; return e; }; G.Image.prototype = Img.prototype;
G.Option = function (t = '', v, d, s) { const e = document.createElement('option'); e.textContent = t; if (v !== undefined) e.value = v; if (s) e.selected = true; return e; }; G.Option.prototype = Opt.prototype;
const Script = element('HTMLScriptElement', 'script', { get text() { return this.textContent; }, set text(v) { this.textContent = v; } }); reflectUrl(Script, 'src'); reflect(Script, 'type charset crossOrigin integrity referrerPolicy event htmlFor=for fetchPriority'); reflect(Script, 'defer noModule', 1); Object.defineProperty(Script.prototype, 'async', { get() { return this.hasAttribute('async'); }, set(v) { this.toggleAttribute('async', !!v); } }); Script.supports = t => t === 'classic' || t === 'module';
const sheetOf = e => e._sheet || hide(e, '_sheet', new CSSStyleSheet({ owner: e }))._sheet;
const Style = element('HTMLStyleElement', 'style', { get sheet() { return this.isConnected ? sheetOf(this) : null; } }); reflect(Style, 'media type');
const Link = element('HTMLLinkElement', 'link', { get relList() { return new DOMTokenList(this, 'rel'); }, get sheet() { return /stylesheet/i.test(this.rel) ? sheetOf(this) : null; } }); reflectUrl(Link, 'href'); reflect(Link, 'rel media type as crossOrigin integrity hreflang sizes referrerPolicy'); reflect(Link, 'disabled', 1);
const Template = element('HTMLTemplateElement', 'template', { get content() { return near(this._, 12); } });
const HTMLTemplateElement = Template;
const mediaBody = { play() { return Promise.reject(new DOMException('media is not supported', 'NotSupportedError')); }, pause() {}, load() {}, canPlayType() { return ''; }, get paused() { return true; }, get ended() { return false; }, get duration() { return NaN; }, get readyState() { return 0; }, get networkState() { return 3; }, get buffered() { return { length: 0 }; }, get error() { return null; }, currentTime: 0, volume: 1, playbackRate: 1, get textTracks() { return this.querySelectorAll('track').map(t => t.track); }, addTextTrack() { return trackOf(); } };
G.MediaError = class { static MEDIA_ERR_ABORTED = 1; static MEDIA_ERR_NETWORK = 2; static MEDIA_ERR_DECODE = 3; static MEDIA_ERR_SRC_NOT_SUPPORTED = 4; };
const trackOf = () => Object.assign(new EventTarget(), { cues: [], activeCues: [], mode: 'disabled', addCue: noop, removeCue: noop });
const Media = element('HTMLMediaElement', '', mediaBody); reflectUrl(Media, 'src'); reflect(Media, 'preload crossOrigin'); reflect(Media, 'autoplay loop controls muted defaultMuted=muted', 1);
const Video = element('HTMLVideoElement', 'video', { get videoWidth() { return 0; }, get videoHeight() { return 0; } }, Media); reflectUrl(Video, 'poster'); reflect(Video, 'playsInline', 1); reflectNumber(Video, 'width height'); element('HTMLAudioElement', 'audio', {}, Media); element('HTMLTrackElement', 'track', { get track() { return this._tr || hide(this, '_tr', trackOf())._tr; }, get readyState() { return 0; } }); G.Audio = function (s) { const e = document.createElement('audio'); if (s) e.src = s; return e; };
const soft = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === 'length' ? 0 : soft(), set: () => true, apply: () => soft() });
const context2d = c => { const own = { canvas: c, fillStyle: '#000', strokeStyle: '#000', font: '10px sans-serif', lineWidth: 1, globalAlpha: 1, measureText: t => ({ width: S(t).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2, fontBoundingBoxAscent: 9, fontBoundingBoxDescent: 3 }), getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.min(w * h * 4, 4e6)) }), createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.min(w * h * 4, 4e6)) }), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }), createPattern: () => null, isPointInPath: () => false, getLineDash: () => [], getContextAttributes: () => ({}), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) }; return new Proxy(own, { get: (t, k) => k in t ? t[k] : typeof k === 'string' ? noop : undefined }); };
const Canvas = element('HTMLCanvasElement', 'canvas', { getContext(k) { return k === '2d' ? this._c || hide(this, '_c', context2d(this))._c : null; }, toDataURL() { return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; }, toBlob(f) { setTimeout(() => f(new Blob([])), 0); } }); reflectNumber(Canvas, 'width', 300); reflectNumber(Canvas, 'height', 150);
const Label = element('HTMLLabelElement', 'label', { get control() { const f = this.getAttribute('for'); return f !== null ? document.getElementById(f) : this.querySelector('button,input:not([type=hidden]),meter,output,progress,select,textarea'); }, get form() { return this.closest('form'); } }); reflect(Label, 'htmlFor=for');
const Frame = element('HTMLIFrameElement', 'iframe', { get contentWindow() { return null; }, get contentDocument() { return null; } }); reflectUrl(Frame, 'src'); reflect(Frame, 'name srcdoc allow sandbox loading width height referrerPolicy'); reflect(Frame, 'allowFullscreen', 1);
const Dialog = element('HTMLDialogElement', 'dialog', { get open() { return this.hasAttribute('open'); }, set open(v) { this.toggleAttribute('open', v); }, show() { this.open = true; }, showModal() { this.open = true; }, close(v) { if (!this.open) return; this.open = false; if (v !== undefined) this.returnValue = v; setTimeout(() => fire(this, new Event('close')), 0); }, returnValue: '' });
const Details = element('HTMLDetailsElement', 'details'); reflect(Details, 'open', 1); reflect(Details, 'name');
const Table = element('HTMLTableElement', 'table', { get rows() { return live(() => this.querySelectorAll('tr')); }, get tBodies() { return live(() => this.querySelectorAll('tbody')); }, get tHead() { return this.querySelector('thead'); }, get tFoot() { return this.querySelector('tfoot'); }, get caption() { return this.querySelector('caption'); }, createTBody() { const b = document.createElement('tbody'); this.append(b); return b; }, createTHead() { let b = this.tHead; if (!b) { b = document.createElement('thead'); this.prepend(b); } return b; }, insertRow(i = -1) { const r = document.createElement('tr'), all = this.rows; (this.tBodies[0] || this).insertBefore(r, i < 0 ? null : all[i] || null); return r; }, deleteRow(i) { const r = this.rows; (i < 0 ? r[r.length - 1] : r[i]).remove(); } });
element('HTMLTableSectionElement', 'tbody thead tfoot', { get rows() { return live(() => this.querySelectorAll('tr')); }, insertRow(i = -1) { const r = document.createElement('tr'); this.insertBefore(r, i < 0 ? null : this.rows[i] || null); return r; } });
element('HTMLTableRowElement', 'tr', { get cells() { return live(() => [...this.children].filter(e => /^t[dh]$/.test(e.localName))); }, get rowIndex() { const t = this.closest('table'); return t ? [...t.rows].indexOf(this) : -1; }, insertCell(i = -1) { const c = document.createElement('td'); this.insertBefore(c, i < 0 ? null : this.cells[i] || null); return c; } });
const TCell = element('HTMLTableCellElement', 'td th', { get cellIndex() { const r = this.closest('tr'); return r ? [...r.cells].indexOf(this) : -1; } }); reflectNumber(TCell, 'colSpan rowSpan', 1);
const Meta = element('HTMLMetaElement', 'meta'); reflect(Meta, 'name content httpEquiv=http-equiv media'); const Base = element('HTMLBaseElement', 'base'); reflectUrl(Base, 'href');
const Slot = element('HTMLSlotElement', 'slot', { assignedNodes() { const r = this.getRootNode(); return r instanceof ShadowRoot ? [...r.host.childNodes].filter(n => (n.slot || '') === this.name) : []; }, assignedElements() { return this.assignedNodes().filter(n => n instanceof Element); } }); reflect(Slot, 'name');
const Progress = element('HTMLProgressElement', 'progress', { get value() { return +this.getAttribute('value') || 0; }, set value(v) { this.setAttribute('value', v); }, get max() { return +this.getAttribute('max') || 1; }, set max(v) { this.setAttribute('max', v); } });
const Fieldset = element('HTMLFieldSetElement', 'fieldset', { get elements() { return this.querySelectorAll('button,input,select,textarea'); } }); reflect(Fieldset, 'disabled', 1); reflect(Fieldset, 'name');
const Source = element('HTMLSourceElement', 'source'); reflectUrl(Source, 'src'); reflect(Source, 'srcset sizes media type');
for (const [n, t] of Object.entries({ HTMLDivElement: 'div', HTMLSpanElement: 'span', HTMLParagraphElement: 'p', HTMLHeadingElement: 'h1 h2 h3 h4 h5 h6', HTMLUListElement: 'ul', HTMLOListElement: 'ol', HTMLLIElement: 'li', HTMLBodyElement: 'body', HTMLHeadElement: 'head', HTMLHtmlElement: 'html', HTMLPreElement: 'pre', HTMLHRElement: 'hr', HTMLBRElement: 'br', HTMLPictureElement: 'picture', HTMLOutputElement: 'output', HTMLLegendElement: 'legend', HTMLOptGroupElement: 'optgroup', HTMLDataListElement: 'datalist', HTMLQuoteElement: 'blockquote q', HTMLTimeElement: 'time', HTMLTitleElement: 'title', HTMLObjectElement: 'object', HTMLEmbedElement: 'embed', HTMLMenuElement: 'menu', HTMLModElement: 'ins del', HTMLDListElement: 'dl', HTMLMapElement: 'map', HTMLDataElement: 'data', HTMLMeterElement: 'meter', HTMLUnknownElement: '' })) element(n, t);
Object.defineProperty(G.HTMLTitleElement.prototype, 'text', { get() { return this.textContent; }, set(v) { this.textContent = v; } });

// ---- custom elements ----
const registry = new Map(), waitingFor = new Map();
function upgrade(id, C) { const old = nodes.get(id); if (old && old instanceof C) return old; const was = old && Object.getPrototypeOf(old); making = id; let n = null; try { n = new C(); } catch (e) { report(e); } making = null; if (!n || n._ !== id) { n = old || Object.create(HTMLElement.prototype); if (old) Object.setPrototypeOf(old, was); else hide(n, '_', id); hide(n, '_bad', 1); } nodes.set(id, n); if (n._bad) return n; const seen = C.observedAttributes; if (seen && n.attributeChangedCallback) for (const a of n.getAttributeNames()) if (seen.includes(a)) guard(n.attributeChangedCallback, n, a, null, n.getAttribute(a), null); return n; }
G.customElements = { define(n, C) { if (registry.has(n)) throw new DOMException('already defined: ' + n, 'NotSupportedError'); registry.set(n, C); for (const e of list(H(55, 0, 0, 0, n))) inserted(e); const w = waitingFor.get(n); if (w) { w.r(C); waitingFor.delete(n); } }, get: n => registry.get(n), getName: C => { for (const [n, K] of registry) if (K === C) return n; return null; }, whenDefined(n) { if (registry.has(n)) return Promise.resolve(registry.get(n)); let w = waitingFor.get(n); if (!w) { w = {}; w.p = new Promise(r => w.r = r); waitingFor.set(n, w); } return w.p; }, upgrade(n) { inserted(n); } };
G.CustomElementRegistry = class {};

// ---- the document ----
class Document extends Node {
  get documentElement() { return near(this._, 5); }
  get head() { return this.querySelector('head'); }
  get body() { const h = this.documentElement; return h ? [...h.children].find(e => e.localName === 'body' || e.localName === 'frameset') || null : null; }
  set body(b) { const o = this.body; if (o) o.replaceWith(b); else this.documentElement.append(b); }
  get title() { const t = this.querySelector('title'); return t ? t.textContent.trim().replace(/\s+/g, ' ') : ''; }
  set title(v) { let t = this.querySelector('title'); if (!t) { t = this.createElement('title'); (this.head || this.documentElement).append(t); } t.textContent = v; }
  createElement(n) { n = S(n).toLowerCase(); if (!/^[a-z_][^\s\/>]*$/i.test(n)) throw new DOMException('not a tag name: ' + n, 'InvalidCharacterError'); const e = wrap(H(1, 1, 0, 0, n)), C = registry.size && registry.get(n); return C ? upgrade(e._, C) : e; }
  createElementNS(ns, n) { const id = H(1, 1, 0, 0, S(n)); if (ns === 'http://www.w3.org/2000/svg') { const e = Object.create(SVGElement.prototype); return fresh(e, id); } return wrap(id); }
  createTextNode(t) { return new Text(t); }
  createComment(t) { return new Comment(t); }
  createDocumentFragment() { return new DocumentFragment(); }
  createAttribute(n) { return new Attr(null, n, ''); }
  createEvent(t) { const C = { mouseevents: MouseEvent, mouseevent: MouseEvent, customevent: CustomEvent, uievent: UIEvent, keyboardevent: KeyboardEvent }[S(t).toLowerCase()] || Event; return new C(''); }
  createRange() { return new Range(); }
  createTreeWalker(r, w, f) { return new TreeWalker(r, w, f); }
  createNodeIterator(r, w, f) { const t = new TreeWalker(r, w, f); let first = 1; return { root: r, nextNode() { if (first) { first = 0; if (t._ok(r) === 1) return r; } return t.nextNode(); }, previousNode: () => t.previousNode(), detach: noop }; }
  importNode(n, d) { return enliven(n.cloneNode(d)); }
  adoptNode(n) { if (n.parentNode) n.parentNode.removeChild(n); return n; }
  getElementById(i) { return i === '' || i == null ? null : wrap(H(14, this._, 2, 0, S(i)) | 0); }
  getElementsByName(n) { return this.querySelectorAll(`[name="${CSS.escape(n)}"]`); }
  get readyState() { return ready; }
  get cookie() { return this === document ? H(30, 0) : ''; }
  set cookie(v) { H(30, 1, 0, 0, S(v)); }
  get URL() { return location.href; }
  get documentURI() { return location.href; }
  get baseURI() { return H(29, 0); }
  get domain() { return location.hostname; }
  set domain(v) {}
  get referrer() { return H(29, 1); }
  get location() { return location; }
  set location(v) { location.href = v; }
  get defaultView() { return this === document ? G : null; }
  get activeElement() { return wrap(H(26, 0)) || this.body; }
  hasFocus() { return true; }
  get forms() { return live(() => this.querySelectorAll('form')); }
  get images() { return live(() => this.querySelectorAll('img')); }
  get links() { return live(() => this.querySelectorAll('a[href]')); }
  get scripts() { return live(() => this.querySelectorAll('script')); }
  get embeds() { return []; }
  get styleSheets() { return live(() => this.querySelectorAll('style,link[rel~=stylesheet]').map(sheetOf)); }
  get adoptedStyleSheets() { return this._ad || []; }
  set adoptedStyleSheets(l) { adopt(this, l); }
  get currentScript() { return current; }
  get characterSet() { return 'UTF-8'; } get charset() { return 'UTF-8'; } get inputEncoding() { return 'UTF-8'; }
  get contentType() { return 'text/html'; } get compatMode() { return 'CSS1Compat'; }
  get hidden() { return false; } get visibilityState() { return 'visible'; }
  get dir() { return this.documentElement.dir; } set dir(v) { this.documentElement.dir = v; }
  get doctype() { return { name: 'html', nodeType: 10, publicId: '', systemId: '' }; }
  get scrollingElement() { return this.documentElement; }
  get fullscreenElement() { return null; } get pointerLockElement() { return null; } get pictureInPictureElement() { return null; }
  get lastModified() { return new Date().toString(); }
  get fonts() { return { ready: Promise.resolve(), status: 'loaded', load: () => Promise.resolve([]), check: () => true, add: noop, delete: noop, forEach: noop, addEventListener: noop, removeEventListener: noop, size: 0 }; }
  get timeline() { return { currentTime: performance.now() }; }
  get implementation() { return { createHTMLDocument: t => { const d = parse('<title></title>'); if (t) d.title = t; return d; }, hasFeature: () => true, createDocumentType: () => ({}) }; }
  elementFromPoint(x, y) { return wrap(H(36, Math.round(x), Math.round(y))); }
  elementsFromPoint(x, y) { const o = []; for (let e = this.elementFromPoint(x, y); e; e = e.parentElement) o.push(e); return o; }
  getSelection() { return selection; }
  execCommand() { return false; } queryCommandSupported() { return false; } queryCommandEnabled() { return false; }
  write(...a) { const h = a.join(''); if (current && current.isConnected) current.insertAdjacentHTML('beforebegin', h); else if (this.body) this.body.insertAdjacentHTML('beforeend', h); }
  writeln(...a) { this.write(...a, '\n'); }
  open() { return this; } close() {}
  getAnimations() { return []; }
  startViewTransition(f) { const p = Promise.resolve().then(typeof f === 'function' ? f : f && f.update); return { finished: p, ready: p, updateCallbackDone: p, skipTransition: noop }; }
}
def(Document.prototype, parentish); onevents(Document.prototype, EVENTS);
class HTMLDocument extends Document {}
Object.assign(G, { Document, HTMLDocument, XMLDocument: Document });
let ready = 'loading', current = null;
const document = nodes.get(1) || fresh(Object.create(HTMLDocument.prototype), 1);
G.document = document;
const parse = h => { const id = H(1, 9, 0, 0, S(h)), d = Object.create(HTMLDocument.prototype); return fresh(d, id); };
G.DOMParser = class { parseFromString(s, t) { return parse(s); } };
G.XMLSerializer = class { serializeToString(n) { return n.outerHTML || n.data || (n.documentElement ? n.documentElement.outerHTML : ''); } };
const setFocus = e => { const old = document.activeElement; if (e === old) return; if (old && old !== document.body) { H(26, 1, 0); fire(old, new FocusEvent('blur', { relatedTarget: e })); fire(old, new FocusEvent('focusout', { bubbles: true, relatedTarget: e })); } if (e && e.isConnected) { H(26, 1, e._); fire(e, new FocusEvent('focus', { relatedTarget: old })); fire(e, new FocusEvent('focusin', { bubbles: true, relatedTarget: old })); } };

class CSSRule {} class CSSStyleRule extends CSSRule {}
class CSSStyleSheet {
  constructor(o) { hide(this, 'own', o && o.owner || null); hide(this, 'extra', []); this.disabled = false; this.type = 'text/css'; this.media = { mediaText: '', length: 0 }; }
  get ownerNode() { return this.own; }
  get href() { return this.own && this.own.href || null; }
  get cssRules() { return this.extra.map(t => { const r = new CSSStyleRule(), i = t.indexOf('{'); r.cssText = t; r.selectorText = t.slice(0, i).trim(); r.type = 1; r.style = styleProxy(() => readStyle(t.slice(i + 1, t.lastIndexOf('}'))), noop); return r; }); }
  get rules() { return this.cssRules; }
  _put() { if (this.own) H(40, this.own._, 0, 0, this.extra.join('\n')); else { if (this.at) H(57, this.at, 0, 0, this.extra.join('\n')); } }
  insertRule(t, i = 0) { this.extra.splice(i, 0, S(t)); this._put(); return i; }
  deleteRule(i) { this.extra.splice(i, 1); this._put(); }
  addRule(s, t) { this.insertRule(s + '{' + t + '}', this.extra.length); }
  removeRule(i) { this.deleteRule(i); }
  replaceSync(t) { this.extra = [S(t)]; this._put(); }
  replace(t) { this.replaceSync(t); return Promise.resolve(this); }
}
const adopt = (r, l) => { hide(r, '_ad', [...l]); for (const x of l) { (x.users || hide(x, 'users', new Set()).users).add(r); if (!x.at) hide(x, 'at', H(57, 0, 0, 0, x.extra.join('\n'))); } H(58, r._, 0, 0, l.map(x => x.at).join()); };
Object.defineProperty(ShadowRoot.prototype, 'adoptedStyleSheets', { get() { return this._ad || []; }, set(l) { adopt(this, l); } });
Object.assign(G, { CSSRule, CSSStyleRule, CSSStyleSheet, StyleSheet: CSSStyleSheet });
G.CSS = { supports(a, b) { return H(39, 0, 0, 0, b === undefined ? S(a) : a + ':' + b) === 1; }, escape(s) { return S(s).replace(/[^\w\-\u0080-\uffff]/g, c => '\\' + c).replace(/^(-?)(\d)/, (_, a, d) => a + '\\3' + d + ' '); }, px: v => v + 'px' };
G.getComputedStyle = (e, pseudo) => { const get = k => H(21, e._, pseudo ? /before/.test(pseudo) ? 1 : 2 : 0, 0, k) ?? ''; return new Proxy(Object.create(CSSStyleDeclaration.prototype), { get(t, k) { if (k === 'getPropertyValue') return get; if (k === 'getPropertyPriority') return () => ''; if (typeof k !== 'string') return t[k]; if (k === 'length') return 0; if (k === 'cssText') return ''; if (k in Object.prototype) return t[k]; return get(dash(k)); } }); };

class Range { constructor() { this.startContainer = this.endContainer = document; this.startOffset = this.endOffset = 0; } get collapsed() { return this.startContainer === this.endContainer && this.startOffset === this.endOffset; } get commonAncestorContainer() { return this.startContainer; } setStart(n, o) { this.startContainer = n; this.startOffset = o; } setEnd(n, o) { this.endContainer = n; this.endOffset = o; } setStartBefore(n) { this.setStart(n.parentNode, [...n.parentNode.childNodes].indexOf(n)); } setStartAfter(n) { this.setStart(n.parentNode, [...n.parentNode.childNodes].indexOf(n) + 1); } setEndBefore(n) { this.setEnd(n.parentNode, [...n.parentNode.childNodes].indexOf(n)); } setEndAfter(n) { this.setEnd(n.parentNode, [...n.parentNode.childNodes].indexOf(n) + 1); } selectNode(n) { this.setStartBefore(n); this.setEndAfter(n); } selectNodeContents(n) { this.setStart(n, 0); this.setEnd(n, n.childNodes.length); } collapse(s) { if (s) { this.endContainer = this.startContainer; this.endOffset = this.startOffset; } else { this.startContainer = this.endContainer; this.startOffset = this.endOffset; } } cloneRange() { return Object.assign(new Range(), this); } detach() {} getBoundingClientRect() { const e = this.startContainer instanceof Element ? this.startContainer : this.startContainer.parentElement; return e ? e.getBoundingClientRect() : new DOMRect(); } getClientRects() { return [this.getBoundingClientRect()]; } createContextualFragment(h) { const t = document.createElement('template'); t.innerHTML = h; return t.content; } _in() { return this.startContainer === this.endContainer && this.startContainer instanceof Element ? [...this.startContainer.childNodes].slice(this.startOffset, this.endOffset) : []; } deleteContents() { if (this.startContainer === this.endContainer) for (const n of this._in()) n.remove(); else { let n = this.startContainer instanceof Element ? this.startContainer.childNodes[this.startOffset] : this.startContainer.nextSibling; const end = this.endContainer instanceof Element ? this.endContainer.childNodes[this.endOffset] : this.endContainer; while (n && n !== end) { const x = n.nextSibling; n.remove(); n = x; } } } extractContents() { const f = new DocumentFragment(); for (const n of this._in()) f.appendChild(n); return f; } cloneContents() { const f = new DocumentFragment(); for (const n of this._in()) f.appendChild(n.cloneNode(true)); return f; } insertNode(n) { const c = this.startContainer; if (c instanceof Element) c.insertBefore(n, c.childNodes[this.startOffset] || null); else c.parentNode.insertBefore(n, c); } toString() { return this.startContainer === this.endContainer && this.startContainer instanceof CharacterData ? this.startContainer.data.slice(this.startOffset, this.endOffset) : ''; } }
G.Range = G.StaticRange = Range;
const selection = { anchorNode: null, focusNode: null, anchorOffset: 0, focusOffset: 0, isCollapsed: true, rangeCount: 0, type: 'None', _r: null, getRangeAt() { return this._r || new Range(); }, addRange(r) { this._r = r; this.rangeCount = 1; }, removeAllRanges() { this._r = null; this.rangeCount = 0; }, empty() { this.removeAllRanges(); }, collapse: noop, extend: noop, selectAllChildren: noop, setBaseAndExtent: noop, containsNode: () => false, deleteFromDocument: noop, modify: noop, toString: () => '' };
G.getSelection = () => selection; G.Selection = class {};
G.NodeFilter = { FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3, SHOW_ALL: 0xFFFFFFFF, SHOW_ELEMENT: 1, SHOW_TEXT: 4, SHOW_COMMENT: 128, SHOW_DOCUMENT: 256, SHOW_DOCUMENT_FRAGMENT: 1024 };
class TreeWalker {
  constructor(r, w = 0xFFFFFFFF, f = null) { this.root = r; this.whatToShow = w; this.filter = f; this.currentNode = r; }
  _ok(n) { if (!(this.whatToShow >>> (n.nodeType - 1) & 1)) return 3; if (!this.filter) return 1; return typeof this.filter === 'function' ? this.filter(n) : this.filter.acceptNode(n); }
  nextNode() { let n = this.currentNode, r = 1; for (;;) { while (r !== 2 && n.firstChild) { n = n.firstChild; r = this._ok(n); if (r === 1) return this.currentNode = n; } let s = null; while (n && n !== this.root) { s = n.nextSibling; if (s) break; n = n.parentNode; } if (!s || !n || n === this.root) return null; n = s; r = this._ok(n); if (r === 1) return this.currentNode = n; } }
  previousNode() { let n = this.currentNode; while (n !== this.root) { let p = n.previousSibling; while (p) { n = p; while (this._ok(n) !== 2 && n.lastChild) n = n.lastChild; if (this._ok(n) === 1) return this.currentNode = n; p = n.previousSibling; } n = n.parentNode; if (!n || n === this.root) return null; if (this._ok(n) === 1) return this.currentNode = n; } return null; }
  parentNode() { let n = this.currentNode; while (n && n !== this.root) { n = n.parentNode; if (n && this._ok(n) === 1) return this.currentNode = n; } return null; }
  _step(a, b) { let n = this.currentNode[a]; while (n) { if (this._ok(n) === 1) return this.currentNode = n; n = n[b]; } return null; }
  firstChild() { return this._step('firstChild', 'nextSibling'); } lastChild() { return this._step('lastChild', 'previousSibling'); } nextSibling() { return this._step('nextSibling', 'nextSibling'); } previousSibling() { return this._step('previousSibling', 'previousSibling'); }
}
G.TreeWalker = TreeWalker;

// ---- observers ----
class MutationObserver {
  constructor(f) { this.f = f; this.on = []; this.q = []; }
  observe(n, o) { this.on = this.on.filter(x => x.n !== n); this.on.push({ n, o: { ...o, attributes: o.attributes ?? !!(o.attributeOldValue || o.attributeFilter), characterData: o.characterData ?? !!o.characterDataOldValue } }); observers.add(this); watching = observers.size; }
  disconnect() { this.on = []; this.q = []; observers.delete(this); watching = observers.size; }
  takeRecords() { const q = this.q; this.q = []; return q; }
  _see(type, target, more) { for (const { n, o } of this.on) { if (!o[type] || (n !== target && !(o.subtree && n.contains(target)))) continue; if (type === 'attributes' && o.attributeFilter && !o.attributeFilter.includes(more.attributeName)) continue; if (!this.q.length) queueMicrotask(() => { const q = this.takeRecords(); if (q.length) guard(this.f, this, q, this); }); this.q.push({ type, target, addedNodes: [], removedNodes: [], previousSibling: null, nextSibling: null, attributeName: null, attributeNamespace: null, oldValue: null, ...more }); return; } }
}
G.MutationObserver = G.WebKitMutationObserver = MutationObserver; G.MutationRecord = class {};
const lookers = new Set(), sizers = new Set();
G.IntersectionObserver = class IntersectionObserver {
  constructor(f, o) { this.f = f; o = o || {}; this.root = o.root || null; this.rootMargin = o.rootMargin || '0px'; this.thresholds = [].concat(o.threshold ?? 0); this.m = parseInt((this.rootMargin.match(/-?\d+px\s*$/) || ['0'])[0]) || 0; this.on = new Map(); lookers.add(this); }
  observe(e) { if (!this.on.has(e)) this.on.set(e, null); H(47); } unobserve(e) { this.on.delete(e); } disconnect() { this.on.clear(); } takeRecords() { return []; }
  _check() { const out = [], h = G.innerHeight, w = G.innerWidth; for (const [e, was] of this.on) { const r = e.getBoundingClientRect(), shown = !!H(20, e._), y0 = Math.max(r.top, -this.m), y1 = Math.min(r.bottom, h + this.m), hit = shown && y1 >= y0 && r.right >= 0 && r.left <= w, ratio = hit ? r.height ? Math.max(0, Math.min(1, (y1 - y0) / r.height)) : 1 : 0; const now = hit ? ratio >= 1 ? 2 : 1 : 0; if (was === now) continue; this.on.set(e, now); out.push({ target: e, isIntersecting: hit, intersectionRatio: ratio, boundingClientRect: r, intersectionRect: hit ? new DOMRect(r.x, y0, r.width, y1 - y0) : new DOMRect(), rootBounds: new DOMRect(0, 0, w, h), time: performance.now(), isVisible: hit }); } if (out.length) guard(this.f, this, out, this); }
};
G.IntersectionObserverEntry = class { get isIntersecting() { return false; } get intersectionRatio() { return 0; } };
G.ResizeObserver = class ResizeObserver {
  constructor(f) { this.f = f; this.on = new Map(); sizers.add(this); }
  observe(e) { if (!this.on.has(e)) this.on.set(e, ''); H(47); } unobserve(e) { this.on.delete(e); } disconnect() { this.on.clear(); }
  _check() { const out = []; for (const [e, was] of this.on) { const w = e.clientWidth, h = e.clientHeight, k = w + 'x' + h; if (k === was) continue; this.on.set(e, k); const b = [{ inlineSize: w, blockSize: h }]; out.push({ target: e, contentRect: new DOMRect(0, 0, w, h), contentBoxSize: b, borderBoxSize: b, devicePixelContentBoxSize: b }); } if (out.length) guard(this.f, this, out, this); }
};
G.PerformanceObserver = class { observe() {} disconnect() {} takeRecords() { return []; } static get supportedEntryTypes() { return []; } };
G.ReportingObserver = class { observe() {} disconnect() {} };

// ---- time ----
const performance = Object.assign(new EventTarget(), { now: () => H(33) / 1000, timeOrigin: Date.now(), mark: n => ({ name: n, startTime: 0, duration: 0 }), measure: n => ({ name: n, startTime: 0, duration: 0 }), clearMarks: noop, clearMeasures: noop, getEntries: () => [], getEntriesByName: () => [], getEntriesByType: () => [], setResourceTimingBufferSize: noop, timing: { navigationStart: Date.now(), domLoading: Date.now(), responseStart: Date.now(), loadEventEnd: Date.now(), domContentLoadedEventEnd: Date.now() }, navigation: { type: 0, redirectCount: 0, TYPE_NAVIGATE: 0, TYPE_RELOAD: 1, TYPE_BACK_FORWARD: 2, TYPE_RESERVED: 255 }, toJSON: () => ({}) });
G.performance = performance; G.Performance = class {};
let timers = [], lastTimer = 0, frames = [];
const code = f => typeof f === 'function' ? f : new Function(S(f));
const addTimer = (f, ms, a, every) => { const id = ++lastTimer; timers.push({ id, at: performance.now() + Math.max(+ms || 0, every ? 4 : 0), f: code(f), a, every: every ? Math.max(+ms || 0, 4) : 0 }); return id; };
G.setTimeout = (f, ms, ...a) => addTimer(f, ms, a, 0);
G.setInterval = (f, ms, ...a) => addTimer(f, ms, a, 1);
G.clearTimeout = G.clearInterval = id => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1)[0].gone = 1; };
G.setImmediate = (f, ...a) => addTimer(f, 0, a, 0); G.clearImmediate = G.clearTimeout;
G.requestAnimationFrame = f => { const id = ++lastTimer; frames.push({ id, f }); return id; };
G.cancelAnimationFrame = id => { frames = frames.filter(x => x.id !== id); };
G.requestIdleCallback = f => addTimer(() => f({ didTimeout: false, timeRemaining: () => 20 }), 1, [], 0); G.cancelIdleCallback = G.clearTimeout;
if (!G.queueMicrotask) G.queueMicrotask = f => { Promise.resolve().then(() => guard(f)); };
G.scheduler = { postTask: (f, o) => new Promise((r, j) => setTimeout(() => { try { r(f()); } catch (e) { j(e); } }, o && o.delay || 0)), yield: () => new Promise(r => setTimeout(r, 0)) };
const tick = () => {
  const start = performance.now();
  for (let n = 0; n < 1000; n++) {
    const now = performance.now(); let best = null;
    for (const t of timers) if (t.at <= start && (!best || t.at < best.at || (t.at === best.at && t.id < best.id))) best = t;
    if (!best || now - start > 200) break;
    if (best.every) best.at = Math.max(now, best.at) + best.every; else timers.splice(timers.indexOf(best), 1);
    guard(best.f, G, ...best.a);
    H(48);
  }
  let next = -1; const now = performance.now();
  for (const t of timers) { const d = Math.max(t.at - now, 0); if (next < 0 || d < next) next = d; }
  return next < 0 ? -1 : Math.ceil(next);
};

// ---- addresses ----
const part = (s, base) => H(31, 1, 0, 0, (base === undefined ? '' : S(base)) + '\0' + S(s));
class URL {
  constructor(s, base) { const p = part(s, base); if (p === null) throw new TypeError('Invalid URL: ' + s); this._set(p); }
  _set(p) { const [protocol, username, password, hostname, port, pathname, search, hash] = p.split('\0'); hide(this, 'p', { protocol, username, password, hostname, port, pathname, search, hash }); if (this.q) { this.q.l = readQuery(search); } else { const q = new URLSearchParams(search); q.u = this; hide(this, 'q', q); } }
  get searchParams() { return this.q; }
  get host() { return this.p.hostname + (this.p.port ? ':' + this.p.port : ''); }
  set host(v) { const [h, o = ''] = S(v).split(':'); this.p.hostname = h; this.p.port = o; }
  get origin() { return /^(https?|wss?|ftp):$/.test(this.p.protocol) ? this.p.protocol + '//' + this.host : 'null'; }
  get href() { const p = this.p, slashes = p.hostname || p.protocol === 'file:' ? '//' : ''; return p.protocol + slashes + (p.username ? p.username + (p.password ? ':' + p.password : '') + '@' : '') + this.host + p.pathname + p.search + p.hash; }
  set href(v) { const p = part(v); if (p === null) throw new TypeError('Invalid URL'); this._set(p); }
  toString() { return this.href; } toJSON() { return this.href; }
  static canParse(s, b) { return part(s, b) !== null; }
  static parse(s, b) { try { return new URL(s, b); } catch { return null; } }
  static createObjectURL(b) { const u = 'blob:capillary/' + ++lastTimer; blobs.set(u, b); return u; }
  static revokeObjectURL(u) { blobs.delete(u); }
}
const blobs = new Map();
for (const k of ['protocol', 'username', 'password', 'hostname', 'port', 'pathname']) Object.defineProperty(URL.prototype, k, { get() { return this.p[k]; }, set(v) { v = S(v); this.p[k] = k === 'protocol' && !v.endsWith(':') ? v + ':' : k === 'pathname' && !v.startsWith('/') ? '/' + v : v; }, enumerable: true });
Object.defineProperty(URL.prototype, 'search', { get() { return this.p.search; }, set(v) { v = S(v); this.p.search = !v || v === '?' ? '' : v[0] === '?' ? v : '?' + v; this.q.l = readQuery(this.p.search); } });
Object.defineProperty(URL.prototype, 'hash', { get() { return this.p.hash; }, set(v) { v = S(v); this.p.hash = !v || v === '#' ? '' : v[0] === '#' ? v : '#' + v; } });
const unq = s => { s = s.replace(/\+/g, ' '); try { return decodeURIComponent(s); } catch { return s; } }, enq = s => encodeURIComponent(s).replace(/%20/g, '+').replace(/[!'()~]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const readQuery = s => s.replace(/^\?/, '').split('&').filter(Boolean).map(x => { const i = x.indexOf('='); return i < 0 ? [unq(x), ''] : [unq(x.slice(0, i)), unq(x.slice(i + 1))]; });
class URLSearchParams {
  constructor(i) { let l = []; if (typeof i === 'string') l = readQuery(i); else if (i && i[Symbol.iterator]) l = [...i].map(([a, b]) => [S(a), S(b)]); else if (i) l = Object.entries(i).map(([a, b]) => [a, S(b)]); hide(this, 'l', l); hide(this, 'u', null); }
  _w() { if (this.u) { const s = this.toString(); this.u.p.search = s ? '?' + s : ''; } }
  get size() { return this.l.length; }
  get(k) { const x = this.l.find(x => x[0] === S(k)); return x ? x[1] : null; } getAll(k) { return this.l.filter(x => x[0] === S(k)).map(x => x[1]); } has(k) { return this.l.some(x => x[0] === S(k)); }
  set(k, v) { k = S(k); const i = this.l.findIndex(x => x[0] === k); if (i < 0) this.l.push([k, S(v)]); else { this.l[i][1] = S(v); this.l = this.l.filter((x, j) => j <= i || x[0] !== k); } this._w(); }
  append(k, v) { this.l.push([S(k), S(v)]); this._w(); } delete(k) { this.l = this.l.filter(x => x[0] !== S(k)); this._w(); } sort() { this.l.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); this._w(); }
  forEach(f, t) { for (const [k, v] of this.l) f.call(t, v, k, this); } keys() { return this.l.map(x => x[0])[Symbol.iterator](); } values() { return this.l.map(x => x[1])[Symbol.iterator](); } entries() { return this.l.map(x => [...x])[Symbol.iterator](); } [Symbol.iterator]() { return this.entries(); }
  toString() { return this.l.map(([k, v]) => enq(k) + '=' + enq(v)).join('&'); }
}
Object.assign(G, { URL, webkitURL: URL, URLSearchParams });
const location = {};
const here = () => new URL(H(29, 2));
for (const k of ['protocol', 'host', 'hostname', 'port', 'pathname', 'search', 'hash', 'origin']) Object.defineProperty(location, k, { get: () => here()[k], set: v => { const u = here(); u[k] = v; go(u.href); }, enumerable: true });
Object.defineProperty(location, 'href', { get: () => H(29, 2), set: v => go(v), enumerable: true });
def(location, { assign: v => go(v), replace: v => go(v, 1), reload: () => H(28, 2, 0, 0, location.href), toString: () => location.href, ancestorOrigins: { length: 0 } });
Object.defineProperty(G, 'location', { get: () => location, set: v => go(v), configurable: false, enumerable: true });
G.Location = class {};
const go = (v, replace) => { const to = H(31, 0, 0, 0, document.baseURI + '\0' + S(v)); if (to === null) throw new DOMException('not an address', 'SyntaxError'); const old = location.href; if (/^javascript:/i.test(to)) return; if (to.split('#')[0] === old.split('#')[0] && to.includes('#')) { H(38, replace ? 1 : 0, 0, 0, to); states.length = ++at; states[at] = null; H(25, 0, 0, 2, new URL(to).hash.slice(1)); setTimeout(() => { fire(G, new PopStateEvent('popstate', { state: null })); fire(G, new HashChangeEvent('hashchange', { oldURL: old, newURL: to })); }, 0); return; } H(28, replace ? 1 : 0, 0, 0, to); };
let states = [null], urls = [], at = 0;
G.history = { get length() { return states.length; }, get state() { return states[at]; }, scrollRestoration: 'auto', pushState(s, _, u) { urls[at] = location.href; if (u != null) { const to = H(31, 0, 0, 0, document.baseURI + '\0' + u); if (to === null || new URL(to).origin !== location.origin) throw new DOMException('not allowed', 'SecurityError'); H(38, 0, 0, 0, to); } states.length = ++at; states[at] = s === undefined ? null : structuredClone(s); urls[at] = location.href; }, replaceState(s, _, u) { if (u != null) { const to = H(31, 0, 0, 0, document.baseURI + '\0' + u); if (to === null || new URL(to).origin !== location.origin) throw new DOMException('not allowed', 'SecurityError'); H(38, 1, 0, 0, to); } states[at] = s === undefined ? null : structuredClone(s); urls[at] = location.href; }, go(n) { const k = at + (n || 0); if (!n) return location.reload(); if (k < 0 || k >= states.length) { if (n < 0) H(28, 3); return; } step(k); }, back() { this.go(-1); }, forward() { this.go(1); } };
const step = k => { urls[at] = location.href; const old = urls[at]; at = k; if (urls[k]) H(38, 1, 0, 0, urls[k]); setTimeout(() => { fire(G, new PopStateEvent('popstate', { state: states[at] })); if (urls[k] && urls[k].split('#')[0] === old.split('#')[0] && urls[k] !== old) fire(G, new HashChangeEvent('hashchange', { oldURL: old, newURL: urls[k] })); }, 0); };
G.History = class {};

// ---- the network ----
const enc = s => { s = S(s); const o = []; for (let i = 0; i < s.length; i++) { let c = s.charCodeAt(i); if (c >= 0xD800 && c < 0xDC00 && i + 1 < s.length) c = 0x10000 + ((c - 0xD800) << 10) + (s.charCodeAt(++i) - 0xDC00); if (c < 0x80) o.push(c); else if (c < 0x800) o.push(0xC0 | c >> 6, 0x80 | c & 63); else if (c < 0x10000) o.push(0xE0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63); else o.push(0xF0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63); } return new Uint8Array(o); };
const dec = b => { let s = '', part = []; const flush = () => { s += String.fromCharCode.apply(null, part); part = []; }; for (let i = 0; i < b.length;) { let c = b[i++]; if (c >= 0xF0) c = (c & 7) << 18 | (b[i++] & 63) << 12 | (b[i++] & 63) << 6 | b[i++] & 63; else if (c >= 0xE0) c = (c & 15) << 12 | (b[i++] & 63) << 6 | b[i++] & 63; else if (c >= 0xC0) c = (c & 31) << 6 | b[i++] & 63; if (c > 0xFFFF) { c -= 0x10000; part.push(0xD800 + (c >> 10), 0xDC00 + (c & 1023)); } else part.push(c); if (part.length > 4000) flush(); } flush(); return s; };
G.TextEncoder = class { get encoding() { return 'utf-8'; } encode(s = '') { return enc(s); } encodeInto(s, b) { const r = enc(s); b.set(r.subarray(0, b.length)); return { read: s.length, written: Math.min(r.length, b.length) }; } };
G.TextDecoder = class { constructor(e = 'utf-8') { this.encoding = e; } decode(b) { return b ? dec(new Uint8Array(b.buffer || b, b.byteOffset || 0, b.byteLength)).replace(/^\uFEFF/, '') : ''; } };
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
G.btoa = s => { s = S(s); let o = ''; for (let i = 0; i < s.length; i += 3) { const a = s.charCodeAt(i), b = s.charCodeAt(i + 1), c = s.charCodeAt(i + 2); if (a > 255 || b > 255 || c > 255) throw new DOMException('characters above 255', 'InvalidCharacterError'); o += B64[a >> 2] + B64[(a & 3) << 4 | b >> 4] + (i + 1 < s.length ? B64[(b & 15) << 2 | c >> 6] : '=') + (i + 2 < s.length ? B64[c & 63] : '='); } return o; };
G.atob = s => { s = S(s).replace(/[\s=]/g, ''); let o = '', v = 0, n = 0; for (const c of s) { const i = B64.indexOf(c); if (i < 0) throw new DOMException('not base64', 'InvalidCharacterError'); v = v << 6 | i; n += 6; if (n >= 8) { n -= 8; o += String.fromCharCode(v >> n & 255); } v &= 0xFFFF; } return o; };
class Blob { constructor(p = [], o) { const b = p.map(x => typeof x === 'string' ? enc(x) : x instanceof Blob ? x.b : x instanceof ArrayBuffer ? new Uint8Array(x) : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : enc(x)); const n = b.reduce((s, x) => s + x.length, 0), all = new Uint8Array(n); let i = 0; for (const x of b) { all.set(x, i); i += x.length; } hide(this, 'b', all); this.size = n; this.type = o && o.type || ''; } text() { return Promise.resolve(dec(this.b)); } arrayBuffer() { return Promise.resolve(this.b.slice().buffer); } slice(a, z, t) { return new Blob([this.b.slice(a, z)], { type: t }); } stream() { return streamOf(this.b); } }
class File extends Blob { constructor(p, n, o) { super(p, o); this.name = n; this.lastModified = Date.now(); } }
const streamOf = b => { let done = !b.length; const s = { locked: false, getReader: () => ({ read: () => done ? Promise.resolve({ done: true, value: undefined }) : (done = true, Promise.resolve({ done: false, value: b })), releaseLock: noop, cancel: () => Promise.resolve(), closed: Promise.resolve() }), cancel: () => Promise.resolve(), pipeThrough: () => s, pipeTo: () => Promise.resolve(), tee: () => [streamOf(b), streamOf(b)], async *[Symbol.asyncIterator]() { if (!done) { done = true; yield b; } } }; return s; };
G.ReadableStream = class { constructor(src) { const q = []; let end = false, wake = null; const c = { enqueue: v => { q.push(v); if (wake) wake(); }, close: () => { end = true; if (wake) wake(); }, error: noop, desiredSize: 1 }; if (src && src.start) src.start(c); this.getReader = () => ({ read: async () => { for (;;) { if (q.length) return { done: false, value: q.shift() }; if (end) return { done: true, value: undefined }; if (src && src.pull) { await src.pull(c); if (q.length || end) continue; } await new Promise(r => wake = r); } }, releaseLock: noop, cancel: async () => {} }); } }; G.WritableStream = class {}; G.TransformStream = class { constructor() { this.readable = new G.ReadableStream(); this.writable = new G.WritableStream(); } };
G.FileReader = class FileReader extends EventTarget { _r(b, f) { b.arrayBuffer().then(a => { this.result = f(new Uint8Array(a)); this.readyState = 2; const e = new ProgressEvent('load'); fire(this, e); fire(this, new ProgressEvent('loadend')); }); } readAsText(b) { this._r(b, dec); } readAsArrayBuffer(b) { this._r(b, a => a.buffer); } readAsDataURL(b) { this._r(b, a => 'data:' + (b.type || 'application/octet-stream') + ';base64,' + btoa(Array.from(a, c => String.fromCharCode(c)).join(''))); } abort() {} }; onevents(G.FileReader.prototype, 'load loadend error progress');
class FormData { constructor(f, by) { hide(this, 'l', []); if (f) for (const e of f.elements) { if (!e.name || e.disabled) continue; const t = e.type; if (/^(button|reset|file|image)$/.test(t) || (t === 'submit' && e !== by) || (/^(checkbox|radio)$/.test(t) && !e.checked)) continue; if (e instanceof Select) { for (const o of e.selectedOptions) this.l.push([e.name, o.value]); continue; } this.l.push([e.name, t === 'checkbox' || t === 'radio' ? e.getAttribute('value') ?? 'on' : S(e.value)]); } } append(k, v) { this.l.push([S(k), v instanceof Blob ? v : S(v)]); } set(k, v) { this.delete(k); this.append(k, v); } get(k) { const x = this.l.find(x => x[0] === k); return x ? x[1] : null; } getAll(k) { return this.l.filter(x => x[0] === k).map(x => x[1]); } has(k) { return this.l.some(x => x[0] === k); } delete(k) { this.l = this.l.filter(x => x[0] !== k); } forEach(f) { for (const [k, v] of this.l) f(v, k, this); } entries() { return this.l[Symbol.iterator](); } keys() { return this.l.map(x => x[0])[Symbol.iterator](); } values() { return this.l.map(x => x[1])[Symbol.iterator](); } [Symbol.iterator]() { return this.entries(); } }
class Headers { constructor(i) { hide(this, 'm', new Map()); if (i) for (const [k, v] of i instanceof Headers ? i.m : i[Symbol.iterator] ? i : Object.entries(i)) this.append(k, v); } append(k, v) { k = S(k).toLowerCase(); this.m.set(k, this.m.has(k) ? this.m.get(k) + ', ' + v : S(v).trim()); } set(k, v) { this.m.set(S(k).toLowerCase(), S(v)); } get(k) { return this.m.get(S(k).toLowerCase()) ?? null; } has(k) { return this.m.has(S(k).toLowerCase()); } delete(k) { this.m.delete(S(k).toLowerCase()); } forEach(f, t) { for (const [k, v] of this.m) f.call(t, v, k, this); } keys() { return this.m.keys(); } values() { return this.m.values(); } entries() { return this.m.entries(); } getSetCookie() { return []; } [Symbol.iterator]() { return this.m.entries(); } }
const bodyOf = (b, h) => { if (b == null) return ''; if (typeof b === 'string') { if (!h.has('content-type')) h.set('content-type', 'text/plain;charset=UTF-8'); return b; } if (b instanceof URLSearchParams) { if (!h.has('content-type')) h.set('content-type', 'application/x-www-form-urlencoded;charset=UTF-8'); return b.toString(); } if (b instanceof FormData) { const m = '----capillary' + Math.random().toString(36).slice(2); h.set('content-type', 'multipart/form-data; boundary=' + m); return b.l.map(([k, v]) => `--${m}\r\nContent-Disposition: form-data; name="${k}"${v instanceof Blob ? `; filename="${v.name || 'blob'}"\r\nContent-Type: ${v.type || 'application/octet-stream'}` : ''}\r\n\r\n${v instanceof Blob ? dec(v.b) : v}\r\n`).join('') + `--${m}--\r\n`; } if (b instanceof Blob) { if (b.type && !h.has('content-type')) h.set('content-type', b.type); return dec(b.b); } if (b instanceof ArrayBuffer) return dec(new Uint8Array(b)); if (ArrayBuffer.isView(b)) return dec(new Uint8Array(b.buffer, b.byteOffset, b.byteLength)); return S(b); };
const bodied = { get body() { const t = this._t; return t == null ? null : streamOf(enc(t)); }, _use() { if (this.bodyUsed) return Promise.reject(new TypeError('body was read already')); this.bodyUsed = true; return Promise.resolve(this._t || ''); }, text() { return this._use(); }, json() { return this._use().then(JSON.parse); }, arrayBuffer() { return this._use().then(t => enc(t).buffer); }, bytes() { return this._use().then(enc); }, blob() { return this._use().then(t => new Blob([t], { type: this.headers.get('content-type') || '' })); }, formData() { return this._use().then(t => { const f = new FormData(); for (const [k, v] of readQuery(t)) f.append(k, v); return f; }); } };
class Request { constructor(i, o = {}) { const r = i instanceof Request ? i : null; this.url = r ? r.url : H(31, 0, 0, 0, document.baseURI + '\0' + S(i)) ?? S(i); this.method = S(o.method || r && r.method || 'GET').toUpperCase(); this.headers = new Headers(o.headers || r && r.headers); this.credentials = o.credentials || r && r.credentials || 'same-origin'; this.mode = o.mode || 'cors'; this.cache = o.cache || 'default'; this.redirect = o.redirect || 'follow'; this.referrer = ''; this.signal = o.signal || r && r.signal || new AbortController().signal; this.bodyUsed = false; hide(this, '_t', o.body != null ? bodyOf(o.body, this.headers) : r ? r._t : null); } clone() { return new Request(this); } }
class Response { constructor(b, o = {}) { this.status = o.status ?? 200; this.statusText = o.statusText || ''; this.headers = new Headers(o.headers); this.ok = this.status >= 200 && this.status < 300; this.type = 'basic'; this.url = ''; this.redirected = false; this.bodyUsed = false; hide(this, '_t', b == null ? null : bodyOf(b, this.headers)); } clone() { const r = new Response(this._t, this); r.url = this.url; return r; } static json(v, o) { return new Response(JSON.stringify(v), { ...o, headers: { 'content-type': 'application/json' } }); } static error() { return new Response(null, { status: 0 }); } static redirect(u) { return new Response(null, { status: 302, headers: { location: u } }); } }
def(Request.prototype, bodied); def(Response.prototype, bodied);
class AbortSignal extends EventTarget { constructor() { super(); this.aborted = false; this.reason = undefined; } throwIfAborted() { if (this.aborted) throw this.reason; } static abort(r) { const c = new AbortController(); c.abort(r); return c.signal; } static timeout(ms) { const c = new AbortController(); setTimeout(() => c.abort(new DOMException('timed out', 'TimeoutError')), ms); return c.signal; } static any(l) { const c = new AbortController(); for (const s of l) { if (s.aborted) c.abort(s.reason); else s.addEventListener('abort', () => c.abort(s.reason)); } return c.signal; } } onevents(AbortSignal.prototype, 'abort');
class AbortController { constructor() { this.signal = new AbortSignal(); } abort(r) { const s = this.signal; if (s.aborted) return; s.aborted = true; s.reason = r === undefined ? new DOMException('The operation was aborted.', 'AbortError') : r; fire(s, new Event('abort')); } }
const asks = new Map();
const ask = (method, url, headers, body, done) => { const id = ++lastTimer; asks.set(id, done); H(27, id, 0, 0, method + '\0' + url + '\0' + [...headers].map(([k, v]) => k + ': ' + v).join('\n') + '\0' + (body || '')); return id; };
const answered = (id, status, s) => { const f = asks.get(id); if (!f) return; asks.delete(id); const a = s.indexOf('\0'), b = s.indexOf('\0', a + 1), h = new Headers(); for (const l of s.slice(a + 1, b).split('\n')) { const i = l.indexOf(':'); if (i > 0) h.append(l.slice(0, i), l.slice(i + 1).trim()); } f(status, s.slice(0, a), h, s.slice(b + 1)); };
G.fetch = (i, o) => new Promise((ok, bad) => {
  let r; try { r = new Request(i, o); } catch (e) { return bad(e); }
  if (r.signal.aborted) return bad(r.signal.reason);
  if (blobs.has(r.url)) { const b = blobs.get(r.url); return b.text().then(t => ok(new Response(t, { headers: { 'content-type': b.type } }))); }
  if (!/^(https?|data):/.test(r.url)) return bad(new TypeError('Failed to fetch'));
  const id = ask(r.method, r.url, r.headers, r._t, (status, url, headers, text) => { if (!status) return bad(new TypeError('Failed to fetch')); const a = new Response(text, { status, headers }); a.url = url; a.redirected = url !== r.url; ok(a); });
  r.signal.addEventListener('abort', () => { if (asks.delete(id)) bad(r.signal.reason); });
});
class XMLHttpRequest extends EventTarget {
  constructor() { super(); this.readyState = 0; this.status = 0; this.statusText = ''; this.responseText = ''; this.responseURL = ''; this.responseType = ''; this.timeout = 0; this.withCredentials = false; this.upload = new EventTarget(); hide(this, 'h', new Headers()); hide(this, 'r', null); }
  open(m, u, async = true) { this.m = S(m).toUpperCase(); this.u = H(31, 0, 0, 0, document.baseURI + '\0' + S(u)); this.h = new Headers(); this._s(1); }
  _s(n) { this.readyState = n; fire(this, new Event('readystatechange')); }
  setRequestHeader(k, v) { this.h.append(k, v); }
  overrideMimeType() {}
  send(b) { const body = b == null ? '' : bodyOf(b, this.h); fire(this, new ProgressEvent('loadstart')); this.id = ask(this.m, this.u, this.h, body, (status, url, h, t) => { this.status = status; this.r = h; this.responseURL = url; this.responseText = t; if (status) { this._s(2); this._s(3); } this._s(4); fire(this, new ProgressEvent(status ? 'load' : 'error', { loaded: t.length, total: t.length })); fire(this, new ProgressEvent('loadend')); }); }
  abort() { if (asks.delete(this.id)) { this.status = 0; fire(this, new ProgressEvent('abort')); fire(this, new ProgressEvent('loadend')); } this.readyState = 0; }
  get response() { const t = this.responseText; if (this.readyState !== 4) return this.responseType && this.responseType !== 'text' ? null : t; switch (this.responseType) { case 'json': try { return JSON.parse(t); } catch { return null; } case 'arraybuffer': return enc(t).buffer; case 'blob': return new Blob([t]); case 'document': return parse(t); default: return t; } }
  get responseXML() { return this.responseText ? parse(this.responseText) : null; }
  getResponseHeader(k) { return this.r ? this.r.get(k) : null; }
  getAllResponseHeaders() { return this.r ? [...this.r].map(([k, v]) => k + ': ' + v).join('\r\n') : ''; }
}
Object.assign(XMLHttpRequest, { UNSENT: 0, OPENED: 1, HEADERS_RECEIVED: 2, LOADING: 3, DONE: 4 }); onevents(XMLHttpRequest.prototype, 'readystatechange load loadstart loadend error abort timeout progress'); onevents(EventTarget.prototype, '');
Object.assign(G, { Blob, File, FormData, Headers, Request, Response, AbortSignal, AbortController, XMLHttpRequest });
const dead = name => ({ [name]: class extends EventTarget { constructor(u) { super(); this.url = S(u); this.readyState = 0; this.bufferedAmount = 0; setTimeout(() => { this.readyState = 3; fire(this, new Event('error')); fire(this, new CloseEvent('close')); }, 50); } send() {} close() {} postMessage() {} terminate() {} } })[name];
for (const n of ['WebSocket', 'EventSource', 'Worker', 'SharedWorker']) { G[n] = dead(n); onevents(G[n].prototype, 'open message error close'); }
Object.assign(G.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
class MessagePort extends EventTarget { postMessage(d) { const o = this.o; setTimeout(() => { if (o) fire(o, new MessageEvent('message', { data: d })); }, 0); } start() {} close() { this.o = null; } } onevents(MessagePort.prototype, 'message messageerror');
G.MessagePort = MessagePort; G.MessageChannel = class { constructor() { this.port1 = new MessagePort(); this.port2 = new MessagePort(); hide(this.port1, 'o', this.port2); hide(this.port2, 'o', this.port1); } };
G.BroadcastChannel = class extends EventTarget { constructor(n) { super(); this.name = n; } postMessage() {} close() {} }; onevents(G.BroadcastChannel.prototype, 'message');
G.postMessage = (d, o) => { setTimeout(() => fire(G, new MessageEvent('message', { data: d, origin: location.origin, source: G })), 0); };

// ---- odds and ends ----
class Storage { constructor(kind) { hide(this, 'kind', kind); const m = new Map(), l = (H(52, kind) || '').split('\0'); for (let i = 0; i + 1 < l.length; i += 2) m.set(l[i], l[i + 1]); hide(this, 'm', m); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; } getItem(k) { return this.m.get(S(k)) ?? null; } setItem(k, v) { this.m.set(S(k), S(v)); H(53, this.kind, 1, 0, S(k) + '\0' + S(v)); } removeItem(k) { if (this.m.delete(S(k))) H(53, this.kind, 0, 0, S(k)); } clear() { this.m.clear(); H(53, this.kind, 2); } }
const store = kind => new Proxy(new Storage(kind), { get: (t, k) => k in t ? typeof t[k] === 'function' ? t[k].bind(t) : t[k] : typeof k === 'string' ? t.getItem(k) ?? undefined : undefined, set: (t, k, v) => { t.setItem(k, v); return true; }, deleteProperty: (t, k) => { t.removeItem(k); return true; }, has: (t, k) => k in t || t.m.has(k), ownKeys: t => [...t.m.keys()], getOwnPropertyDescriptor: (t, k) => t.m.has(k) ? { value: t.m.get(k), enumerable: true, configurable: true, writable: true } : undefined });
Object.assign(G, { Storage, localStorage: store(0), sessionStorage: store(1) });
const clone = (v, seen = new Map()) => { if (typeof v === 'function' || typeof v === 'symbol') throw new DOMException('can not be cloned', 'DataCloneError'); if (v === null || typeof v !== 'object') return v; if (seen.has(v)) return seen.get(v); let o; if (v instanceof Date) return new Date(+v); if (v instanceof RegExp) return new RegExp(v.source, v.flags); if (v instanceof ArrayBuffer) return v.slice(0); if (ArrayBuffer.isView(v)) return new v.constructor(v); if (v instanceof Map) { o = new Map(); seen.set(v, o); for (const [k, x] of v) o.set(clone(k, seen), clone(x, seen)); return o; } if (v instanceof Set) { o = new Set(); seen.set(v, o); for (const x of v) o.add(clone(x, seen)); return o; } if (v instanceof Error) { o = new v.constructor(v.message); return o; } if (v instanceof Node) throw new DOMException('can not be cloned', 'DataCloneError'); o = Array.isArray(v) ? [] : {}; seen.set(v, o); for (const k of Object.keys(v)) o[k] = clone(v[k], seen); return o; };
G.structuredClone = v => clone(v);
const bytes = n => Uint8Array.from(H(34, n).split(','), Number);
const rotl = (x, n) => x << n | x >>> 32 - n;
const digest = (name, data) => {
  const big = /256/.test(name), src = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength), len = src.length, m = new Uint8Array((len + 72 >> 6) * 64), v = new DataView(m.buffer);
  m.set(src); m[len] = 128; v.setUint32(m.length - 8, Math.floor(len / 536870912)); v.setUint32(m.length - 4, len << 3);
  const K = [], h = []; if (big) for (let n = 2; K.length < 64; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { if (h.length < 8) h.push((Math.sqrt(n) % 1) * 4294967296 | 0); K.push((Math.cbrt(n) % 1) * 4294967296 | 0); } } else h.push(0x67452301, 0xEFCDAB89 | 0, 0x98BADCFE | 0, 0x10325476, 0xC3D2E1F0 | 0);
  const w = new Int32Array(80);
  for (let o = 0; o < m.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = v.getInt32(o + i * 4); const s = [...h];
    if (big) for (let i = 0; i < 64; i++) { if (i > 15) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + w[i - 7] + (rotl(a, 25) ^ rotl(a, 14) ^ a >>> 3) + (rotl(b, 15) ^ rotl(b, 13) ^ b >>> 10); } const [a, b, c, , e, f, g] = s, t = s[7] + (rotl(e, 26) ^ rotl(e, 21) ^ rotl(e, 7)) + (e & f ^ ~e & g) + K[i] + w[i] | 0; s.pop(); s.unshift(t + (rotl(a, 30) ^ rotl(a, 19) ^ rotl(a, 10)) + (a & b ^ a & c ^ b & c) | 0); s[4] = s[4] + t | 0; }
    else for (let i = 0; i < 80; i++) { if (i > 15) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1); const [a, b, c, d, e] = s, f = i < 20 ? (b & c | ~b & d) + 0x5A827999 : i < 40 ? (b ^ c ^ d) + 0x6ED9EBA1 : i < 60 ? (b & c | b & d | c & d) + 0x8F1BBCDC : (b ^ c ^ d) + 0xCA62C1D6; s.pop(); s.unshift(rotl(a, 5) + f + e + w[i] | 0); s[2] = rotl(b, 30); }
    for (let i = 0; i < h.length; i++) h[i] = h[i] + s[i] | 0;
  }
  const out = new DataView(new ArrayBuffer(h.length * 4)); h.forEach((x, i) => out.setInt32(i * 4, x)); return out.buffer;
};
G.crypto = { getRandomValues(a) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i += 1024) u.set(bytes(Math.min(1024, u.length - i)), i); return a; }, randomUUID() { const b = bytes(16); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20); }, subtle: { digest: (a, d) => { const n = S(a.name || a).toUpperCase(); return /^SHA-(1|256)$/.test(n) ? Promise.resolve(digest(n, d)) : Promise.reject(new DOMException('not supported: ' + n, 'NotSupportedError')); } } };
const media = q => { const m = new EventTarget(); Object.defineProperty(m, 'matches', { get: () => !!H(41, 1, 0, 0, S(q)) }); m.media = S(q); m.onchange = null; m.addListener = f => m.addEventListener('change', f); m.removeListener = f => m.removeEventListener('change', f); return m; };
G.matchMedia = media; G.MediaQueryList = class {};
const agent = H(29, 3);
G.navigator = { userAgent: agent, appVersion: agent.replace(/^Mozilla\//, ''), appName: 'Netscape', appCodeName: 'Mozilla', product: 'Gecko', productSub: '20030107', vendor: '', platform: 'Linux x86_64', language: 'en-US', languages: ['en-US', 'en'], onLine: true, cookieEnabled: true, doNotTrack: null, hardwareConcurrency: 4, deviceMemory: 4, maxTouchPoints: 0, webdriver: true, plugins: [], mimeTypes: [], pdfViewerEnabled: false, javaEnabled: () => false, sendBeacon(u, b) { fetch(u, { method: 'POST', body: b }).catch(noop); return true; }, vibrate: () => false, clipboard: { writeText: t => H(59, 0, 0, 0, S(t)) ? Promise.resolve() : Promise.reject(new DOMException('not allowed', 'NotAllowedError')), readText: () => Promise.reject(new DOMException('not allowed', 'NotAllowedError')), write: () => Promise.resolve() }, permissions: { query: () => Promise.resolve({ state: 'denied', addEventListener: noop }) }, mediaDevices: { enumerateDevices: () => Promise.resolve([]), getUserMedia: () => Promise.reject(new DOMException('not allowed', 'NotAllowedError')) }, geolocation: { getCurrentPosition: (_, e) => { if (e) setTimeout(() => e({ code: 1, message: 'denied' }), 0); }, watchPosition: () => 0, clearWatch: noop }, storage: { estimate: () => Promise.resolve({ quota: 1e6, usage: 0 }), persist: () => Promise.resolve(false), persisted: () => Promise.resolve(false) }, connection: { effectiveType: '4g', saveData: true, downlink: 10, rtt: 50, addEventListener: noop }, locks: { request: (n, o, f) => Promise.resolve((f || o)({ name: n })) }, getBattery: () => Promise.reject(new Error('no')), registerProtocolHandler: noop, share: () => Promise.reject(new Error('no')), canShare: () => false }; G.Navigator = class {}; G.clientInformation = G.navigator;
for (const [k, w] of [['innerWidth', 0], ['innerHeight', 1], ['scrollY', 2], ['pageYOffset', 2], ['outerWidth', 0], ['outerHeight', 1]]) Object.defineProperty(G, k, { get: () => H(35, 0, w), set: noop, configurable: true, enumerable: true });
Object.assign(G, { scrollX: 0, pageXOffset: 0, screenX: 0, screenY: 0, screenLeft: 0, screenTop: 0, name: '', closed: false, opener: null, length: 0, status: '', origin: undefined, isSecureContext: true, crossOriginIsolated: false, frameElement: null, external: {}, menubar: { visible: true }, toolbar: { visible: true }, visualViewport: Object.assign(new EventTarget(), { scale: 1, offsetLeft: 0, offsetTop: 0, get width() { return G.innerWidth; }, get height() { return G.innerHeight; } }), styleMedia: {} });
Object.defineProperty(G, 'origin', { get: () => location.origin, configurable: true });
Object.defineProperty(G, 'devicePixelRatio', { get: () => H(35, 0, 3) / 1000, set: noop, configurable: true, enumerable: true });
G.screen = { get width() { return G.innerWidth; }, get height() { return G.innerHeight; }, get availWidth() { return G.innerWidth; }, get availHeight() { return G.innerHeight; }, colorDepth: 24, pixelDepth: 24, orientation: { type: 'landscape-primary', angle: 0, addEventListener: noop } };
G.scrollTo = G.scroll = (x, y) => { H(25, 0, Math.round(typeof x === 'object' ? x.top ?? G.scrollY : y) || 0); }; G.scrollBy = (x, y) => G.scrollTo(0, G.scrollY + ((typeof x === 'object' ? x.top : y) || 0));
G.alert = m => { H(32, 3, 0, 0, S(m)); }; G.confirm = m => { H(32, 3, 0, 0, S(m)); return false; }; G.prompt = m => { H(32, 3, 0, 0, S(m)); return null; };
G.close = () => { H(28, 4); };
G.open = u => { if (u) H(28, 5, 0, 0, H(31, 0, 0, 0, document.baseURI + '\0' + S(u)) ?? ''); return null; }; G.stop = G.focus = G.blur = G.print = G.moveTo = G.resizeTo = noop;
G.reportError = e => { guard(() => { throw e; }); };
const show = a => a.map(x => { try { return typeof x === 'string' ? x : x instanceof Error ? x.name + ': ' + x.message + '\n' + (x.stack || '') : typeof x === 'object' && x ? x instanceof Node ? '<' + x.nodeName + '>' : JSON.stringify(x) : S(x); } catch { return '?'; } }).join(' ');
const con = {}; for (const k of ['log', 'info', 'debug', 'dir', 'table', 'trace', 'group', 'groupCollapsed', 'dirxml']) con[k] = (...a) => { H(32, 0, 0, 0, show(a)); }; con.warn = (...a) => { H(32, 0, 0, 0, show(a)); }; con.error = (...a) => { H(32, 1, 0, 0, show(a)); }; con.assert = (c, ...a) => { if (!c) con.error('Assertion failed:', ...a); }; for (const k of ['groupEnd', 'time', 'timeEnd', 'timeLog', 'count', 'countReset', 'clear', 'timeStamp', 'profile', 'profileEnd']) con[k] = noop; G.console = con;
Object.assign(G, { window: G, self: G, top: G, parent: G, frames: G });

onevents(G, EVENTS + ' popstate hashchange beforeunload unload pagehide pageshow message messageerror storage online offline unhandledrejection rejectionhandled languagechange beforeprint afterprint');
G.Window = function () {}; Object.defineProperty(G.Window, Symbol.hasInstance, { value: x => x === G });
// Elements can be named like variables, by their ids.
const named = k => typeof k === 'string' && k && H(56, 0, 0, 0, k);
Object.setPrototypeOf(G.Window.prototype, new Proxy(Object.create(EventTarget.prototype), { has: (t, k) => k in t || !!named(k), get: (t, k) => { if (k in t) return t[k]; const id = named(k); return id ? wrap(id) : undefined; }, set: (t, k, v, r) => Reflect.defineProperty(r, k, { value: v, writable: true, enumerable: true, configurable: true }) }));
Object.setPrototypeOf(G, G.Window.prototype);
G.SVGAnimatedString = class {}; G.TouchList = class {}; G.DataTransfer = class { constructor() { this.items = []; this.files = []; this.types = []; } getData() { return ''; } setData() {} }; G.DOMMatrix = G.WebKitCSSMatrix = class { constructor() { Object.assign(this, { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, m41: 0, m42: 0 }); } }; G.DOMPoint = class { constructor(x = 0, y = 0) { this.x = x; this.y = y; } }; G.Animation = class {}; G.KeyframeEffect = class {}; G.FontFace = class { constructor(f) { this.family = f; this.status = 'loaded'; this.loaded = Promise.resolve(this); } load() { return this.loaded; } }; G.Notification = class { static get permission() { return 'denied'; } static requestPermission() { return Promise.resolve('denied'); } }; G.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext(k) { return k === '2d' ? context2d(this) : null; } }; G.ImageData = class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } }; G.XPathResult = {}; G.HTMLOptionsCollection = NodeList; G.RadioNodeList = NodeList; G.NamedNodeMap = Array; G.DOMStringMap = Object; G.trustedTypes = undefined;

// Numbers and dates the American way: enough for pages that only want something readable.
if (!G.Intl) {
  const loc = l => S([].concat(l || 'en-US')[0]), MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], SIGN = { USD: '$', EUR: '€', GBP: '£', JPY: '¥', INR: '₹', CNY: 'CN¥', KRW: '₩' };
  class NumberFormat { constructor(l, o = {}) { this.o = o; this.l = loc(l); this.format = v => this._f(v); } _f(v) { const o = this.o; v = Number(v); if (!isFinite(v)) return isNaN(v) ? 'NaN' : v < 0 ? '-∞' : '∞'; let tail = ''; if (o.style === 'percent') { v *= 100; tail = '%'; } if (o.notation === 'compact') { for (const [n, s] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) if (Math.abs(v) >= n) { v /= n; tail = s + tail; v = Math.abs(v) < 100 ? Math.round(v * 10) / 10 : Math.round(v); break; } } const money = o.style === 'currency', min = o.minimumFractionDigits ?? (money ? o.currency === 'JPY' || o.maximumFractionDigits === 0 ? 0 : 2 : 0), max = Math.max(o.maximumFractionDigits ?? (money ? Math.max(min, o.currency === 'JPY' ? 0 : 2) : o.style === 'percent' ? 0 : 3), min); let [a, b = ''] = (o.maximumSignificantDigits ? S(+v.toPrecision(o.maximumSignificantDigits)) : Math.abs(v).toFixed(Math.min(max, 20))).replace('-', '').split('.'); while (b.length > min && b.endsWith('0')) b = b.slice(0, -1); a = a.padStart(o.minimumIntegerDigits || 1, '0'); if (o.useGrouping !== false) a = a.replace(/\B(?=(\d{3})+(?!\d))/g, ','); const r = a + (b ? '.' + b : '') + tail; const s = v < 0 ? '-' : o.signDisplay === 'always' || (o.signDisplay === 'exceptZero' && v) ? '+' : ''; return s + (money ? (SIGN[o.currency] || o.currency + ' ') : '') + r + (o.style === 'unit' ? ' ' + o.unit : ''); } formatToParts(v) { return [{ type: 'literal', value: this._f(v) }]; } formatRange(a, b) { return this._f(a) + ' – ' + this._f(b); } resolvedOptions() { return { locale: this.l, numberingSystem: 'latn', ...this.o }; } static supportedLocalesOf(l) { return [].concat(l || []); } }
  class DateTimeFormat { constructor(l, o = {}) { this.o = o; this.l = loc(l); this.format = d => this.formatToParts(d).map(p => p.value).join(''); } formatToParts(d) { d = d === undefined ? new Date() : new Date(d); if (isNaN(d)) throw new RangeError('Invalid time value'); let o = { ...this.o }; const utc = /^(UTC|GMT|Etc\/UTC)$/i.test(o.timeZone || ''), g = k => utc ? d['getUTC' + k]() : d['get' + k](), p2 = n => S(n).padStart(2, '0'); if (o.dateStyle) Object.assign(o, { full: { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }, long: { year: 'numeric', month: 'long', day: 'numeric' }, medium: { year: 'numeric', month: 'short', day: 'numeric' }, short: { year: '2-digit', month: 'numeric', day: 'numeric' } }[o.dateStyle]); if (o.timeStyle) Object.assign(o, { hour: 'numeric', minute: '2-digit' }, o.timeStyle === 'short' ? {} : { second: '2-digit' }); if (!o.weekday && !o.year && !o.month && !o.day && !o.hour && !o.minute && !o.second) Object.assign(o, { year: 'numeric', month: 'numeric', day: 'numeric' }); const out = [], lit = v => { if (out.length) out.push({ type: 'literal', value: v }); }, put = (type, value) => out.push({ type, value: S(value) }); const words = /^(long|short|narrow)$/.test(o.month || ''); if (o.weekday) put('weekday', o.weekday === 'long' ? DAY[g('Day')] : DAY[g('Day')].slice(0, 3)); const mon = () => put('month', words ? o.month === 'long' ? MON[g('Month')] : MON[g('Month')].slice(0, 3) : o.month === '2-digit' ? p2(g('Month') + 1) : g('Month') + 1), day = () => put('day', o.day === '2-digit' ? p2(g('Date')) : g('Date')), yr = () => put('year', o.year === '2-digit' ? p2(g('FullYear') % 100) : g('FullYear')); if (o.month) { lit(', '); mon(); } if (o.day) { lit(o.month ? words ? ' ' : '/' : ', '); day(); } if (o.year) { lit(o.month || o.day ? words ? o.day ? ', ' : ' ' : '/' : ', '); yr(); } if (o.hour || o.minute || o.second) { lit(', '); const h = g('Hours'), h12 = o.hour12 ?? o.hourCycle !== 'h23'; if (o.hour) put('hour', h12 ? h % 12 || 12 : p2(h)); if (o.minute) { if (o.hour) lit(':'); put('minute', p2(g('Minutes'))); } if (o.second) { lit(':'); put('second', p2(g('Seconds'))); } if (o.hour && h12) { lit(' '); put('dayPeriod', h < 12 ? 'AM' : 'PM'); } if (o.timeZoneName) { lit(' '); put('timeZoneName', utc ? 'UTC' : 'GMT'); } } return out; } formatRange(a, b) { return this.format(a) + ' – ' + this.format(b); } resolvedOptions() { return { locale: this.l, calendar: 'gregory', numberingSystem: 'latn', timeZone: this.o.timeZone || 'UTC' }; } static supportedLocalesOf(l) { return [].concat(l || []); } }
  class PluralRules { constructor(l, o = {}) { this.o = o; this.l = loc(l); } select(n) { if (this.o.type === 'ordinal') { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'one' : a === 2 && b !== 12 ? 'two' : a === 3 && b !== 13 ? 'few' : 'other'; } return n === 1 ? 'one' : 'other'; } resolvedOptions() { return { locale: this.l, pluralCategories: ['one', 'other'] }; } }
  class RelativeTimeFormat { constructor(l, o = {}) { this.o = o; this.l = loc(l); } format(v, u) { u = S(u).replace(/s$/, ''); if (this.o.numeric === 'auto' && u === 'day' && Math.abs(v) < 2) return v === 0 ? 'today' : v > 0 ? 'tomorrow' : 'yesterday'; const n = Math.abs(v), t = new NumberFormat().format(n) + ' ' + u + (n === 1 ? '' : 's'); return v < 0 || Object.is(v, -0) ? t + ' ago' : 'in ' + t; } formatToParts(v, u) { return [{ type: 'literal', value: this.format(v, u) }]; } resolvedOptions() { return { locale: this.l }; } }
  class Collator { constructor(l, o = {}) { this.o = o; const n = o.numeric, low = o.sensitivity === 'base' || o.sensitivity === 'accent'; this.compare = (a, b) => { a = S(a); b = S(b); if (n) { const x = parseFloat(a), y = parseFloat(b); if (!isNaN(x) && !isNaN(y) && x !== y) return x - y; } const p = a.toLowerCase(), q = b.toLowerCase(); return p < q ? -1 : p > q ? 1 : low ? 0 : a < b ? 1 : a > b ? -1 : 0; }; } resolvedOptions() { return { locale: 'en-US' }; } }
  class ListFormat { constructor(l, o = {}) { this.o = o; } format(l) { l = [...l]; const w = this.o.type === 'disjunction' ? 'or' : 'and'; return l.length < 2 ? l.join('') : l.length === 2 ? l.join(' ' + w + ' ') : l.slice(0, -1).join(', ') + ', ' + w + ' ' + l[l.length - 1]; } }
  class DisplayNames { constructor(l, o) { this.o = o; } of(c) { return c; } }
  class Segmenter { constructor(l, o = {}) { this.o = o; } segment(s) { const w = this.o.granularity === 'word', parts = w ? s.match(/[\p{L}\p{N}']+|[^\p{L}\p{N}']+/gu) || [] : [...s]; let i = 0; return parts.map(p => { const r = { segment: p, index: i, input: s, isWordLike: /[\p{L}\p{N}]/u.test(p) }; i += p.length; return r; }); } }
  class Locale { constructor(l) { this.b = S(l); [this.language, this.region] = this.b.split('-'); this.baseName = this.b; } toString() { return this.b; } maximize() { return this; } }
  // These two work without `new` as well.
  const bare = c => new Proxy(c, { apply: (t, _, a) => new t(...a) });
  G.Intl = { NumberFormat: bare(NumberFormat), DateTimeFormat: bare(DateTimeFormat), Collator: bare(Collator), PluralRules, RelativeTimeFormat, ListFormat, DisplayNames, Segmenter, Locale, getCanonicalLocales: l => [].concat(l || []), supportedValuesOf: () => [] };
  hide(Number.prototype, 'toLocaleString', function (l, o) { return new NumberFormat(l, o).format(this); });
  hide(Date.prototype, 'toLocaleDateString', function (l, o) { return new DateTimeFormat(l, o && (o.dateStyle || o.year || o.month || o.day || o.weekday) ? o : { ...o, year: 'numeric', month: 'numeric', day: 'numeric' }).format(this); });
  hide(Date.prototype, 'toLocaleTimeString', function (l, o) { return new DateTimeFormat(l, o && (o.timeStyle || o.hour || o.minute || o.second) ? o : { ...o, hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(this); });
  hide(Date.prototype, 'toLocaleString', function (l, o) { return new DateTimeFormat(l, o && Object.keys(o).some(k => k !== 'timeZone' && k !== 'hour12') ? o : { ...o, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' }).format(this); });
  hide(String.prototype, 'localeCompare', function (b, l, o) { return new Collator(l, o).compare(this, b); });
}

// ---- what the engine calls ----
const imports = new Map(), native = u => import(u);
hide(G, '__imp', (base, u) => new Promise((ok, bad) => { const to = H(31, 2, 0, 0, base + '\0' + S(u)); if (to === null) return bad(new TypeError('Failed to resolve module: ' + u)); const id = ++lastTimer; imports.set(id, () => native(to).then(ok, bad)); H(49, id, 0, 0, to); }));
const flags = b => ({ ctrlKey: !!(b & 1), shiftKey: !!(b & 2), altKey: !!(b & 4), metaKey: !!(b & 8) });
hide(G, '__cap', (what, a, b, s) => {
  switch (what) {
    case 1: return tick();
    case 2: { // a mouse event: "type,x,y,button,buttons,detail"
      const e = wrap(a) || document.body, [t, x, y, btn, btns, n] = s.split(','), o = { bubbles: !/enter$|leave$/.test(t), cancelable: true, composed: true, view: G, clientX: +x, clientY: +y, x: +x, y: +y, pageX: +x, pageY: +y + G.scrollY, screenX: +x, screenY: +y, button: +btn, buttons: +btns, detail: +n, ...flags(b) };
      const r = e.getBoundingClientRect ? e.getBoundingClientRect() : null; if (r) { o.offsetX = +x - r.x; o.offsetY = +y - r.y; }
      const ev = new (/^pointer/.test(t) || t === 'click' ? G.PointerEvent : t === 'wheel' ? G.WheelEvent : MouseEvent)(t, o); ev.isTrusted = true; return fire(e, ev) ? 0 : 1; }
    case 3: { const [t, key, codeName, num] = s.split('\0'), ev = new KeyboardEvent(t, { bubbles: true, cancelable: true, composed: true, key, code: codeName, keyCode: +num, which: +num, view: G, ...flags(b) }); ev.isTrusted = true; return fire(wrap(a) || document.body || document, ev) ? 0 : 1; }
    case 4: { // any other event: "type\0data"
      const [t, d] = s.split('\0'), e = a === 0 ? G : wrap(a), bub = b & 1, C = t === 'input' || t === 'beforeinput' ? G.InputEvent : /^focus|^blur/.test(t) ? G.FocusEvent : t === 'submit' ? G.SubmitEvent : Event;
      const ev = new C(t, { bubbles: !!bub, cancelable: !!(b & 2), composed: !!bub, data: d ?? null, inputType: d === undefined ? 'deleteContentBackward' : 'insertText', submitter: b >> 8 ? wrap(b >> 8) : null }); ev.isTrusted = true; return e && fire(e, ev) ? 0 : 1; }
    case 5: ready = a === 0 ? 'loading' : a === 1 ? 'interactive' : 'complete'; fire(document, new Event('readystatechange')); if (a === 1) { fire(document, new Event('DOMContentLoaded', { bubbles: true })); } if (a === 2) { fire(G, new Event('load')); fire(G, new PageTransitionEvent('pageshow')); } return 0;
    case 6: { const f = frames; frames = []; const now = performance.now(); for (const x of f) guard(x.f, G, now); for (const o of lookers) if (o.on.size) o._check(); for (const o of sizers) if (o.on.size) o._check(); let more = 0; for (const o of lookers) more |= o.on.size; for (const o of sizers) more |= o.on.size; return (frames.length ? 1 : 0) | (more ? 2 : 0); }
    case 7: current = wrap(a); return 0;
    case 8: answered(a, b, s); return 0;
    case 9: { const f = imports.get(a); imports.delete(a); if (f) f(); return 0; }
    case 10: setFocus(a ? wrap(a) : null); return 0;
    case 11: return frames.length ? 1 : 0;
    case 12: if (at > 0) { step(at - 1); return 1; } return 0;
    case 14: if (at < states.length - 1) { step(at + 1); return 1; } return 0;
    case 15: { const ev = new G.ClipboardEvent('paste', { bubbles: true, cancelable: true, composed: true }), d = new DataTransfer(); d.types = ['text/plain']; d.getData = k => /^text(\/plain)?$/i.test(k) ? s : ''; hide(ev, 'clipboardData', d); ev.isTrusted = true; return fire(wrap(a) || document.body, ev) ? 0 : 1; }
    case 13: { const v = (0, eval)(s); H(32, 4, 0, 0, typeof v === 'string' ? v : JSON.stringify(v) ?? S(v)); return 0; }
  }
  return 0;
});
Object.defineProperty(G, Symbol.toStringTag, { value: 'Window' });
for (const [n, C] of Object.entries({ HTMLDocument, Element, Node, Text, Event })) if (!Object.prototype.hasOwnProperty.call(C.prototype, Symbol.toStringTag)) Object.defineProperty(C.prototype, Symbol.toStringTag, { get() { return this instanceof HTMLElement ? this.constructor.name : n; }, configurable: true });
})();
