import test from "node:test";
import assert from "node:assert/strict";
import ganache from "ganache";
import { ethers } from "ethers";
import { compileContracts } from "../scripts/compileAll.mjs";
import { signOracleAttestation } from "../lib/oracleService.mjs";
import { analyzeCityWeather } from "../src/utils/weatherAnalyzer.js";

const ONE_DAY = 86400;

async function setupEvm() {
  const gProvider = ganache.provider({
    chain: { chainId: 43113 },
    wallet: { totalAccounts: 5, defaultBalance: 100 },
    logging: { quiet: true },
  });

  const provider = new ethers.BrowserProvider(gProvider, undefined, {
    cacheTimeout: -1,
  });
  const owner = await provider.getSigner(0);
  const user1 = await provider.getSigner(1);
  const user2 = await provider.getSigner(2);
  const attackerEOA = await provider.getSigner(3);

  const oracleWallet = ethers.Wallet.createRandom();
  const compiled = compileContracts(true);

  const certFactory = new ethers.ContractFactory(
    compiled.AvaShieldCertificate.abi,
    compiled.AvaShieldCertificate.bytecode,
    owner
  );
  const cert = await certFactory.deploy();
  await cert.waitForDeployment();
  const certAddress = await cert.getAddress();

  const poolFactory = new ethers.ContractFactory(
    compiled.AvaShieldV2.abi,
    compiled.AvaShieldV2.bytecode,
    owner
  );
  const pool = await poolFactory.deploy(oracleWallet.address, certAddress);
  await pool.waitForDeployment();
  const poolAddress = await pool.getAddress();

  await (await cert.setPoolContract(poolAddress)).wait();

  return {
    gProvider,
    provider,
    compiled,
    owner,
    user1,
    user2,
    attackerEOA,
    oracleWallet,
    cert,
    certAddress,
    pool,
    poolAddress,
  };
}

async function expectRevert(promise, reasonFragment) {
  let failed = false;
  try {
    const res = await promise;
    if (res && typeof res.wait === "function") {
      await res.wait();
    }
  } catch (err) {
    failed = true;
    if (reasonFragment) {
      const msg = `${err?.shortMessage || ""} ${err?.reason || ""} ${err?.message || ""} ${err?.data || ""}`;
      assert.ok(
        msg.includes(reasonFragment) || msg.toLowerCase().includes("revert"),
        `Expected revert mentioning "${reasonFragment}", got: ${msg}`
      );
    }
  }
  assert.ok(failed, `Expected transaction to revert (${reasonFragment || ""})`);
}

test("1. Deployment, ERC-721 interfaces, and access controls", async () => {
  const ctx = await setupEvm();
  try {
    assert.equal(await ctx.cert.supportsInterface("0x01ffc9a7"), true); // ERC-165
    assert.equal(await ctx.cert.supportsInterface("0x80ac58cd"), true); // ERC-721
    assert.equal(await ctx.cert.supportsInterface("0x5b5e139f"), true); // ERC-721Metadata
    assert.equal(await ctx.cert.name(), "AvaShield Climate Certificate");
    assert.equal(await ctx.cert.symbol(), "AVACERT");
    assert.equal(await ctx.pool.oracleSigner(), ctx.oracleWallet.address);

    // Non-owner cannot change oracleSigner or pause or setPoolContract
    await expectRevert(
      ctx.pool.connect(ctx.user1).setOracleSigner(await ctx.user1.getAddress())
    );
    await expectRevert(ctx.pool.connect(ctx.user1).pause());
    await expectRevert(
      ctx.cert.connect(ctx.user1).setPoolContract(await ctx.user1.getAddress())
    );
    // Direct mint outside pool reverts
    await expectRevert(
      ctx.cert
        .connect(ctx.owner)
        .mintPolicyCertificate(
          await ctx.user1.getAddress(),
          99,
          "Lahore",
          "Extreme Heat (°C)",
          40,
          ethers.parseEther("0.2"),
          1000,
          2000
        )
    );
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("2. Pool liquidity, 4x liability reservation, and soulbound Policy NFT", async () => {
  const ctx = await setupEvm();
  try {
    await (await ctx.pool.fundPool({ value: ethers.parseEther("0.20") })).wait();

    // User1 buys 0.05 AVAX policy -> 0.20 AVAX payout reserved
    const buyTx = await ctx.pool
      .connect(ctx.user1)
      .buyPolicy("Swabi/Topi", "Heavy Rainfall (mm)", 50n, 30 * ONE_DAY, {
        value: ethers.parseEther("0.05"),
      });
    await buyTx.wait();

    const stats = await ctx.pool.getPoolStats();
    assert.equal(ethers.formatEther(stats.poolBalance), "0.25");
    assert.equal(ethers.formatEther(stats.reservedLiability), "0.2");
    assert.equal(ethers.formatEther(stats.freeLiquidity), "0.05");
    assert.equal(Number(stats.activePolicies), 1);

    // Policy #2 requiring 0.20 AVAX payout fails because freeLiquidity (0.05) + msg.value (0.05) = 0.10 < 0.20
    await expectRevert(
      ctx.pool
        .connect(ctx.user2)
        .buyPolicy("Multan", "Extreme Heat (°C)", 42n, 30 * ONE_DAY, {
          value: ethers.parseEther("0.05"),
        })
    );

    // Owner cannot withdraw reserved liquidity
    await expectRevert(
      ctx.pool.withdrawExcessLiquidity(
        await ctx.owner.getAddress(),
        ethers.parseEther("0.10")
      )
    );

    // Owner CAN withdraw unreserved free liquidity (0.05 AVAX)
    await (
      await ctx.pool.withdrawExcessLiquidity(
        await ctx.owner.getAddress(),
        ethers.parseEther("0.05")
      )
    ).wait();

    // Verify Policy NFT ownership, metadata, and soulbound restriction
    const user1Addr = await ctx.user1.getAddress();
    const tokenId = await ctx.cert.policyCertTokenId(1n);
    assert.equal(Number(tokenId), 1);
    assert.equal(await ctx.cert.ownerOf(tokenId), user1Addr);
    assert.equal(await ctx.cert.isTransferable(tokenId), false);

    const uri = await ctx.cert.tokenURI(tokenId);
    assert.ok(uri.startsWith("data:application/json;base64,"));
    const json = JSON.parse(
      Buffer.from(uri.replace("data:application/json;base64,", ""), "base64").toString("utf8")
    );
    assert.equal(json.name, "AvaShield Policy Certificate #1");
    assert.ok(json.image.startsWith("data:image/svg+xml;base64,"));

    // Soulbound NFT transfer & approve must revert
    await expectRevert(
      ctx.cert
        .connect(ctx.user1)
        .transferFrom(user1Addr, await ctx.user2.getAddress(), tokenId)
    );
    await expectRevert(
      ctx.cert.connect(ctx.user1).approve(await ctx.user2.getAddress(), tokenId)
    );
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("3. Oracle attestation verification, replay protection, and Claim Receipt NFT", async () => {
  const ctx = await setupEvm();
  try {
    await (await ctx.pool.fundPool({ value: ethers.parseEther("1.0") })).wait();
    const user1Addr = await ctx.user1.getAddress();

    await (
      await ctx.pool
        .connect(ctx.user1)
        .buyPolicy("Multan", "Extreme Heat (°C)", 40n, 30 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        })
    ).wait();

    const latestBlock = await ctx.provider.getBlock("latest");
    const nowTs = Number(latestBlock.timestamp);
    const dataSourceHash = ethers.keccak256(ethers.toUtf8Bytes("OPEN_METEO_TEST"));

    // Digest computed in JS matches Solidity computeAttestationDigest exactly
    const signed = await signOracleAttestation(ctx.oracleWallet.privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: user1Addr,
      city: "Multan",
      hazardType: "Extreme Heat (°C)",
      observedValue: 46,
      observedTimestamp: nowTs,
      dataSourceHash,
      isSimulated: false,
    });
    const solDigest = await ctx.pool.computeAttestationDigest(
      1n,
      user1Addr,
      "Multan",
      "Extreme Heat (°C)",
      46n,
      BigInt(nowTs),
      dataSourceHash,
      false
    );
    assert.equal(signed.ethSignedHash, solDigest);

    // Forged signature (signed by attacker wallet) must revert
    const forged = await signOracleAttestation(ethers.Wallet.createRandom().privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: user1Addr,
      city: "Multan",
      hazardType: "Extreme Heat (°C)",
      observedValue: 46,
      observedTimestamp: nowTs,
      dataSourceHash,
      isSimulated: false,
    });
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 46n, BigInt(nowTs), dataSourceHash, false, forged.signature)
    );

    // Non-breaching reading (< 40) signed by oracle must still revert on-chain
    const nonBreach = await signOracleAttestation(ctx.oracleWallet.privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: user1Addr,
      city: "Multan",
      hazardType: "Extreme Heat (°C)",
      observedValue: 35,
      observedTimestamp: nowTs,
      dataSourceHash,
      isSimulated: false,
    });
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 35n, BigInt(nowTs), dataSourceHash, false, nonBreach.signature)
    );

    // Stale attestation (> 1 hour old) must revert
    const staleTs = nowTs - 4000;
    const staleSig = await signOracleAttestation(ctx.oracleWallet.privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: user1Addr,
      city: "Multan",
      hazardType: "Extreme Heat (°C)",
      observedValue: 46,
      observedTimestamp: staleTs,
      dataSourceHash,
      isSimulated: false,
    });
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 46n, BigInt(staleTs), dataSourceHash, false, staleSig.signature)
    );

    // Valid oracle attestation pays 0.40 AVAX and mints Claim Receipt NFT
    const balBefore = await ctx.provider.getBalance(user1Addr);
    const tx = await ctx.pool
      .connect(ctx.user2) // Even a third party/relayer can submit a valid oracle claim, funds go strictly to policy.holder!
      .claimWithAttestation(1n, 46n, BigInt(nowTs), dataSourceHash, false, signed.signature, {
        gasLimit: 1_200_000n,
      });
    const rec = await tx.wait();
    const balAfter = await ctx.provider.getBalance(user1Addr, rec.blockNumber);

    assert.equal(balAfter - balBefore, ethers.parseEther("0.4"));

    const receiptId = await ctx.cert.claimReceiptTokenId(1n);
    assert.equal(Number(receiptId), 2);
    const verified = await ctx.cert.verifyCertificate(receiptId);
    assert.equal(verified.valid, true);
    assert.equal(verified.currentOwner, user1Addr);
    assert.equal(Number(verified.data.certType), 1); // ClaimReceipt
    assert.equal(Number(verified.data.observedValue), 46);
    assert.equal(verified.data.attestationHash, solDigest);

    // Replay / duplicate claim attempt reverts
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 46n, BigInt(nowTs), dataSourceHash, false, signed.signature)
    );
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("4. Reentrancy attack blocked by ReentrancyGuard & CEI", async () => {
  const ctx = await setupEvm();
  try {
    await (await ctx.pool.fundPool({ value: ethers.parseEther("2.0") })).wait();

    const attackerFactory = new ethers.ContractFactory(
      ctx.compiled.ReentrantAttacker.abi,
      ctx.compiled.ReentrantAttacker.bytecode,
      ctx.attackerEOA
    );
    const attacker = await attackerFactory.deploy(ctx.poolAddress);
    await attacker.waitForDeployment();
    const attackerAddress = await attacker.getAddress();

    await (
      await attacker.buy("Karachi", "Heavy Rainfall (mm)", 50n, 30 * ONE_DAY, {
        value: ethers.parseEther("0.1"),
      })
    ).wait();

    const latestBlock = await ctx.provider.getBlock("latest");
    const nowTs = Number(latestBlock.timestamp);
    const dataSourceHash = ethers.keccak256(ethers.toUtf8Bytes("REENTRANCY_TEST"));

    const signed = await signOracleAttestation(ctx.oracleWallet.privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: attackerAddress,
      city: "Karachi",
      hazardType: "Heavy Rainfall (mm)",
      observedValue: 65,
      observedTimestamp: nowTs,
      dataSourceHash,
      isSimulated: false,
    });

    await (
      await attacker.attack(65n, BigInt(nowTs), dataSourceHash, signed.signature, {
        gasLimit: 1_200_000n,
      })
    ).wait();

    assert.equal(await attacker.reentrancyAttempted(), true);
    assert.equal(await attacker.reentrancySucceeded(), false);
    assert.equal(
      ethers.formatEther(await ctx.provider.getBalance(attackerAddress)),
      "0.4"
    );
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("5. Policy expiration releases reserved liquidity & emergency pause works", async () => {
  const ctx = await setupEvm();
  try {
    await (await ctx.pool.fundPool({ value: ethers.parseEther("1.0") })).wait();
    const user1Addr = await ctx.user1.getAddress();

    await (
      await ctx.pool
        .connect(ctx.user1)
        .buyPolicy("Lahore", "Extreme Heat (°C)", 40n, 7 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        })
    ).wait();

    // Pause blocks buyPolicy
    await (await ctx.pool.pause()).wait();
    await expectRevert(
      ctx.pool
        .connect(ctx.user2)
        .buyPolicy("Lahore", "Extreme Heat (°C)", 40n, 7 * ONE_DAY, {
          value: ethers.parseEther("0.05"),
        })
    );
    await (await ctx.pool.unpause()).wait();

    // Fast-forward EVM clock past 7-day expiry
    await ctx.gProvider.send("evm_increaseTime", [8 * ONE_DAY]);
    await ctx.gProvider.send("evm_mine", []);

    const latestBlock = await ctx.provider.getBlock("latest");
    const nowTs = Number(latestBlock.timestamp);
    const dataSourceHash = ethers.keccak256(ethers.toUtf8Bytes("EXPIRED_TEST"));

    const signed = await signOracleAttestation(ctx.oracleWallet.privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: user1Addr,
      city: "Lahore",
      hazardType: "Extreme Heat (°C)",
      observedValue: 45,
      observedTimestamp: nowTs,
      dataSourceHash,
      isSimulated: false,
    });

    // Claiming expired policy reverts
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 45n, BigInt(nowTs), dataSourceHash, false, signed.signature)
    );

    // Expire releases 0.40 AVAX reserved liability back to pool
    await (await ctx.pool.expirePolicy(1n)).wait();
    const stats = await ctx.pool.getPoolStats();
    assert.equal(ethers.formatEther(stats.reservedLiability), "0.0");
    assert.equal(Number(stats.activePolicies), 0);
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("6. Weather risk analyzer classifies heat and flood regimes accurately", () => {
  const heatCritical = analyzeCityWeather(
    { name: "Sukkur" },
    {
      temperature: 44.2,
      humidity: 35,
      precipitation: 0,
      daily: [{ date: "2026-06-01", maxTemp: 46, rainSum: 0 }],
    }
  );
  assert.equal(heatCritical.riskLevel, "Critical");
  assert.equal(heatCritical.suggestedHazard, "Extreme Heat (°C)");

  const floodCritical = analyzeCityWeather(
    { name: "Swabi/Topi" },
    {
      temperature: 26,
      humidity: 88,
      precipitation: 18,
      daily: [{ date: "2026-08-15", maxTemp: 29, rainSum: 64 }],
    }
  );
  assert.equal(floodCritical.riskLevel, "Critical");
  assert.equal(floodCritical.suggestedHazard, "Heavy Rainfall (mm)");
});
