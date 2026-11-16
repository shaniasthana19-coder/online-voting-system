// Shared helpers used by every page.
// API_BASE is empty because the Express server also serves the frontend.
const API_BASE = '';
const TOKEN_KEY = 'ovs_token';

const getToken = () => localStorage.getItem(TOKEN_KEY);
const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);

// fetch() wrapper: adds the JWT, parses JSON, throws an Error with the API message.
async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(API_BASE + '/api' + path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && getToken()) { localStorage.removeItem(TOKEN_KEY); }
  if (!res.ok) { const e = new Error(data.message || 'Request failed.'); e.status = res.status; e.errors = data.errors; throw e; }
  return data;
}

// Escape text before putting it into innerHTML.
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const $ = (sel) => document.querySelector(sel);
const qs = (name) => new URLSearchParams(location.search).get(name);
const badge = (s) => `<span class="badge ${esc(s)}">${esc(s)}</span>`;
const avatar = (photo, name) => photo
  ? `<img class="avatar" src="${esc(photo)}" alt="${esc(name)}">`
  : `<div class="avatar" aria-hidden="true">${esc(String(name).split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase())}</div>`;
const showAlert = (el, msg, type = 'error') => { el.innerHTML = msg ? `<div class="alert ${type}" role="alert">${esc(msg)}</div>` : ''; };

function logout() { localStorage.removeItem(TOKEN_KEY); location.href = '/login.html'; }

// Restores the session from /api/auth/me. role: 'voter' | 'admin' | undefined (public page).
async function requireUser(role) {
  if (!getToken()) { location.href = '/login.html'; throw new Error('redirect'); }
  try {
    const { data } = await api('/auth/me');
    if (role && data.role !== role) { location.href = data.role === 'admin' ? '/admin/dashboard.html' : '/voter/dashboard.html'; throw new Error('redirect'); }
    return data;
  } catch (e) {
    if (e.message !== 'redirect') location.href = '/login.html';
    throw e;
  }
}

const NAV = {
  public: [['/index.html', 'Home'], ['/register.html', 'Register'], ['/login.html', 'Login']],
  voter: [['/voter/dashboard.html', 'Dashboard'], ['/voter/elections.html', 'Elections']],
  admin: [['/admin/dashboard.html', 'Dashboard'], ['/admin/voters.html', 'Voters'], ['/admin/elections.html', 'Elections'], ['/admin/declare.html', 'Declare results']],
};

// Renders the header + footer around <main>.
function renderLayout(area) {
  if (area === 'admin') document.body.classList.add('admin');
  const links = NAV[area].map(([href, label]) =>
    `<a href="${href}" class="${location.pathname === href || (href === '/index.html' && location.pathname === '/') ? 'active' : ''}">${label}</a>`).join('');
  const header = document.createElement('header');
  header.className = 'header';
  header.innerHTML = `<div class="inner">
    <a class="brand" href="/index.html"><span class="logo" aria-hidden="true">✓</span>Online Voting System${area === 'admin' ? ' · Admin' : ''}</a>
    <button class="btn ghost menu-btn" aria-label="Toggle menu" aria-expanded="false">☰</button>
    <nav class="nav" aria-label="Main">${links}${area !== 'public' ? '<button type="button" id="logoutBtn">Logout</button>' : ''}</nav></div>`;
  document.body.prepend(header);
  const footer = document.createElement('footer');
  footer.className = 'footer';
  footer.textContent = 'Class Representative Election · College project';
  document.body.append(footer);
  const btn = header.querySelector('.menu-btn');
  btn.onclick = () => { const n = header.querySelector('.nav'); n.classList.toggle('open'); btn.setAttribute('aria-expanded', n.classList.contains('open')); };
  header.querySelector('#logoutBtn')?.addEventListener('click', logout);
}

// Runs an async action while disabling the button (prevents double submits).
async function withBusy(button, label, fn) {
  const old = button.textContent; button.disabled = true; button.textContent = label;
  try { return await fn(); } finally { button.disabled = false; button.textContent = old; }
}

// Shows express-validator field errors under inputs that have a matching data-field.
function showFieldErrors(form, errors = []) {
  form.querySelectorAll('.error-text').forEach((e) => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  for (const { field, message } of errors) {
    const input = form.querySelector(`[name="${field}"]`);
    if (!input) continue;
    input.setAttribute('aria-invalid', 'true');
    input.insertAdjacentHTML('afterend', `<div class="error-text">${esc(message)}</div>`);
  }
}
