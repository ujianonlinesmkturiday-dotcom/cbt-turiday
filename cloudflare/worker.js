import { DurableObject } from "cloudflare:workers";

const ALLOWED_ORIGINS = new Set([
  "https://cbt-turiday.vercel.app",
  "https://ujian-online-smk-turiday.vercel.app"
]);

function corsHeaders(origin) {
  const headers = new Headers({
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400"
  });
  if (ALLOWED_ORIGINS.has(origin || "")) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function json(data, status = 200, origin = "") {
  const headers = corsHeaders(origin);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { status, headers });
}

async function gasRpc(env, sessionToken, functionName, args) {
  if (!env.GAS_WEBAPP_URL || !env.GAS_API_SECRET) {
    throw new Error("Cloudflare Worker belum dikonfigurasi dengan GAS_WEBAPP_URL dan GAS_API_SECRET.");
  }
  const payload = {
    action: "rpc",
    functionName,
    args: Array.isArray(args) ? args : [],
    sessionToken: String(sessionToken || ""),
    secret: env.GAS_API_SECRET
  };
  let upstream = await fetch(env.GAS_WEBAPP_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify(payload),
    redirect: "manual",
    signal: AbortSignal.timeout(20000)
  });
  if (upstream.status >= 300 && upstream.status < 400) {
    const location = upstream.headers.get("Location");
    if (!location) throw new Error("Apps Script mengalihkan respons tanpa alamat tujuan.");
    const target = new URL(location, env.GAS_WEBAPP_URL);
    if (!/(^|\\.)googleusercontent\\.com$/i.test(target.hostname)) {
      throw new Error("Alamat pengalihan Apps Script tidak tepercaya.");
    }
    upstream = await fetch(target.toString(), {
      method: "GET",
      headers: { "Accept": "application/json" },
      redirect: "follow",
      signal: AbortSignal.timeout(20000)
    });
  }
  const raw = await upstream.text();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("Apps Script tidak mengirim respons JSON (HTTP " + upstream.status + ").");
  }
  if (!upstream.ok || !data || data.ok !== true) {
    const err = new Error((data && data.message) || ("Apps Script HTTP " + upstream.status));
    err.code = data && data.code;
    throw err;
  }
  return data.result;
}

export class ExamRealtimeRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS ws_tickets (
          ticket TEXT PRIMARY KEY,
          nis TEXT NOT NULL,
          exam_token TEXT NOT NULL,
          session_token TEXT NOT NULL,
          initial_state TEXT NOT NULL,
          expires_at INTEGER NOT NULL
        )
      `);
    });
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/issue" && request.method === "POST") {
      const body = await request.json();
      const ticket = crypto.randomUUID();
      const expiresAt = Date.now() + 30000;
      this.ctx.storage.sql.exec(
        "INSERT INTO ws_tickets (ticket, nis, exam_token, session_token, initial_state, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
        ticket,
        String(body.nis),
        String(body.examToken),
        String(body.sessionToken),
        JSON.stringify(body.initialState || {}),
        expiresAt
      );
      return Response.json({ ok: true, ticket, expiresAt });
    }

    if (url.pathname === "/connect" && request.method === "GET") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("WebSocket upgrade required.", { status: 426 });
      }
      const ticket = url.searchParams.get("ticket") || "";
      const rows = this.ctx.storage.sql.exec(
        "SELECT nis, exam_token, session_token, initial_state, expires_at FROM ws_tickets WHERE ticket = ?",
        ticket
      ).toArray();
      if (!rows.length || Number(rows[0].expires_at) < Date.now()) {
        this.ctx.storage.sql.exec("DELETE FROM ws_tickets WHERE ticket = ?", ticket);
        return new Response("Ticket tidak valid atau sudah kedaluwarsa.", { status: 401 });
      }
      const row = rows[0];
      this.ctx.storage.sql.exec("DELETE FROM ws_tickets WHERE ticket = ?", ticket);

      const pair = new WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({
        nis: String(row.nis),
        examToken: String(row.exam_token),
        sessionToken: String(row.session_token)
      });
      server.send(JSON.stringify({
        type: "state",
        nis: String(row.nis),
        ...(JSON.parse(String(row.initial_state || "{}")))
      }));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (url.pathname === "/broadcast" && request.method === "POST") {
      const body = await request.json();
      const targetNis = String(body.nis || "");
      if (!targetNis) return Response.json({ ok: false, message: "NIS tidak valid." }, { status: 400 });
      let sent = 0;
      for (const socket of this.ctx.getWebSockets()) {
        try {
          const attachment = socket.deserializeAttachment() || {};
          if (attachment.nis !== targetNis) continue;
          socket.send(JSON.stringify({ type: "status-change", nis: targetNis, at: Date.now() }));
          sent++;
        } catch {}
      }
      return Response.json({ ok: true, sent });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message));
    } catch {
      return;
    }
    if (!payload || payload.type !== "heartbeat") return;

    const attachment = socket.deserializeAttachment() || {};
    if (!attachment.nis || !attachment.examToken || !attachment.sessionToken) {
      try { socket.close(1008, "Sesi tidak valid."); } catch {}
      return;
    }

    try {
      await gasRpc(
        this.env,
        attachment.sessionToken,
        "updateStudentActivity",
        [attachment.nis, attachment.examToken]
      );
      socket.send(JSON.stringify({ type: "heartbeat-ack", at: Date.now() }));
    } catch {
      socket.send(JSON.stringify({ type: "heartbeat-warning", message: "Aktivitas belum tersinkron. Periksa koneksi." }));
    }
  }

  async webSocketClose(socket) {
    try { socket.close(); } catch {}
  }

  async webSocketError(socket) {
    try { socket.close(1011, "Koneksi realtime terganggu."); } catch {}
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return json({
        ok: true,
        service: "cbt-turiday-exam-realtime",
        configured: Boolean(env.GAS_WEBAPP_URL && env.GAS_API_SECRET),
        realtime: "websocket-durable-object",
        productionCutover: false
      }, 200, origin);
    }

    if (url.pathname === "/ticket" && request.method === "POST") {
      if (!ALLOWED_ORIGINS.has(origin)) return json({ ok: false, message: "Origin tidak diizinkan." }, 403, origin);
      try {
        const body = await request.json();
        const nis = String(body.nis || "").trim();
        const examToken = String(body.examToken || "").trim();
        const sessionToken = String(body.sessionToken || "").trim();
        if (!nis || !examToken || !sessionToken || nis.length > 40 || examToken.length > 100 || sessionToken.length > 200) {
          return json({ ok: false, message: "Identitas sesi tidak lengkap." }, 400, origin);
        }

        const state = await gasRpc(env, sessionToken, "checkSiswaLocked", [nis, examToken]);
        if (!state || state.status !== "success" || typeof state.locked !== "boolean") {
          return json({ ok: false, code: "SESSION_NOT_VERIFIED", message: "Sesi belum dapat diverifikasi oleh Apps Script." }, 401, origin);
        }

        const room = env.EXAM_ROOM.getByName("cbt-turiday-live-room-v1");
        const ticketResponse = await room.fetch("https://exam-room.internal/issue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nis, examToken, sessionToken, initialState: state })
        });
        const ticketData = await ticketResponse.json();
        if (!ticketResponse.ok || !ticketData.ok) {
          return json({ ok: false, message: "Gagal membuat tiket koneksi realtime." }, 503, origin);
        }
        return json({ ok: true, ticket: ticketData.ticket, expiresAt: ticketData.expiresAt }, 200, origin);
      } catch (error) {
        return json({
          ok: false,
          code: error && error.code ? error.code : "REALTIME_TICKET_ERROR",
          message: error && error.message ? error.message : "Gagal menyiapkan koneksi realtime."
        }, 502, origin);
      }
    }

    if (url.pathname === "/ws" && request.method === "GET") {
      if (!ALLOWED_ORIGINS.has(origin)) return new Response("Origin tidak diizinkan.", { status: 403 });
      const ticket = url.searchParams.get("ticket") || "";
      if (!ticket || ticket.length > 80) return new Response("Ticket tidak valid.", { status: 400 });
      const room = env.EXAM_ROOM.getByName("cbt-turiday-live-room-v1");
      return room.fetch("https://exam-room.internal/connect?ticket=" + encodeURIComponent(ticket), {
        headers: { "Upgrade": "websocket" }
      });
    }

    if (url.pathname === "/admin/event" && request.method === "POST") {
      if (!ALLOWED_ORIGINS.has(origin)) return json({ ok: false, message: "Origin tidak diizinkan." }, 403, origin);
      try {
        const body = await request.json();
        const nis = String(body.nis || "").trim();
        const sessionToken = String(body.sessionToken || "").trim();
        if (!nis || !sessionToken || nis.length > 40 || sessionToken.length > 200) {
          return json({ ok: false, message: "Data peristiwa tidak lengkap." }, 400, origin);
        }

        // Hanya sesi admin/pengawas yang diberi akses fungsi ini oleh allowlist doPost Apps Script.
        await gasRpc(env, sessionToken, "authorizeExamRealtimeAdmin", []);
        const room = env.EXAM_ROOM.getByName("cbt-turiday-live-room-v1");
        const broadcast = await room.fetch("https://exam-room.internal/broadcast", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nis })
        });
        const result = await broadcast.json();
        return json({ ok: true, delivered: Number(result.sent || 0) }, 200, origin);
      } catch (error) {
        return json({
          ok: false,
          code: error && error.code ? error.code : "REALTIME_EVENT_ERROR",
          message: error && error.message ? error.message : "Gagal mengirim perubahan status."
        }, 403, origin);
      }
    }

    return json({ ok: false, message: "Endpoint tidak ditemukan." }, 404, origin);
  }
};
