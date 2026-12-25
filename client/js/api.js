// Shared API helper + auth storage. Loaded on every page.
const API_URL = (window.API_BASE || '') + '/api';

const Auth = {
  get token() {
    try { return localStorage.getItem('sh_token'); } catch { return null; }
  },
  get user() {
    try { return JSON.parse(localStorage.getItem('sh_user') || 'null'); } catch { return null; }
  },
  save(token, user) {
    try {
      localStorage.setItem('sh_token', token);
      localStorage.setItem('sh_user', JSON.stringify(user));
    } catch { /* storage blocked */ }
  },
  setUser(user) {
    try { localStorage.setItem('sh_user', JSON.stringify(user)); } catch { /* ignore */ }
  },
  clear() {
    try {
      localStorage.removeItem('sh_token');
      localStorage.removeItem('sh_user');
    } catch { /* ignore */ }
  },
  logout() {
    Auth.clear();
    location.href = 'login.html';
  },
};

// api('/posts/feed')                         -> GET
// api('/posts', { method: 'POST', body })    -> JSON body
// api('/images', { method: 'POST', form })   -> FormData body
async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (Auth.token) headers.Authorization = 'Bearer ' + Auth.token;

  let payload;
  if (form) {
    payload = form; // the browser sets the multipart boundary itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(API_URL + path, { method, headers, body: payload });
  } catch {
    throw new Error('Cannot reach the server. Check your connection.');
  }

  let data = null;
  try { data = await res.json(); } catch { /* empty or non-JSON response */ }

  if (!res.ok) {
    // An expired or invalid token on a normal page sends the user back to login.
    // (Login/register calls also return 401 for wrong passwords, so skip them.)
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      Auth.clear();
      location.href = 'login.html';
    }
    throw new Error((data && data.message) || `Request failed (${res.status})`);
  }
  return data;
}

// Image URLs from the API look like /api/images/<id>. Prefix with API_BASE if the frontend is hosted separately.
function assetUrl(u) {
  return u && u.startsWith('/') ? (window.API_BASE || '') + u : u;
}
