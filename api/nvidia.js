/**
 * @file api/nvidia.js
 * Serverless AI proxy for the MediConnect Assistant (Vercel adapter at
 * the bottom; netlify/functions/nvidia.js is the Netlify twin around
 * the same core, `handleAiRequest`).
 *
 * The provider is NVIDIA's NIM API (OpenAI-compatible chat
 * completions). The API key lives server-side ONLY, in the
 * NVIDIA_API_KEY environment variable — never in frontend code, never
 * in a VITE_* variable, never logged, never echoed in a response.
 * The same key the user already uses for their other project can be
 * set here; both projects then share that key's quota.
 *
 * Behaviour:
 *   - No NVIDIA_API_KEY -> 503 AI_NOT_CONFIGURED, honest message; the
 *     UI shows "AI is not set up yet" and never invents an answer.
 *   - Upstream 429 -> 429 QUOTA_EXCEEDED, NEVER retried (retrying a
 *     rate limit only burns more quota).
 *   - Upstream 5xx / network error -> one retry, then 502.
 *   - 30s upstream timeout.
 *
 * Abuse guards (best-effort friction, not a quota guarantee — a
 * non-browser client can forge headers): same-host Origin/Referer +
 * Sec-Fetch-Site check, JSON content-type (415), body-size cap (413),
 * field allowlist, per-IP in-memory rate limit (each warm serverless
 * instance counts separately), Cache-Control: no-store.
 *
 * Optional app token: when AI_TOKEN_SECRET (>= 16 chars) is set,
 * /api/token issues short-lived (10 min) HMAC-signed tokens and this
 * endpoint requires one in the X-MediConnect-Token header. The token
 * proves the request came through our app recently; it is NOT user
 * authentication. Unset = open demo mode, no token required.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const DEFAULT_MODEL = 'nvidia/nemotron-3.5-bolt-e4b';
const UPSTREAM_URL = 'https://integrate.api.nvidia.com/v1/chat/completions';
const UPSTREAM_TIMEOUT_MS = 30000;
const MAX_BODY_BYTES = 16 * 1024;
const MAX_INPUT_CHARS = 4000;
const RATE_LIMIT_MAX = 60;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const TOKEN_TTL_SECONDS = 600;
const TOKEN_HEADER = 'x-mediconnect-token';
const ALLOWED_TASKS = ['assistant'];

/** @type {Map<string, { count: number, windowStart: number }>} */
const rateBuckets = new Map();

/** Test hook: clear the in-memory rate limiter. */
export function resetRateLimiter() {
  rateBuckets.clear();
}

function rateLimited(bucketKey, ip, now = Date.now()) {
  const key = `${bucketKey}:${ip || 'unknown'}`;
  const bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(key, { count: 1, windowStart: now });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

function headerValue(headers, name) {
  if (!headers || typeof headers !== 'object') return '';
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === name) {
      return Array.isArray(value) ? String(value[0] ?? '') : String(value ?? '');
    }
  }
  return '';
}

/**
 * Same-host check: when an Origin or Referer is present it must match
 * the Host header; Sec-Fetch-Site, when present, must not be
 * cross-site. Header-less direct core calls (tests) skip the check;
 * real deployments always forward real headers.
 */
function originAllowed(headers) {
  const host = headerValue(headers, 'host').toLowerCase();
  const fetchSite = headerValue(headers, 'sec-fetch-site').toLowerCase();
  if (fetchSite === 'cross-site') return false;
  for (const name of ['origin', 'referer']) {
    const value = headerValue(headers, name);
    if (!value) continue;
    try {
      if (host && new URL(value).host.toLowerCase() !== host) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function clientIp(input) {
  if (input.ip) return String(input.ip);
  const forwarded = headerValue(input.headers, 'x-forwarded-for');
  return forwarded.split(',')[0].trim() || 'unknown';
}

function fail(status, code, message, headers = {}) {
  return { status, json: { ok: false, code, message }, headers };
}

/**
 * Shared request guards. Returns an error result, or null to proceed.
 * @param {{ method?: string, body?: unknown, headers?: Record<string, unknown>, ip?: string }} input
 * @param {string} bucketKey rate-limit bucket name
 */
function guardRequest(input, bucketKey) {
  if (input.method && input.method.toUpperCase() !== 'POST') {
    return fail(405, 'METHOD_NOT_ALLOWED', 'Only POST is supported.');
  }
  const headers = input.headers ?? {};
  const hasHeaders = Object.keys(headers).length > 0;
  if (hasHeaders) {
    const contentType = headerValue(headers, 'content-type').toLowerCase();
    if (contentType && !contentType.includes('application/json')) {
      return fail(415, 'UNSUPPORTED_MEDIA_TYPE', 'Content-Type must be application/json.');
    }
    if (!originAllowed(headers)) {
      return fail(403, 'FORBIDDEN_ORIGIN', 'Cross-site requests are not allowed.');
    }
  }
  if (rateLimited(bucketKey, clientIp(input))) {
    return fail(429, 'RATE_LIMITED', 'Too many requests. Try again in a few minutes.', {
      'Retry-After': '600',
    });
  }
  return null;
}

/** Parse + size-check the request body. Returns { body } or { error }. */
function parseBody(rawBody) {
  if (rawBody === undefined || rawBody === null || rawBody === '') return { body: {} };
  if (typeof rawBody === 'string') {
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
      return { error: fail(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.') };
    }
    try {
      return { body: JSON.parse(rawBody) };
    } catch {
      return { error: fail(400, 'INVALID_INPUT', 'Request body must be valid JSON.') };
    }
  }
  if (typeof rawBody === 'object') {
    if (Buffer.byteLength(JSON.stringify(rawBody), 'utf8') > MAX_BODY_BYTES) {
      return { error: fail(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.') };
    }
    return { body: rawBody };
  }
  return { error: fail(400, 'INVALID_INPUT', 'Request body must be a JSON object.') };
}

// ---- App token (HMAC, optional) ----------------------------------------

function signToken(secret, expiresAtSeconds) {
  const payload = Buffer.from(JSON.stringify({ exp: expiresAtSeconds }), 'utf8').toString(
    'base64url',
  );
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function tokenValid(secret, token, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!token || typeof token !== 'string') return false;
  const [payload, signature, ...rest] = token.split('.');
  if (!payload || !signature || rest.length > 0) return false;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  const given = Buffer.from(signature, 'utf8');
  const wanted = Buffer.from(expected, 'utf8');
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof decoded.exp === 'number' && decoded.exp > nowSeconds;
  } catch {
    return false;
  }
}

function usableTokenSecret(secret) {
  return typeof secret === 'string' && secret.length >= 16 ? secret : '';
}

/**
 * Token issuance core (POST /api/token). Unconfigured secret ->
 * 503 TOKEN_NOT_CONFIGURED and the AI endpoint requires no token.
 */
export async function handleTokenRequest(input, config = {}) {
  const guardError = guardRequest(input, 'token');
  if (guardError) return guardError;
  const { error } = parseBody(input.body);
  if (error) return error;
  const secret = usableTokenSecret(config.tokenSecret);
  if (!secret) {
    return fail(
      503,
      'TOKEN_NOT_CONFIGURED',
      'App tokens are not configured on the server.',
    );
  }
  const expiresAtSeconds = Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  return {
    status: 200,
    json: {
      ok: true,
      token: signToken(secret, expiresAtSeconds),
      expiresAt: expiresAtSeconds * 1000,
      expiresInSeconds: TOKEN_TTL_SECONDS,
    },
    headers: {},
  };
}

// ---- AI request core ----------------------------------------------------

async function callUpstream(fetchImpl, apiKey, model, prompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetchImpl(UPSTREAM_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.4,
        max_tokens: 1024,
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * AI request core (POST /api/nvidia). Body: { task: 'assistant',
 * input: string }. The prompt is built client-side with zero personal
 * data for general questions; this proxy never adds user data.
 * @param {{ method?: string, body?: unknown, headers?: Record<string, unknown>, ip?: string }} input
 * @param {{ apiKey?: string, model?: string, tokenSecret?: string, fetchImpl?: typeof fetch }} config
 */
export async function handleAiRequest(input, config = {}) {
  const guardError = guardRequest(input, 'ai');
  if (guardError) return guardError;

  const secret = usableTokenSecret(config.tokenSecret);
  if (secret) {
    const token = headerValue(input.headers, TOKEN_HEADER);
    if (!tokenValid(secret, token)) {
      return fail(
        401,
        'UNAUTHORIZED',
        'The AI service could not verify this app session. Reload the page and try again.',
      );
    }
  }

  const { body, error } = parseBody(input.body);
  if (error) return error;
  const allowed = new Set(['task', 'input']);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) {
      return fail(400, 'INVALID_INPUT', `Unexpected field: ${key}.`);
    }
  }
  const task = typeof body.task === 'string' ? body.task : 'assistant';
  if (!ALLOWED_TASKS.includes(task)) {
    return fail(400, 'INVALID_INPUT', `Unknown AI task: ${task}.`);
  }
  const prompt = typeof body.input === 'string' ? body.input.trim() : '';
  if (!prompt) return fail(400, 'INVALID_INPUT', 'Input is required.');
  if (prompt.length > MAX_INPUT_CHARS) {
    return fail(400, 'INVALID_INPUT', `Input must be at most ${MAX_INPUT_CHARS} characters.`);
  }

  const apiKey = typeof config.apiKey === 'string' ? config.apiKey.trim() : '';
  if (!apiKey) {
    return fail(
      503,
      'AI_NOT_CONFIGURED',
      'AI is not set up yet. The server has no AI key configured, so no AI answer is available.',
    );
  }
  const model =
    typeof config.model === 'string' && config.model.trim() ? config.model.trim() : DEFAULT_MODEL;
  const fetchImpl = config.fetchImpl ?? globalThis.fetch;

  // One retry on 5xx/network; a 429 is never retried.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let res;
    try {
      res = await callUpstream(fetchImpl, apiKey, model, prompt);
    } catch (err) {
      if (err && err.name === 'AbortError') {
        return fail(504, 'TIMEOUT', 'The AI request timed out. Try again in a moment.');
      }
      if (attempt === 0) continue;
      return fail(502, 'UPSTREAM_ERROR', 'The AI service failed. Try again in a moment.');
    }
    if (res.status === 429) {
      return fail(
        429,
        'QUOTA_EXCEEDED',
        'The AI free limit is used up for now. It resets later — please try again after some time.',
      );
    }
    if (res.status >= 500) {
      if (attempt === 0) continue;
      return fail(502, 'UPSTREAM_ERROR', 'The AI service failed. Try again in a moment.');
    }
    if (!res.ok) {
      return fail(502, 'UPSTREAM_ERROR', 'The AI service rejected the request.');
    }
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) {
      return fail(502, 'UPSTREAM_ERROR', 'The AI service returned an empty response.');
    }
    return {
      status: 200,
      json: { ok: true, text: text.trim(), model },
      headers: {},
    };
  }
  return fail(502, 'UPSTREAM_ERROR', 'The AI service failed. Try again in a moment.');
}

/** Vercel serverless adapter. Real headers are always forwarded. */
export default async function handler(req, res) {
  const result = await handleAiRequest(
    { method: req.method, body: req.body, headers: req.headers, ip: req.socket?.remoteAddress },
    {
      apiKey: process.env.NVIDIA_API_KEY,
      model: process.env.NVIDIA_MODEL,
      tokenSecret: process.env.AI_TOKEN_SECRET,
    },
  );
  if (typeof res.setHeader === 'function') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    for (const [name, value] of Object.entries(result.headers)) res.setHeader(name, value);
  }
  res.status(result.status).json(result.json);
}
