import dotenv from "dotenv";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import {
  generateOracleAttestationPayload,
  getOracleHealthStatus,
} from "./lib/oracleService.mjs";
import pinMetadataHandler from "./api/pin-metadata.js";

dotenv.config();

function avaShieldDevApiPlugin() {
  return {
    name: "avashield-dev-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();

        const chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", async () => {
          try {
            const rawBody = Buffer.concat(chunks).toString("utf8");
            req.body = rawBody ? JSON.parse(rawBody) : {};
          } catch {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Invalid JSON body." }));
            return;
          }

          const sendJson = (status, data) => {
            res.statusCode = status;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(data));
          };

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
              try {
                const status = await getOracleHealthStatus();
                sendJson(200, status);
              } catch (err) {
                sendJson(500, {
                  error: err?.message || "Oracle health check failed.",
                });
              }
              return;
            }
            if (req.method !== "POST") {
              sendJson(405, { error: "Method not allowed. Use GET or POST." });
              return;
            }
            try {
              const result = await generateOracleAttestationPayload(req.body);
              sendJson(200, result);
            } catch (err) {
              sendJson(err?.statusCode || 500, {
                error: err?.message || "Oracle attestation failed.",
                ...(err?.details ? { details: err.details } : {}),
              });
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
