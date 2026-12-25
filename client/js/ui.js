// Small UI helpers shared by all pages.

// h('div', { class: 'x', onclick: fn }, 'text', childNode)
// Builds DOM with textContent only, so user-written text can never inject HTML.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

// Static, trusted SVG icons only (never put user text in here).
const ICONS = {
  heart: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  comment: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.7-.9L3 21l1.9-5.1A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5z"/></svg>',
  image: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-7.5 11-7.5S23 12 23 12s-4 7.5-11 7.5S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.9 17.9A10.9 10.9 0 0 1 12 19.5C5 19.5 1 12 1 12a19.8 19.8 0 0 1 5.1-5.9M9.9 4.6A10.4 10.4 0 0 1 12 4.5C19 4.5 23 12 23 12a19.9 19.9 0 0 1-3.2 4.2M14.1 14.1a3 3 0 1 1-4.2-4.2M1 1l22 22"/></svg>',
  search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
};

function icon(name) {
  const span = document.createElement('span');
  span.className = 'icon';
  span.innerHTML = ICONS[name] || '';
  return span;
}

// Wraps a password input with a show / hide button. Returns the wrapper element.
function passwordToggle(input) {
  const btn = h('button', { class: 'pw-toggle', type: 'button', 'aria-label': 'Show password', 'aria-pressed': 'false', title: 'Show password' });
  const paint = (show) => {
    btn.replaceChildren(icon(show ? 'eyeOff' : 'eye'));
    const label = show ? 'Hide password' : 'Show password';
    btn.setAttribute('aria-label', label);
    btn.title = label;
    btn.setAttribute('aria-pressed', String(show));
  };
  btn.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    paint(show);
    input.focus({ preventScroll: true });
  });
  paint(false);
  return h('div', { class: 'pw-wrap' }, input, btn);
}

// Avatar: the user's image, or a coloured circle with their initial.
// size: 'sm' | 'md' | 'lg'
function avatarEl(user, size = 'md') {
  const cls = 'avatar avatar-' + size;
  if (user && user.avatar) {
    return h('img', { class: cls, src: assetUrl(user.avatar), alt: '', loading: 'lazy' });
  }
  const seed = (user && (user.username || user.name)) || '?';
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  const el = h('span', { class: cls + ' avatar-fallback', 'aria-hidden': 'true' },
    ((user && user.name) || '?').trim().charAt(0).toUpperCase());
  el.style.background = `hsl(${hash} 62% 50%)`;
  return el;
}

function timeAgo(date) {
  const s = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return m + 'm';
  const hr = Math.round(m / 60);
  if (hr < 24) return hr + 'h';
  const d = Math.round(hr / 24);
  if (d < 7) return d + 'd';
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function toast(message, type = 'error') {
  let box = document.getElementById('toasts');
  if (!box) {
    box = h('div', { id: 'toasts', 'aria-live': 'polite' });
    document.body.append(box);
  }
  const t = h('div', { class: 'toast toast-' + type }, message);
  box.append(t);
  setTimeout(() => t.remove(), 4000);
}

/* ---------- Navbar (brand, user search, profile link, log out) ---------- */
function renderNavbar(user) {
  const nav = document.getElementById('navbar');
  if (!nav) return;

  const input = h('input', {
    type: 'search', class: 'search-input', placeholder: 'Search people…',
    autocomplete: 'off', maxlength: '30', 'aria-label': 'Search people',
  });
  const results = h('div', { class: 'search-results card', hidden: true });
  const box = h('div', { class: 'search' }, h('span', { class: 'search-icon' }, icon('search')), input, results);

  let seq = 0;
  let timer;
  const hideResults = () => { results.hidden = true; };

  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (!q) { seq++; return hideResults(); }
    timer = setTimeout(async () => {
      const mine = ++seq; // ignore slow, out-of-date responses
      try {
        const r = await api('/users/search?q=' + encodeURIComponent(q));
        if (mine !== seq) return;
        results.replaceChildren(...(r.users.length
          ? r.users.map((u) => h('a', { class: 'search-item', href: 'profile.html?u=' + encodeURIComponent(u.username) },
              avatarEl(u, 'sm'),
              h('span', { class: 'search-text' },
                h('strong', {}, u.name), h('span', { class: 'post-sub' }, '@' + u.username))))
          : [h('p', { class: 'muted search-empty' }, 'No people found')]));
        results.hidden = false;
      } catch { /* a failed search just shows nothing */ }
    }, 250);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; hideResults(); } });
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) hideResults(); });

  nav.replaceChildren(
    h('div', { class: 'nav-inner' },
      h('a', { class: 'brand', href: 'index.html' }, h('span', { class: 'brand-dot' }), 'SocialHub'),
      box,
      h('div', { class: 'nav-right' },
        h('a', { class: 'nav-user', href: 'profile.html?u=' + encodeURIComponent(user.username) },
          avatarEl(user, 'sm'),
          h('span', { class: 'nav-name' }, '@' + user.username)),
        h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: Auth.logout }, 'Log out'))
    )
  );
}
