const PII_KEY_PATTERN =
  /^(email|phone|mobile|telephone|street|homeaddress|physicaladdress|ssn|cnic|passport|nationalid|ip|ipaddress|holderaddress|holderwallet|owneraddress|recipient|fullname|firstname|lastname)$/i;

function sanitizePublicMetadata(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizePublicMetadata(item))
      .filter((item) => item !== undefined);
  }
  if (value && typeof value === "object") {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (PII_KEY_PATTERN.test(k)) {
        throw new Error(`Rejected sensitive or PII metadata field "${k}".`);
      }
      clean[k] = sanitizePublicMetadata(v);
    }
    return clean;
  }
  return value;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  let body;
  let sanitizedMetadata;
  try {
    body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    if (!body?.metadata) {
      return res.status(400).json({ error: "Missing metadata payload." });
    }
    sanitizedMetadata = sanitizePublicMetadata(body.metadata);
  } catch (err) {
    return res.status(400).json({
      error: err?.message || "Invalid or unsafe certificate metadata payload.",
    });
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
        pinataMetadata: { name: body.name || "AvaShield-Certificate" },
        pinataContent: sanitizedMetadata,
      }),
    });

    if (!pinRes.ok) {
      const errText = await pinRes.text();
      return res.status(502).json({
        error: `Pinata IPFS upload failed (${pinRes.status}): ${errText}`,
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
    return res.status(500).json({
      error: err?.message || "IPFS metadata pinning failed.",
    });
  }
}
