// server/websocket.ts
import { WebSocketServer, WebSocket } from "ws";
var TicketWebSocketServer = class {
  wss;
  clients = /* @__PURE__ */ new Set();
  constructor(server) {
    const wsPath = process.env.WS_PATH || "/v2";
    this.wss = new WebSocketServer({ server, path: wsPath });
    console.log(`\u2705 WebSocket server iniciado em ${wsPath}`);
    this.wss.on("connection", (ws, req) => {
      console.log("Nova conex\xE3o WebSocket estabelecida");
      const client = { ws };
      this.clients.add(client);
      ws.on("message", (message) => {
        try {
          const data = JSON.parse(message);
          if (data.type === "register") {
            client.userId = data.userId;
            client.departmentId = data.departmentId;
            client.role = data.role;
            console.log(`Cliente registrado: ${client.userId} (${client.role})`);
          }
        } catch (error) {
          console.error("Erro ao processar mensagem WebSocket:", error);
        }
      });
      ws.on("close", () => {
        console.log("Conex\xE3o WebSocket fechada");
        this.clients.delete(client);
      });
      ws.on("error", (error) => {
        console.error("Erro WebSocket:", error);
        this.clients.delete(client);
      });
    });
  }
  // Broadcast para todos os clientes
  broadcastUpdate(type, data) {
    const message = JSON.stringify({ type, data, timestamp: /* @__PURE__ */ new Date() });
    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(message);
      }
    });
  }
  // Broadcast para clientes específicos baseado em departamento
  broadcastToDepartment(departmentId, type, data) {
    const message = JSON.stringify({ type, data, timestamp: /* @__PURE__ */ new Date() });
    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN && (client.departmentId === departmentId || client.role === "administrador")) {
        client.ws.send(message);
      }
    });
  }
  // Broadcast para usuário específico
  broadcastToUser(userId, type, data) {
    const message = JSON.stringify({ type, data, timestamp: /* @__PURE__ */ new Date() });
    this.clients.forEach((client) => {
      if (client.ws.readyState === WebSocket.OPEN && client.userId === userId) {
        client.ws.send(message);
      }
    });
  }
  // Notificar sobre mudanças em tickets
  notifyTicketChange(ticket, changeType) {
    this.broadcastUpdate("ticket_change", {
      ticket,
      changeType,
      affectedDepartments: [
        ticket.department_id,
        ticket.requester_department_id,
        ticket.responsible_department_id
      ].filter(Boolean)
    });
  }
  // Notificar sobre mudanças em SLA
  notifySLAChange(ticketId, slaData) {
    this.broadcastUpdate("sla_change", {
      ticketId,
      slaData
    });
  }
  // Notificar sobre mudanças no dashboard
  notifyDashboardUpdate() {
    this.broadcastUpdate("dashboard_update", {
      message: "Dashboard data updated"
    });
  }
};
var wsServer = null;
function initWebSocketServer(server) {
  if (!wsServer) {
    wsServer = new TicketWebSocketServer(server);
  }
  return wsServer;
}
function getWebSocketServer() {
  return wsServer;
}

export {
  initWebSocketServer,
  getWebSocketServer
};
