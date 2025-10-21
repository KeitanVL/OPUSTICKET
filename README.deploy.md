# Deploy do TicketFlow na VM

## 📦 Preparação do Build

### 1. Instalar dependências
```bash
npm ci
```

### 2. Build de produção
```bash
npm run build:prod
```

Este comando:
- Compila o frontend (Vite)
- Compila o backend (esbuild)
- Substitui automaticamente `wss://127.0.0.1` por `wss://ticketflow.grupoopus.com/v2`
- Cria diretório de logs

## 🚀 Deploy na VM

### 1. Copiar arquivos para a VM
```bash
# Arquivos necessários:
# - dist/ (frontend e backend compilados)
# - ecosystem.config.cjs
# - package.json
# - node_modules/ (ou rode npm ci na VM)
```

### 2. Configurar variáveis de ambiente (opcional)
Se precisar sobrescrever as envs do ecosystem.config.cjs, crie um `.env`:
```bash
cp .env.example .env
# Edite .env conforme necessário
```

### 3. Iniciar com PM2
```bash
# Parar instância anterior (se existir)
pm2 delete ticketflow || true

# Iniciar nova instância
pm2 start ecosystem.config.cjs --only ticketflow

# Salvar configuração do PM2
pm2 save

# Ver logs
pm2 logs ticketflow --lines 100
```

### 4. Verificar status
```bash
# Status do PM2
pm2 status

# Health check
curl -i http://127.0.0.1:3011/api/health
# Deve retornar: {"ok":true,"timestamp":"..."}

# Testar WebSocket
wscat -c ws://127.0.0.1:3011/v2
# Deve conectar com sucesso
```

## 🔧 Configuração do Nginx

O nginx já está configurado para:
- Domínio: `ticketflow.grupoopus.com`
- Proxy para: `127.0.0.1:3011`
- WebSocket path: `/v2`

## 📝 Variáveis de Ambiente

### Obrigatórias:
- `PORT=3011` - Porta do servidor
- `DATABASE_URL` - String de conexão PostgreSQL
- `SESSION_SECRET` - Secret para sessões
- `JWT_SECRET` - Secret para JWT

### WebSocket:
- `WS_PATH=/v2` - Path do WebSocket
- `WS_INTERNAL_URL=ws://127.0.0.1:3011/v2` - URL interna (servidor)
- `WEBSOCKET_URL=wss://ticketflow.grupoopus.com/v2` - URL pública (frontend)
- `FORCE_WSS_HOST=ticketflow.grupoopus.com` - Host para WSS

### Opcionais:
- `VITE_MICROSOFT_CLIENT_ID` - ID do app Azure AD
- `VITE_MICROSOFT_TENANT_ID` - ID do tenant Azure AD

## 🐛 Troubleshooting

### Erro 500 no WebSocket
```bash
# Verificar se o WebSocket está rodando
pm2 logs ticketflow | grep "WebSocket"
# Deve mostrar: "✅ WebSocket server iniciado em /v2"
```

### Erro de conexão ao banco
```bash
# Verificar conexão
psql "postgresql://ticketflow:Master12.com.br1@127.0.0.1:5432/ticketflow"
```

### Frontend não conecta ao WebSocket
```bash
# Verificar se o nginx está funcionando
curl -i https://ticketflow.grupoopus.com/api/health

# Verificar logs do PM2
pm2 logs ticketflow --lines 200
```

## 📊 Monitoramento

```bash
# Status geral
pm2 status

# Logs em tempo real
pm2 logs ticketflow

# Monitoramento de recursos
pm2 monit

# Restart se necessário
pm2 restart ticketflow

# Reload sem downtime
pm2 reload ticketflow
```

## 🔄 Atualização

Para atualizar o sistema:
```bash
# 1. Build no Replit
npm run build:prod

# 2. Copiar dist/ para a VM

# 3. Reload no PM2
pm2 reload ticketflow
```
