/**
 * @file netlify/functions/token.js
 * Thin Netlify adapter around the app-token core in api/nvidia.js.
 * netlify.toml rewrites /api/token to this function.
 */
import { handleTokenRequest } from '../../api/nvidia.js';

export async function handler(event) {
  const result = await handleTokenRequest(
    { method: event.httpMethod, body: event.body ?? undefined, headers: event.headers ?? {} },
    { tokenSecret: process.env.AI_TOKEN_SECRET },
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
