# 🚀 TicketFlow - Deploy na VM

## ✅ Status: PRONTO PARA PRODUÇÃO

Build testado e funcionando perfeitamente! ✨

## 📦 Arquivos para Copiar para a VM

```
ticketflow/
├── dist/                    # Build completo (frontend + backend)
├── ecosystem.config.cjs     # Configuração do PM2
├── package.json            
├── package-lock.json
└── node_modules/           # (opcional - pode instalar na VM)
```

## 🔧 Deploy na VM (3 comandos)

### 1. Instalar dependências
```bash
npm ci --production
```

### 2. Iniciar com PM2
```bash
pm2 start ecosystem.config.cjs --only ticketflow
pm2 save
```

### 3. Ver logs
```bash
pm2 logs ticketflow
```

## ✔️ Verificar se está Funcionando

```bash
# Health check
curl http://127.0.0.1:3011/api/health
# Deve retornar: {"ok":true,"timestamp":"..."}

# Status do PM2
pm2 status
```

## 🌐 Acessar

Depois que o PM2 estiver rodando, acesse:
**https://ticketflow.grupoopus.com**

## 🔄 Comandos Úteis PM2

```bash
pm2 status              # Ver status
pm2 logs ticketflow     # Ver logs em tempo real
pm2 restart ticketflow  # Reiniciar
pm2 stop ticketflow     # Parar
pm2 delete ticketflow   # Remover
```

## ⚙️ Configurações (já prontas no ecosystem.config.cjs)

- **Porta**: 3011
- **WebSocket Path**: /v2
- **Domínio**: ticketflow.grupoopus.com
- **Banco**: ticketflow@127.0.0.1:5432

## 🎯 Tudo Pronto!

O sistema foi totalmente preparado para produção:
- ✅ WebSocket configurado para /v2
- ✅ Build otimizado e testado
- ✅ Health check funcionando
- ✅ ES Modules compatível
- ✅ PM2 configurado
- ✅ Arquivos estáticos servidos corretamente

**Basta copiar os arquivos e rodar `pm2 start ecosystem.config.cjs`!** 🚀
