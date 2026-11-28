import {
  generateOracleAttestationPayload,
  getOracleHealthStatus,
} from "../lib/oracleService.mjs";

export default async function handler(req, res) {
  if (req.method === "GET") {
    try {
      const status = await getOracleHealthStatus();
      return res.status(200).json(status);
    } catch (err) {
      return res.status(500).json({
        error: err?.message || "Oracle health check failed.",
      });
    }
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use GET or POST." });
  }

  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const result = await generateOracleAttestationPayload(body);
    return res.status(200).json(result);
  } catch (err) {
    const status = err?.statusCode || 500;
    return res.status(status).json({
      error: err?.message || "Oracle attestation failed.",
      ...(err?.details ? { details: err.details } : {}),
    });
  }
}
