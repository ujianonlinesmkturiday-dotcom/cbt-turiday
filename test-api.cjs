const assert = require('node:assert/strict');
const handler = require('./api/gas.js');

function response() {
  return {
    headers: {}, statusCode: 200, body: null,
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

async function call(body, method = 'POST') {
  const res = response();
  await handler({ method, body }, res);
  return res;
}

(async () => {
  const previous = {
    url: process.env.GAS_WEBAPP_URL,
    secret: process.env.GAS_API_SECRET,
    fetch: global.fetch
  };
  let checks = 0;
  const ok = (condition, message) => { assert.ok(condition, message); checks++; };

  try {
    delete process.env.GAS_WEBAPP_URL;
    delete process.env.GAS_API_SECRET;
    let res = await call({ action: 'rpc', functionName: 'getAkunData', args: [], sessionToken: 's' });
    ok(res.statusCode === 503 && res.body.code === 'BACKEND_NOT_CONFIGURED', 'fail closed when environment is missing');

    res = await call({}, 'GET');
    ok(res.statusCode === 405, 'reject non-POST requests');

    process.env.GAS_WEBAPP_URL = 'https://example.com/not-gas';
    process.env.GAS_API_SECRET = 'local-test-secret';
    res = await call({ action: 'rpc', functionName: 'getAkunData', args: [], sessionToken: 's' });
    ok(res.statusCode === 500 && res.body.code === 'BAD_BACKEND_URL', 'reject non-Apps-Script target URLs');

    process.env.GAS_WEBAPP_URL = 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec';
    res = await call({ action: 'side-load', functionName: 'getAkunData', args: [], sessionToken: 's' });
    ok(res.statusCode === 400 && res.body.code === 'BAD_ACTION', 'reject unknown actions');

    res = await call({ action: 'rpc', functionName: 'notAllowed', args: [], sessionToken: 's' });
    ok(res.statusCode === 400 && res.body.code === 'FUNCTION_NOT_ALLOWED', 'enforce API function allowlist');

    res = await call({ action: 'rpc', functionName: 'getAkunData', args: [] });
    ok(res.statusCode === 401 && res.body.code === 'AUTH_EXPIRED', 'require session for RPC');

    res = await call({ action: 'login', functionName: 'getAkunData', args: ['admin', 'pw', 'admin'] });
    ok(res.statusCode === 400 && res.body.code === 'BAD_LOGIN_REQUEST', 'allow login only through login handler');

    let sent = null;
    global.fetch = async (url, options) => {
      sent = { url, options, body: JSON.parse(options.body) };
      return {
        ok: true, status: 200,
        text: async () => JSON.stringify({ ok: true, result: { status: 'success' }, sessionToken: 'new-session' })
      };
    };
    res = await call({ action: 'login', functionName: 'cekLoginServer', args: ['user', 'password', 'siswa'] });
    ok(res.statusCode === 200 && res.body.sessionToken === 'new-session', 'forward valid login and preserve server session token');
    ok(sent.body.secret === 'local-test-secret' && sent.body.action === 'login', 'inject secret only in server-to-server request');
    ok(sent.body.args.length === 3 && sent.options.method === 'POST', 'forward login arguments by POST');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'getAkunData', args: ['admin'], sessionToken: 'existing-session' });
    ok(res.statusCode === 200 && sent.body.sessionToken === 'existing-session', 'forward authenticated RPC');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'bukaKunciSemuaSiswaAdmin', args: [], sessionToken: 'admin-session' });
    ok(res.statusCode === 200 && sent.body.functionName === 'bukaKunciSemuaSiswaAdmin' && sent.body.sessionToken === 'admin-session', 'allow and forward admin bulk unlock RPC');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'getKandidatSusulanAdmin', args: ['TOKEN-UTAMA'], sessionToken: 'admin-session' });
    ok(res.statusCode === 200 && sent.body.functionName === 'getKandidatSusulanAdmin', 'allow susulan candidate RPC');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'getUjianIndukRemedialGuru', args: [], sessionToken: 'guru-session' });
    ok(res.statusCode === 200 && sent.body.functionName === 'getUjianIndukRemedialGuru', 'allow Guru to load remedial exams');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'getKandidatRemedialGuru', args: ['TOKEN-UTAMA'], sessionToken: 'guru-session' });
    ok(res.statusCode === 200 && sent.body.args[0] === 'TOKEN-UTAMA', 'allow Guru to load remedial candidates');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'simpanPilihanRemedialGuru', args: ['TOKEN-UTAMA', ['1001']], sessionToken: 'guru-session' });
    ok(res.statusCode === 200 && sent.body.args[0] === 'TOKEN-UTAMA', 'allow Guru to save remedial selections');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'getJadwalUjianSiswa', args: ['1001'], sessionToken: 'student-session' });
    ok(res.statusCode === 200 && sent.body.functionName === 'getJadwalUjianSiswa', 'allow student schedule RPC');

    sent = null;
    res = await call({ action: 'rpc', functionName: 'terbitkanSesiLanjutanAdmin', args: ['SES-1'], sessionToken: 'admin-session' });
    ok(res.statusCode === 200 && sent.body.functionName === 'terbitkanSesiLanjutanAdmin', 'allow Admin to publish a session');

    sent = null;
    res = await call({ action: 'logout', functionName: 'logoutCbtSession', args: [], sessionToken: 'existing-session' });
    ok(res.statusCode === 200 && sent.body.action === 'logout' && sent.body.sessionToken === 'existing-session', 'forward logout to Apps Script');

    global.fetch = async () => ({ ok: true, status: 200, url: 'https://script.google.com/macros/s/DEPLOYMENT_ID/exec', headers: { get: name => name === 'content-type' ? 'text/html' : null }, text: async () => '<html>not json</html>' });
    res = await call({ action: 'rpc', functionName: 'getAkunData', args: [], sessionToken: 's' });
    ok(res.statusCode === 502 && res.body.code === 'BAD_GAS_RESPONSE', 'reject non-JSON upstream response');

    global.fetch = async () => { const e = new Error('timeout'); e.name = 'TimeoutError'; throw e; };
    res = await call({ action: 'rpc', functionName: 'getAkunData', args: [], sessionToken: 's' });
    ok(res.statusCode === 504 && res.body.code === 'GAS_TIMEOUT', 'convert upstream timeout to 504');

    console.log(`PASS: ${checks} API tests (configuration, method, URL validation, actions, allowlist, session, login, RPC, logout, upstream response, timeout).`);
  } finally {
    if (previous.url === undefined) delete process.env.GAS_WEBAPP_URL; else process.env.GAS_WEBAPP_URL = previous.url;
    if (previous.secret === undefined) delete process.env.GAS_API_SECRET; else process.env.GAS_API_SECRET = previous.secret;
    global.fetch = previous.fetch;
  }
})().catch(err => { console.error(err); process.exit(1); });
