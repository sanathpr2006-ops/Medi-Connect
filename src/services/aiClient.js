/**
 * @file src/services/aiClient.js
 * Frontend client for the MediConnect AI backend.
 *
 * Calls ONLY the same-origin `/api/nvidia` endpoint (the serverless
 * proxy in api/nvidia.js). It never talks to NVIDIA directly and
 * never references any API key. When the server has no key it
 * answers 503 AI_NOT_CONFIGURED and this client surfaces that
 * distinctly so the UI can say "AI is not set up yet" instead of
 * inventing an answer.
 *
 * App token: before AI calls the client fetches a short-lived
 * server-issued token from same-origin `/api/token`, caches it until
 * near expiry, and sends it as `X-MediConnect-Token`. When the
 * server has no AI_TOKEN_SECRET it answers 503 TOKEN_NOT_CONFIGURED
 * and the client proceeds without a token (open demo mode). On a
 * 401 the client refetches a token once and retries once.
 */

export const AI_API_PATH = '/api/nvidia';
export const AI_TOKEN_PATH = '/api/token';
export const AI_TOKEN_HEADER = 'X-MediConnect-Token';
export const AI_CLIENT_TIMEOUT_MS = 30000;
export const AI_MAX_INPUT_CHARS = 4000;

const AI_TOKEN_TIMEOUT_MS = 10000;
const AI_TOKEN_REFRESH_MARGIN_MS = 60000;
const AI_TOKEN_UNAVAILABLE_TTL_MS = 60000;
const RETRY_BACKOFF_MS = 500;

/**
 * @typedef {{ ok: true, text: string, model?: string }} AiSuccess
 * @typedef {{ ok: false, error: string, code: string }} AiFailure
 * @typedef {AiSuccess | AiFailure} AiResult
 */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorCodeOf(data) {
  if (data && typeof data === 'object') {
    if (typeof data.code === 'string' && data.code) return data.code;
    if (typeof data.error === 'string' && data.error) return data.error;
  }
  return '';
}

function errorMessageOf(data) {
  if (data && typeof data === 'object') {
    if (typeof data.message === 'string' && data.message) return data.message;
    if (typeof data.error === 'string' && data.error) return data.error;
  }
  return '';
}

/** @type {{ token: string, expiresAtMs: number } | null} */
let cachedToken = null;
let tokenUnavailableUntilMs = 0;
/** @type {Promise<string> | null} */
let tokenFetchInFlight = null;

/** Drop any cached app token (tests, sign-out). */
export function clearAiTokenCache() {
  cachedToken = null;
  tokenUnavailableUntilMs = 0;
  tokenFetchInFlight = null;
}

/**
 * Fetch (or reuse) the server-issued app token. Returns '' when
 * tokens are unconfigured/unreachable — the caller proceeds without
 * one and any real error surfaces from /api/nvidia itself.
 */
async function fetchAiToken(doFetch, opts = {}) {
  const now = Date.now();
  if (!opts.force) {
    if (cachedToken && cachedToken.expiresAtMs - now > AI_TOKEN_REFRESH_MARGIN_MS) {
      return cachedToken.token;
    }
    if (now < tokenUnavailableUntilMs) return '';
  }
  if (tokenFetchInFlight) return tokenFetchInFlight;
  tokenFetchInFlight = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_TOKEN_TIMEOUT_MS);
    try {
      const res = await doFetch(AI_TOKEN_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({}),
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }
      if (res.ok && typeof data?.token === 'string' && data.token) {
        const expiresAtMs =
          typeof data.expiresAt === 'number' && Number.isFinite(data.expiresAt)
            ? data.expiresAt
            : Date.now() +
              (typeof data.expiresInSeconds === 'number' ? data.expiresInSeconds * 1000 : 600000);
        cachedToken = { token: data.token, expiresAtMs };
        tokenUnavailableUntilMs = 0;
        return data.token;
      }
      cachedToken = null;
      tokenUnavailableUntilMs = Date.now() + AI_TOKEN_UNAVAILABLE_TTL_MS;
      return '';
    } catch {
      cachedToken = null;
      tokenUnavailableUntilMs = Date.now() + AI_TOKEN_UNAVAILABLE_TTL_MS;
      return '';
    } finally {
      clearTimeout(timer);
      tokenFetchInFlight = null;
    }
  })();
  return tokenFetchInFlight;
}

/** One attempt against /api/nvidia. */
async function attemptAiCall(doFetch, input, timeoutMs, appToken) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (appToken) headers[AI_TOKEN_HEADER] = appToken;
    const res = await doFetch(AI_API_PATH, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({ task: 'assistant', input }),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (res.ok) {
      const text = data?.text;
      if (typeof text !== 'string' || !text.trim()) {
        return {
          retry: false,
          result: { ok: false, error: 'The AI service returned an empty response.', code: 'UPSTREAM_ERROR' },
        };
      }
      const success = { ok: true, text };
      if (typeof data?.model === 'string' && data.model) success.model = data.model;
      return { retry: false, result: success };
    }
    const code = errorCodeOf(data);
    if (res.status === 401) {
      return {
        retry: false,
        unauthorized: true,
        result: {
          ok: false,
          error: 'The AI service could not verify this app session. Reload the page and try again.',
          code: code || 'UNAUTHORIZED',
        },
      };
    }
    if (res.status === 503 && code === 'AI_NOT_CONFIGURED') {
      return {
        retry: false,
        result: {
          ok: false,
          error:
            'AI is not set up yet. The server has no AI key configured, so I cannot answer health and website questions right now. MediConnect data questions (your appointments, doctors, donors) still work.',
          code: 'AI_NOT_CONFIGURED',
        },
      };
    }
    if (res.status === 429) {
      // Never retried: retrying a rate limit only burns more quota.
      return {
        retry: false,
        result: {
          ok: false,
          error:
            code === 'QUOTA_EXCEEDED'
              ? 'The AI free limit is used up for now. It resets later — please try again after some time.'
              : 'The AI service is busy. Try again in a moment.',
          code: code || 'RATE_LIMITED',
        },
      };
    }
    if (res.status >= 500) {
      return {
        retry: true,
        result: { ok: false, error: 'The AI service failed. Try again in a moment.', code: 'UPSTREAM_ERROR' },
      };
    }
    return {
      retry: false,
      result: { ok: false, error: errorMessageOf(data) || 'The AI request was rejected.', code: code || 'INVALID_INPUT' },
    };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return { retry: false, result: { ok: false, error: 'The AI request timed out.', code: 'TIMEOUT' } };
    }
    return {
      retry: true,
      result: { ok: false, error: 'Could not reach the AI service.', code: 'UPSTREAM_ERROR' },
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Call the AI backend with a fully-built prompt. Retries ONCE on a
 * network failure or 5xx — never on 429 or AI_NOT_CONFIGURED. On a
 * 401 it refetches the app token once and retries once.
 * @param {{ input: string, timeoutMs?: number, fetchImpl?: typeof fetch }} args
 * @returns {Promise<AiResult>}
 */
export async function callAi({ input, timeoutMs = AI_CLIENT_TIMEOUT_MS, fetchImpl } = {}) {
  const trimmed = typeof input === 'string' ? input.trim() : '';
  if (!trimmed) return { ok: false, error: 'Input is required.', code: 'INVALID_INPUT' };
  if (trimmed.length > AI_MAX_INPUT_CHARS) {
    return { ok: false, error: `Input must be at most ${AI_MAX_INPUT_CHARS} characters.`, code: 'INVALID_INPUT' };
  }
  const doFetch = fetchImpl ?? globalThis.fetch;
  let appToken = await fetchAiToken(doFetch);
  let lastFailure = { ok: false, error: 'The AI service failed.', code: 'UPSTREAM_ERROR' };
  let retriedRetryable = false;
  let retriedUnauthorized = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const outcome = await attemptAiCall(doFetch, trimmed, timeoutMs, appToken);
    if (outcome.unauthorized && !retriedUnauthorized) {
      retriedUnauthorized = true;
      const freshToken = await fetchAiToken(doFetch, { force: true });
      if (freshToken && freshToken !== appToken) {
        appToken = freshToken;
        lastFailure = outcome.result;
        continue;
      }
      return outcome.result;
    }
    if (!outcome.retry || retriedRetryable) return outcome.result;
    retriedRetryable = true;
    lastFailure = outcome.result;
    await sleep(RETRY_BACKOFF_MS);
  }
  return lastFailure;
}

/** True when a result means the server has no AI configured. */
export function isAiErrorNotConfigured(result) {
  if (!result || result.ok) return false;
  return result.code === 'AI_NOT_CONFIGURED' || result.error === 'AI_NOT_CONFIGURED';
}
