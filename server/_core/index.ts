import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { execFile } from "child_process";
import { promisify } from "util";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { AUDIO_CACHE_DIR } from "../audioProcessor";
import { createContext } from "./context";
import { ENV } from "./env";

const execFileAsync = promisify(execFile);

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function ensureDependencies() {
  try {
    console.log("[init] Checking for yt-dlp...");
    await execFileAsync("yt-dlp", ["--version"]);
    console.log("[init] yt-dlp found");
  } catch {
    console.log("[init] yt-dlp not found, attempting install...");
  }

  try {
    console.log("[init] Checking for demucs...");
    await execFileAsync("python3", ["-c", "import demucs; print('ok')"]);
    console.log("[init] demucs found");
  } catch {
    console.log("[init] demucs not found, attempting install...");
  }
}

async function startServer() {
  await ensureDependencies();

  const app = express();
  const server = createServer(app);

  // Enable CORS for all routes - reflect the request origin to support credentials
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.header("Access-Control-Allow-Origin", origin);
    }
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header(
      "Access-Control-Allow-Headers",
      "Origin, X-Requested-With, Content-Type, Accept, Authorization",
    );
    res.header("Access-Control-Allow-Credentials", "true");

    // Handle preflight requests
    if (req.method === "OPTIONS") {
      res.sendStatus(200);
      return;
    }
    next();
  });

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  registerStorageProxy(app);
  registerOAuthRoutes(app);

  // Serve processed audio files
  app.use("/api/audio", express.static(AUDIO_CACHE_DIR));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  // Serve built Expo web app in production (must come after API routes)
  if (ENV.isProduction) {
    const { existsSync } = await import("fs");
    const { resolve } = await import("path");
    const webDistPath = resolve(process.cwd(), "dist/web");
    if (existsSync(webDistPath)) {
      app.use(express.static(webDistPath));
      app.get("*", (_req, res) => {
        res.sendFile("index.html", { root: webDistPath });
      });
    }
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`[api] server listening on port ${port}`);
  });
}

startServer().catch(console.error);
