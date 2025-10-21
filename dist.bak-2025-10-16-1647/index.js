import {
  registerRoutes
} from "./chunk-EUWAWVZM.js";
import {
  initWebSocketServer
} from "./chunk-XCIK62YA.js";
import "./chunk-P4TMCMXJ.js";
import "./chunk-X7JCMDSQ.js";
import "./chunk-MLKGABMK.js";

// server/index.ts
import express from "express";
var app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse = void 0;
  const originalResJson = res.json;
  res.json = function(bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "\u2026";
      }
      const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
      console.log(`${formattedTime} [express] ${logLine}`);
    }
  });
  next();
});
(async () => {
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  const server = await registerRoutes(app);
  initWebSocketServer(server);
  app.use((err, _req, res, _next) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    res.status(status).json({ message });
    throw err;
  });
  const log = (message, source = "express") => {
    const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    });
    console.log(`${formattedTime} [${source}] ${message}`);
  };
  if (app.get("env") === "development") {
    const { setupVite } = await import("./vite-POHRXDFS.js");
    await setupVite(app, server);
  } else {
    const { serveStatic } = await import("./prod-server.js");
    serveStatic(app);
  }
  const port = parseInt(process.env.PORT || "5000", 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true
  }, () => {
    log(`serving on port ${port} with WebSocket support`);
  });
})();
