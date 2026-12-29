import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, stripe-signature",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const DAY_MS = 86_400_000;
const GRACE_MS = 3 * DAY_MS;
const DEFAULT_PERIOD_MS = 30 * DAY_MS;
const STRIPE_TOLERANCE_SEC = 300;
const SECRET_CACHE_TTL_MS = 5 * 60_000;

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const secretCache = new Map<string, { value: string; expiresAt: number }>();

async function getSecret(key: string): Promise<string | null> {
  const cached = secretCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }
  const { data, error } = await supabase.rpc("sempilha_get_secret", { p_key: key });
  if (error || typeof data !== "string" || !data.trim()) {
    return null;
  }
  const val = data.trim();
  secretCache.set(key, { value: val, expiresAt: Date.now() + SECRET_CACHE_TTL_MS });
  return val;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64(b64: string): Uint8Array {
  const normalized = b64.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyStripeSignature(rawBody: string, header: string | null, secret: string): Promise<boolean> {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim());
  let timestamp = "";
  const v1Sigs: string[] = [];
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const k = part.slice(0, eq);
    const v = part.slice(eq + 1);
    if (k === "t") timestamp = v;
    if (k === "v1" && v) v1Sigs.push(v.toLowerCase());
  }
  const tsNum = Number(timestamp);
  if (!timestamp || !Number.isFinite(tsNum) || v1Sigs.length === 0) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > STRIPE_TOLERANCE_SEC) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signedBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(`${timestamp}.${rawBody}`));
  const expectedHex = Array.from(new Uint8Array(signedBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return v1Sigs.some((sig) => timingSafeEqualHex(sig, expectedHex));
}

interface LicensePayload {
  v: 1;
  plan: "premium";
  sub: string;
  rid?: string;
  iat: number;
  exp: number | null;
}

async function signLicenseToken(payload: LicensePayload): Promise<string> {
  const privB64 = await getSecret("sempilha_private_key_pkcs8_b64");
  if (!privB64) {
    throw new Error("missing_private_key");
  }
  const key = await crypto.subtle.importKey(
    "pkcs8",
    fromBase64(privB64),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const encoder = new TextEncoder();
  const payloadB64Url = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const sigBuf = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    encoder.encode(payloadB64Url),
  );
  return `SP1.${payloadB64Url}.${toBase64Url(new Uint8Array(sigBuf))}`;
}

async function verifyLicenseSignatureOnly(token: string): Promise<LicensePayload | null> {
  const trimmed = token.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== "SP1") return null;
  const [, payloadB64Url, sigB64Url] = parts;
  const pubB64 = await getSecret("sempilha_public_key_spki_b64");
  if (!pubB64) return null;

  try {
    const key = await crypto.subtle.importKey(
      "spki",
      fromBase64(pubB64),
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const sigBytes = fromBase64(sigB64Url);
    if (sigBytes.length !== 64) return null;
    const ok = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      sigBytes,
      new TextEncoder().encode(payloadB64Url),
    );
    if (!ok) return null;
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64(payloadB64Url))) as LicensePayload;
    if (parsed.v !== 1 || parsed.plan !== "premium") return null;
    return parsed;
  } catch {
    return null;
  }
}

interface SubRow {
  stripe_subscription_id: string;
  stripe_customer_id: string | null;
  checkout_session_id: string | null;
  customer_email: string | null;
  status: string;
  current_period_end: number | null;
  cancel_at_period_end: boolean;
  refresh_id: string;
}

function asId(val: unknown): string | null {
  if (typeof val === "string" && val.trim()) return val.trim();
  if (val && typeof val === "object" && "id" in val) {
    const id = (val as { id?: unknown }).id;
    if (typeof id === "string" && id.trim()) return id.trim();
  }
  return null;
}

function isRowActive(row: SubRow, now: number): { active: boolean; exp: number } {
  const periodEndMs = typeof row.current_period_end === "number" && Number.isFinite(row.current_period_end)
    ? row.current_period_end
    : now + DEFAULT_PERIOD_MS;
  const exp = periodEndMs + GRACE_MS;
  const statusOk = row.status === "active" || row.status === "trialing";
  return { active: statusOk && exp > now, exp };
}

async function handleWebhook(req: Request): Promise<Response> {
  const secret = await getSecret("stripe_webhook_secret");
  if (!secret) {
    return jsonResponse({ error: "webhook_not_configured" }, 503);
  }
  const rawBody = await req.text();
  const sigOk = await verifyStripeSignature(rawBody, req.headers.get("stripe-signature"), secret);
  if (!sigOk) {
    return jsonResponse({ error: "invalid_signature" }, 400);
  }

  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }

  const eventType = String(event.type ?? "");
  const obj = event.data?.object ?? {};
  const nowIso = new Date().toISOString();

  if (eventType === "checkout.session.completed") {
    const mode = String(obj.mode ?? "");
    const subId = asId(obj.subscription);
    const sessionId = asId(obj.id);
    if (mode === "subscription" && subId) {
      const { data: existing } = await supabase
        .from("sempilha_subscriptions")
        .select("status, current_period_end, customer_email, stripe_customer_id")
        .eq("stripe_subscription_id", subId)
        .maybeSingle();

      const customerDetails = obj.customer_details as { email?: unknown } | undefined;
      const email =
        (typeof customerDetails?.email === "string" && customerDetails.email.trim()) ||
        (typeof obj.customer_email === "string" && obj.customer_email.trim()) ||
        existing?.customer_email ||
        null;
      const customerId = asId(obj.customer) ?? existing?.stripe_customer_id ?? null;
      const paymentStatus = String(obj.payment_status ?? "");
      const status = existing?.status && existing.status !== "incomplete"
        ? existing.status
        : paymentStatus === "paid" || paymentStatus === "no_payment_required"
        ? "active"
        : "incomplete";

      const { error } = await supabase.from("sempilha_subscriptions").upsert(
        {
          stripe_subscription_id: subId,
          stripe_customer_id: customerId,
          checkout_session_id: sessionId,
          customer_email: email,
          status,
          current_period_end: existing?.current_period_end ?? null,
          updated_at: nowIso,
        },
        { onConflict: "stripe_subscription_id" },
      );
      if (error) return jsonResponse({ error: error.message }, 500);
    }
  } else if (
    eventType === "customer.subscription.created" ||
    eventType === "customer.subscription.updated" ||
    eventType === "customer.subscription.deleted"
  ) {
    const subId = asId(obj.id);
    if (subId) {
      const { data: existing } = await supabase
        .from("sempilha_subscriptions")
        .select("checkout_session_id, customer_email, stripe_customer_id")
        .eq("stripe_subscription_id", subId)
        .maybeSingle();

      const itemsData = (obj.items as { data?: Array<{ current_period_end?: unknown }> } | undefined)?.data;
      const rawPeriodEnd = obj.current_period_end ?? itemsData?.[0]?.current_period_end ?? null;
      const periodEndMs = typeof rawPeriodEnd === "number" && Number.isFinite(rawPeriodEnd)
        ? rawPeriodEnd * 1000
        : null;
      const status = eventType === "customer.subscription.deleted"
        ? "canceled"
        : String(obj.status ?? "incomplete");

      const { error } = await supabase.from("sempilha_subscriptions").upsert(
        {
          stripe_subscription_id: subId,
          stripe_customer_id: asId(obj.customer) ?? existing?.stripe_customer_id ?? null,
          checkout_session_id: existing?.checkout_session_id ?? null,
          customer_email: existing?.customer_email ?? null,
          status,
          current_period_end: periodEndMs,
          cancel_at_period_end: Boolean(obj.cancel_at_period_end),
          updated_at: nowIso,
        },
        { onConflict: "stripe_subscription_id" },
      );
      if (error) return jsonResponse({ error: error.message }, 500);
    }
  } else if (eventType === "invoice.paid") {
    const parentSub = (obj.parent as { subscription_details?: { subscription?: unknown } } | undefined)
      ?.subscription_details?.subscription;
    const subId = asId(obj.subscription) ?? asId(parentSub);
    if (subId) {
      const { data: existing } = await supabase
        .from("sempilha_subscriptions")
        .select("checkout_session_id, customer_email, stripe_customer_id, current_period_end")
        .eq("stripe_subscription_id", subId)
        .maybeSingle();

      const lines = (obj.lines as { data?: Array<{ period?: { end?: unknown } }> } | undefined)?.data;
      const rawPeriodEnd = lines?.[0]?.period?.end ?? null;
      const periodEndMs = typeof rawPeriodEnd === "number" && Number.isFinite(rawPeriodEnd)
        ? rawPeriodEnd * 1000
        : existing?.current_period_end ?? null;
      const email =
        (typeof obj.customer_email === "string" && obj.customer_email.trim()) ||
        existing?.customer_email ||
        null;

      const { error } = await supabase.from("sempilha_subscriptions").upsert(
        {
          stripe_subscription_id: subId,
          stripe_customer_id: asId(obj.customer) ?? existing?.stripe_customer_id ?? null,
          checkout_session_id: existing?.checkout_session_id ?? null,
          customer_email: email,
          status: "active",
          current_period_end: periodEndMs,
          updated_at: nowIso,
        },
        { onConflict: "stripe_subscription_id" },
      );
      if (error) return jsonResponse({ error: error.message }, 500);
    }
  } else if (eventType === "invoice.payment_failed") {
    const parentSub = (obj.parent as { subscription_details?: { subscription?: unknown } } | undefined)
      ?.subscription_details?.subscription;
    const subId = asId(obj.subscription) ?? asId(parentSub);
    if (subId) {
      const { error } = await supabase
        .from("sempilha_subscriptions")
        .update({ status: "past_due", updated_at: nowIso })
        .eq("stripe_subscription_id", subId);
      if (error) return jsonResponse({ error: error.message }, 500);
    }
  }

  return jsonResponse({ received: true, type: eventType });
}

async function handleToken(url: URL): Promise<Response> {
  const sessionId = (url.searchParams.get("session_id") ?? "").trim();
  if (!sessionId || !sessionId.startsWith("cs_")) {
    return jsonResponse({ error: "invalid_session_id" }, 400);
  }
  const { data, error } = await supabase
    .from("sempilha_subscriptions")
    .select("stripe_subscription_id, stripe_customer_id, checkout_session_id, customer_email, status, current_period_end, cancel_at_period_end, refresh_id")
    .eq("checkout_session_id", sessionId)
    .maybeSingle();

  if (error) return jsonResponse({ error: error.message }, 500);
  if (!data) {
    return jsonResponse({ pending: true }, 202);
  }
  const row = data as SubRow;
  if (row.status === "incomplete") {
    return jsonResponse({ pending: true, status: row.status }, 202);
  }
  const now = Date.now();
  const state = isRowActive(row, now);
  if (!state.active) {
    return jsonResponse({ pending: false, active: false, status: row.status }, 403);
  }
  const token = await signLicenseToken({
    v: 1,
    plan: "premium",
    sub: row.customer_email || row.stripe_subscription_id,
    rid: row.refresh_id,
    iat: now,
    exp: state.exp,
  });
  return jsonResponse({
    pending: false,
    active: true,
    token,
    status: row.status,
    exp: state.exp,
    cancelAtPeriodEnd: row.cancel_at_period_end,
  });
}

async function handleRefresh(req: Request): Promise<Response> {
  let body: { token?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400);
  }
  if (typeof body.token !== "string" || !body.token.trim()) {
    return jsonResponse({ error: "missing_token" }, 400);
  }
  const payload = await verifyLicenseSignatureOnly(body.token);
  if (!payload) {
    return jsonResponse({ error: "invalid_signature" }, 401);
  }
  if (typeof payload.rid !== "string" || !payload.rid.trim()) {
    return jsonResponse({ error: "missing_rid" }, 400);
  }
  const { data, error } = await supabase
    .from("sempilha_subscriptions")
    .select("stripe_subscription_id, stripe_customer_id, checkout_session_id, customer_email, status, current_period_end, cancel_at_period_end, refresh_id")
    .eq("refresh_id", payload.rid.trim())
    .maybeSingle();

  if (error) return jsonResponse({ error: error.message }, 500);
  if (!data) {
    return jsonResponse({ active: false, error: "subscription_not_found" }, 404);
  }
  const row = data as SubRow;
  const now = Date.now();
  const state = isRowActive(row, now);
  if (!state.active) {
    return jsonResponse({ active: false, status: row.status }, 403);
  }
  const token = await signLicenseToken({
    v: 1,
    plan: "premium",
    sub: row.customer_email || row.stripe_subscription_id,
    rid: row.refresh_id,
    iat: now,
    exp: state.exp,
  });
  return jsonResponse({
    active: true,
    token,
    status: row.status,
    exp: state.exp,
    cancelAtPeriodEnd: row.cancel_at_period_end,
  });
}

function handleSuccessPage(): Response {
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>SemPilha Premium — Ativação</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 20px; background: #121619; color: #f1f5f9;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    }
    .card {
      width: 100%; max-width: 440px; background: #1a2026;
      border: 1px solid rgba(74, 222, 128, 0.25); border-radius: 20px;
      padding: 24px; box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    .badge {
      display: inline-block; padding: 4px 10px; border-radius: 999px;
      background: rgba(74, 222, 128, 0.14); color: #4ADE80;
      font-size: 12px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase;
    }
    h1 { margin: 12px 0 8px; font-size: 22px; }
    p { margin: 0 0 14px; font-size: 14px; line-height: 1.5; color: #cbd5e1; }
    .btn {
      display: block; width: 100%; text-align: center; text-decoration: none;
      border: 0; border-radius: 12px; padding: 13px 16px; cursor: pointer;
      font-weight: 700; font-size: 15px; margin-top: 10px;
    }
    .btn-primary { background: #4ADE80; color: #052e16; }
    .btn-secondary { background: #263039; color: #f1f5f9; border: 1px solid rgba(255,255,255,0.12); }
    textarea {
      width: 100%; min-height: 92px; margin-top: 8px; padding: 10px;
      background: #0d1114; color: #86efac; border: 1px solid rgba(255,255,255,0.14);
      border-radius: 10px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px; word-break: break-all; resize: vertical;
    }
    .status { font-size: 13px; color: #94a3b8; margin-top: 10px; }
    .hide { display: none; }
    .err { color: #fca5a5; }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">SemPilha Premium</span>
    <h1 id="title">Confirmando sua assinatura…</h1>
    <p id="desc">Aguarde alguns instantes enquanto validamos seu pagamento e geramos seu código de ativação.</p>

    <div id="ready" class="hide">
      <a id="openApp" class="btn btn-primary" href="#">Ativar no App Android</a>
      <p style="margin-top:16px;margin-bottom:4px;font-size:12px;color:#94a3b8">
        Ou copie o código abaixo e cole em <strong>Aparelhos → Assinar / Ativar Premium</strong>:
      </p>
      <textarea id="tokenBox" readonly></textarea>
      <button id="copyBtn" class="btn btn-secondary" type="button">Copiar código</button>
    </div>

    <div id="hint" class="status"></div>
  </main>

  <script>
    (function () {
      var params = new URLSearchParams(window.location.search);
      var sessionId = (params.get("session_id") || "").trim();
      var titleEl = document.getElementById("title");
      var descEl = document.getElementById("desc");
      var readyEl = document.getElementById("ready");
      var openAppEl = document.getElementById("openApp");
      var tokenBox = document.getElementById("tokenBox");
      var copyBtn = document.getElementById("copyBtn");
      var hintEl = document.getElementById("hint");

      if (!sessionId || sessionId.indexOf("cs_") !== 0) {
        titleEl.textContent = "Sessão não encontrada";
        descEl.textContent = "Abra este link diretamente após concluir o pagamento no Stripe.";
        hintEl.className = "status err";
        hintEl.textContent = "Parâmetro session_id ausente ou inválido.";
        return;
      }

      copyBtn.addEventListener("click", function () {
        tokenBox.select();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(tokenBox.value).then(function () {
            copyBtn.textContent = "Código copiado!";
          }).catch(function () {
            document.execCommand("copy");
            copyBtn.textContent = "Código copiado!";
          });
        } else {
          document.execCommand("copy");
          copyBtn.textContent = "Código copiado!";
        }
      });

      var attempts = 0;
      var maxAttempts = 15;
      var tokenUrl = window.location.pathname.replace(/\\/success\\/?$/, "") + "/token?session_id=" + encodeURIComponent(sessionId);

      function poll() {
        attempts += 1;
        fetch(tokenUrl, { cache: "no-store" })
          .then(function (res) {
            return res.json().then(function (data) { return { status: res.status, data: data }; });
          })
          .then(function (r) {
            if (r.status === 200 && r.data && r.data.token) {
              var tok = r.data.token;
              titleEl.textContent = "SemPilha Premium liberado!";
              descEl.textContent = "Sua assinatura mensal está ativa sem anúncios. Toque abaixo para abrir direto no app Android.";
              tokenBox.value = tok;
              openAppEl.href = "sempilha://premium?token=" + encodeURIComponent(tok);
              readyEl.className = "";
              hintEl.textContent = "Renovação automática sincronizada pelo servidor.";
              return;
            }
            if (r.status === 202 && attempts < maxAttempts) {
              hintEl.textContent = "Aguardando confirmação do Stripe (" + attempts + "/" + maxAttempts + ")…";
              setTimeout(poll, 2000);
              return;
            }
            if (r.status === 403) {
              titleEl.textContent = "Assinatura inativa";
              descEl.textContent = "O pagamento não está ativo no momento (" + (r.data && r.data.status || "desconhecido") + ").";
              hintEl.className = "status err";
              hintEl.textContent = "Verifique seu método de pagamento no recibo do Stripe.";
              return;
            }
            titleEl.textContent = "Ainda processando";
            descEl.textContent = "O webhook do Stripe demorou mais que o esperado. Recarregue esta página em alguns segundos.";
            hintEl.textContent = "Sessão: " + sessionId;
          })
          .catch(function () {
            if (attempts < maxAttempts) {
              setTimeout(poll, 2500);
            } else {
              hintEl.className = "status err";
              hintEl.textContent = "Falha ao consultar o servidor de ativação.";
            }
          });
      }

      poll();
    })();
  </script>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "");

  try {
    if (req.method === "GET" && (path.endsWith("/health") || path.endsWith("/sempilha-billing"))) {
      const [priv, pub, whsec] = await Promise.all([
        getSecret("sempilha_private_key_pkcs8_b64"),
        getSecret("sempilha_public_key_spki_b64"),
        getSecret("stripe_webhook_secret"),
      ]);
      return jsonResponse({
        ok: true,
        service: "sempilha-billing",
        hasPrivateKey: Boolean(priv),
        hasPublicKey: Boolean(pub),
        hasWebhookSecret: Boolean(whsec),
      });
    }
    if (req.method === "POST" && path.endsWith("/webhook")) {
      return await handleWebhook(req);
    }
    if (req.method === "GET" && path.endsWith("/token")) {
      return await handleToken(url);
    }
    if (req.method === "POST" && path.endsWith("/refresh")) {
      return await handleRefresh(req);
    }
    if (req.method === "GET" && path.endsWith("/success")) {
      return handleSuccessPage();
    }
    return jsonResponse({ error: "not_found", path }, 404);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "internal_error";
    return jsonResponse({ error: msg }, 500);
  }
});
