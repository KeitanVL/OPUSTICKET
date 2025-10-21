import "./chunk-MLKGABMK.js";

// server/prod-server.ts
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
function serveStatic(app) {
  const distPath = path.join(__dirname, "public");
  console.log(`\u{1F4C1} Servindo arquivos est\xE1ticos de: ${distPath}`);
  if (!fs.existsSync(distPath)) {
    console.error(`\u274C Diret\xF3rio n\xE3o encontrado: ${distPath}`);
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app.use(express.static(distPath, {
    maxAge: "1d",
    etag: true,
    lastModified: true
  }));
  app.use("*", (req, res) => {
    if (req.originalUrl.startsWith("/api") || req.originalUrl.startsWith("/v2")) {
      return res.status(404).json({ error: "Not found" });
    }
    const indexPath = path.join(distPath, "index.html");
    res.sendFile(indexPath);
  });
}
function log(message, source = "express") {
  const formattedTime = (/* @__PURE__ */ new Date()).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}
export {
  log,
  serveStatic
};
