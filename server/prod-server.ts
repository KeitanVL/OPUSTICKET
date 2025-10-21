import express, { type Express } from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function serveStatic(app: Express) {
  // Em produção, o dist/index.js está na raiz de dist/
  // e os arquivos estáticos estão em dist/public/
  const distPath = path.join(__dirname, "public");

  console.log(`📁 Servindo arquivos estáticos de: ${distPath}`);

  if (!fs.existsSync(distPath)) {
    console.error(`❌ Diretório não encontrado: ${distPath}`);
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }

  // Servir arquivos estáticos com cache control
  app.use(express.static(distPath, {
    maxAge: '1d',
    etag: true,
    lastModified: true
  }));

  // SPA fallback - todas as rotas não-API vão para index.html
  app.use("*", (req, res) => {
    // Não fazer fallback para rotas de API
    if (req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/v2')) {
      return res.status(404).json({ error: 'Not found' });
    }
    
    const indexPath = path.join(distPath, "index.html");
    res.sendFile(indexPath);
  });
}

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}
