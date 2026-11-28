import dotenv from "dotenv";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import {
  generateOracleAttestationPayload,
  getOracleHealthStatus,
} from "./lib/oracleService.mjs";
import {
  MAX_JSON_BODY_BYTES,
  checkRateLimit,
  formatSafeHttpError,
} from "./lib/apiSecurity.mjs";
import pinMetadataHandler from "./api/pin-metadata.js";

dotenv.config();

function avaShieldDevApiPlugin() {
  return {
    name: "avashield-dev-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();

        const sendJson = (status, data) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
        };

        const chunks = [];
        let totalBytes = 0;
        let oversized = false;

        req.on("data", (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_JSON_BODY_BYTES) {
            oversized = true;
            return;
          }
          chunks.push(chunk);
        });
        req.on("end", async () => {
          if (oversized) {
            sendJson(413, { error: "Request body exceeds 16KB security limit." });
            return;
          }
          try {
            const rawBody = Buffer.concat(chunks).toString("utf8");
            req.body = rawBody ? JSON.parse(rawBody) : {};
          } catch {
            sendJson(400, { error: "Invalid JSON body." });
            return;
          }

          const expressLikeRes = {
            status(code) {
              return {
                json(payload) {
                  sendJson(code, payload);
                },
              };
            },
          };

          if (req.url.startsWith("/api/oracle-attest")) {
            if (req.method === "GET") {
              const rl = checkRateLimit(req, "oracle-health", 60, 60_000);
              if (!rl.allowed) {
                sendJson(429, {
                  error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.`,
                });
                return;
              }
              try {
                const status = await getOracleHealthStatus();
                sendJson(200, status);
              } catch (err) {
                const safe = formatSafeHttpError(err);
                sendJson(safe.status, safe.body);
              }
              return;
            }
            if (req.method !== "POST") {
              sendJson(405, { error: "Method not allowed. Use GET or POST." });
              return;
            }
            const rl = checkRateLimit(req, "oracle-attest", 20, 60_000);
            if (!rl.allowed) {
              sendJson(429, {
                error: `Too many attestation requests. Retry in ${rl.retryAfterSec}s.`,
              });
              return;
            }
            try {
              const result = await generateOracleAttestationPayload({
                ...req.body,
                requireAuth: true,
              });
              sendJson(200, result);
            } catch (err) {
              const safe = formatSafeHttpError(err);
              sendJson(safe.status, safe.body);
            }
            return;
          }

          if (req.url.startsWith("/api/pin-metadata")) {
            await pinMetadataHandler(req, expressLikeRes);
            return;
          }

          next();
        });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), avaShieldDevApiPlugin()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "ethers",
              test: /node_modules[\\/]ethers/,
              priority: 20,
            },
            {
              name: "react-vendor",
              test: /node_modules[\\/](react|react-dom|lucide-react)/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
