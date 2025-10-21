#!/bin/bash
set -e

echo "🧹 Limpando build anterior..."
rm -rf dist/

echo "🔨 Building frontend..."
vite build

echo "🔨 Building backend..."
esbuild server/index.ts server/prod-server.ts \
  --platform=node \
  --packages=external \
  --bundle \
  --format=esm \
  --outdir=dist

echo "🔧 Fixing WebSocket URLs for production..."
# Substituir wss://127.0.0.1 por wss://ticketflow.grupoopus.com no bundle do frontend
if [ -d "dist/client/assets" ]; then
  find dist/client/assets -name "*.js" -type f -exec sed -i 's|wss://127\.0\.0\.1:[0-9]*|wss://ticketflow.grupoopus.com/v2|g' {} \;
  find dist/client/assets -name "*.js" -type f -exec sed -i 's|ws://127\.0\.0\.1:[0-9]*|wss://ticketflow.grupoopus.com/v2|g' {} \;
  echo "✅ URLs do WebSocket corrigidas no frontend"
fi

# Criar diretório de logs se não existir
mkdir -p logs

echo "✅ Build de produção concluído!"
echo ""
echo "📝 Para deploy na VM, execute:"
echo "  pm2 delete ticketflow || true"
echo "  pm2 start ecosystem.config.cjs --only ticketflow"
echo "  pm2 save"
echo "  pm2 logs ticketflow --lines 100"
