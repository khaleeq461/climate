import test from "node:test";
import assert from "node:assert/strict";
import ganache from "ganache";
import { ethers } from "ethers";
import { compileContracts } from "../scripts/compileAll.mjs";
import {
  signOracleAttestation,
  verifyPolicyCoordinates,
  generateOracleAttestationPayload,
  getOracleHealthStatus,
} from "../lib/oracleService.mjs";
import {
  analyzeCityWeather,
  fetchCityForecast,
  resolveUserLocationDetails,
} from "../src/utils/weatherAnalyzer.js";
import { PAKISTAN_CITIES } from "../src/constants/climateData.js";
import pinMetadataHandler from "../api/pin-metadata.js";
import oracleAttestHandler from "../api/oracle-attest.js";
import { resetRateLimitsForTest } from "../lib/apiSecurity.mjs";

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
  assert.equal(floodCritical.methodology.humidityBonus, 0);
  assert.equal(floodCritical.methodology.rainWeightPct, 100);
});

test("7. UTC observed vs forecast boundary, methodology transparency, and anti-spoof coordinates", async () => {
  const samplePayload = {
    latitude: 30.16,
    longitude: 71.52,
    elevation: 122,
    timezone_abbreviation: "GMT",
    current: {
      time: "2026-11-28T11:00",
      temperature_2m: 34.5,
      apparent_temperature: 38.2,
      relative_humidity_2m: 72,
      precipitation: 0.4,
      rain: 0.4,
      wind_speed_10m: 11.2,
      surface_pressure: 1008.4,
    },
    hourly: {
      time: ["2026-11-28T09:00", "2026-11-28T10:00", "2026-11-28T11:00", "2026-11-28T12:00"],
      temperature_2m: [31.0, 33.2, 34.5, 36.1],
      precipitation: [0, 0.2, 0.4, 2.0],
    },
    daily: {
      time: ["2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"],
      temperature_2m_max: [35.0, 36.0, 37.5, 41.0],
      precipitation_sum: [0, 1.2, 0.4, 0],
    },
  };

  const parsed = await fetchCityForecast(
    { name: "Multan", lat: 30.16, lon: 71.52, elevation: "122m" },
    async () => ({ ok: true, json: async () => samplePayload })
  );

  assert.equal(parsed.observedAtIso, "2026-11-28T11:00:00Z");
  assert.equal(parsed.historical.length, 2); // strictly past completed dates
  assert.equal(parsed.daily.length, 2); // today + future forecast only
  assert.equal(parsed.historicalHourly.length, 3); // strictly <= 11:00Z, excludes 12:00Z forecast

  const risk = analyzeCityWeather({ name: "Multan" }, parsed);
  assert.equal(risk.observedTemp, 34.5);
  assert.equal(risk.peakTemp5d, 41);
  assert.equal(risk.methodology.humidityBonus, 8); // peak >= 32C & humidity >= 65%
  assert.equal(risk.riskScore, 100);

  // Embedded on-chain coordinate extraction + anti-spoofing check
  const gpsCoords = await verifyPolicyCoordinates("Topi (34.07, 72.62)");
  assert.equal(gpsCoords.lat, 34.07);
  assert.equal(gpsCoords.lon, 72.62);
  assert.equal(gpsCoords.coordSource, "onchain-policy-coordinates");

  await assert.rejects(
    () => verifyPolicyCoordinates("Multan", 24.86, 67.01),
    (err) => err.statusCode === 400
  );
  await assert.rejects(
    () => verifyPolicyCoordinates("CustomHub", -95, 200),
    (err) => err.statusCode === 400
  );
  // Rejects unverified client coordinate fallback when city string lacks coordinates
  await assert.rejects(
    () => verifyPolicyCoordinates("My Location", 36.5, -116.9),
    (err) => err.statusCode === 400
  );
});

test("8. End-to-end backend oracle pipeline: timestamp/threshold checks -> signed attestation -> on-chain verification", async () => {
  const ctx = await setupEvm();
  try {
    await (await ctx.pool.fundPool({ value: ethers.parseEther("1.0") })).wait();
    const user1Addr = await ctx.user1.getAddress();

    await (
      await ctx.pool
        .connect(ctx.user1)
        .buyPolicy("Lahore", "Extreme Heat (°C)", 40n, 30 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        })
    ).wait();

    const latestBlock = await ctx.provider.getBlock("latest");
    const nowTs = Number(latestBlock.timestamp);
    const rpcQueryFn = async (fn) => fn(ctx.provider);

    // A) Stale Open-Meteo timestamp (> 3600s old) must fail with 502
    const staleIso = new Date((nowTs - 4000) * 1000).toISOString().slice(0, 16);
    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "live",
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
          weatherFetchFn: async () => ({
            ok: true,
            json: async () => ({
              latitude: 31.52,
              longitude: 74.35,
              current: { time: staleIso, temperature_2m: 44, precipitation: 0 },
            }),
          }),
        }),
      (err) => err.statusCode === 502
    );

    // B) Future upstream timestamp (+600s) must fail with 502
    const futureIso = new Date((nowTs + 600) * 1000).toISOString().slice(0, 16);
    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "live",
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
          weatherFetchFn: async () => ({
            ok: true,
            json: async () => ({
              latitude: 31.52,
              longitude: 74.35,
              current: { time: futureIso, temperature_2m: 44, precipitation: 0 },
            }),
          }),
        }),
      (err) => err.statusCode === 502
    );

    // C) Below-threshold live observation must fail with 422
    const freshIso = new Date(nowTs * 1000).toISOString().slice(0, 16);
    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "live",
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
          weatherFetchFn: async () => ({
            ok: true,
            json: async () => ({
              latitude: 31.52,
              longitude: 74.35,
              current: { time: freshIso, temperature_2m: 36.2, precipitation: 0 },
            }),
          }),
        }),
      (err) => err.statusCode === 422 && err.details.observedValue === 36.2
    );

    // D) Controlled simulation mode explicitly marks TEST_SIMULATION (requires explicit allowSimulation opt-in)
    const simAtt = await generateOracleAttestationPayload({
      policyId: 1,
      mode: "simulate",
      simulatedObservedValue: 50,
      contractAddress: ctx.poolAddress,
      oraclePrivateKey: ctx.oracleWallet.privateKey,
      allowSimulation: true,
      rpcQueryFn,
      nowFn: () => nowTs,
    });
    assert.equal(simAtt.eventType, "TEST_SIMULATION");
    assert.equal(simAtt.isSimulated, true);
    assert.ok(simAtt.simulationNotice.includes("TEST SIMULATION"));

    // E) Verified breaching observation -> backend signs -> AvaShieldV2 claim & payout
    const liveAtt = await generateOracleAttestationPayload({
      policyId: 1,
      mode: "live",
      contractAddress: ctx.poolAddress,
      oraclePrivateKey: ctx.oracleWallet.privateKey,
      rpcQueryFn,
      nowFn: () => nowTs,
      weatherFetchFn: async () => ({
        ok: true,
        json: async () => ({
          latitude: 31.52,
          longitude: 74.35,
          current: { time: freshIso, temperature_2m: 43.7, precipitation: 0 },
        }),
      }),
    });
    assert.equal(liveAtt.eventType, "VERIFIED_LIVE_OBSERVATION");
    assert.equal(liveAtt.isSimulated, false);
    assert.equal(liveAtt.observedValue, 43);
    assert.equal(liveAtt.validityWindow.maxAgeSeconds, 3600);

    const balBefore = await ctx.provider.getBalance(user1Addr);
    const tx = await ctx.pool
      .connect(ctx.user1)
      .claimWithAttestation(
        BigInt(liveAtt.policyId),
        BigInt(liveAtt.observedValue),
        BigInt(liveAtt.observedTimestamp),
        liveAtt.dataSourceHash,
        liveAtt.isSimulated,
        liveAtt.signature,
        { gasLimit: 1_200_000n }
      );
    const rec = await tx.wait();
    const balAfter = await ctx.provider.getBalance(user1Addr, rec.blockNumber);
    const gasPaid = rec.gasUsed * rec.gasPrice;
    assert.equal(balAfter - balBefore + gasPaid, ethers.parseEther("0.4"));

    const receiptId = await ctx.cert.claimReceiptTokenId(1n);
    const verified = await ctx.cert.verifyCertificate(receiptId);
    assert.equal(verified.data.isSimulated, false);

    // F) Duplicate request rejected after on-chain settlement
    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "live",
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
        }),
      (err) => err.statusCode === 409
    );

    // G) Cumulative 24h rainfall aggregation inside [createdAt, feedObservedTimestamp] only
    await (
      await ctx.pool
        .connect(ctx.user1)
        .buyPolicy("Swabi/Topi", "Heavy Rainfall (mm)", 50n, 30 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        })
    ).wait();
    const rainBlock = await ctx.provider.getBlock("latest");
    const rainNow = Math.ceil((Number(rainBlock.timestamp) + 120) / 60) * 60;
    const t0Iso = new Date((rainNow - 7200) * 1000).toISOString().slice(0, 16);
    const t1Iso = new Date(rainNow * 1000).toISOString().slice(0, 16);
    const futureRainIso = new Date((rainNow + 3600) * 1000).toISOString().slice(0, 16);
    const rainAtt = await generateOracleAttestationPayload({
      policyId: 2,
      mode: "live",
      contractAddress: ctx.poolAddress,
      oraclePrivateKey: ctx.oracleWallet.privateKey,
      rpcQueryFn,
      nowFn: () => rainNow,
      weatherFetchFn: async () => ({
        ok: true,
        json: async () => ({
          latitude: 34.12,
          longitude: 72.47,
          current: { time: t1Iso, temperature_2m: 25, precipitation: 14 },
          hourly: {
            // t0 is BEFORE policy.createdAt -> excluded!
            // futureRainIso is AFTER feedObservedTimestamp -> excluded!
            time: [t0Iso, t1Iso, futureRainIso],
            temperature_2m: [24, 25, 26],
            precipitation: [45, 55, 80],
          },
        }),
      }),
    });
    assert.equal(rainAtt.observedValue, 55); // Strictly post-createdAt & non-future (55mm, NOT 45+55+80)
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("9. Live Open-Meteo HTTPS telemetry and server-only Oracle health check", async () => {
  const live = await fetchCityForecast(PAKISTAN_CITIES[0]);
  assert.equal(typeof live.temperature, "number");
  assert.equal(typeof live.precipitation, "number");
  assert.ok(live.observedAtIso.endsWith("Z"));
  assert.ok(live.historical.length >= 2);
  assert.ok(live.historicalHourly.length >= 1);
  assert.ok(live.daily.length >= 3);

  const analysis = analyzeCityWeather(PAKISTAN_CITIES[0], live);
  assert.ok(analysis.riskScore >= 5 && analysis.riskScore <= 100);
  assert.ok(analysis.methodology.formula.includes("HumidityBonus"));

  const loc = await resolveUserLocationDetails(30.16, 71.52);
  assert.match(loc.name, /\(30\.16, 71\.52\)$/);

  const testSigner = ethers.Wallet.createRandom();
  const health = await getOracleHealthStatus({
    oraclePrivateKey: testSigner.privateKey,
  });
  assert.equal(health.status, "operational");
  assert.equal(health.oracleSigner, testSigner.address);
  assert.equal("privateKey" in health, false);
  assert.equal(health.supportedRegions.length, PAKISTAN_CITIES.length);
});

test("10. ERC-721 Policy & Claim Receipt NFT ecosystem, zero PII metadata, non-transferability, non-bypass, and duplicate guards", async () => {
  const ctx = await setupEvm();
  try {
    await (await ctx.pool.fundPool({ value: ethers.parseEther("1.0") })).wait();
    const user1Addr = await ctx.user1.getAddress();
    const user2Addr = await ctx.user2.getAddress();

    // Purchase policy #1 -> Policy NFT #1 auto-minted
    await (
      await ctx.pool
        .connect(ctx.user1)
        .buyPolicy("Karachi", "Heavy Rainfall (mm)", 50n, 14 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        })
    ).wait();

    const policyNftId = Number(await ctx.cert.policyCertTokenId(1n));
    assert.equal(policyNftId, 1);

    // Check full Policy NFT public metadata + zero PII
    const polUri = await ctx.cert.tokenURI(1n);
    assert.ok(polUri.startsWith("data:application/json;base64,"));
    const polMeta = JSON.parse(Buffer.from(polUri.split(",")[1], "base64").toString("utf8"));
    const traitMap = Object.fromEntries(polMeta.attributes.map((a) => [a.trait_type, a.value]));
    assert.equal(traitMap["Policy ID"], 1);
    assert.equal(traitMap["Coverage Type"], "Heavy Rainfall (mm)");
    assert.equal(traitMap["Amount (Wei)"], ethers.parseEther("0.4").toString());
    assert.equal(traitMap["Policy Status"], "Active");
    assert.ok(traitMap["Purchase Date (Unix)"] > 0);
    assert.ok(traitMap["Expiration Date (Unix)"] > traitMap["Purchase Date (Unix)"]);
    assert.equal(traitMap["Pool Contract"].toLowerCase(), ctx.poolAddress.toLowerCase());
    assert.equal(traitMap["Certificate Contract"].toLowerCase(), ctx.certAddress.toLowerCase());
    assert.equal(traitMap["Soulbound"], "true");
    assert.equal(polUri.toLowerCase().includes(user1Addr.toLowerCase().slice(2)), false);

    // Full soulbound checks: transferFrom, safeTransferFrom, approve, setApprovalForAll must ALL revert
    await expectRevert(
      ctx.cert.connect(ctx.user1).transferFrom(user1Addr, user2Addr, 1n),
      "transferFrom soulbound"
    );
    await expectRevert(
      ctx.cert.connect(ctx.user1)["safeTransferFrom(address,address,uint256)"](user1Addr, user2Addr, 1n),
      "safeTransferFrom soulbound"
    );
    await expectRevert(
      ctx.cert.connect(ctx.user1).approve(user2Addr, 1n),
      "approve soulbound"
    );
    await expectRevert(
      ctx.cert.connect(ctx.user1).setApprovalForAll(user2Addr, true),
      "setApprovalForAll soulbound"
    );

    // NFT ownership NEVER bypasses contract eligibility or duplicate mint guards
    const POOL_ROLE = await ctx.cert.POOL_ROLE();
    await (await ctx.cert.grantRole(POOL_ROLE, await ctx.owner.getAddress())).wait();
    await expectRevert(
      ctx.cert.mintPolicyCertificate(
        user1Addr,
        1n,
        "Karachi",
        "Heavy Rainfall (mm)",
        50n,
        ethers.parseEther("0.4"),
        1000n,
        2000n
      ),
      "duplicate Policy Certificate for same policyId"
    );

    // Settle claim -> Claim Receipt NFT #2 minted strictly after payout
    const latestBlock = await ctx.provider.getBlock("latest");
    const nowTs = Number(latestBlock.timestamp);
    const dataSourceHash = ethers.keccak256(ethers.toUtf8Bytes("NFT_ECOSYSTEM_TEST"));
    const signed = await signOracleAttestation(ctx.oracleWallet.privateKey, {
      chainId: 43113,
      contractAddress: ctx.poolAddress,
      policyId: 1,
      holder: user1Addr,
      city: "Karachi",
      hazardType: "Heavy Rainfall (mm)",
      observedValue: 62,
      observedTimestamp: nowTs,
      dataSourceHash,
      isSimulated: false,
    });

    await (
      await ctx.pool
        .connect(ctx.user1)
        .claimWithAttestation(1n, 62n, BigInt(nowTs), dataSourceHash, false, signed.signature, {
          gasLimit: 1_200_000n,
        })
    ).wait();

    const receiptId = Number(await ctx.cert.claimReceiptTokenId(1n));
    assert.equal(receiptId, 2);

    // Duplicate Claim Receipt mint blocked
    await expectRevert(
      ctx.cert.mintClaimReceipt(
        user1Addr,
        1n,
        "Karachi",
        "Heavy Rainfall (mm)",
        50n,
        ethers.parseEther("0.4"),
        62n,
        BigInt(nowTs),
        signed.ethSignedHash,
        false
      ),
      "duplicate Claim Receipt for same policyId"
    );

    // Claim Receipt tokenURI reflects updated Claimed status + Claim Reference + zero PII
    const claimUri = await ctx.cert.tokenURI(2n);
    const claimMeta = JSON.parse(Buffer.from(claimUri.split(",")[1], "base64").toString("utf8"));
    const claimTraits = Object.fromEntries(claimMeta.attributes.map((a) => [a.trait_type, a.value]));
    assert.equal(claimTraits["Policy ID"], 1);
    assert.equal(claimTraits["Policy Status"], "Claimed");
    assert.equal(claimTraits["Claim Reference"].toLowerCase(), signed.ethSignedHash.toLowerCase());
    assert.equal(claimTraits["Amount (Wei)"], ethers.parseEther("0.4").toString());
    assert.ok(claimTraits["Claim Timestamp (Unix)"] > 0);
    assert.equal(claimUri.toLowerCase().includes(user1Addr.toLowerCase().slice(2)), false);

    // Policy NFT tokenURI also reflects updated live Claimed status
    const refreshedPolMeta = JSON.parse(
      Buffer.from((await ctx.cert.tokenURI(1n)).split(",")[1], "base64").toString("utf8")
    );
    const refreshedTraits = Object.fromEntries(
      refreshedPolMeta.attributes.map((a) => [a.trait_type, a.value])
    );
    assert.equal(refreshedTraits["Policy Status"], "Claimed");

    // IPFS pin API privacy check: rejects PII keys with 400
    let statusOut = 0;
    let bodyOut = null;
    const mockRes = {
      status(code) {
        statusOut = code;
        return { json(data) { bodyOut = data; } };
      },
    };
    await pinMetadataHandler(
      { method: "POST", body: { name: "Test", metadata: { email: "leak@example.com" } } },
      mockRes
    );
    assert.equal(statusOut, 400);
    assert.match(bodyOut.error, /PII|sensitive/i);

    await pinMetadataHandler(
      { method: "POST", body: { name: "CleanCert", metadata: { name: claimMeta.name, attributes: claimMeta.attributes } } },
      mockRes
    );
    assert.equal(statusOut, 200);
    assert.equal(bodyOut.privacyChecked, true);
  } finally {
    await ctx.gProvider.disconnect();
  }
});

test("11. Adversarial security & QA regression tests (SVG XSS guard, fail-closed simulation, API auth, body limits, rate limiting, error redaction)", async () => {
  resetRateLimitsForTest();
  const ctx = await setupEvm();
  try {
    await (await ctx.pool.fundPool({ value: ethers.parseEther("1.0") })).wait();
    const user1Addr = await ctx.user1.getAddress();

    const holderWallet = ethers.Wallet.createRandom().connect(ctx.provider);
    const attackerWallet = ethers.Wallet.createRandom();
    await (
      await ctx.owner.sendTransaction({
        to: holderWallet.address,
        value: ethers.parseEther("1.0"),
      })
    ).wait();

    // A) SVG/JSON metadata injection blocked on-chain while safe UTF-8 degree symbol passes
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .buyPolicy('Lahore"><script>alert(1)</script>', "Extreme Heat (°C)", 42n, 7 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        }),
      "SVG/JSON quote & angle-bracket injection"
    );
    await expectRevert(
      ctx.pool
        .connect(ctx.user1)
        .buyPolicy("Karachi\\inject", "Heavy Rainfall (mm)", 50n, 7 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        }),
      "Backslash escape injection"
    );

    const POOL_ROLE = await ctx.cert.POOL_ROLE();
    await (await ctx.cert.grantRole(POOL_ROLE, await ctx.owner.getAddress())).wait();
    await expectRevert(
      ctx.cert.mintPolicyCertificate(
        user1Addr,
        99n,
        "Multan",
        'Flood & "XSS"',
        50n,
        ethers.parseEther("0.4"),
        1000n,
        2000n
      ),
      "Direct certificate hazard XSS injection"
    );

    // Legitimate UTF-8 degree symbol succeeds
    await (
      await ctx.pool
        .connect(holderWallet)
        .buyPolicy("Multan", "Extreme Heat (°C)", 42n, 7 * ONE_DAY, {
          value: ethers.parseEther("0.1"),
        })
    ).wait();

    // Unsafe IPFS URI prefix rejected; valid ipfs:// prefix accepted by admin
    await expectRevert(
      ctx.cert.setIpfsTokenURI(1n, "javascript:alert(1)"),
      "Disallowed javascript: tokenURI scheme"
    );
    const sampleIpfsUri = "ipfs://QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
    await (await ctx.cert.setIpfsTokenURI(1n, sampleIpfsUri)).wait();
    assert.equal(await ctx.cert.tokenURI(1n), sampleIpfsUri);

    // B) Fail-closed simulation default & strict mode/value input validation
    const latestBlock = await ctx.provider.getBlock("latest");
    const nowTs = Number(latestBlock.timestamp);
    const rpcQueryFn = async (fn) => fn(ctx.provider);

    const prevAllowSim = process.env.ALLOW_TEST_SIMULATION;
    const prevSimAllowlist = process.env.SIMULATION_ALLOWED_ADDRESSES;
    const prevPrivKey = process.env.PRIVATE_KEY;
    delete process.env.ALLOW_TEST_SIMULATION;
    delete process.env.SIMULATION_ALLOWED_ADDRESSES;
    process.env.PRIVATE_KEY = "0x" + "1".repeat(64);
    try {
      // Must NOT fall back to PRIVATE_KEY when ORACLE_PRIVATE_KEY is unset
      await assert.rejects(
        () =>
          generateOracleAttestationPayload({
            policyId: 1,
            mode: "live",
            contractAddress: ctx.poolAddress,
            rpcQueryFn,
            nowFn: () => nowTs,
          }),
        (err) => err.statusCode === 503
      );

      // Must fail-closed on simulate when ALLOW_TEST_SIMULATION is unset
      await assert.rejects(
        () =>
          generateOracleAttestationPayload({
            policyId: 1,
            mode: "simulate",
            simulatedObservedValue: 50,
            contractAddress: ctx.poolAddress,
            oraclePrivateKey: ctx.oracleWallet.privateKey,
            rpcQueryFn,
            nowFn: () => nowTs,
          }),
        (err) => err.statusCode === 403
      );

      // Must block non-allowlisted wallets when SIMULATION_ALLOWED_ADDRESSES is set
      process.env.SIMULATION_ALLOWED_ADDRESSES = attackerWallet.address;
      await assert.rejects(
        () =>
          generateOracleAttestationPayload({
            policyId: 1,
            mode: "simulate",
            simulatedObservedValue: 50,
            allowSimulation: true,
            contractAddress: ctx.poolAddress,
            oraclePrivateKey: ctx.oracleWallet.privateKey,
            rpcQueryFn,
            nowFn: () => nowTs,
          }),
        (err) => err.statusCode === 403
      );
    } finally {
      if (prevAllowSim !== undefined) process.env.ALLOW_TEST_SIMULATION = prevAllowSim;
      else delete process.env.ALLOW_TEST_SIMULATION;
      if (prevSimAllowlist !== undefined) process.env.SIMULATION_ALLOWED_ADDRESSES = prevSimAllowlist;
      else delete process.env.SIMULATION_ALLOWED_ADDRESSES;
      if (prevPrivKey !== undefined) process.env.PRIVATE_KEY = prevPrivKey;
      else delete process.env.PRIVATE_KEY;
    }

    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "malicious",
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
        }),
      (err) => err.statusCode === 400
    );

    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "simulate",
          simulatedObservedValue: 99999,
          allowSimulation: true,
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
        }),
      (err) => err.statusCode === 400
    );

    // C) Caller signature enforcement (requireAuth: true) stops third parties
    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "simulate",
          allowSimulation: true,
          requireAuth: true,
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
        }),
      (err) => err.statusCode === 401
    );

    const attackerMsg = `AvaShield Oracle Claim Authorization\nPolicy ID: 1\nMode: simulate\nTimestamp: ${nowTs}`;
    const attackerSig = await attackerWallet.signMessage(attackerMsg);
    await assert.rejects(
      () =>
        generateOracleAttestationPayload({
          policyId: 1,
          mode: "simulate",
          allowSimulation: true,
          requireAuth: true,
          authTimestamp: nowTs,
          authSignature: attackerSig,
          contractAddress: ctx.poolAddress,
          oraclePrivateKey: ctx.oracleWallet.privateKey,
          rpcQueryFn,
          nowFn: () => nowTs,
        }),
      (err) => err.statusCode === 401
    );

    const ownerSig = await holderWallet.signMessage(attackerMsg);
    const authorizedAtt = await generateOracleAttestationPayload({
      policyId: 1,
      mode: "simulate",
      simulatedObservedValue: 48,
      allowSimulation: true,
      requireAuth: true,
      authTimestamp: nowTs,
      authSignature: ownerSig,
      contractAddress: ctx.poolAddress,
      oraclePrivateKey: ctx.oracleWallet.privateKey,
      rpcQueryFn,
      nowFn: () => nowTs,
    });
    assert.equal(authorizedAtt.observedValue, 48);

    // D) pinMetadataHandler auth + prototype pollution + size limit + HTTP error handling
    let statusOut = 0;
    let bodyOut = null;
    const mockRes = {
      status(code) {
        statusOut = code;
        return {
          json(data) {
            bodyOut = data;
          },
        };
      },
    };

    const pinMsg = `AvaShield Metadata Pin Authorization\nToken ID: 1\nTimestamp: ${nowTs}`;
    const attackerPinSig = await attackerWallet.signMessage(pinMsg);
    await pinMetadataHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.1" },
        body: {
          tokenId: 1,
          authTimestamp: nowTs,
          authSignature: attackerPinSig,
          requireAuth: true,
          metadata: { name: "Cert #1" },
        },
      },
      mockRes,
      { resolveOwnerFn: (id) => ctx.cert.ownerOf(BigInt(id)) }
    );
    assert.equal(statusOut, 401);

    await pinMetadataHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.2" },
        body: JSON.parse('{"metadata":{"__proto__":{"polluted":true}}}'),
      },
      mockRes
    );
    assert.equal(statusOut, 400);

    await pinMetadataHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.3" },
        body: { metadata: { blob: "x".repeat(20 * 1024) } },
      },
      mockRes
    );
    assert.equal(statusOut, 413);

    // E) oracleAttestHandler enforces auth (401), body limit (413), rate limit (429), and redacted 500
    resetRateLimitsForTest();
    await oracleAttestHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "10.0.0.4" },
        body: { blob: "x".repeat(20 * 1024) },
      },
      mockRes
    );
    assert.equal(statusOut, 413);

    // Exhaust 20/min window on single IP -> 21st returns 429
    const prevOracleEnv = process.env.ORACLE_PRIVATE_KEY;
    delete process.env.ORACLE_PRIVATE_KEY;
    try {
      for (let i = 0; i < 20; i++) {
        await oracleAttestHandler(
          {
            method: "POST",
            headers: { "x-forwarded-for": "192.0.2.55" },
            body: { policyId: 1 },
          },
          mockRes
        );
        assert.equal(statusOut, 503);
        assert.equal(JSON.stringify(bodyOut).includes("stack"), false);
      }
      await oracleAttestHandler(
        {
          method: "POST",
          headers: { "x-forwarded-for": "192.0.2.55" },
          body: { policyId: 1 },
        },
        mockRes
      );
      assert.equal(statusOut, 429);

      // Internal unhandled crash must return sanitized 500 with zero secret/stack leakage
      await oracleAttestHandler(
        {
          method: "GET",
          headers: { "x-forwarded-for": "192.0.2.99" },
        },
        mockRes,
        {
          getHealthFn: async () => {
            throw new Error("Unhandled crash: PRIVATE_KEY=0xdeadbeefsecret");
          },
        }
      );
      assert.equal(statusOut, 500);
      assert.equal(JSON.stringify(bodyOut).includes("PRIVATE_KEY"), false);
      assert.equal(JSON.stringify(bodyOut).includes("deadbeefsecret"), false);
    } finally {
      if (prevOracleEnv !== undefined) process.env.ORACLE_PRIVATE_KEY = prevOracleEnv;
      else delete process.env.ORACLE_PRIVATE_KEY;
      resetRateLimitsForTest();
    }
  } finally {
    await ctx.gProvider.disconnect();
  }
});
