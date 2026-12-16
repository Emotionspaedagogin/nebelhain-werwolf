// Kleine Helfer: DOM ohne innerHTML (Namen werden nie als HTML interpretiert).
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

function mount(root, ...kids) {
  root.replaceChildren(...kids.flat(Infinity).filter(Boolean));
}

function brand(sub) {
  return h('div', { class: 'brand' },
    h('div', { class: 'moon' }),
    h('div', null, h('div', { class: 'title' }, 'Die Nacht von Nebelhain'), h('div', { class: 'sub' }, sub || 'Werwolf für die Klasse')));
}

function announcementCard(a, extraClass) {
  if (!a) return null;
  return h('div', { class: 'card ' + (extraClass || '') },
    h('div', { class: 'ann-title' }, a.title),
    h('div', { class: 'ann-lines' }, (a.lines || []).map((l) => h('p', null, l))));
}

function nebelCard(c) {
  if (!c) return null;
  return h('div', { class: 'card nebel' },
    h('h3', null, 'Nebelkarte des Tages'),
    h('div', { class: 'ntitle' }, c.title),
    h('p', null, c.text));
}

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* egal */ } },
};
