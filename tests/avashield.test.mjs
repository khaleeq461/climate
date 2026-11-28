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

async function expectRevert(promise, label) {
  let failed = false;
  try {
    const res = await promise;
    if (res && typeof res.wait === "function") {
      await res.wait();
    }
  } catch {
    failed = true;
  }
  assert.ok(failed, `Expected transaction to revert (${label || ""})`);
}

test("1. OpenZeppelin AccessControl, ERC-721 interfaces, and unauthorized guards", async () => {
  const ctx = await setupEvm();
  try {
    assert.equal(await ctx.cert.supportsInterface("0x01ffc9a7"), true); // ERC-165
    assert.equal(await ctx.cert.supportsInterface("0x80ac58cd"), true); // ERC-721
    assert.equal(await ctx.cert.supportsInterface("0x5b5e139f"), true); // ERC-721Metadata
    assert.equal(await ctx.cert.name(), "AvaShield Climate Certificate");
    assert.equal(await ctx.cert.symbol(), "AVACERT");

    const ORACLE_ROLE = await ctx.pool.ORACLE_ROLE();
    const PAUSER_ROLE = await ctx.pool.PAUSER_ROLE();
    assert.equal(await ctx.pool.hasRole(ORACLE_ROLE, ctx.oracleWallet.address), true);
    assert.equal(await ctx.pool.hasRole(PAUSER_ROLE, await ctx.owner.getAddress()), true);

    await expectRevert(
      ctx.pool.connect(ctx.user1).setOracleSigner(await ctx.user1.getAddress()),
      "non-admin setOracleSigner"
    );
    await expectRevert(ctx.pool.connect(ctx.user1).pause(), "non-pauser pause");
    await expectRevert(
      ctx.cert.connect(ctx.user1).setPoolContract(await ctx.user1.getAddress()),
      "non-admin setPoolContract"
    );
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
        ),
      "direct mint without POOL_ROLE"
    );
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("2. Actuarial tiered payouts, adverse selection floors, exposure caps, and Soulbound NFT", async () => {
  const ctx = await setupEvm();
  try {
    // Actuarial tier math checks
    const [tailHeatCov, tailHeatMult] = await ctx.pool.calculateCoverage(
      "Extreme Heat (°C)",
      40n,
      ethers.parseEther("0.02")
    );
    assert.equal(Number(tailHeatMult), 40000); // 4.0x
    assert.equal(ethers.formatEther(tailHeatCov), "0.08");

    const [modRainCov, modRainMult] = await ctx.pool.calculateCoverage(
      "Heavy Rainfall (mm)",
      35n,
      ethers.parseEther("0.02")
    );
    assert.equal(Number(modRainMult), 25000); // 2.5x
    assert.equal(ethers.formatEther(modRainCov), "0.05");

    // Adverse selection floor (< 35C heat or < 30mm rain) must revert
    await expectRevert(
      ctx.pool.calculateCoverage("Extreme Heat (°C)", 25n, ethers.parseEther("0.02")),
      "below heat floor"
    );
    await expectRevert(
      ctx.pool.calculateCoverage("Heavy Rainfall (mm)", 15n, ethers.parseEther("0.02")),
      "below rain floor"
    );

    // Seed pool with 0.08 AVAX
    await (await ctx.pool.fundPool({ value: ethers.parseEther("0.08") })).wait();

    // User1 buys 0.02 AVAX tail-risk policy -> 0.08 AVAX payout = 80% of 0.10 AVAX post-premium pool (passes 80% single-policy & 90% utilization caps)
    await (
      await ctx.pool
        .connect(ctx.user1)
        .buyPolicy("Swabi/Topi", "Heavy Rainfall (mm)", 50n, 30 * ONE_DAY, {
          value: ethers.parseEther("0.02"),
        })
    ).wait();

    const stats = await ctx.pool.getPoolStats();
    assert.equal(ethers.formatEther(stats.poolBalance), "0.1");
    assert.equal(ethers.formatEther(stats.reservedLiability), "0.08");
    assert.equal(ethers.formatEther(stats.freeLiquidity), "0.02");
    assert.equal(Number(stats.activePolicies), 1);

    // Policy #2 exceeding freeLiquidity or 90% pool utilization reverts
    await expectRevert(
      ctx.pool
        .connect(ctx.user2)
        .buyPolicy("Multan", "Extreme Heat (°C)", 42n, 30 * ONE_DAY, {
          value: ethers.parseEther("0.01"),
        }),
      "exceeds free liquidity / utilization cap"
    );

    // Cannot withdraw reserved liability
    await expectRevert(
      ctx.pool.withdrawExcessLiquidity(
        await ctx.owner.getAddress(),
        ethers.parseEther("0.05")
      ),
      "withdraw reserved funds"
    );

    // Verify PolicyStatus.Active (0) & Soulbound Policy NFT
    const pol = await ctx.pool.policies(1n);
    assert.equal(Number(pol.status), 0); // PolicyStatus.Active

    const user1Addr = await ctx.user1.getAddress();
    const tokenId = await ctx.cert.policyCertTokenId(1n);
    assert.equal(await ctx.cert.ownerOf(tokenId), user1Addr);
    assert.equal(await ctx.cert.isTransferable(tokenId), false);

    const uri = await ctx.cert.tokenURI(tokenId);
    assert.ok(uri.startsWith("data:application/json;base64,"));

    await expectRevert(
      ctx.cert
        .connect(ctx.user1)
        .transferFrom(user1Addr, await ctx.user2.getAddress(), tokenId),
      "soulbound transferFrom"
    );
    await expectRevert(
      ctx.cert.connect(ctx.user1).approve(await ctx.user2.getAddress(), tokenId),
      "soulbound approve"
    );
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("3. Owner-only claims, oracle ECDSA attestation, replay guard, and Claim Receipt NFT", async () => {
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

    // Requirement #10: Non-owner (user2) CANNOT claim user1's policy even with valid oracle signature
    await expectRevert(
      ctx.pool
        .connect(ctx.user2)
        .claimWithAttestation(1n, 46n, BigInt(nowTs), dataSourceHash, false, signed.signature, {
          gasLimit: 1_200_000n,
        }),
      "non-owner claim attempt"
    );

    // Forged signature signed by unauthorized key reverts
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
        .claimWithAttestation(1n, 46n, BigInt(nowTs), dataSourceHash, false, forged.signature),
      "forged oracle signature"
    );

    // Below-threshold reading reverts
    const nonBreach = await signOracleAttestation(ctx.oracleWallet.privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: user1Addr,
      city: "Multan",
      hazardType: "Extreme Heat (°C)",
      observedValue: 38,
      observedTimestamp: nowTs,
      dataSourceHash,
      isSimulated: false,
    });
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 38n, BigInt(nowTs), dataSourceHash, false, nonBreach.signature),
      "non-breach reading"
    );

    // Policy owner claims with valid oracle signature -> receives 0.40 AVAX & Claim Receipt NFT
    const balBefore = await ctx.provider.getBalance(user1Addr);
    const tx = await ctx.pool
      .connect(ctx.user1)
      .claimWithAttestation(1n, 46n, BigInt(nowTs), dataSourceHash, false, signed.signature, {
        gasLimit: 1_200_000n,
      });
    const rec = await tx.wait();
    const balAfter = await ctx.provider.getBalance(user1Addr, rec.blockNumber);
    const gasPaid = rec.gasUsed * rec.gasPrice;

    assert.equal(balAfter - balBefore + gasPaid, ethers.parseEther("0.4"));

    const polAfter = await ctx.pool.policies(1n);
    assert.equal(Number(polAfter.status), 1); // PolicyStatus.Claimed

    const receiptId = await ctx.cert.claimReceiptTokenId(1n);
    assert.equal(Number(receiptId), 2);
    const verified = await ctx.cert.verifyCertificate(receiptId);
    assert.equal(verified.valid, true);
    assert.equal(verified.currentOwner, user1Addr);
    assert.equal(Number(verified.data.certType), 1); // ClaimReceipt

    // Duplicate claim / replay attack reverts
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 46n, BigInt(nowTs), dataSourceHash, false, signed.signature),
      "duplicate claim replay"
    );
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("4. Reentrancy attack blocked by OpenZeppelin ReentrancyGuard & CEI", async () => {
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

test("5. Policy expiration, status transition, and OpenZeppelin Pausable", async () => {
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

    await (await ctx.pool.pause()).wait();
    await expectRevert(
      ctx.pool
        .connect(ctx.user2)
        .buyPolicy("Lahore", "Extreme Heat (°C)", 40n, 7 * ONE_DAY, {
          value: ethers.parseEther("0.05"),
        }),
      "buyPolicy while paused"
    );
    await (await ctx.pool.unpause()).wait();

    // Advance EVM clock beyond 7-day expiry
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

    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 45n, BigInt(nowTs), dataSourceHash, false, signed.signature),
      "claim expired policy"
    );

    await (await ctx.pool.expirePolicy(1n)).wait();
    const expiredPol = await ctx.pool.policies(1n);
    assert.equal(Number(expiredPol.status), 2); // PolicyStatus.Expired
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
