// public/js/admin-settings.js : the "Alerts" settings panel in the admin console.
// Lets the admin change the match-alert threshold (default 80%) without touching code.
(() => {
  'use strict';
  const token = () => sessionStorage.getItem('fi-admin-token') || '';
  const $ = s => document.querySelector(s);

  async function api(path, opt) {
    const r = await fetch('/api' + path, Object.assign({}, opt, {
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() }
    }));
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Error(d.error || 'Request failed');
    return d;
  }

  function say(msg, bad) {
    const el = $('#settingsMessage');
    if (!el) return;
    el.textContent = msg;
    el.style.color = bad ? '#e5484d' : '#2ee6c5';
  }

  async function load() {
    if (!token() || !$('#matchThreshold')) return;
    try {
      const s = await api('/admin/settings');
      $('#matchThreshold').value = s.matchThreshold;
      const box = $('#alertsEnabled');
      if (box) box.checked = s.alertsEnabled !== false;
    } catch (e) { say(e.message, true); }
  }

  async function save() {
    const value = Number($('#matchThreshold').value);
    if (!Number.isFinite(value) || value < 1 || value > 100) { say('Enter a number from 1 to 100', true); return; }
    try {
      const box = $('#alertsEnabled');
      const s = await api('/admin/settings', { method: 'POST', body: JSON.stringify({ matchThreshold: Math.round(value), alertsEnabled: box ? box.checked : true }) });
      $('#matchThreshold').value = s.matchThreshold;
      say('Saved. Alerts fire at ' + s.matchThreshold + '% and above.');
    } catch (e) { say(e.message, true); }
  }

  function start() {
    const btn = $('#matchThresholdSave');
    if (btn) btn.addEventListener('click', save);
    const nav = document.querySelector('a[href="#alerts"]');
    if (nav) nav.addEventListener('click', load);
    load();
    // admin.js shows the dashboard after a successful sign-in; try again then
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#login button')) setTimeout(load, 1200); }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
