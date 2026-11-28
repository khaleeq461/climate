import {
  generateOracleAttestationPayload,
  getOracleHealthStatus,
} from "../lib/oracleService.mjs";
import {
  MAX_JSON_BODY_BYTES,
  checkRateLimit,
  formatSafeHttpError,
} from "../lib/apiSecurity.mjs";

export default async function handler(req, res, deps = {}) {
  const getHealthFn = deps?.getHealthFn || getOracleHealthStatus;
  const generatePayloadFn = deps?.generatePayloadFn || generateOracleAttestationPayload;

  if (req.method === "GET") {
    const rl = checkRateLimit(req, "oracle-health", 60, 60_000);
    if (!rl.allowed) {
      return res.status(429).json({
        error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.`,
      });
    }
    try {
      const status = await getHealthFn();
      return res.status(200).json(status);
    } catch (err) {
      const safe = formatSafeHttpError(err);
      return res.status(safe.status).json(safe.body);
    }
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use GET or POST." });
  }

  const rl = checkRateLimit(req, "oracle-attest", 20, 60_000);
  if (!rl.allowed) {
    return res.status(429).json({
      error: `Too many attestation requests. Retry in ${rl.retryAfterSec}s.`,
    });
  }

  try {
    const rawStr =
      typeof req.body === "string"
        ? req.body
        : JSON.stringify(req.body || {});
    if (Buffer.byteLength(rawStr, "utf8") > MAX_JSON_BODY_BYTES) {
      return res.status(413).json({ error: "Request payload exceeds 16KB limit." });
    }
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const result = await generatePayloadFn({
      ...body,
      requireAuth: true,
    });
    return res.status(200).json(result);
  } catch (err) {
    const safe = formatSafeHttpError(err);
    return res.status(safe.status).json(safe.body);
  }
}
