import { ethers } from "ethers";
import {
  CERTIFICATE_CONTRACT_ADDRESS,
  CERTIFICATE_ABI,
  FUJI_NETWORK,
} from "../src/contractConfig.js";
import {
  MAX_JSON_BODY_BYTES,
  buildPinRequestMessage,
  checkRateLimit,
  formatSafeHttpError,
  verifyWalletChallenge,
} from "../lib/apiSecurity.mjs";

const PII_KEY_PATTERN =
  /^(email|phone|mobile|telephone|street|homeaddress|physicaladdress|ssn|cnic|passport|nationalid|ip|ipaddress|holderaddress|holderwallet|owneraddress|recipient|fullname|firstname|lastname)$/i;

const FUJI_RPCS = [
  process.env.FUJI_RPC_URL,
  "https://avalanche-fuji-c-chain-rpc.publicnode.com",
  ...FUJI_NETWORK.rpcUrls,
].filter(Boolean);

function sanitizePublicMetadata(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizePublicMetadata(item))
      .filter((item) => item !== undefined);
  }
  if (value && typeof value === "object") {
    if (
      Object.prototype.hasOwnProperty.call(value, "__proto__") ||
      Object.prototype.hasOwnProperty.call(value, "constructor") ||
      Object.prototype.hasOwnProperty.call(value, "prototype")
    ) {
      const err = new Error("Rejected prototype pollution key.");
      err.statusCode = 400;
      throw err;
    }
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (PII_KEY_PATTERN.test(k)) {
        const err = new Error(`Rejected sensitive or PII metadata field "${k}".`);
        err.statusCode = 400;
        throw err;
      }
      clean[k] = sanitizePublicMetadata(v);
    }
    return clean;
  }
  return value;
}

async function resolveCertificateOwner(tokenId) {
  const net = ethers.Network.from(43113);
  for (const url of FUJI_RPCS) {
    try {
      const provider = new ethers.JsonRpcProvider(url, net, {
        staticNetwork: net,
        batchMaxCount: 1,
      });
      const cert = new ethers.Contract(
        CERTIFICATE_CONTRACT_ADDRESS,
        CERTIFICATE_ABI,
        provider
      );
      return await cert.ownerOf(BigInt(tokenId));
    } catch {
      // Next RPC
    }
  }
  throw new Error("Unable to verify certificate owner on Avalanche Fuji.");
}

export default async function handler(req, res, deps = {}) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const rl = checkRateLimit(req, "pin-metadata", 15, 60_000);
  if (!rl.allowed) {
    return res.status(429).json({
      error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.`,
    });
  }

  let body;
  let sanitizedMetadata;
  try {
    const rawStr =
      typeof req.body === "string"
        ? req.body
        : JSON.stringify(req.body || {});
    if (Buffer.byteLength(rawStr, "utf8") > MAX_JSON_BODY_BYTES) {
      return res.status(413).json({ error: "Metadata payload exceeds 16KB limit." });
    }
    body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    if (!body?.metadata || typeof body.metadata !== "object") {
      return res.status(400).json({ error: "Valid certificate metadata object is required." });
    }
    sanitizedMetadata = sanitizePublicMetadata(body.metadata);

    // Enforce caller signature whenever tokenId + PINATA_JWT active or requireAuth enabled
    const pinataJwt = process.env.PINATA_JWT?.trim();
    if (body.requireAuth || pinataJwt) {
      const parsedTokenId = Number(body.tokenId);
      if (!Number.isInteger(parsedTokenId) || parsedTokenId <= 0) {
        return res.status(400).json({ error: "Valid positive integer tokenId is required." });
      }
      const ownerAddress =
        typeof deps?.resolveOwnerFn === "function"
          ? await deps.resolveOwnerFn(parsedTokenId)
          : await resolveCertificateOwner(parsedTokenId);
      verifyWalletChallenge({
        expectedAddress: ownerAddress,
        message: buildPinRequestMessage({
          tokenId: parsedTokenId,
          authTimestamp: body.authTimestamp,
        }),
        signature: body.authSignature,
        authTimestamp: body.authTimestamp,
      });
    }
  } catch (err) {
    const safe = formatSafeHttpError(err);
    return res.status(safe.status).json(safe.body);
  }

  const pinataJwt = process.env.PINATA_JWT?.trim();
  if (!pinataJwt) {
    return res.status(200).json({
      pinned: false,
      mode: "onchain-base64",
      privacyChecked: true,
      message:
        "PINATA_JWT is not configured; using verifiable on-chain ERC-721 Base64 tokenURI metadata (zero PII).",
    });
  }

  try {
    const pinRes = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${pinataJwt}`,
      },
      body: JSON.stringify({
        pinataMetadata: {
          name: String(body.name || "AvaShield-Certificate").slice(0, 64),
        },
        pinataContent: sanitizedMetadata,
      }),
    });

    if (!pinRes.ok) {
      return res.status(502).json({
        error: `Pinata IPFS upload failed with status ${pinRes.status}.`,
      });
    }

    const pinData = await pinRes.json();
    return res.status(200).json({
      pinned: true,
      mode: "ipfs",
      cid: pinData.IpfsHash,
      ipfsUri: `ipfs://${pinData.IpfsHash}`,
      gatewayUrl: `https://gateway.pinata.cloud/ipfs/${pinData.IpfsHash}`,
    });
  } catch (err) {
    const safe = formatSafeHttpError(err);
    return res.status(safe.status).json(safe.body);
  }
}
