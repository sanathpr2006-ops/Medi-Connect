/**
 * @file api/token.js
 * Vercel adapter issuing short-lived app tokens (POST /api/token).
 * All logic lives in api/nvidia.js (`handleTokenRequest`). When
 * AI_TOKEN_SECRET is unset the core answers 503 TOKEN_NOT_CONFIGURED
 * and /api/nvidia requires no token (open demo mode). The token
 * proves the request came through our app recently; it is NOT user
 * authentication.
 */
import { handleTokenRequest } from './nvidia.js';

export default async function handler(req, res) {
  const result = await handleTokenRequest(
    { method: req.method, body: req.body, headers: req.headers, ip: req.socket?.remoteAddress },
    { tokenSecret: process.env.AI_TOKEN_SECRET },
  );
  if (typeof res.setHeader === 'function') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    for (const [name, value] of Object.entries(result.headers)) res.setHeader(name, value);
  }
  res.status(result.status).json(result.json);
}
