/* Page-level UX guard; authorization is enforced again by Apps Script on every API call. */
(function () {
  const session = sessionStorage.getItem('cbt_api_session');
  const role = String(sessionStorage.getItem('cbt_role') || '').toLowerCase();
  const allowed = String(document.currentScript && document.currentScript.dataset.roles || '')
    .split(',').map(x => x.trim()).filter(Boolean);
  if (!session || !allowed.includes(role)) {
    sessionStorage.removeItem('cbt_api_session');
    location.replace('/login.html');
  }
})();
