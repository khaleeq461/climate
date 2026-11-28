import { ethers } from "ethers";

export const MAX_JSON_BODY_BYTES = 16 * 1024;
const AUTH_WINDOW_SEC = 300;
const rateBuckets = new Map();

function getClientIp(req) {
  const fwd = req?.headers?.["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim();
  }
  return req?.socket?.remoteAddress || req?.ip || "local-client";
}

export function checkRateLimit(
  req,
  bucket = "default",
  maxRequests = 25,
  windowMs = 60_000
) {
  const ip = getClientIp(req);
  const key = `${bucket}:${ip}`;
  const now = Date.now();

  if (rateBuckets.size > 500) {
    for (const [k, timestamps] of rateBuckets.entries()) {
      const fresh = timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        rateBuckets.delete(k);
      } else {
        rateBuckets.set(k, fresh);
      }
    }
  }

  const prev = rateBuckets.get(key) || [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= maxRequests) {
    const oldest = active[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  active.push(now);
  rateBuckets.set(key, active);
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - active.length),
    retryAfterSec: 0,
  };
}

export function resetRateLimitsForTest() {
  rateBuckets.clear();
}

export function buildOracleRequestMessage({ policyId, mode, authTimestamp }) {
  return `AvaShield Oracle Claim Authorization\nPolicy ID: ${policyId}\nMode: ${mode}\nTimestamp: ${authTimestamp}`;
}

export function buildPinRequestMessage({ tokenId, authTimestamp }) {
  return `AvaShield Metadata Pin Authorization\nToken ID: ${tokenId}\nTimestamp: ${authTimestamp}`;
}

export function verifyWalletChallenge({
  expectedAddress,
  message,
  signature,
  authTimestamp,
  nowSec = Math.floor(Date.now() / 1000),
}) {
  if (!signature || typeof signature !== "string") {
    const err = new Error("Missing EIP-191 caller authorization signature.");
    err.statusCode = 401;
    throw err;
  }
  const ts = Number(authTimestamp);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > AUTH_WINDOW_SEC) {
    const err = new Error("Caller authorization timestamp expired or invalid.");
    err.statusCode = 401;
    throw err;
  }
  let recovered;
  try {
    recovered = ethers.verifyMessage(message, signature);
  } catch {
    const err = new Error("Malformed caller authorization signature.");
    err.statusCode = 401;
    throw err;
  }
  if (
    expectedAddress &&
    recovered.toLowerCase() !== String(expectedAddress).toLowerCase()
  ) {
    const err = new Error(
      "Unauthorized caller: signature does not match policy/certificate owner."
    );
    err.statusCode = 401;
    throw err;
  }
  return recovered;
}

export function formatSafeHttpError(err) {
  const status = Number(err?.statusCode) || 500;
  if (status >= 400 && status < 500) {
    return {
      status,
      body: {
        error: err?.message || "Invalid request.",
        ...(err?.details ? { details: err.details } : {}),
      },
    };
  }
  if (status === 502 || status === 503) {
    return {
      status,
      body: {
        error: err?.message || "Upstream telemetry or signer service unavailable.",
      },
    };
  }
  return {
    status: 500,
    body: {
      error: "Internal oracle or pinning service error.",
    },
  };
}
