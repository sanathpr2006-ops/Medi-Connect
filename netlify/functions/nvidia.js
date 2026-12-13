/**
 * @file netlify/functions/nvidia.js
 * Thin Netlify adapter around the same core as api/nvidia.js
 * (Vercel). All guards, key handling and upstream logic live there.
 * The NVIDIA key is server-side ONLY (NVIDIA_API_KEY env var).
 * netlify.toml rewrites /api/nvidia to this function so the
 * browser's same-origin call works unchanged.
 */
import { handleAiRequest } from '../../api/nvidia.js';

export async function handler(event) {
  const result = await handleAiRequest(
    { method: event.httpMethod, body: event.body ?? undefined, headers: event.headers ?? {} },
    {
      apiKey: process.env.NVIDIA_API_KEY,
      model: process.env.NVIDIA_MODEL,
      tokenSecret: process.env.AI_TOKEN_SECRET,
    },
  );
  return {
    statusCode: result.status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...result.headers,
    },
    body: JSON.stringify(result.json),
  };
}
