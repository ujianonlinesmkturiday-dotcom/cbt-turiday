/* Compatibility bridge for legacy Google Apps Script UI calls. */
(function () {
  'use strict';
  const API = '/api/gas';
  const SESSION_KEY = 'cbt_api_session';
  const REALTIME_API = 'https://cbt-turiday-exam-realtime.ujianonline-smkturiday.workers.dev';
  const REALTIME_EVENT_FUNCTIONS = new Set(['lockSiswa', 'bukaKunciServer', 'kickSesiUjian']);

  function publishExamStatusEvent(functionName, args, sessionToken) {
    if (!REALTIME_EVENT_FUNCTIONS.has(functionName) || !sessionToken || !Array.isArray(args)) return;
    const role = String(sessionStorage.getItem('cbt_role') || '').toLowerCase();
    if (!['admin', 'pengawas'].includes(role)) return;
    const nis = String(args[0] || '').trim();
    if (!nis) return;
    fetch(REALTIME_API + '/admin/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nis, sessionToken })
    }).catch(() => {}); // Jalur realtime bersifat tambahan; RPC Apps Script tetap menjadi hasil utama.
  }
  const originalRemove = Storage.prototype.removeItem;
  const originalClear = Storage.prototype.clear;
  let revoking = false;
  function revokeSession() {
    const token = sessionStorage.getItem(SESSION_KEY);
    if (!token || revoking) return;
    revoking = true;
    try {
      fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout', functionName: 'logoutCbtSession', sessionToken: token }),
        keepalive: true
      }).catch(() => {});
    } catch (_) {}
    originalRemove.call(sessionStorage, SESSION_KEY);
    revoking = false;
  }
  Storage.prototype.removeItem = function (key) {
    if (this === sessionStorage && ['cbt_api_session', 'cbt_role', 'cbt_username', 'cbt_nis'].includes(String(key))) revokeSession();
    return originalRemove.call(this, key);
  };
  Storage.prototype.clear = function () {
    if (this === sessionStorage) revokeSession();
    return originalClear.call(this);
  };
  function fail(err, handler) {
    const error = err instanceof Error ? err : new Error((err && err.message) || 'Permintaan gagal.');
    if (typeof handler === 'function') handler({ message: error.message, stack: error.stack || '' });
    else console.error('[CBT API]', error);
  }
  function createRunner(success, failure, userObject) {
    return new Proxy({}, {
      get(_target, property) {
        if (property === 'withSuccessHandler') return function (fn) { return createRunner(fn, failure, userObject); };
        if (property === 'withFailureHandler') return function (fn) { return createRunner(success, fn, userObject); };
        if (property === 'withUserObject') return function (obj) { return createRunner(success, failure, obj); };
        if (property === 'then') return undefined;
        if (typeof property !== 'string') return undefined;
        return function (...args) { invoke(property, args, success, failure, userObject); };
      }
    });
  }
  async function invoke(functionName, args, success, failure, userObject) {
    const isLogin = functionName === 'cekLoginServer';
    const sessionToken = sessionStorage.getItem(SESSION_KEY) || '';
    try {
      const response = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ action: isLogin ? 'login' : 'rpc', functionName, args, sessionToken })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) {
        if (data.code === 'AUTH_EXPIRED') {
          revokeSession();
          if (!isLogin && !location.pathname.endsWith('/login.html')) location.replace('/login.html?expired=1');
        }
        throw new Error(data.message || ('HTTP ' + response.status));
      }
      if (!isLogin && data.result && data.result.status === 'success') {
        publishExamStatusEvent(functionName, args, sessionToken);
      }
      if (isLogin && data.sessionToken) sessionStorage.setItem(SESSION_KEY, data.sessionToken);
      if (typeof success === 'function') success(data.result, userObject);
    } catch (err) { fail(err, failure); }
  }
  window.cbtLogout = revokeSession;
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  window.google.script.run = createRunner(null, null, null);
  window.google.script.url = window.google.script.url || {};
  window.google.script.url.getLocation = function (callback) {
    if (typeof callback !== 'function') return;
    const parameter = {};
    new URLSearchParams(location.search).forEach((value, key) => { parameter[key] = value; });
    callback({ parameter, hash: location.hash, queryString: location.search.replace(/^\?/, '') });
  };
})();
