export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const pinataJwt = process.env.PINATA_JWT?.trim();
  if (!pinataJwt) {
    return res.status(200).json({
      pinned: false,
      mode: "onchain-base64",
      message:
        "PINATA_JWT is not configured; using verifiable on-chain ERC-721 Base64 tokenURI metadata.",
    });
  }

  try {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const { name, metadata } = body;
    if (!metadata) {
      return res.status(400).json({ error: "Missing metadata payload." });
    }

    const pinRes = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${pinataJwt}`,
      },
      body: JSON.stringify({
        pinataMetadata: { name: name || "AvaShield-Certificate" },
        pinataContent: metadata,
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
