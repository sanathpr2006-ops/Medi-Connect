import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAiRequest, handleTokenRequest, resetRateLimiter } from '../api/nvidia.js';

const HEADERS = {
  host: 'mediconnect.example',
  origin: 'https://mediconnect.example',
  'content-type': 'application/json',
};

let ipCounter = 0;
function input(body, headers = HEADERS) {
  ipCounter += 1;
  return { method: 'POST', body, headers, ip: `10.0.0.${ipCounter}` };
}

function upstreamOk(text = 'Hello from AI') {
  return vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: text } }] }),
  }));
}

describe('AI proxy core (api/nvidia.js)', () => {
  beforeEach(() => resetRateLimiter());

  it('unconfigured key -> honest 503 AI_NOT_CONFIGURED, no upstream call', async () => {
    const fetchImpl = upstreamOk();
    const res = await handleAiRequest(input({ task: 'assistant', input: 'hi' }), { fetchImpl });
    expect(res.status).toBe(503);
    expect(res.json.code).toBe('AI_NOT_CONFIGURED');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('guards: cross-origin 403, non-JSON 415, oversized 413, extra field 400', async () => {
    const config = { apiKey: 'test-key', fetchImpl: upstreamOk() };
    const cross = await handleAiRequest(
      input({ task: 'assistant', input: 'hi' }, { ...HEADERS, origin: 'https://evil.example' }),
      config,
    );
    expect(cross.status).toBe(403);
    const plain = await handleAiRequest(
      input({ task: 'assistant', input: 'hi' }, { ...HEADERS, 'content-type': 'text/plain' }),
      config,
    );
    expect(plain.status).toBe(415);
    const big = await handleAiRequest(input('x'.repeat(20 * 1024)), config);
    expect(big.status).toBe(413);
    const extra = await handleAiRequest(
      input({ task: 'assistant', input: 'hi', admin: true }),
      config,
    );
    expect(extra.status).toBe(400);
  });

  it('success returns text and default bolt model, key only in Authorization header', async () => {
    const fetchImpl = upstreamOk('Roti steps…');
    const res = await handleAiRequest(input({ task: 'assistant', input: 'how to make roti' }), {
      apiKey: 'test-key',
      fetchImpl,
    });
    expect(res.status).toBe(200);
    expect(res.json.text).toBe('Roti steps…');
    expect(res.json.model).toBe('nvidia/nemotron-3.5-bolt-e4b');
    const sent = JSON.parse(fetchImpl.mock.calls[0][1].body);
    expect(sent.model).toBe('nvidia/nemotron-3.5-bolt-e4b');
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer test-key');
    expect(JSON.stringify(res.json)).not.toContain('test-key');
  });

  it('upstream 429 -> QUOTA_EXCEEDED and never retried', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    const res = await handleAiRequest(input({ task: 'assistant', input: 'hi' }), {
      apiKey: 'test-key',
      fetchImpl,
    });
    expect(res.status).toBe(429);
    expect(res.json.code).toBe('QUOTA_EXCEEDED');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('upstream 5xx retried once, then succeeds', async () => {
    let calls = 0;
    const fetchImpl = vi.fn(async () => {
      calls += 1;
      if (calls === 1) return { ok: false, status: 500, json: async () => ({}) };
      return {
        ok: true,
        status: 200,
        json: async () => ({ choices: [{ message: { content: 'Recovered' } }] }),
      };
    });
    const res = await handleAiRequest(input({ task: 'assistant', input: 'hi' }), {
      apiKey: 'test-key',
      fetchImpl,
    });
    expect(res.status).toBe(200);
    expect(res.json.text).toBe('Recovered');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('token flow: unconfigured 503; configured issues token, AI requires it', async () => {
    const unconfigured = await handleTokenRequest(input({}), {});
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.json.code).toBe('TOKEN_NOT_CONFIGURED');

    const secret = 'a-long-enough-test-secret';
    const issued = await handleTokenRequest(input({}), { tokenSecret: secret });
    expect(issued.status).toBe(200);
    expect(issued.json.token).toBeTruthy();

    const config = { apiKey: 'test-key', tokenSecret: secret, fetchImpl: upstreamOk() };
    const noToken = await handleAiRequest(input({ task: 'assistant', input: 'hi' }), config);
    expect(noToken.status).toBe(401);

    const withToken = await handleAiRequest(
      input(
        { task: 'assistant', input: 'hi' },
        { ...HEADERS, 'x-mediconnect-token': issued.json.token },
      ),
      config,
    );
    expect(withToken.status).toBe(200);

    const [payload, signature] = issued.json.token.split('.');
    const tampered = `${payload}.${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`;
    const bad = await handleAiRequest(
      input({ task: 'assistant', input: 'hi' }, { ...HEADERS, 'x-mediconnect-token': tampered }),
      config,
    );
    expect(bad.status).toBe(401);
  });
});
