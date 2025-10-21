# 🚀 Instruções de Deploy para VM - TicketFlow

## ❗ Problemas Identificados e Corrigidos

### 1. **Erro Crítico de Login (RESOLVIDO)**
O erro de login estava ocorrendo porque o código tentava criar conexões WebSocket para o banco de dados Neon, mesmo usando PostgreSQL local. Isso causava:
- **Erro 500** no login
- **WebSocket error**: "Unexpected server response: 200"
- **URL problemática**: `wss://192.168.13.80/v2`

### 2. **Logos Restauradas ✅**
As logos do Grupo OPUS foram restauradas com suporte para modo claro e escuro:
- **Modo Escuro**: `123_1760700570368.png` (azul escuro sobre fundo claro)
- **Modo Claro**: `Logo Grupo OPUS - azul claro.branco (2)_1760700575983.png` (branco/azul claro sobre fundo escuro)
- Troca automática baseada no tema do usuário

## ✅ Correções Aplicadas

### 1. **Banco de Dados (`server/db.ts`)**
- Detecta automaticamente se está usando Neon ou PostgreSQL local
- Desativa WebSocket para PostgreSQL local
- Configuração correta para produção

### 2. **Dashboard Sync (`client/src/hooks/useDashboardSync.ts`)**
- Corrigido path do WebSocket de `/ws` para `/v2`
- Usa variável de ambiente `VITE_WS_PATH`

### 3. **Logos Implementadas**
- `Header.tsx`: Logo com troca automática claro/escuro no header principal
- `CompanyBranding.tsx`: Logo na página de login e componentes de branding
- `LoginPage.tsx` e `Login.tsx`: Logos em todas as páginas de login
- Usa hook `useTheme()` do `next-themes` para detecção de tema

## 📋 Passos para Deploy na VM

### Passo 1: Fazer Pull do Código Atualizado
```bash
cd /home/opus/ticketflow/ticketpro1234
git pull origin main  # ou sua branch principal
```

### Passo 2: Copiar Logos (IMPORTANTE!)
Certifique-se que as logos estão na pasta `attached_assets`:
```bash
ls -lah attached_assets/*1760700*.png
# Deve mostrar:
# - 123_1760700570368.png
# - Logo Grupo OPUS - azul claro.branco (2)_1760700575983.png
```

### Passo 3: Instalar Dependências (se necessário)
```bash
npm install
```

### Passo 4: Rebuild da Aplicação
```bash
npm run build
```

### Passo 5: Verificar Variáveis de Ambiente
Edite `ecosystem.config.cjs` e confirme que tem:
```javascript
env: {
  NODE_ENV: 'production',
  PORT: 3011,
  DATABASE_URL: 'postgresql://ticketflow_user:Master12.@127.0.0.1:5432/ticketflow?schema=public',
  WS_PATH: '/v2',
  // ... outras variáveis
}
```

### Passo 6: Reiniciar PM2
```bash
pm2 restart ticketflow --update-env
```

### Passo 7: Verificar Logs
```bash
pm2 logs ticketflow --lines 50
```

**Você deve ver:**
- ✅ `🔌 Using direct PostgreSQL connection (no WebSocket)`
- ✅ `✅ WebSocket server iniciado em /v2`
- ✅ Servidor rodando na porta 3011

### Passo 8: Testar Login
```bash
curl -k -X POST https://127.0.0.1/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@empresa.com","password":"Opus!2025"}'
```

**Resposta esperada:**
```json
{
  "message": "Login realizado com sucesso",
  "token": "...",
  "user": { ... }
}
```

## 🔍 Verificações Pós-Deploy

### 1. Verificar que NÃO aparecem mais erros de WebSocket
```bash
pm2 logs ticketflow --err --lines 100
```

**NÃO deve aparecer:**
- ❌ `Login error: ErrorEvent`
- ❌ `wss://192.168.13.80/v2`
- ❌ `Unexpected server response: 200`

### 2. Testar Login pela Interface
1. Acesse `https://ticketflow.grupoopus.com`
2. **Verifique a logo do Grupo OPUS** aparecendo corretamente
3. Faça login com: `admin@empresa.com` / `Opus!2025`
4. Deve redirecionar para o dashboard sem erros
5. **Verifique a logo no header** do dashboard

### 3. Testar Modo Claro/Escuro
1. No dashboard, localize o botão de tema (sol/lua)
2. Alterne entre modo claro e escuro
3. Verifique que a logo troca automaticamente:
   - **Modo Claro**: Logo azul escuro
   - **Modo Escuro**: Logo branca/azul claro

### 4. Verificar WebSocket do Dashboard
Abra o console do navegador (F12) e verifique:
- ✅ `Dashboard sync WebSocket connected`
- Conexão ao path `/v2` funcional

## 🛠️ Troubleshooting

### Se ainda houver erro 500:
```bash
# Ver logs detalhados
pm2 logs ticketflow --err --lines 200

# Verificar conexão com banco
PGPASSWORD='Master12.' psql -h 127.0.0.1 -U ticketflow_user -d ticketflow -c "SELECT COUNT(*) FROM users;"
```

### Se o build falhar:
```bash
# Limpar cache e rebuildar
rm -rf dist/
npm run build

# Verificar se dist/ foi criado
ls -la dist/
```

### Se as logos não aparecerem:
```bash
# Verificar se as logos foram copiadas no build
ls -la dist/public/assets/*1760700*.png

# Se não estiverem, force rebuild
rm -rf dist/
npm run build
```

### Se WebSocket não conectar:
1. Verifique nginx: `sudo nginx -t`
2. Verifique roteamento: `curl -k -i --http1.1 -H "Connection: Upgrade" -H "Upgrade: websocket" https://127.0.0.1/v2`
3. Deve retornar: `HTTP/1.1 400 Missing or invalid Sec-WebSocket-Key`

## 📝 Notas Importantes

- **PostgreSQL Local**: A aplicação agora detecta automaticamente e NÃO usa WebSocket
- **Neon Database**: Se trocar para Neon futuramente, a detecção é automática
- **Path WebSocket**: Sempre `/v2` (já configurado no nginx)
- **Sessões**: Usando session-based auth + JWT
- **Logos**: Arquivos em `attached_assets/` são copiados para `dist/` no build
- **Tema**: Sistema detecta preferência do usuário e salva no localStorage

## 🎯 Checklist Final

- [ ] Código atualizado via git pull
- [ ] Logos presentes em `attached_assets/`
- [ ] Build executado com sucesso
- [ ] PM2 reiniciado
- [ ] Log mostra "Using direct PostgreSQL connection"
- [ ] Login via curl retorna token
- [ ] Login via interface funciona
- [ ] Logo aparece na página de login
- [ ] Logo aparece no header do dashboard
- [ ] Troca de logo funciona ao mudar tema
- [ ] Sem erros de WebSocket nos logs
- [ ] Dashboard carrega corretamente

---

## 💡 Explicação Técnica

### Problema do WebSocket no Banco
O problema ocorria porque:
1. **Neon** usa WebSocket para conexões em ambientes serverless
2. Na **VM**, você usa **PostgreSQL direto** (não precisa WebSocket)
3. O código anterior **sempre configurava WebSocket**, causando conflito
4. Agora, detecta automaticamente o tipo de banco e configura corretamente

**Antes:**
```javascript
neonConfig.webSocketConstructor = ws; // Sempre ativo = ERRO
```

**Depois:**
```javascript
if (isNeonDatabase && process.env.NODE_ENV !== 'production') {
  neonConfig.webSocketConstructor = ws;
} else {
  neonConfig.useSecureWebSocket = false;
  neonConfig.pipelineConnect = false;
}
```

### Sistema de Logos por Tema
As logos trocam automaticamente baseado no tema:

```typescript
import { useTheme } from 'next-themes';
const { theme } = useTheme();

<img 
  src={theme === 'dark' ? OpusLogoLight : OpusLogoDark}
  alt="Grupo OPUS" 
  className="h-8 w-auto"
/>
```

---

Se ainda houver problemas, envie os logs completos: `pm2 logs ticketflow --lines 200 --err`
