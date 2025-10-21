// ===================== PRELUDE: overrides de ambiente =====================
// Estes valores precisam existir ANTES de qualquer outro módulo ler process.env
process.env.PUBLIC_PROTOCOL = 'http';
process.env.FORCE_WSS_HOST = '';
process.env.WS_INTERNAL_URL = process.env.WS_INTERNAL_URL || 'ws://127.0.0.1:3011/v2';
process.env.WEBSOCKET_URL  = process.env.WEBSOCKET_URL  || process.env.WS_INTERNAL_URL;

// Se em algum lugar alguém ainda tentar wss:// com certificado self-signed,
// não deixe quebrar (apenas em ambiente interno)
process.env.NODE_TLS_REJECT_UNAUTHORIZED =
  process.env.NODE_TLS_REJECT_UNAUTHORIZED || '0';

// Carregue o resto do bundle SÓ depois de setar as ENVs.
await import("./chunk-MLKGABMK.js");
// ==========================================================================

// ===== A partir daqui é o mesmo código de antes (só com imports dinâmicos) =====
const { default: express } = await import("express");
const pathMod = await import("path");
const fsMod = await import("fs");
const { fileURLToPath } = await import("url");

const path = pathMod.default || pathMod;
const fs = fsMod.default || fsMod;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function serveStatic(app) {
  const distPath = path.join(__dirname, "public");
  console.log(`📁 Servindo arquivos estáticos de: ${distPath}`);
  if (!fs.existsSync(distPath)) {
    console.error(`❌ Diretório não encontrado: ${distPath}`);
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app.use(
    express.static(distPath, {
      maxAge: "1d",
      etag: true,
      lastModified: true,
    })
  );
  app.use("*", (req, res) => {
    if (req.originalUrl.startsWith("/api") || req.originalUrl.startsWith("/v2")) {
      return res.status(404).json({ error: "Not found" });
    }
    const indexPath = path.join(distPath, "index.html");
    res.sendFile(indexPath);
  });
}

function log(message, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

export { log, serveStatic };
