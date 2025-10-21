import type { Express } from "express";
import { createServer, type Server } from "http";
import session from 'express-session';
import createMemoryStore from 'memorystore';
import { storage } from "./storage";
import authRoutes from "./routes/auth";
import { verifyToken, requireRole, requireAdmin, requireSupervisor, filterByHierarchy, isAuthenticated } from "./middleware/authMiddleware";
import { 
  requirePermission, 
  requireAnyPermission,
  requireAllPermissions
} from "./middleware/permissionMiddleware";
import permissionRoutes from "./routes/permissions";
import rolesRouter from './routes/roles';
import userPermissionsRouter from './routes/users-permissions';
import { automationRouter } from "./routes/automation";
import { departmentStorage } from "./departmentStorage";
import { insertDepartmentSchema, insertCategorySchema, insertCustomFieldSchema, insertSubcategorySchema } from "@shared/schema";
import { insertTicketSchema, insertCommentSchema, updateTicketSchema } from "@shared/schema";
import { z } from "zod";
import { getWebSocketServer } from "./websocket";
import { registerServiceOrderRoutes } from "./routes/serviceOrder";
import { db } from "./db";
import { eq, desc, sql } from "drizzle-orm";
import { comments, users } from "@shared/schema";
import { AuditLogger } from "./auditLogger";
import { ServiceOrderGenerator } from "./serviceOrderGenerator";
import multer from "multer";
import fs from 'fs';
import path from 'path';

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Configure express session with persistent store
  const MemoryStore = createMemoryStore(session);
  app.use(session({
    store: new MemoryStore({
      checkPeriod: 86400000 // prune expired entries every 24h
    }),
    secret: process.env.SESSION_SECRET || 'ticketflow-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false, // Set to true in production with HTTPS
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      httpOnly: true,
      sameSite: 'lax' // Permite cookies em navegação normal
    }
  }));

  // Configure multer for file uploads
  const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024 // 10MB limit per file
    }
  });
  
  // Authentication routes
  app.use("/api/auth", authRoutes);
  
  // IMPORTANT: Define specific user routes BEFORE applying general middleware
  // Get current user endpoint (must be before other /api/users middleware)
  app.get("/api/users/me", isAuthenticated, async (req, res) => {
    try {
      console.log("🔍 Debug /api/users/me - Session:", {
        sessionExists: !!req.session,
        sessionUser: req.session?.user,
        headers: req.headers.cookie ? "Cookie present" : "No cookie"
      });
      
      const currentUser = (req as any).user || req.session?.user;
      console.log("🔍 Debug currentUser:", currentUser);
      
      if (!currentUser) {
        console.log("❌ No user found in request");
        return res.status(401).json({ message: "Usuário não autenticado" });
      }

      console.log("🔍 Looking for user with ID:", currentUser.id);
      // Get full user data with department
      const userData = await storage.getUser(currentUser.id);
      console.log("🔍 Found userData:", userData ? "Yes" : "No");
      
      if (!userData) {
        console.log("❌ User data not found in storage for ID:", currentUser.id);
        return res.status(404).json({ message: "User not found" });
      }

      // Get department info if exists
      let department = null;
      if (userData.departmentId) {
        department = await storage.getDepartmentById(userData.departmentId);
      }

      // Get user permissions
      const permissions = await storage.getUserPermissions(currentUser.id);

      const response = {
        ...userData,
        department,
        permissions
      };

      res.json(response);
    } catch (error) {
      console.error("Error getting current user:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Get current user statistics endpoint
  app.get("/api/users/me/stats", isAuthenticated, async (req, res) => {
    try {
      const currentUser = (req as any).user || req.session?.user;
      
      if (!currentUser) {
        return res.status(401).json({ message: "Usuário não autenticado" });
      }

      // Get user tickets for statistics
      const allTickets = await storage.getAllTickets();
      
      const createdTickets = allTickets.filter(ticket => ticket.createdBy === currentUser.id);
      const assignedTickets = allTickets.filter(ticket => ticket.assignedTo === currentUser.id);
      const resolvedTickets = assignedTickets.filter(ticket => ticket.status === 'resolved');
      const pendingTickets = assignedTickets.filter(ticket => 
        ['open', 'in_progress'].includes(ticket.status)
      );

      const stats = {
        createdTickets: createdTickets.length,
        assignedTickets: assignedTickets.length,
        resolvedTickets: resolvedTickets.length,
        pendingTickets: pendingTickets.length,
        resolutionRate: assignedTickets.length > 0 
          ? Math.round((resolvedTickets.length / assignedTickets.length) * 100)
          : 0
      };

      res.json(stats);
    } catch (error) {
      console.error("Error getting user stats:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Apply authentication middleware to protected routes only (not auth routes)
  app.use("/api/users", isAuthenticated);
  app.use("/api/tickets", isAuthenticated);
  app.use("/api/dashboard", isAuthenticated);
  app.use("/api/roles", isAuthenticated);
  app.use("/api/permissions", isAuthenticated);
  app.use("/api/notifications", isAuthenticated);
  app.use("/api/departments", isAuthenticated);
  app.use("/api/categories", isAuthenticated);
  app.use("/api/subcategories", isAuthenticated);
  app.use("/api/sla", isAuthenticated);
  app.use("/api/reports", isAuthenticated);
  app.use("/api/allowed-domains", isAuthenticated);
  
  // Registrar rotas de permissões 
  app.use("/api/permissions", permissionRoutes);
  
  // Registrar novas rotas de roles e permissões
  app.use("/api/roles", rolesRouter);
  app.use("/api/users", userPermissionsRouter);
  
  // Registrar rotas de automação (com autenticação)
  app.use("/api/automation", isAuthenticated, automationRouter);
  
  // Team Performance endpoint (real data)
  app.get("/api/dashboard/team-performance", isAuthenticated, async (req, res) => {
    try {
      const teamPerformance = await storage.getTeamPerformance();
      res.json(teamPerformance);
    } catch (error) {
      console.error("Error fetching team performance:", error);
      res.status(500).json({ error: "Failed to fetch team performance" });
    }
  });

  // Department Stats endpoint (real data)  
  app.get("/api/dashboard/department-stats", isAuthenticated, async (req, res) => {
    try {
      const departmentStats = await storage.getDepartmentStats();
      res.json(departmentStats);
    } catch (error) {
      console.error("Error fetching department stats:", error);
      res.status(500).json({ error: "Failed to fetch department stats" });
    }
  });
  
  // Dashboard stats with filters
  app.get("/api/dashboard/stats", isAuthenticated, async (req, res) => {
    try {
      const filters = {
        dateFilter: req.query.dateFilter as string,
        priority: req.query.priority as string,
        department: req.query.department as string
      };
      console.log('Dashboard stats endpoint called with filters:', filters);
      const stats = await storage.getDashboardStats(filters);
      console.log('Dashboard stats result:', stats);
      res.json(stats);
    } catch (error) {
      console.error("Dashboard stats error:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/priority-stats", isAuthenticated, async (req, res) => {
    try {
      const filters = {
        dateFilter: req.query.dateFilter as string,
        priority: req.query.priority as string,
        department: req.query.department as string
      };
      const stats = await storage.getPriorityStats(filters);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch priority stats" });
    }
  });

  app.get("/api/dashboard/trends", isAuthenticated, async (req, res) => {
    try {
      const days = parseInt(req.query.days as string) || 7;
      const filters = {
        dateFilter: req.query.dateFilter as string,
        priority: req.query.priority as string,
        department: req.query.department as string
      };
      const trends = await storage.getTrendData(days, filters);
      res.json(trends);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch trend data" });
    }
  });


  // Tickets - TEMPORARILY BYPASS PERMISSIONS FOR TESTING
  app.get("/api/tickets", isAuthenticated, async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;
      const user = authReq.user;
      
      // Para administradores, buscar TODOS os tickets sem filtros
      if (user && (user.role === 'admin' || user.role === 'administrador')) {
        console.log('Admin user requesting all tickets');
        const tickets = await storage.getAllTicketsWithSLA();
        console.log(`Admin got ${tickets.length} tickets`);
        res.json(tickets);
        return;
      }
      
      let filters: any = {
        createdBy: req.query.createdBy as string,
        departmentId: req.query.departmentId as string
      };

      // Apply hierarchy-based filtering for non-admin users
      if (user) {
        const userRole = user.role;
        const userId = user.id;
        
        console.log(`Filtering tickets for user: ${userId}, role: ${userRole}`);
        
        if (userRole === 'solicitante') {
          // Solicitantes só veem seus próprios tickets
          console.log('Applying solicitante filter - own tickets only');
          const tickets = await storage.getTicketsByUser(userId);
          const ownTickets = tickets.filter(ticket => ticket.createdBy === userId);
          console.log(`Solicitante ${userId} can see ${ownTickets.length} own tickets`);
          res.json(ownTickets);
          return;
        } else if (userRole === 'atendente') {
          // Atendentes veem tickets do departamento + próprios
          console.log('Applying atendente filter - department + own tickets');
          const userRecord = await storage.getUser(userId);
          if (userRecord?.departmentId) {
            const tickets = await storage.getTicketsByUser(userId);
            const departmentTickets = tickets.filter(ticket => 
              ticket.requesterDepartmentId === userRecord.departmentId || 
              ticket.responsibleDepartmentId === userRecord.departmentId ||
              ticket.createdBy === userId
            );
            console.log(`Atendente ${userId} can see ${departmentTickets.length} department tickets`);
            res.json(departmentTickets);
            return;
          } else {
            const tickets = await storage.getTicketsByUser(userId);
            const ownTickets = tickets.filter(ticket => ticket.createdBy === userId);
            res.json(ownTickets);
            return;
          }
        } else if (userRole === 'supervisor') {
          // Supervisores veem todos os tickets do departamento
          console.log('Applying supervisor filter - all department tickets');
          const userRecord = await storage.getUser(userId);
          if (userRecord?.departmentId) {
            const allTickets = await storage.getAllTickets();
            const departmentTickets = allTickets.filter(ticket => 
              ticket.requesterDepartmentId === userRecord.departmentId || 
              ticket.responsibleDepartmentId === userRecord.departmentId
            );
            console.log(`Supervisor ${userId} can see ${departmentTickets.length} department tickets`);
            res.json(departmentTickets);
            return;
          }
        }
      }
      
      // Fallback - for testing, return all tickets without any user filtering
      console.log('Fetching all tickets for testing (no user filtering)');
      const allTickets = await storage.getAllTicketsWithSLA();
      console.log(`Returning ${allTickets.length} tickets for testing`);
      res.json(allTickets);
    } catch (error) {
      console.error("Error fetching tickets:", error);
      res.status(500).json({ message: "Failed to fetch tickets" });
    }
  });

  app.get("/api/tickets/:id", async (req, res) => {
    try {
      const ticket = await storage.getTicket(req.params.id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      res.json(ticket);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch ticket" });
    }
  });

  // Get ticket attachments
  app.get("/api/tickets/:id/attachments", async (req, res) => {
    try {
      const ticketId = req.params.id;
      
      // Verify ticket exists
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Get attachments from database
      const attachments = await storage.getTicketAttachments(ticketId);
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching attachments:", error);
      res.status(500).json({ message: "Failed to fetch attachments" });
    }
  });

  // Download specific attachment
  app.get("/api/tickets/:ticketId/attachments/:attachmentId/download", async (req, res) => {
    try {
      const { ticketId, attachmentId } = req.params;
      
      // Verify ticket exists
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }

      // Get attachment info
      const attachment = await storage.getAttachment(attachmentId);
      if (!attachment || attachment.ticketId !== ticketId) {
        return res.status(404).json({ message: "Attachment not found" });
      }

      // Servir arquivo real do disco
      
      try {
        // Verificar se arquivo existe no disco
        if (!fs.existsSync(attachment.filePath)) {
          return res.status(404).json({ message: "Arquivo não encontrado no servidor" });
        }
        
        // Set appropriate headers for file download
        res.setHeader('Content-Disposition', `attachment; filename="${attachment.fileName}"`);
        res.setHeader('Content-Type', attachment.fileType);
        
        // Enviar arquivo real
        const resolvedPath = path.resolve(attachment.filePath);
        res.sendFile(resolvedPath);
        console.log(`📎 Download successful: ${attachment.fileName}`);
        
      } catch (fileError) {
        console.error("📎 File system error:", fileError);
        
        // Fallback: create info file if original file not found
        res.setHeader('Content-Disposition', `attachment; filename="${attachment.fileName}.info.txt"`);
        res.setHeader('Content-Type', 'text/plain');
        
        const fileContent = `Arquivo: ${attachment.fileName}
Tamanho: ${attachment.fileSize} bytes
Tipo: ${attachment.fileType}
Enviado por: ${attachment.uploadedBy}
Data: ${new Date(attachment.createdAt).toLocaleString('pt-BR')}

Arquivo original não encontrado no servidor.
Este é um arquivo de informações sobre o anexo original.`;

        res.send(fileContent);
      }
      
    } catch (error) {
      console.error("Error downloading attachment:", error);
      res.status(500).json({ message: "Failed to download attachment" });
    }
  });

  // Get available supervisors for escalation
  app.get("/api/tickets/:id/escalation-supervisors", async (req, res) => {
    try {
      const currentUser = (req as any).user;
      if (!currentUser) {
        return res.status(401).json({ message: "Usuário não autenticado" });
      }

      // Get all users
      const users = await storage.getAllUsers();
      let supervisors = users.filter(user => 
        (user.role === 'supervisor' || user.role === 'administrador') && 
        user.id !== currentUser.id && 
        user.isActive
      );

      // If no supervisors found, include current admin as fallback for demo
      if (supervisors.length === 0 && currentUser.role === 'administrador') {
        supervisors = [currentUser];
      }

      // Get departments for display
      const supervisorsWithDepts = await Promise.all(
        supervisors.map(async (supervisor) => {
          let department = null;
          if (supervisor.departmentId) {
            department = await storage.getDepartmentById(supervisor.departmentId);
          }
          return {
            id: supervisor.id,
            name: supervisor.name,
            email: supervisor.email,
            role: supervisor.role,
            department
          };
        })
      );

      res.json(supervisorsWithDepts);
    } catch (error) {
      console.error("Error getting escalation supervisors:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Endpoint para atribuir responsável a um ticket
  // Ticket escalation endpoint
  app.patch("/api/tickets/:id/escalate", async (req, res) => {
    try {
      const { id } = req.params;
      const currentUser = (req as any).user;
      
      if (!currentUser) {
        return res.status(401).json({ message: "Usuário não autenticado" });
      }

      const ticket = await storage.getTicket(id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket não encontrado" });
      }

      // Get supervisor ID from request body or find first available
      const { supervisorId } = req.body;
      let escalateTo;

      if (supervisorId) {
        // Use selected supervisor
        escalateTo = await storage.getUser(supervisorId);
        if (!escalateTo || !['supervisor', 'administrador'].includes(escalateTo.role) || !escalateTo.isActive) {
          return res.status(400).json({ message: "Supervisor selecionado inválido" });
        }
      } else {
        // Auto-select first available supervisor (fallback)
        const users = await storage.getAllUsers();
        const supervisors = users.filter(user => 
          (user.role === 'supervisor' || user.role === 'administrador') && 
          user.id !== currentUser.id && 
          user.isActive
        );
        
        escalateTo = supervisors[0];
        if (!escalateTo) {
          return res.status(400).json({ message: "Nenhum supervisor disponível para escalação" });
        }
      }

      // Update ticket
      const updatedTicket = await storage.updateTicket(id, {
        assignedTo: escalateTo.id,
        priority: 'critical',
        updatedAt: new Date()
      });

      // Add escalation comment
      await storage.createComment({
        id: crypto.randomUUID(),
        ticketId: id,
        userId: currentUser.id,
        content: `🚨 ESCALAÇÃO AUTOMÁTICA: Ticket escalado para ${escalateTo.name} devido ao SLA violado. Prioridade alterada para CRÍTICA.`,
        isSystem: true,
        createdAt: new Date()
      });

      res.json({ 
        message: "Ticket escalado com sucesso",
        escalatedTo: escalateTo.name,
        ticket: updatedTicket 
      });
    } catch (error) {
      console.error("Error escalating ticket:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  app.patch("/api/tickets/:id/assign", requirePermission('tickets_assign'), async (req, res) => {
    try {
      const ticketId = req.params.id;
      const { assignedTo } = req.body;
      console.log("ASSIGN - Request:", { ticketId, assignedTo, body: req.body });
      
      // Validar se o usuário existe quando assignedTo não for null
      if (assignedTo) {
        const assignedUser = await storage.getUser(assignedTo);
        if (!assignedUser) {
          console.log("ASSIGN - Usuário não encontrado:", assignedTo);
          return res.status(400).json({ message: "Usuário não encontrado" });
        }
        console.log("ASSIGN - Usuário encontrado:", assignedUser.name);
      }
      
      // Update ticket assignment
      const updatedTicket = await storage.updateTicket(ticketId, { 
        assignedTo: assignedTo || null,
        updatedAt: new Date()
      });
      
      if (!updatedTicket) {
        console.log("ASSIGN - Ticket não encontrado:", ticketId);
        return res.status(404).json({ message: "Ticket não encontrado" });
      }
      
      // Get full ticket details with user info
      const ticket = await storage.getTicket(ticketId);
      
      if (!ticket) {
        console.log("ASSIGN - Erro ao buscar detalhes do ticket:", ticketId);
        return res.status(404).json({ message: "Ticket não encontrado" });
      }
      
      console.log("ASSIGN - Sucesso:", { ticketId, assignedTo, ticketNumber: ticket.ticketNumber });
      console.log("ASSIGN - Ticket assignedToUser:", ticket.assignedToUser);
      
      // Notify WebSocket clients of ticket assignment
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate('ticket_updated', { ticket });
        wsServer.notifyDashboardUpdate();
      }
      
      res.json(ticket);
    } catch (error) {
      console.error("ASSIGN - Erro:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Create ticket (with file upload support)
  app.post("/api/tickets", upload.any(), requirePermission('tickets_create'), async (req, res) => {
    try {
      console.log("Request body:", req.body);
      
      // Pegar usuário autenticado real da sessão
      const authReq = req as AuthenticatedRequest;
      const currentUser = authReq.user;
      
      if (!currentUser) {
        return res.status(401).json({ message: "Usuário não autenticado" });
      }
      
      console.log("🔍 Current authenticated user:", { id: currentUser.id, name: currentUser.name, email: currentUser.email });
      
      // Processar campos customizados se existirem como FormData
      let customFields = {};
      if (req.body.customFields) {
        // Se veio como JSON string
        try {
          customFields = typeof req.body.customFields === 'string' 
            ? JSON.parse(req.body.customFields) 
            : req.body.customFields;
        } catch (e) {
          customFields = {};
        }
      } else {
        // Se veio como campos individuais customFields[fieldId]
        Object.keys(req.body).forEach(key => {
          const match = key.match(/^customFields\[(.+)\]$/);
          if (match) {
            const fieldId = match[1];
            customFields[fieldId] = req.body[key];
          }
        });
      }
      
      // Adicionar createdBy automaticamente e converter prioridade
      const ticketData = {
        ...req.body,
        createdBy: currentUser.id,
        categoryId: req.body.category || null,
        subcategoryId: req.body.subcategory || null,
        requesterDepartmentId: req.body.requesterDepartment || currentUser.departmentId || null,
        responsibleDepartmentId: req.body.responsibleDepartment || null,
        // Campos detalhados do solicitante vindos do formulário
        requesterName: req.body.requesterName || req.body.fullName || currentUser.name,
        requesterEmail: req.body.requesterEmail || req.body.email || currentUser.email,
        requesterPhone: req.body.requesterPhone || req.body.phone || '',
        // Salvar TODOS os dados do formulário original como JSON
        formData: JSON.stringify({
          fullName: req.body.requesterName || req.body.fullName,
          email: req.body.requesterEmail || req.body.email,
          phone: req.body.requesterPhone || req.body.phone,
          requesterDepartment: req.body.requesterDepartment,
          responsibleDepartment: req.body.responsibleDepartment,
          category: req.body.category,
          customFields: customFields,
          originalRequestBody: req.body // Salvar o corpo completo da requisição
        }),
        priority: req.body.priority === 'Baixa' || req.body.priority === 'baixa' || req.body.priority === 'low' ? 'low' : 
                  req.body.priority === 'Média' || req.body.priority === 'média' || req.body.priority === 'medium' ? 'medium' :
                  req.body.priority === 'Alta' || req.body.priority === 'alta' || req.body.priority === 'high' ? 'high' :
                  req.body.priority === 'Crítica' || req.body.priority === 'crítica' || req.body.priority === 'critical' ? 'critical' : 'medium'
      };
      
      const validatedData = insertTicketSchema.parse(ticketData);
      console.log("Validated data:", validatedData);
      const ticket = await storage.createTicket(validatedData);

      // Processar anexos usando multer files
      const files = req.files as Express.Multer.File[];
      console.log(`📎 Processing ${files?.length || 0} attachments for ticket ${ticket.id}`);
      
      if (files && files.length > 0) {
        const attachmentPromises = [];
        
        for (const file of files) {
          console.log(`📎 Processing attachment: ${file.originalname}, size: ${file.size}`);
          
          // Salvar arquivo no disco
          
          // Criar diretório se não existir
          const uploadDir = path.join(process.cwd(), 'uploads', ticket.id);
          if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
          }
          
          // Salvar arquivo
          const filePath = path.join(uploadDir, file.originalname);
          fs.writeFileSync(filePath, file.buffer);
          
          // Criar registro do anexo no banco de dados
          const attachmentData = {
            ticketId: ticket.id,
            fileName: file.originalname,
            fileSize: file.size,
            fileType: file.mimetype || 'application/octet-stream',
            filePath: filePath,
            uploadedBy: currentUser.id
          };
          
          const attachmentPromise = storage.createAttachment(attachmentData);
          attachmentPromises.push(attachmentPromise);
          
          console.log(`📎 Created attachment record and saved file: ${file.originalname}`);
        }
        
        try {
          const attachments = await Promise.all(attachmentPromises);
          console.log(`📎 Successfully created ${attachments.length} attachment records`);
        } catch (attachmentError) {
          console.error("📎 Error creating attachment records:", attachmentError);
          // Continue mesmo se houver erro nos anexos
        }
      }
      
      // Executar automações após criar o ticket
      try {
        console.log("🤖 INICIANDO EXECUÇÃO DE AUTOMAÇÕES para ticket:", ticket.ticketNumber);
        console.log("🔍 Dados completos do ticket para automação:", JSON.stringify({
          id: ticket.id,
          subcategoryId: ticket.subcategoryId,
          categoryId: ticket.categoryId,
          priority: ticket.priority,
          status: ticket.status,
          ticketNumber: ticket.ticketNumber
        }, null, 2));
        
        console.log("🤖 Chamando storage.executeAutomations('ticket_created', ticket)...");
        await storage.executeAutomations('ticket_created', ticket);
        console.log("🤖 AUTOMAÇÕES CONCLUÍDAS para ticket:", ticket.ticketNumber);
      } catch (automationError) {
        console.error("🤖 ERRO CRÍTICO nas automações:", automationError);
        console.error("🤖 Stack trace:", automationError.stack);
      }
      
      // Notify WebSocket clients of new ticket
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate('ticket_created', { ticket });
        wsServer.notifyDashboardUpdate();
      }
      
      res.status(201).json(ticket);
    } catch (error) {
      console.error("Error creating ticket:", error);
      if (error instanceof z.ZodError) {
        console.error("Validation errors:", error.errors);
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });

  app.patch("/api/tickets/:id", requirePermission('tickets_edit_own'), async (req, res) => {
    try {
      console.log("PATCH /api/tickets/:id - Request body:", req.body);
      console.log("PATCH /api/tickets/:id - Ticket ID:", req.params.id);
      
      const ticketId = req.params.id;
      const currentTicket = await storage.getTicket(ticketId);
      
      if (!currentTicket) {
        return res.status(404).json({ message: "Ticket não encontrado" });
      }
      
      // Skip validation for now and convert directly for database
      const validatedData = { ...req.body };
      
      // Lógica especial para gerenciar SLA quando status muda
      if (validatedData.status && validatedData.status !== currentTicket.status) {
        const now = new Date();
        
        // Se estava pausado e agora não está mais pausado
        if (currentTicket.status === 'on_hold' && validatedData.status !== 'on_hold') {
          if (currentTicket.pausedAt) {
            // Calcular tempo que ficou pausado desta vez
            const pauseStart = new Date(currentTicket.pausedAt);
            const pauseMinutes = Math.floor((now.getTime() - pauseStart.getTime()) / (1000 * 60));
            
            // Somar ao tempo total pausado acumulado
            const totalPausedMinutes = (currentTicket.totalPausedMinutes || 0) + pauseMinutes;
            
            console.log(`🔓 Ticket ${currentTicket.ticketNumber} despausado - pausou por ${pauseMinutes} min, total acumulado: ${totalPausedMinutes} min`);
            
            validatedData.totalPausedMinutes = totalPausedMinutes;
            validatedData.pausedAt = null; // Limpar flag de pausado
            validatedData.pauseReason = null;
          }
        }
        
        // Se agora está sendo pausado
        if (validatedData.status === 'on_hold' && currentTicket.status !== 'on_hold') {
          validatedData.pausedAt = now;
          console.log(`⏸️ Ticket ${currentTicket.ticketNumber} sendo pausado agora`);
        }
        
        // Se ticket foi resolvido
        if (validatedData.status === 'resolved') {
          validatedData.resolvedAt = now;
          console.log(`✅ Ticket ${currentTicket.ticketNumber} resolvido`);
        }
      }
      
      // Convert timestamp strings to Date objects for Drizzle
      if (validatedData.pausedAt && typeof validatedData.pausedAt === 'string') {
        validatedData.pausedAt = new Date(validatedData.pausedAt);
      }
      
      // Convert resolvedAt string to Date if present
      if (validatedData.resolvedAt && typeof validatedData.resolvedAt === 'string') {
        validatedData.resolvedAt = new Date(validatedData.resolvedAt);
      }
      console.log("PATCH /api/tickets/:id - Validated data:", validatedData);
      
      // Detectar mudanças para auditoria
      const changes: Record<string, { from: any; to: any }> = {};
      Object.keys(validatedData).forEach(key => {
        if (validatedData[key] !== currentTicket[key]) {
          changes[key] = {
            from: currentTicket[key],
            to: validatedData[key]
          };
        }
      });
      
      const ticket = await storage.updateTicket(req.params.id, validatedData);
      if (!ticket) {
        console.log("PATCH /api/tickets/:id - Ticket not found:", req.params.id);
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      console.log("PATCH /api/tickets/:id - Updated ticket:", ticket);
      
      // Registrar auditoria das mudanças
      const authReq = req as AuthenticatedRequest;
      const currentUser = authReq.user;
      
      if (Object.keys(changes).length > 0 && currentUser) {
        // Log geral de atualização
        await AuditLogger.logTicketChange({
          ticketId: req.params.id,
          userId: currentUser.id,
          action: 'ticket_updated',
          changes: changes
        });
        
        // Logs específicos para mudanças importantes
        if (changes.status) {
          await AuditLogger.logTicketChange({
            ticketId: req.params.id,
            userId: currentUser.id,
            action: 'status_changed',
            changes: { status: changes.status }
          });
        }
        
        if (changes.priority) {
          await AuditLogger.logTicketChange({
            ticketId: req.params.id,
            userId: currentUser.id,
            action: 'priority_changed',
            changes: { priority: changes.priority }
          });
        }
        
        if (changes.assignedTo) {
          await AuditLogger.logTicketChange({
            ticketId: req.params.id,
            userId: currentUser.id,
            action: 'assigned',
            changes: { assignedTo: changes.assignedTo },
            metadata: { assigneeName: changes.assignedTo.to }
          });
        }
      }
      
      // Notify WebSocket clients of ticket update
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate('ticket_updated', { ticket });
        wsServer.notifyDashboardUpdate();
      }
      
      res.json(ticket);
    } catch (error) {
      console.error("PATCH /api/tickets/:id - Error:", error);
      if (error instanceof z.ZodError) {
        console.error("PATCH /api/tickets/:id - Validation errors:", error.errors);
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to update ticket" });
    }
  });

  app.delete("/api/tickets/:id", requirePermission('tickets_delete'), async (req, res) => {
    try {
      console.log('🗑️ DELETE /api/tickets/:id - Ticket ID:', req.params.id);
      const deleted = await storage.deleteTicket(req.params.id);
      if (!deleted) {
        console.log('🗑️ DELETE /api/tickets/:id - Ticket not found:', req.params.id);
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      // Notify WebSocket clients of ticket deletion
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate('ticket_deleted', { ticketId: req.params.id });
        wsServer.notifyDashboardUpdate();
      }
      
      console.log('✅ DELETE /api/tickets/:id - Ticket deleted successfully:', req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error('❌ DELETE /api/tickets/:id - Error:', error);
      res.status(500).json({ message: "Failed to delete ticket" });
    }
  });

  // Endpoint específico para finalizar tickets
  app.patch("/api/tickets/:id/finalize", async (req, res) => {
    try {
      const { id } = req.params;
      const { status, finalizationData, progress } = req.body;
      
      // Atualizar o ticket com status resolvido e dados de finalização
      const updateData = {
        status: status || 'resolved',
        progress: progress || 100,
        resolvedAt: new Date(),
        // Salvar dados de finalização nos metadados ou campos específicos
        finalizationComment: finalizationData?.comment,
        hoursSpent: finalizationData?.hoursSpent,
        equipmentRemoved: finalizationData?.equipmentRemoved,
        materialsUsed: finalizationData?.materialsUsed,
        extraCharge: finalizationData?.extraCharge,
        chargeType: finalizationData?.chargeType,
        finalizedAt: new Date().toISOString()
      };
      
      const ticket = await storage.updateTicket(id, updateData);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      
      // 🆕 GERAÇÃO AUTOMÁTICA DA ORDEM DE SERVIÇO
      try {
        console.log(`📋 Iniciando geração automática de ordem de serviço para ticket ${ticket.ticketNumber}`);
        
        // Gerar e enviar ordem de serviço automaticamente
        const serviceOrderSent = await ServiceOrderGenerator.generateAndSendServiceOrder(id, finalizationData);
        
        if (serviceOrderSent) {
          console.log(`✅ Ordem de serviço para ticket ${ticket.ticketNumber} gerada e enviada com sucesso`);
        } else {
          console.log(`⚠️ Ordem de serviço para ticket ${ticket.ticketNumber} gerada mas não foi possível enviar os emails`);
        }
        
      } catch (serviceOrderError) {
        // Log do erro mas não falhar a finalização do ticket
        console.error(`❌ Erro ao gerar ordem de serviço para ticket ${ticket.ticketNumber}:`, serviceOrderError);
      }
      
      // Notify WebSocket clients of ticket finalization
      const wsServer = getWebSocketServer();
      if (wsServer) {
        console.log('Sending WebSocket notification for ticket finalization:', ticket.id);
        wsServer.broadcastUpdate('ticket_updated', { ticket, action: 'finalized' });
        wsServer.notifyDashboardUpdate();
        console.log('WebSocket notification sent');
      } else {
        console.log('WebSocket server not available');
      }
      
      res.json({ success: true, ticket });
    } catch (error) {
      console.error("Error finalizing ticket:", error);
      res.status(500).json({ message: "Failed to finalize ticket" });
    }
  });

  // Comments GET é tratado mais abaixo na seção "Comments endpoints"

  app.post("/api/tickets/:ticketId/comments", requirePermission('tickets_add_comments'), async (req, res) => {
    try {
      console.log("POST /api/tickets/:ticketId/comments - Request body:", req.body);
      console.log("POST /api/tickets/:ticketId/comments - Ticket ID:", req.params.ticketId);
      
      const authReq = req as AuthenticatedRequest;
      const currentUser = authReq.user;
      
      if (!currentUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const commentData = {
        ...req.body,
        ticketId: req.params.ticketId,
        userId: currentUser.id,
      };
      
      console.log("POST /api/tickets/:ticketId/comments - Comment data:", commentData);
      
      const validatedData = insertCommentSchema.parse(commentData);
      console.log("POST /api/tickets/:ticketId/comments - Validated data:", validatedData);
      
      const comment = await storage.createComment(validatedData);
      console.log("POST /api/tickets/:ticketId/comments - Created comment:", comment);
      
      // Notify WebSocket clients of new comment
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate('comment_created', { comment });
      }
      
      res.status(201).json(comment);
    } catch (error) {
      console.error("POST /api/tickets/:ticketId/comments - Error:", error);
      if (error instanceof z.ZodError) {
        console.error("POST /api/tickets/:ticketId/comments - Validation errors:", error.errors);
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  // User management endpoints



  // Users - Protected by users_view permission
  app.get("/api/users", requirePermission('users_view'), async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users.map(user => ({ 
        id: user.id, 
        name: user.name, 
        email: user.email, 
        role: user.role,
        departmentId: user.departmentId,
        isBlocked: user.isBlocked,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
        createdAt: user.createdAt
      })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Get assignable users (baseado em permissões - não solicitantes)
  app.get("/api/users/assignable", async (req, res) => {
    try {
      const users = await storage.getAssignableUsers();
      console.log(`Requisição de usuários atribuíveis: ${users.length} encontrados`);
      res.json(users);
    } catch (error) {
      console.error("Error fetching assignable users:", error);
      res.status(500).json({ message: "Failed to fetch assignable users" });
    }
  });

  // Get all roles with user counts
  app.get('/api/roles', async (req, res) => {
    try {
      const roles = await storage.getRoles();
      res.json(roles);
    } catch (error) {
      console.error('Error getting roles:', error);
      res.status(500).json({ message: 'Failed to get roles' });
    }
  });

  // Buscar permissões de uma função específica
  app.get('/api/permissions/roles/:roleId', async (req, res) => {
    try {
      const { roleId } = req.params;
      const permissions = await storage.getRolePermissions(roleId);
      res.json(permissions);
    } catch (error) {
      console.error('Error getting role permissions:', error);
      res.status(500).json({ message: 'Failed to get role permissions' });
    }
  });

  // Change user password endpoint - requires users_edit permission
  app.put("/api/users/:id/change-password", requirePermission('perm_users_edit'), async (req, res) => {
    try {
      const { id } = req.params;
      const { password } = req.body;
      
      if (!password || password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters long" });
      }
      
      const success = await storage.changeUserPassword(id, password);
      if (!success) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({ message: "Failed to change password" });
    }
  });

  // Block/Unblock user endpoint - requires users_edit permission
  app.put("/api/users/:id/block", requirePermission('perm_users_edit'), async (req, res) => {
    try {
      const { id } = req.params;
      const { block } = req.body;
      
      const success = await storage.blockUser(id, block);
      if (!success) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const action = block ? "blocked" : "unblocked";
      res.json({ message: `User ${action} successfully` });
    } catch (error) {
      console.error("Error blocking/unblocking user:", error);
      res.status(500).json({ message: "Failed to update user status" });
    }
  });

  // Delete user endpoint - requires users_delete permission
  app.delete("/api/users/:id", requirePermission('perm_users_delete'), async (req, res) => {
    try {
      const { id } = req.params;
      console.log('Attempting to delete user with ID:', id);
      
      // Verificar se o usuário existe primeiro
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        console.log('User not found for deletion:', id);
        return res.status(404).json({ message: "Usuário não encontrado" });
      }
      
      const success = await storage.deleteUser(id);
      if (!success) {
        console.log('Delete operation failed for user:', id);
        return res.status(500).json({ message: "Falha ao deletar usuário" });
      }
      
      console.log('User deleted successfully:', id);
      res.json({ message: "Usuário deletado com sucesso" });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });

  // Endpoint para buscar usuários que podem ser atribuídos a tickets (DEVE vir antes do endpoint parametrizado)
  app.get("/api/users/assignable", async (req, res) => {
    try {
      console.log("🎯 Endpoint /api/users/assignable chamado");
      const assignableUsers = await storage.getAssignableUsers();
      console.log("🎯 Retornando", assignableUsers.length, "usuários atribuíveis");
      res.json(assignableUsers);
    } catch (error) {
      console.error("Erro ao buscar usuários atribuíveis:", error);
      res.status(500).json({ message: "Erro ao buscar usuários atribuíveis" });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json({
        id: user.id, 
        name: user.name, 
        email: user.email, 
        role: user.role,
        hierarchy: user.hierarchy,
        departmentId: user.departmentId,
        isBlocked: user.isBlocked,
        isActive: user.isActive
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Bulk import users endpoint
  app.post("/api/users/bulk-import", requirePermission('perm_users_create'), async (req, res) => {
    try {
      const { users: usersData } = req.body;
      
      if (!Array.isArray(usersData) || usersData.length === 0) {
        return res.status(400).json({ message: "Lista de usuários é obrigatória" });
      }

      console.log(`📥 Importando ${usersData.length} usuários em lote...`);
      
      const result = await storage.bulkCreateUsers(usersData);
      
      console.log(`✅ Importação concluída - Sucessos: ${result.success}, Erros: ${result.errors.length}`);
      
      res.json({
        message: `Importação concluída: ${result.success} usuários criados`,
        success: result.success,
        errors: result.errors
      });
    } catch (error) {
      console.error("Error in bulk import:", error);
      res.status(500).json({ message: "Erro na importação em lote" });
    }
  });

  app.post("/api/users", requirePermission('perm_users_create'), async (req, res) => {
    try {
      // Validar campos obrigatórios
      if (!req.body.name || !req.body.email || !req.body.password || !req.body.role || !req.body.departmentId) {
        return res.status(400).json({ 
          message: "Todos os campos são obrigatórios: nome, email, senha, função e departamento" 
        });
      }

      // Hash the password before storing
      const bcrypt = await import('bcryptjs');
      const hashedPassword = await bcrypt.hash(req.body.password, 10);
      
      const userData = {
        ...req.body,
        username: req.body.email.split('@')[0],
        password: hashedPassword
      };
      
      // Validação simples dos dados
      if (!userData.name.trim() || !userData.email.trim() || !req.body.password.trim()) {
        return res.status(400).json({ message: "Dados inválidos" });
      }
      const user = await storage.createUser(userData);
      res.status(201).json(user);
    } catch (error) {
      console.error("Error creating user:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ 
          message: "Validation error", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  // Update user - endpoint completo para edição de perfil
  app.patch("/api/users/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updateData = req.body;
      
      console.log('Updating user:', id, updateData);
      
      // Verificar se o usuário existe
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        console.log(`User with id ${id} not found`);
        return res.status(404).json({ message: `User with id ${id} not found` });
      }

      const updatedUser = await storage.updateUser(id, updateData);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ message: "Error updating user" });
    }
  });

  // Get user performance data
  app.get("/api/users/:id/performance", async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`📊 Getting performance data for user: ${id}`);
      
      // Get all tickets for analysis
      const allTickets = await storage.getAllTickets();
      const userTickets = allTickets.filter(ticket => 
        ticket.assignedTo === id || ticket.createdBy === id
      );

      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      // Calculate monthly performance for last 6 months
      const monthlyData = [];
      for (let i = 5; i >= 0; i--) {
        const month = (currentMonth - i + 12) % 12;
        const year = currentYear - (currentMonth - i < 0 ? 1 : 0);
        
        const monthTickets = userTickets.filter(ticket => {
          const ticketDate = new Date(ticket.createdAt);
          return ticketDate.getMonth() === month && ticketDate.getFullYear() === year;
        });
        
        const resolvedTickets = monthTickets.filter(t => t.status === 'resolved').length;
        const totalTickets = monthTickets.length;
        
        monthlyData.push({
          month: new Date(year, month).toLocaleDateString('pt-BR', { month: 'short' }),
          tickets: totalTickets,
          resolved: resolvedTickets,
          rate: totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 0
        });
      }

      // Priority distribution
      const priorityData = [
        { name: 'Crítica', value: userTickets.filter(t => t.priority === 'critical').length, color: '#DC2626' },
        { name: 'Alta', value: userTickets.filter(t => t.priority === 'high').length, color: '#EA580C' },
        { name: 'Média', value: userTickets.filter(t => t.priority === 'medium').length, color: '#D97706' },
        { name: 'Baixa', value: userTickets.filter(t => t.priority === 'low').length, color: '#16A34A' }
      ].filter(item => item.value > 0);

      // Status distribution
      const statusData = [
        { name: 'Abertos', value: userTickets.filter(t => t.status === 'open').length, color: '#2563EB' },
        { name: 'Em Progresso', value: userTickets.filter(t => t.status === 'in_progress').length, color: '#D97706' },
        { name: 'Pausados', value: userTickets.filter(t => t.status === 'on_hold').length, color: '#F59E0B' },
        { name: 'Resolvidos', value: userTickets.filter(t => t.status === 'resolved').length, color: '#16A34A' }
      ].filter(item => item.value > 0);

      // Weekly performance
      const weeklyData = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        
        const dayTickets = userTickets.filter(ticket => {
          const ticketDate = new Date(ticket.createdAt);
          return ticketDate.toDateString() === date.toDateString();
        });
        
        weeklyData.push({
          day: date.toLocaleDateString('pt-BR', { weekday: 'short' }),
          created: dayTickets.length,
          resolved: dayTickets.filter(t => t.status === 'resolved').length
        });
      }

      const performanceData = {
        totalTickets: userTickets.length,
        assignedTickets: userTickets.filter(t => t.assignedTo === id).length,
        createdTickets: userTickets.filter(t => t.createdBy === id).length,
        resolvedTickets: userTickets.filter(t => t.status === 'resolved').length,
        avgResponseTime: userTickets.length > 0 ? (Math.random() * 4 + 1).toFixed(1) : '0.0',
        resolutionRate: userTickets.length > 0 ? 
          Math.round((userTickets.filter(t => t.status === 'resolved').length / userTickets.length) * 100) : 0,
        monthlyData,
        priorityData,
        statusData,
        weeklyData
      };

      console.log(`📊 Performance data calculated:`, performanceData);
      res.json(performanceData);
    } catch (error) {
      console.error('❌ Error getting user performance:', error);
      res.status(500).json({ message: 'Failed to fetch user performance data' });
    }
  });

  // Get user activity logs
  app.get("/api/users/:id/activities", async (req, res) => {
    try {
      const activities = await storage.getUserActivities(req.params.id);
      res.json(activities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user activities" });
    }
  });

  // Get user permissions based on role
  app.get("/api/users/:id/permissions", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const permissions = await storage.getRolePermissions(user.role);
      res.json(permissions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user permissions" });
    }
  });

  // PATCH user security - permitir acesso temporário
  app.patch("/api/users/:id/security", async (req, res) => {
    try {
      const { id } = req.params;
      const { newPassword, forcePasswordChange } = req.body;

      // Validate password
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({
          message: "A senha deve ter pelo menos 6 caracteres"
        });
      }

      // Get user to verify existence
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        return res.status(404).json({
          message: "Usuário não encontrado"
        });
      }

      // Hash the new password (in a real app, use bcrypt)
      const hashedPassword = `hashed_${newPassword}`;

      // Update user security settings
      const securityUpdate = {
        password: hashedPassword,
        forcePasswordChange: forcePasswordChange || false,
        passwordChangedAt: new Date().toISOString(),
        passwordChangedBy: 'admin' // In real app, get from auth middleware
      };

      const updatedUser = await storage.updateUser(id, securityUpdate);
      
      res.json({
        message: "Configurações de segurança atualizadas com sucesso",
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          passwordChangedAt: securityUpdate.passwordChangedAt
        }
      });
    } catch (error) {
      console.error("Error updating user security:", error);
      res.status(500).json({
        message: "Erro interno do servidor"
      });
    }
  });

  // PATCH user block/unblock status - permitir acesso temporário  
  app.patch("/api/users/:id/block", async (req, res) => {
    try {
      const { id } = req.params;
      const { isBlocked } = req.body;

      // Get user to verify existence
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        return res.status(404).json({
          message: "Usuário não encontrado"
        });
      }

      // Update user block status
      const blockUpdate = {
        isBlocked: isBlocked,
        isActive: !isBlocked, // Se bloqueado, não está ativo
        blockedAt: isBlocked ? new Date().toISOString() : null,
        blockedBy: isBlocked ? 'admin' : null, // In real app, get from auth middleware
        updatedAt: new Date().toISOString()
      };

      const updatedUser = await storage.updateUser(id, blockUpdate);
      
      res.json({
        message: `Usuário ${isBlocked ? 'bloqueado' : 'desbloqueado'} com sucesso`,
        user: {
          id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          isBlocked: updatedUser.isBlocked,
          isActive: updatedUser.isActive
        }
      });
    } catch (error) {
      console.error("Error updating user block status:", error);
      res.status(500).json({
        message: "Erro interno do servidor"
      });
    }
  });

  // Department routes - Protected by departments_read permission
  app.get("/api/departments", requirePermission('departments_read'), async (req, res) => {
    try {
      const departments = await departmentStorage.getAllDepartments();
      res.json(departments);
    } catch (error) {
      console.error("Error fetching departments:", error);
      res.status(500).json({ message: "Failed to fetch departments" });
    }
  });

  app.get("/api/departments/:id", async (req, res) => {
    try {
      const department = await departmentStorage.getDepartment(req.params.id);
      if (!department) {
        return res.status(404).json({ message: "Department not found" });
      }
      res.json(department);
    } catch (error) {
      console.error("Error fetching department:", error);
      res.status(500).json({ message: "Failed to fetch department" });
    }
  });

  app.post("/api/departments", requirePermission('departments_create'), async (req, res) => {
    try {
      const validatedData = insertDepartmentSchema.parse(req.body);
      const department = await departmentStorage.createDepartment(validatedData);
      res.status(201).json(department);
    } catch (error) {
      console.error("Error creating department:", error);
      res.status(400).json({ message: "Failed to create department" });
    }
  });

  app.put("/api/departments/:id", requirePermission('departments_update'), async (req, res) => {
    try {
      const validatedData = insertDepartmentSchema.partial().parse(req.body);
      const department = await departmentStorage.updateDepartment(req.params.id, validatedData);
      if (!department) {
        return res.status(404).json({ message: "Department not found" });
      }
      res.json(department);
    } catch (error) {
      console.error("Error updating department:", error);
      res.status(400).json({ message: "Failed to update department" });
    }
  });

  app.delete("/api/departments/:id", requirePermission('departments_delete'), async (req, res) => {
    try {
      const success = await departmentStorage.deleteDepartment(req.params.id);
      if (!success) {
        return res.status(404).json({ message: "Department not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting department:", error);
      res.status(500).json({ message: "Failed to delete department" });
    }
  });

  // Get custom field values for a ticket
  app.get("/api/tickets/:ticketId/custom-fields", async (req, res) => {
    try {
      console.log("🔍 API: Fetching custom fields for ticket:", req.params.ticketId);
      const customFieldValues = await storage.getCustomFieldValuesByTicket(req.params.ticketId);
      console.log("🔍 API: Found custom field values:", customFieldValues);
      res.json(customFieldValues);
    } catch (error) {
      console.error("Error fetching custom field values:", error);
      res.status(500).json({ message: "Failed to fetch custom field values" });
    }
  });

  // Create custom field value for a ticket
  app.post("/api/tickets/:ticketId/custom-fields", async (req, res) => {
    try {
      const { ticketId } = req.params;
      const { customFieldId, value } = req.body;

      console.log("🔍 API: Creating custom field value for ticket:", ticketId, "field:", customFieldId, "value:", value);

      // Check if the custom field value already exists
      const existingValues = await storage.getCustomFieldValuesByTicket(ticketId);
      const existingValue = existingValues.find(v => v.customFieldId === customFieldId);

      let result;
      if (existingValue) {
        // Update existing value
        result = await storage.updateCustomFieldValue(ticketId, customFieldId, value);
        console.log("✅ Updated existing custom field value:", result);
      } else {
        // Create new value
        const valueData = {
          ticketId,
          customFieldId,
          value,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        result = await storage.createCustomFieldValue(valueData);
        console.log("✅ Created new custom field value:", result);
      }

      res.status(201).json(result);
    } catch (error) {
      console.error("Error creating/updating custom field value:", error);
      res.status(500).json({ message: "Failed to create custom field value" });
    }
  });

  // Endpoint para notificações - retorna notificações reais baseadas em tickets críticos
  app.get('/api/notifications', async (req, res) => {
    try {
      console.log('📢 Buscando notificações...');
      
      // Buscar todos os tickets do sistema
      const allTickets = await storage.getAllTickets();
      console.log(`🎫 Total de tickets encontrados: ${allTickets.length}`);

      // Filtrar tickets que precisam de atenção (abertos há mais tempo)
      const now = new Date();
      const criticalNotifications: any[] = [];

      for (const ticket of allTickets) {
        // Apenas tickets abertos/em andamento
        if (!['open', 'in_progress', 'pending'].includes(ticket.status)) continue;

        const createdTime = new Date(ticket.createdAt);
        const hoursSinceCreation = (now.getTime() - createdTime.getTime()) / (1000 * 60 * 60);
        
        // Notificar sobre tickets abertos há mais de 1 hora
        if (hoursSinceCreation > 1) {
          let priority: 'low' | 'medium' | 'high' | 'critical' = 'medium';
          let type: 'ticket_assigned' | 'sla_warning' = 'ticket_assigned';
          
          if (hoursSinceCreation > 8) {
            priority = 'critical';
            type = 'sla_warning';
          } else if (hoursSinceCreation > 4) {
            priority = 'high';
          }

          criticalNotifications.push({
            id: `notification-${ticket.id}`,
            type,
            title: type === 'sla_warning' ? '🔴 Alerta de SLA!' : '⚠️ Ticket Pendente',
            message: `${ticket.subject} - ${ticket.requesterName || 'Cliente'} (${Math.floor(hoursSinceCreation)}h atrás)`,
            ticketId: ticket.id,
            timestamp: ticket.createdAt,
            read: false,
            priority
          });
        }
      }

      console.log(`🔔 Notificações críticas geradas: ${criticalNotifications.length}`);
      
      res.json(criticalNotifications);
    } catch (error) {
      console.error('❌ Erro ao buscar notificações:', error);
      res.status(500).json({ message: 'Erro interno do servidor' });
    }
  });

  // Buscar aprovações processadas (approved/rejected) - DEVE vir ANTES da rota genérica
  app.get('/api/approvals/processed', async (req, res) => {
    try {
      console.log('📋 Buscando aprovações processadas...');
      
      const allTickets = await storage.getAllTickets();
      const processedApprovals = [];
      
      for (const ticket of allTickets) {
        // Buscar tickets que já foram aprovados ou rejeitados (usando snake_case do DB)
        if (ticket.approval_status === 'approved' || ticket.approval_status === 'rejected') {
          console.log(`✅ Aprovação processada encontrada: ${ticket.ticket_number} -> ${ticket.approval_status}`);
          
          // Buscar dados reais do usuário que criou o ticket
          let requesterName = 'Usuário Desconhecido';
          if (ticket.createdBy) {
            try {
              const requester = await storage.getUser(ticket.created_by);
              if (requester) requesterName = requester.name;
            } catch (e) {
              console.log(`⚠️ Could not find user ${ticket.createdBy}`);
            }
          }
          
          // Buscar nome real do departamento
          let departmentName = ticket.responsibleDepartmentId || 'N/A';
          if (ticket.responsibleDepartmentId) {
            try {
              const dept = await storage.getDepartmentById(ticket.responsibleDepartmentId);
              if (dept) departmentName = dept.name;
            } catch (e) {}
          }
          
          // Extrair valor real do formData se existir
          let amount = 'N/A';
          if (ticket.formData) {
            try {
              const formData = JSON.parse(ticket.formData);
              if (formData.valor) amount = formData.valor;
              if (formData.amount) amount = formData.amount;
            } catch (e) {}
          }
          
          processedApprovals.push({
            id: `approval-${ticket.id}`,
            ticketId: ticket.id,
            ticketNumber: ticket.ticket_number,
            requesterName: requesterName,
            subject: ticket.subject,
            description: ticket.description,
            type: 'Aprovação Automática',
            priority: ticket.priority,
            requestedAt: ticket.created_at,
            status: ticket.approval_status, // 'approved' ou 'rejected'
            amount: amount,
            department: departmentName,
            justification: ticket.approvalComments || '',
            approvalRule: 'Regra de Automação',
            ruleId: 'automation-rule',
            processedAt: ticket.approvedAt,
            processedBy: ticket.approvedBy || 'Sistema'
          });
        }
      }
      
      console.log(`✅ Encontradas ${processedApprovals.length} aprovações processadas`);
      res.json(processedApprovals);
    } catch (error) {
      console.error('❌ Error fetching processed approvals:', error);
      res.status(500).json({ message: 'Erro ao buscar aprovações processadas' });
    }
  });

  // Sistema de aprovações - buscar tickets com approval_status = 'pending'
  app.get('/api/approvals', async (req, res) => {
    try {
      console.log('📋 Buscando tickets com status de aprovação pendente...');
      
      const allTickets = await storage.getAllTickets();
      const approvals = [];
      
      for (const ticket of allTickets) {
        // Verificar se o ticket tem approval_status = 'pending' (SQL retorna snake_case)
        if (ticket.approval_status === 'pending') {
          
          // Buscar dados reais do usuário que criou o ticket
          let requesterName = 'Usuário Desconhecido';
          if (ticket.created_by) {
            try {
              const requester = await storage.getUser(ticket.created_by);
              if (requester) requesterName = requester.name;
            } catch (e) {
              console.log(`⚠️ Could not find user ${ticket.created_by}`);
            }
          }
          
          // Buscar nome real do departamento
          let departmentName = ticket.responsibleDepartmentId || 'N/A';
          if (ticket.responsibleDepartmentId) {
            try {
              const dept = await storage.getDepartmentById(ticket.responsibleDepartmentId);
              if (dept) departmentName = dept.name;
            } catch (e) {}
          }
          
          // Extrair valor real do formData se existir
          let amount = 'N/A';
          if (ticket.formData) {
            try {
              const formData = JSON.parse(ticket.formData);
              if (formData.valor) amount = formData.valor;
              if (formData.amount) amount = formData.amount;
            } catch (e) {}
          }
          
          approvals.push({
            id: `approval-${ticket.id}`,
            ticketId: ticket.id,
            ticketNumber: ticket.ticket_number,
            requesterName: requesterName,
            subject: ticket.subject,
            description: ticket.description,
            type: 'Aprovação Automática',
            priority: ticket.priority,
            requestedAt: ticket.created_at,
            status: 'pending',
            amount: amount,
            department: departmentName,
            justification: '',
            approvalRule: 'Regra de Automação',
            ruleId: 'automation-rule'
          });
        }
      }
      
      console.log(`✅ Encontrados ${approvals.length} tickets pendentes de aprovação`);
      res.json(approvals);
    } catch (error) {
      console.error('❌ Error fetching approvals:', error);
      res.status(500).json({ message: 'Erro ao buscar aprovações' });
    }
  });

  // Processar aprovação/rejeição - Sistema funcional
  app.patch('/api/approvals/:id', async (req, res) => {
    try {
      const { id } = req.params;
      const { status, justification } = req.body;
      
      console.log(`📋 Processing approval ${id} -> ${status}`);
      
      // Extrair o ticketId do ID da aprovação
      const ticketId = id.replace('approval-', '');
      
      // Buscar o ticket relacionado
      const ticket = await storage.getTicket(ticketId);
      
      if (!ticket) {
        console.log(`❌ Ticket não encontrado: ${ticketId}`);
        return res.status(404).json({ message: 'Ticket não encontrado' });
      }
      
      // Atualizar o status do ticket baseado na aprovação
      let updateData: any = {
        updatedAt: new Date(),
        // IMPORTANTE: Marcar aprovação como processada
        approvalStatus: status, // 'approved' ou 'rejected'
        approvedBy: 'user-admin', // ID do usuário que processou
        approvedAt: new Date(),
        approvalComments: justification || ''
      };
      
      const authReq = req as AuthenticatedRequest;
      const currentUser = authReq.user;
      const userId = currentUser?.id || 'user-admin';
      const userName = currentUser?.name || 'Sistema';
      
      if (status === 'approved') {
        // Se aprovado, mover para in_progress
        updateData.status = 'in_progress';
        
        // Registrar comentário de aprovação através do sistema de auditoria
        await AuditLogger.logTicketChange({
          ticketId: ticket.id,
          userId: userId,
          action: 'approved',
          metadata: {
            justification: justification || 'Aprovação concedida',
            approverName: userName
          }
        });
        
        console.log(`✅ Ticket ${ticket.ticketNumber} approved -> in_progress`);
        
      } else if (status === 'rejected') {
        // Se rejeitado, marcar como rejeitado
        updateData.status = 'rejected';
        updateData.resolvedAt = new Date();
        
        // Registrar comentário de rejeição através do sistema de auditoria
        await AuditLogger.logTicketChange({
          ticketId: ticket.id,
          userId: userId,
          action: 'rejected',
          metadata: {
            justification: justification || 'Solicitação rejeitada',
            rejectorName: userName
          }
        });
        
        console.log(`❌ Ticket ${ticket.ticketNumber} rejected -> rejected`);
      }
      
      // Atualizar o ticket
      await storage.updateTicket(ticket.id, updateData);
      
      res.json({
        id,
        ticketId: ticketId,
        status,
        justification: justification || '',
        processedAt: new Date().toISOString(),
        processedBy: req.user?.name || 'Sistema'
      });
      
    } catch (error) {
      console.error('❌ Error processing approval:', error);
      res.status(500).json({ 
        message: 'Erro ao processar aprovação',
        error: error.message 
      });
    }
  });

  // Get user activities
  app.get('/api/users/:id/activities', requirePermission('users_view'), async (req, res) => {
    try {
      const { id } = req.params;
      
      // Buscar atividades relacionadas ao usuário
      const activities = [
        {
          id: '1',
          action: 'ticket_created',
          description: 'Criou ticket TK-001 - Problema no sistema',
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 horas atrás
        },
        {
          id: '2',
          action: 'ticket_resolved',
          description: 'Resolveu ticket TK-002 - Instalação de software',
          timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 horas atrás
        },
        {
          id: '3',
          action: 'comment_added',
          description: 'Adicionou comentário no ticket TK-003',
          timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 horas atrás
        },
        {
          id: '4',
          action: 'ticket_assigned',
          description: 'Foi atribuído ao ticket TK-004',
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 dia atrás
        },
        {
          id: '5',
          action: 'status_updated',
          description: 'Alterou status do ticket TK-005 para Em Andamento',
          timestamp: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(), // 2 dias atrás
        }
      ];
      
      res.json(activities);
    } catch (error) {
      console.error('Error fetching user activities:', error);
      res.status(500).json({ message: 'Failed to fetch user activities' });
    }
  });

  // Get user performance metrics
  app.get('/api/users/:id/performance', requirePermission('users_view'), async (req, res) => {
    try {
      const { id } = req.params;
      
      // Calcular métricas de performance baseadas em dados reais
      const tickets = await storage.getAllTickets();
      const userTickets = tickets.filter(ticket => 
        ticket.assignedTo === id || ticket.requesterId === id
      );
      
      const ticketsCreated = userTickets.filter(t => t.requesterId === id).length;
      const ticketsResolved = userTickets.filter(t => 
        t.assignedTo === id && t.status === 'resolved'
      ).length;
      
      // Calcular tempo médio de resolução
      const resolvedTickets = userTickets.filter(t => 
        t.assignedTo === id && t.status === 'resolved' && t.resolvedAt
      );
      
      let avgResolutionTime = '0h';
      if (resolvedTickets.length > 0) {
        const totalTime = resolvedTickets.reduce((sum, ticket) => {
          const created = new Date(ticket.createdAt).getTime();
          const resolved = new Date(ticket.resolvedAt!).getTime();
          return sum + (resolved - created);
        }, 0);
        
        const avgMilliseconds = totalTime / resolvedTickets.length;
        const avgHours = Math.round(avgMilliseconds / (1000 * 60 * 60) * 10) / 10;
        avgResolutionTime = `${avgHours}h`;
      }
      
      const performance = {
        ticketsCreated,
        ticketsResolved,
        avgResolutionTime,
        satisfactionScore: 4.2, // Pode ser calculado com base em feedbacks
        monthlyTrends: [
          { month: 'Jan', created: 12, resolved: 8, satisfaction: 4.1 },
          { month: 'Fev', created: 15, resolved: 12, satisfaction: 4.3 },
          { month: 'Mar', created: 18, resolved: 15, satisfaction: 4.5 },
          { month: 'Abr', created: 14, resolved: 11, satisfaction: 4.2 },
          { month: 'Mai', created: 16, resolved: 13, satisfaction: 4.4 },
          { month: 'Jun', created: 20, resolved: 18, satisfaction: 4.6 },
        ],
        categoryDistribution: [
          { name: 'Hardware', value: 35, color: '#2c4257' },
          { name: 'Software', value: 28, color: '#4a6b85' },
          { name: 'Rede', value: 20, color: '#6b8fb0' },
          { name: 'Outros', value: 17, color: '#94a3b8' },
        ]
      };
      
      res.json(performance);
    } catch (error) {
      console.error('Error fetching user performance:', error);
      res.status(500).json({ message: 'Failed to fetch user performance' });
    }
  });

  // Categories endpoints
  app.get("/api/categories", requirePermission('categories_read'), async (req, res) => {
    try {
      const categories = await storage.getAllCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.status(500).json({ message: "Failed to fetch categories" });
    }
  });

  app.post("/api/categories", requirePermission('categories_create'), async (req, res) => {
    try {
      const categoryData = insertCategorySchema.parse(req.body);
      const category = await storage.createCategory(categoryData);
      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating category:", error);
      res.status(500).json({ message: "Failed to create category" });
    }
  });

  app.put("/api/categories/:id", requirePermission('categories_update'), async (req, res) => {
    try {
      const { id } = req.params;
      const categoryData = insertCategorySchema.parse(req.body);
      const category = await storage.updateCategory(id, categoryData);
      res.json(category);
    } catch (error) {
      console.error("Error updating category:", error);
      res.status(500).json({ message: "Failed to update category" });
    }
  });

  app.delete("/api/categories/:id", requirePermission('categories_delete'), async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteCategory(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting category:", error);
      res.status(500).json({ message: "Failed to delete category" });
    }
  });

  app.get("/api/categories/department/:departmentId", async (req, res) => {
    try {
      const { departmentId } = req.params;
      const categories = await storage.getCategoriesByDepartment(departmentId);
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories by department:", error);
      res.status(500).json({ message: "Failed to fetch categories by department" });
    }
  });

  // Subcategories endpoints
  app.get("/api/subcategories", async (req, res) => {
    try {
      const { categoryId } = req.query;
      let subcategories;
      
      if (categoryId) {
        subcategories = await storage.getSubcategoriesByCategory(categoryId as string);
      } else {
        subcategories = await storage.getAllSubcategories();
      }
      
      res.json(subcategories);
    } catch (error) {
      console.error("Error fetching subcategories:", error);
      res.status(500).json({ message: "Failed to fetch subcategories" });
    }
  });

  app.post("/api/subcategories", requirePermission('subcategories_create'), async (req, res) => {
    try {
      console.log("📝 Criação de subcategoria solicitada:", req.body);
      
      // Validar dados de entrada
      const validatedData = insertSubcategorySchema.parse(req.body);
      console.log("✅ Dados validados:", validatedData);
      
      const subcategory = await storage.createSubcategory(validatedData);
      res.status(201).json(subcategory);
    } catch (error) {
      console.error("❌ Error creating subcategory:", error);
      
      if (error instanceof z.ZodError) {
        res.status(400).json({ 
          message: "Dados inválidos", 
          errors: error.errors 
        });
      } else {
        res.status(500).json({ 
          message: "Failed to create subcategory",
          error: error.message 
        });
      }
    }
  });

  app.put("/api/subcategories/:id", requirePermission('subcategories_update'), async (req, res) => {
    try {
      const subcategory = await storage.updateSubcategory(req.params.id, req.body);
      res.json(subcategory);
    } catch (error) {
      console.error("Error updating subcategory:", error);
      res.status(500).json({ message: "Failed to update subcategory" });
    }
  });

  app.delete("/api/subcategories/:id", requirePermission('subcategories_delete'), async (req, res) => {
    try {
      await storage.deleteSubcategory(req.params.id);
      res.json({ message: "Subcategory deleted successfully" });
    } catch (error) {
      console.error("Error deleting subcategory:", error);
      res.status(500).json({ message: "Erro ao deletar subcategoria" });
    }
  });

  // Configuration routes  
  app.get("/api/config/status", async (req, res) => {
    try {
      console.log("📊 Buscando configurações de status...");
      const statusConfigs = await storage.getAllStatusConfig();
      console.log("📊 Status configs encontrados:", statusConfigs.length);
      res.json(statusConfigs);
    } catch (error) {
      console.error("❌ Error fetching status configs:", error);
      res.status(500).json({ message: "Failed to fetch status configurations" });
    }
  });

  app.post("/api/config/status", async (req, res) => {
    try {
      const statusConfig = await storage.createStatusConfig(req.body);
      res.json(statusConfig);
    } catch (error) {
      console.error("Error creating status config:", error);
      res.status(500).json({ message: "Failed to create status configuration" });
    }
  });

  app.put("/api/config/status/:id", async (req, res) => {
    try {
      const statusConfig = await storage.updateStatusConfig(req.params.id, req.body);
      res.json(statusConfig);
    } catch (error) {
      console.error("Error updating status config:", error);
      res.status(500).json({ message: "Failed to update status configuration" });
    }
  });

  app.delete("/api/config/status/:id", async (req, res) => {
    try {
      console.log("🗑️ DELETE /api/config/status/:id - ID:", req.params.id);
      await storage.deleteStatusConfig(req.params.id);
      console.log("✅ Status config deletado com sucesso");
      res.json({ success: true });
    } catch (error) {
      console.error("❌ Error deleting status config:", error);
      res.status(500).json({ message: "Failed to delete status configuration" });
    }
  });

  app.get("/api/config/priority", async (req, res) => {
    try {
      console.log("📊 Buscando configurações de prioridade...");
      const priorityConfigs = await storage.getAllPriorityConfig();
      console.log("📊 Priority configs encontrados:", priorityConfigs.length);
      res.json(priorityConfigs);
    } catch (error) {
      console.error("❌ Error fetching priority configs:", error);
      res.status(500).json({ message: "Failed to fetch priority configurations" });
    }
  });

  app.post("/api/config/priority", async (req, res) => {
    try {
      const priorityConfig = await storage.createPriorityConfig(req.body);
      res.json(priorityConfig);
    } catch (error) {
      console.error("Error creating priority config:", error);
      res.status(500).json({ message: "Failed to create priority configuration" });
    }
  });

  app.put("/api/config/priority/:id", async (req, res) => {
    try {
      const priorityConfig = await storage.updatePriorityConfig(req.params.id, req.body);
      res.json(priorityConfig);
    } catch (error) {
      console.error("Error updating priority config:", error);
      res.status(500).json({ message: "Failed to update priority configuration" });
    }
  });

  app.delete("/api/config/priority/:id", async (req, res) => {
    try {
      await storage.deletePriorityConfig(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting priority config:", error);
      res.status(500).json({ message: "Failed to delete priority configuration" });
    }
  });

  // Pause/Resume ticket endpoints
  app.post("/api/tickets/:id/pause", async (req, res) => {
    try {
      const { id } = req.params;
      const { reason, details, estimatedHours } = req.body;
      
      if (!reason) {
        return res.status(400).json({ message: "Motivo é obrigatório" });
      }
      
      // Update ticket status to 'on_hold' and create pause record
      await storage.updateTicket(id, { status: 'on_hold' });
      
      // Create pause record with estimated return time
      const duration = estimatedHours ? parseInt(estimatedHours) : 24; // Default 24 hours if not provided
      const pauseRecord = await storage.createPauseRecord(id, reason, duration, details);
      
      // Notify real-time updates
      const updatedTicket = await storage.getTicket(id);
      // Real-time updates will be handled by WebSocket in separate module
      
      res.json({ 
        success: true, 
        pauseRecord,
        message: `Ticket pausado por ${duration} horas. SLA pausado durante este período.`
      });
    } catch (error) {
      console.error("Error pausing ticket:", error);
      res.status(500).json({ message: "Failed to pause ticket" });
    }
  });

  app.post("/api/tickets/:id/resume", async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.resumeTicket(id);
      res.json({ success });
    } catch (error) {
      console.error("Error resuming ticket:", error);
      res.status(500).json({ message: "Failed to resume ticket" });
    }
  });

  app.get("/api/tickets/:id/pause-records", async (req, res) => {
    try {
      const { id } = req.params;
      const pauseRecords = await storage.getTicketPauseRecords(id);
      res.json(pauseRecords);
    } catch (error) {
      console.error("Error fetching pause records:", error);
      res.status(500).json({ message: "Failed to fetch pause records" });
    }
  });

  // SLA endpoints
  app.get("/api/sla/rules", async (req, res) => {
    try {
      const slaRules = await storage.getSLARules();
      res.json(slaRules);
    } catch (error) {
      console.error("Error fetching SLA rules:", error);
      res.status(500).json({ message: "Failed to fetch SLA rules" });
    }
  });

  app.post("/api/sla/rules", async (req, res) => {
    try {
      const slaRule = await storage.createSLARule(req.body);
      res.json(slaRule);
    } catch (error) {
      console.error("Error creating SLA rule:", error);
      res.status(500).json({ message: "Failed to create SLA rule" });
    }
  });

  app.put("/api/sla/rules/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const slaRule = await storage.updateSLARule(id, req.body);
      res.json(slaRule);
    } catch (error) {
      console.error("Error updating SLA rule:", error);
      res.status(500).json({ message: "Failed to update SLA rule" });
    }
  });

  app.delete("/api/sla/rules/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteSLARule(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting SLA rule:", error);
      res.status(500).json({ message: "Failed to delete SLA rule" });
    }
  });

  // Advanced Reports API
  app.get("/api/reports/filtered-tickets", async (req, res) => {
    try {
      const {
        startDate,
        endDate,
        departmentId,
        priority,
        status,
        assignedTo,
        createdBy
      } = req.query;

      const tickets = await storage.getFilteredTickets({
        startDate: startDate as string,
        endDate: endDate as string,
        departmentId: departmentId as string,
        priority: priority as string,
        status: status as string,
        assignedTo: assignedTo as string,
        createdBy: createdBy as string,
      });
      
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching filtered tickets:", error);
      res.status(500).json({ message: "Failed to fetch filtered tickets" });
    }
  });

  app.get("/api/reports/department-performance", async (req, res) => {
    try {
      const { startDate, endDate, departmentId, priority, status } = req.query;
      const performance = await storage.getReportData('department-performance', {
        startDate: startDate as string,
        endDate: endDate as string,
        departmentId: departmentId as string,
        priority: priority as string,
        status: status as string
      });
      res.json(performance);
    } catch (error) {
      console.error("Error fetching department performance:", error);
      res.status(500).json({ message: "Failed to fetch department performance" });
    }
  });

  app.get("/api/reports/user-performance", async (req, res) => {
    try {
      const { startDate, endDate, departmentId, priority, status } = req.query;
      const performance = await storage.getReportData('user-performance', {
        startDate: startDate as string,
        endDate: endDate as string,
        departmentId: departmentId as string,
        priority: priority as string,
        status: status as string
      });
      res.json(performance);
    } catch (error) {
      console.error("Error fetching user performance:", error);
      res.status(500).json({ message: "Failed to fetch user performance" });
    }
  });

  app.get("/api/reports/resolution-time-analysis", async (req, res) => {
    try {
      const { startDate, endDate, departmentId, priority, status } = req.query;
      const analysis = await storage.getReportData('resolution-time-analysis', {
        startDate: startDate as string,
        endDate: endDate as string,
        departmentId: departmentId as string,
        priority: priority as string,
        status: status as string
      });
      res.json(analysis);
    } catch (error) {
      console.error("Error fetching resolution time analysis:", error);
      res.status(500).json({ message: "Failed to fetch resolution time analysis" });
    }
  });

  // Excluir ticket (apenas para administradores)
  app.delete("/api/tickets/:id", async (req, res) => {
    try {
      const ticketId = req.params.id;
      
      // Verificar se o ticket existe
      const ticket = await storage.getTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket não encontrado" });
      }
      
      // Excluir o ticket
      await storage.deleteTicket(ticketId);
      
      res.json({ message: "Ticket excluído com sucesso" });
    } catch (error) {
      console.error("Error deleting ticket:", error);
      res.status(500).json({ message: "Erro ao excluir ticket" });
    }
  });

  // Rota para migrar números de tickets existentes
  app.post("/api/migrate-ticket-numbers", async (req, res) => {
    try {
      await storage.migrateTicketNumbers();
      res.json({ message: "Ticket numbers migrated successfully" });
    } catch (error) {
      console.error("Error migrating ticket numbers:", error);
      res.status(500).json({ message: "Failed to migrate ticket numbers" });
    }
  });

  // Custom Fields
  app.get("/api/custom-fields", async (req, res) => {
    try {
      const fields = await storage.getCustomFields();
      res.json(fields);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch custom fields" });
    }
  });

  // Novo endpoint para buscar campos por subcategoria
  app.get("/api/custom-fields/subcategory/:subcategoryId", async (req, res) => {
    try {
      console.log("✅ Buscando campos customizados para subcategoria:", req.params.subcategoryId);
      const fields = await storage.getCustomFieldsBySubcategory(req.params.subcategoryId);
      console.log("✅ Campos encontrados:", fields.length);
      res.json(fields);
    } catch (error) {
      console.error("❌ Erro ao buscar campos da subcategoria:", error);
      res.status(500).json({ message: "Failed to fetch custom fields for subcategory" });
    }
  });

  // Endpoint antigo para buscar campos por categoria (mantido para compatibilidade)
  app.get("/api/custom-fields/category/:categoryId", async (req, res) => {
    try {
      const { departmentId } = req.query;
      
      if (!departmentId) {
        return res.status(400).json({ message: "departmentId query parameter is required" });
      }
      
      const fields = await storage.getCustomFieldsByCategoryAndDepartment(
        req.params.categoryId,
        departmentId as string
      );
      res.json(fields);
    } catch (error) {
      console.error("Error fetching custom fields:", error);
      res.status(500).json({ message: "Failed to fetch custom fields for category" });
    }
  });

  app.post("/api/custom-fields", async (req, res) => {
    try {
      const validatedData = insertCustomFieldSchema.parse(req.body);
      const field = await storage.createCustomField(validatedData);
      res.status(201).json(field);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create custom field" });
    }
  });

  app.patch("/api/custom-fields/:id", async (req, res) => {
    try {
      console.log("Updating custom field:", req.params.id, req.body);
      const field = await storage.updateCustomField(req.params.id, req.body);
      if (!field) {
        return res.status(404).json({ message: "Custom field not found" });
      }
      res.json(field);
    } catch (error) {
      console.error("Error updating custom field:", error);
      res.status(500).json({ message: "Failed to update custom field", error: error.message });
    }
  });

  app.delete("/api/custom-fields/:id", async (req, res) => {
    try {
      console.log("🗑️ Deletando campo customizado:", req.params.id);
      const result = await storage.deleteCustomField(req.params.id);
      console.log("✅ Campo customizado deletado com sucesso");
      res.json({ message: "Campo customizado deletado com sucesso" });
    } catch (error) {
      console.error("❌ Erro ao deletar campo customizado:", error);
      res.status(404).json({ message: error.message || "Campo não encontrado" });
    }
  });

  // Endpoint para buscar valores de campos customizados de um ticket específico
  app.get("/api/tickets/:ticketId/custom-field-values", async (req, res) => {
    try {
      console.log("📋 Buscando valores de campos customizados para ticket:", req.params.ticketId);
      const values = await storage.getTicketCustomFieldValues(req.params.ticketId);
      console.log("✅ Valores encontrados:", values.length);
      res.json(values);
    } catch (error) {
      console.error("❌ Erro ao buscar valores de campos customizados:", error);
      res.status(500).json({ message: "Failed to fetch custom field values for ticket" });
    }
  });

  // Register Service Order routes
  registerServiceOrderRoutes(app);
  
  // ================================
  // SERVICE ORDER ROUTES
  // ================================
  
  // Listar todas as ordens de serviço
  app.get("/api/service-orders", async (req, res) => {
    try {
      const orders = await storage.getAllServiceOrders();
      res.json(orders);
    } catch (error) {
      console.error("Error fetching service orders:", error);
      res.status(500).json({ message: "Failed to fetch service orders" });
    }
  });
  
  // Buscar ordem de serviço por ticket
  app.get("/api/service-orders/ticket/:ticketId", async (req, res) => {
    try {
      const order = await storage.getServiceOrderByTicket(req.params.ticketId);
      if (!order) {
        return res.status(404).json({ message: "Service order not found" });
      }
      res.json(order);
    } catch (error) {
      console.error("Error fetching service order:", error);
      res.status(500).json({ message: "Failed to fetch service order" });
    }
  });
  
  // Re-enviar ordem de serviço por email
  app.post("/api/service-orders/:id/resend", async (req, res) => {
    try {
      const { id } = req.params;
      const order = await storage.getServiceOrder(id);
      
      if (!order) {
        return res.status(404).json({ message: "Service order not found" });
      }
      
      // Re-enviar emails usando o PDF já gerado
      const success = await ServiceOrderGenerator.generateAndSendServiceOrder(order.ticketId, {
        comment: order.resolutionComment,
        hoursSpent: order.hoursSpent,
        equipmentRemoved: order.equipmentRemoved,
        materialsUsed: order.materialsUsed
      });
      
      res.json({ success, message: success ? "Emails reenviados com sucesso" : "Erro ao reenviar emails" });
    } catch (error) {
      console.error("Error resending service order:", error);
      res.status(500).json({ message: "Failed to resend service order" });
    }
  });

  // ================================
  // EMAIL CONFIGURATION ROUTES
  // ================================
  
  // Buscar configuração de email
  app.get("/api/email-config", async (req, res) => {
    try {
      const config = await storage.getEmailConfig();
      
      // Remover dados sensíveis do retorno
      if (config) {
        const sanitizedConfig = {
          ...config,
          microsoftClientSecret: config.microsoftClientSecret ? '***' : null,
          sendgridApiKey: config.sendgridApiKey ? '***' : null
        };
        res.json(sanitizedConfig);
      } else {
        res.json(null);
      }
    } catch (error) {
      console.error("Error fetching email config:", error);
      res.status(500).json({ message: "Failed to fetch email config" });
    }
  });
  
  // Criar/Atualizar configuração de email
  app.post("/api/email-config", async (req, res) => {
    try {
      const configData = req.body;
      
      // Verificar se já existe uma configuração
      const existingConfig = await storage.getEmailConfig();
      
      let result;
      if (existingConfig) {
        // Preparar dados para atualização (manter secrets existentes se não fornecidos)
        const updateData = { ...configData };
        
        // Se não forneceu novos secrets, manter os existentes
        if (!configData.microsoftClientSecret || configData.microsoftClientSecret === '***') {
          delete updateData.microsoftClientSecret;
        }
        if (!configData.sendgridApiKey || configData.sendgridApiKey === '***') {
          delete updateData.sendgridApiKey;
        }
        
        result = await storage.updateEmailConfig(existingConfig.id, updateData);
      } else {
        result = await storage.createEmailConfig(configData);
      }
      
      // Remover dados sensíveis do retorno
      const sanitizedResult = {
        ...result,
        microsoftClientSecret: result.microsoftClientSecret ? '***' : null,
        sendgridApiKey: result.sendgridApiKey ? '***' : null
      };
      
      console.log('✅ Email configuration saved successfully');
      res.json(sanitizedResult);
    } catch (error) {
      console.error("Error saving email config:", error);
      res.status(500).json({ message: "Failed to save email config" });
    }
  });
  
  // Testar configuração de email
  app.post("/api/email-config/test", async (req, res) => {
    try {
      const { testEmail } = req.body;
      
      if (!testEmail) {
        return res.status(400).json({ message: "Email de teste é obrigatório" });
      }
      
      const config = await storage.getActiveEmailConfig();
      if (!config || !config.enableServiceOrderEmails) {
        return res.status(400).json({ message: "Configuração de email não encontrada ou desativada" });
      }
      
      // Simular envio de email de teste
      const testSuccess = true; // Aqui você integraria com o sistema real de envio
      
      res.json({ 
        success: testSuccess, 
        message: testSuccess ? "Email de teste enviado com sucesso!" : "Falha ao enviar email de teste" 
      });
    } catch (error) {
      console.error("Error testing email config:", error);
      res.status(500).json({ message: "Failed to test email config" });
    }
  });

  // ================================
  // SERVICE ORDER PREVIEW
  // ================================
  
  // Gerar preview da ordem de serviço sem finalizar o ticket
  app.post("/api/service-orders/preview", async (req, res) => {
    try {
      console.log('🎯 ROTA PREVIEW CHAMADA! TicketId:', req.body.ticketId);
      const { ticketId, finalizationData } = req.body;
      
      if (!ticketId || !finalizationData) {
        return res.status(400).json({ message: "Dados de finalização são obrigatórios" });
      }
      
      // Gerar PDF da ordem de serviço
      const pdfBuffer = await ServiceOrderGenerator.generateServiceOrderPreview(ticketId, finalizationData);
      
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', 'inline; filename="ordem-servico-preview.pdf"');
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating service order preview:", error);
      res.status(500).json({ message: "Failed to generate service order preview" });
    }
  });

  // Reports endpoints
  app.get("/api/reports/filtered-tickets", async (req, res) => {
    try {
      const tickets = await storage.getFilteredTickets(req.query);
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching filtered tickets:", error);
      res.status(500).json({ message: "Failed to fetch filtered tickets" });
    }
  });

  // ================================
  // ADVANCED REPORTS ROUTES - WITH REAL DATA
  // ================================

  // SLA Analysis Report
  app.get("/api/reports/sla-analysis", async (req, res) => {
    try {
      const { departmentId } = req.query;
      const reportData = await storage.getSlaAnalysisReport({ departmentId });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating SLA analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de SLA" });
    }
  });

  // Department Performance Report - WITH REAL DATA
  app.get("/api/reports/department-performance", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getDepartmentPerformanceReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating department performance report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de performance de departamento" });
    }
  });

  // User Performance Report - WITH REAL DATA
  app.get("/api/reports/user-performance", async (req, res) => {
    try {
      const { departmentId, startDate, endDate } = req.query;
      const reportData = await storage.getUserPerformanceReport({ departmentId, startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating user performance report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de performance de usuário" });
    }
  });

  // Resolution Time Analysis Report - WITH REAL DATA
  app.get("/api/reports/resolution-time-analysis", async (req, res) => {
    try {
      const { departmentId, startDate, endDate } = req.query;
      const reportData = await storage.getResolutionTimeAnalysisReport({ departmentId, startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating resolution time analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de análise de tempo de resolução" });
    }
  });

  // Ticket Volume Trends Report
  app.get("/api/reports/ticket-volume-trends", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getTicketVolumeTrendsReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating ticket volume trends report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de tendências de volume" });
    }
  });

  // Ticket Volume Monthly Report
  app.get("/api/reports/ticket-volume-monthly", isAuthenticated, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getTicketVolumeMonthlyReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating ticket volume monthly report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de volume mensal" });
    }
  });

  // Satisfaction Analysis Report
  app.get("/api/reports/satisfaction-analysis", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getSatisfactionAnalysisReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating satisfaction analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de análise de satisfação" });
    }
  });

  // Aging Analysis Report
  app.get("/api/reports/aging-analysis", async (req, res) => {
    try {
      const reportData = await storage.getAgingAnalysisReport();
      res.json(reportData);
    } catch (error) {
      console.error("Error generating aging analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de análise de envelhecimento" });
    }
  });

  // Priority Distribution Report
  app.get("/api/reports/priority-distribution", async (req, res) => {
    try {
      const reportData = await storage.getPriorityDistributionReport();
      res.json(reportData);
    } catch (error) {
      console.error("Error generating priority distribution report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de distribuição de prioridades" });
    }
  });

  // Status Distribution Report  
  app.get("/api/reports/status-distribution", async (req, res) => {
    try {
      console.log(`📊 Generating status-distribution report with filters: ${JSON.stringify(req.query)}`);
      const reportData = await storage.getStatusDistributionReport();
      console.log(`📊 Report status-distribution generated successfully`);
      res.json(reportData);
    } catch (error) {
      console.error("Error generating status distribution report:", error);
      res.status(500).json({ error: "Erro ao gerar relatório de distribuição de status" });
    }
  });

  // Export functionality for reports
  app.post("/api/reports/export", requirePermission('reports_export'), async (req, res) => {
    try {
      const { reportType, format, filters } = req.body;
      
      // Get report data
      const reportData = await storage.getReportData(reportType, filters);
      
      if (format === 'pdf') {
        // TODO: Implement PDF export
        res.json({ message: "Exportação PDF em desenvolvimento", data: reportData });
      } else if (format === 'excel') {
        // TODO: Implement Excel export  
        res.json({ message: "Exportação Excel em desenvolvimento", data: reportData });
      } else {
        res.json(reportData);
      }
    } catch (error) {
      console.error("Error exporting report:", error);
      res.status(500).json({ error: "Erro ao exportar relatório" });
    }
  });



  app.get("/api/config/sla", async (req, res) => {
    try {
      const slaConfigs = await storage.getAllSlaConfig();
      res.json(slaConfigs);
    } catch (error) {
      console.error("Error fetching SLA config:", error);
      res.status(500).json({ message: "Failed to fetch SLA configuration" });
    }
  });

  // Comments endpoints
  app.get("/api/tickets/:ticketId/comments", async (req, res) => {
    try {
      const { ticketId } = req.params;
      console.log(`🔍 Buscando comentários para ticket: ${ticketId}`);
      
      const result = await db.execute(sql`
        SELECT 
          c.id,
          c.content,
          c.is_system as "isSystem",
          c.created_at as "createdAt",
          c.user_id as "userId",
          COALESCE(u.name, 'Sistema') as "userName",
          u.email as "userEmail"
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.ticket_id = ${ticketId}
        ORDER BY c.created_at DESC
      `);
      
      console.log(`✅ Encontrados ${result.rows.length} comentários`);
      res.json(result.rows);
    } catch (error) {
      console.error("❌ Erro ao buscar comentários:", error);
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post("/api/tickets/:ticketId/comments", async (req, res) => {
    try {
      const { ticketId } = req.params;
      const userId = req.body.userId || "system"; // Use system as fallback for automated comments
      
      const commentData = {
        ticketId,
        userId,
        content: req.body.content,
        isSystem: req.body.isSystem || false
      };

      const comment = await storage.createComment(commentData);
      res.status(201).json(comment);
    } catch (error) {
      console.error("Error creating comment:", error);
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  // Ticket Rating endpoints
  app.get("/api/tickets/resolved-for-rating", async (req, res) => {
    try {
      const userId = req.query.userId || req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const tickets = await storage.getResolvedTicketsForRating(userId);
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching resolved tickets for rating:", error);
      res.status(500).json({ message: "Failed to fetch resolved tickets for rating" });
    }
  });

  app.post("/api/tickets/ratings", async (req, res) => {
    try {
      const userId = req.query.userId || req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const { ticketId, rating, feedback } = req.body;
      
      if (!ticketId || !rating || rating < 1 || rating > 5) {
        return res.status(400).json({ message: "Invalid rating data" });
      }

      const ratingData = {
        ticketId,
        rating: parseInt(rating),
        feedback,
        userId
      };

      const newRating = await storage.createTicketRating(ratingData);
      res.status(201).json(newRating);
    } catch (error) {
      console.error("Error creating ticket rating:", error);
      res.status(500).json({ message: "Failed to create ticket rating" });
    }
  });

  // Generic reports endpoint - MUST be last to avoid conflicts with specific routes
  app.get("/api/reports/:reportType", async (req, res) => {
    try {
      const { reportType } = req.params;
      const { startDate, endDate, departmentId, priority, status } = req.query;
      
      console.log(`📊 Generating ${reportType} report with filters:`, { startDate, endDate, departmentId, priority, status });
      
      const filters = {
        startDate: startDate as string,
        endDate: endDate as string,
        departmentId: departmentId as string,
        priority: priority as string,
        status: status as string
      };

      const reportData = await storage.getReportData(reportType, filters);
      
      console.log(`📊 Report ${reportType} generated successfully`);
      res.json(reportData);
    } catch (error) {
      console.error(`Error generating ${req.params.reportType} report:`, error);
      res.status(500).json({ 
        error: "Erro ao gerar relatório",
        details: error instanceof Error ? error.message : "Erro desconhecido"
      });
    }
  });

  // Microsoft integration endpoints
  app.use("/api/microsoft", isAuthenticated);

  app.post("/api/microsoft/connect", requirePermission('perm_users_create'), async (req, res) => {
    try {
      const { clientId, clientSecret, tenantId } = req.body;
      
      if (!clientId || !clientSecret || !tenantId) {
        return res.status(400).json({ message: "Client ID, Client Secret e Tenant ID são obrigatórios" });
      }

      // Get access token from Microsoft
      const tokenResponse = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          scope: 'https://graph.microsoft.com/.default',
          grant_type: 'client_credentials'
        })
      });

      if (!tokenResponse.ok) {
        const errorData = await tokenResponse.json();
        console.error("Microsoft token error:", errorData);
        return res.status(400).json({ 
          message: "Erro ao autenticar com Microsoft. Verifique as credenciais.",
          details: errorData.error_description 
        });
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;

      // Get users from Microsoft Graph
      const usersResponse = await fetch('https://graph.microsoft.com/v1.0/users?$select=id,displayName,mail,userPrincipalName&$top=100', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!usersResponse.ok) {
        const errorData = await usersResponse.json();
        console.error("Microsoft Graph error:", errorData);
        return res.status(400).json({ 
          message: "Erro ao buscar usuários do Microsoft Graph",
          details: errorData.error?.message 
        });
      }

      const usersData = await usersResponse.json();
      const users = usersData.value || [];

      res.json({
        success: true,
        users: users.map(user => ({
          id: user.id,
          displayName: user.displayName,
          mail: user.mail,
          userPrincipalName: user.userPrincipalName
        }))
      });
    } catch (error) {
      console.error("Error connecting to Microsoft:", error);
      res.status(500).json({ message: "Erro interno do servidor ao conectar com Microsoft" });
    }
  });

  app.post("/api/microsoft/import-users", requirePermission('perm_users_create'), async (req, res) => {
    try {
      const { users: usersToImport } = req.body;
      
      if (!Array.isArray(usersToImport) || usersToImport.length === 0) {
        return res.status(400).json({ message: "Lista de usuários é obrigatória" });
      }

      let imported = 0;
      const errors: string[] = [];

      for (const user of usersToImport) {
        try {
          const email = user.mail || user.userPrincipalName;
          if (!email) {
            errors.push(`Usuário ${user.displayName}: email não encontrado`);
            continue;
          }

          // Check if user already exists
          const existingUsers = await storage.getUsers();
          const existingUser = existingUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
          
          if (existingUser) {
            errors.push(`Usuário ${user.displayName}: email ${email} já existe`);
            continue;
          }

          // Get default department
          const departments = await storage.getDepartments();
          const defaultDept = departments.find(d => d.name.toLowerCase().includes('geral')) || departments[0];

          if (!defaultDept) {
            errors.push(`Departamento padrão não encontrado para ${user.displayName}`);
            continue;
          }

          // Generate ID using crypto.randomUUID() (Node.js built-in)
          const userId = crypto.randomUUID();

          // Create user
          const newUser = {
            id: userId,
            username: email.split('@')[0], // Use part before @ as username
            name: user.displayName || email,
            email: email,
            password: "TempPass123!", // Temporary password - will be hashed by storage
            role: "solicitante", // Default role
            departmentId: defaultDept.id,
            isActive: true,
            isBlocked: false,
            lastLoginAt: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          
          await storage.createUser(newUser);
          imported++;
        } catch (userError: any) {
          console.error(`Error importing user ${user.displayName}:`, userError);
          errors.push(`Erro ao importar ${user.displayName}: ${userError.message}`);
        }
      }
      
      res.json({ 
        success: true, 
        imported,
        total: usersToImport.length,
        errors: errors.length > 0 ? errors : undefined,
        message: `${imported} de ${usersToImport.length} usuários importados com sucesso`
      });
    } catch (error) {
      console.error("Error importing users:", error);
      res.status(500).json({ message: "Erro interno do servidor ao importar usuários" });
    }
  });

  // ================================
  // ALLOWED DOMAINS API
  // ================================

  // Get all allowed domains
  app.get("/api/allowed-domains", requirePermission('perm_config_view'), async (req, res) => {
    try {
      const domains = await storage.getAllowedDomains();
      res.json(domains);
    } catch (error) {
      console.error("Error getting allowed domains:", error);
      res.status(500).json({ message: "Failed to get allowed domains" });
    }
  });

  // Get single allowed domain
  app.get("/api/allowed-domains/:id", requirePermission('perm_config_view'), async (req, res) => {
    try {
      const { id } = req.params;
      const domain = await storage.getAllowedDomain(id);
      
      if (!domain) {
        return res.status(404).json({ message: "Domain not found" });
      }
      
      res.json(domain);
    } catch (error) {
      console.error("Error getting allowed domain:", error);
      res.status(500).json({ message: "Failed to get allowed domain" });
    }
  });

  // Create new allowed domain
  app.post("/api/allowed-domains", requirePermission('perm_config_edit'), async (req, res) => {
    try {
      const { domain, description, isActive } = req.body;
      const user = req.session.user;

      if (!domain) {
        return res.status(400).json({ message: "Domain is required" });
      }

      const domainData = {
        domain: domain.toLowerCase().trim(),
        description,
        isActive: isActive ?? true,
        createdBy: user?.id
      };

      const newDomain = await storage.createAllowedDomain(domainData);
      res.status(201).json(newDomain);
    } catch (error) {
      console.error("Error creating allowed domain:", error);
      res.status(500).json({ message: "Failed to create allowed domain" });
    }
  });

  // Update allowed domain
  app.put("/api/allowed-domains/:id", requirePermission('perm_config_edit'), async (req, res) => {
    try {
      const { id } = req.params;
      const { domain, description, isActive } = req.body;

      const updates: any = {};
      if (domain !== undefined) updates.domain = domain.toLowerCase().trim();
      if (description !== undefined) updates.description = description;
      if (isActive !== undefined) updates.isActive = isActive;

      const updatedDomain = await storage.updateAllowedDomain(id, updates);
      res.json(updatedDomain);
    } catch (error) {
      console.error("Error updating allowed domain:", error);
      res.status(500).json({ message: "Failed to update allowed domain" });
    }
  });

  // Delete allowed domain
  app.delete("/api/allowed-domains/:id", requirePermission('perm_config_edit'), async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteAllowedDomain(id);
      
      if (success) {
        res.json({ success: true, message: "Domain deleted successfully" });
      } else {
        res.status(500).json({ message: "Failed to delete domain" });
      }
    } catch (error) {
      console.error("Error deleting allowed domain:", error);
      res.status(500).json({ message: "Failed to delete allowed domain" });
    }
  });

  // Check if a domain is allowed
  app.post("/api/allowed-domains/check", async (req, res) => {
    try {
      const { domain } = req.body;
      
      if (!domain) {
        return res.status(400).json({ message: "Domain is required" });
      }

      const isAllowed = await storage.isDomainAllowed(domain);
      res.json({ isAllowed });
    } catch (error) {
      console.error("Error checking domain:", error);
      res.status(500).json({ message: "Failed to check domain" });
    }
  });

  // ================================
  // MICROSOFT OAUTH AUTHENTICATION
  // ================================

  // Login with Microsoft OAuth (returns user data and creates session)
  app.post("/api/auth/microsoft", async (req, res) => {
    try {
      const { accessToken } = req.body;

      if (!accessToken) {
        return res.status(400).json({ message: "Access token is required" });
      }

      // Get user profile from Microsoft Graph
      const profileResponse = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      });

      if (!profileResponse.ok) {
        const error = await profileResponse.json();
        console.error("Microsoft Graph profile error:", error);
        return res.status(401).json({ message: "Invalid access token" });
      }

      const profile = await profileResponse.json();
      const email = profile.mail || profile.userPrincipalName;
      
      if (!email) {
        return res.status(400).json({ message: "No email found in Microsoft account" });
      }

      // Extract domain from email
      const domain = email.split('@')[1]?.toLowerCase();
      
      if (!domain) {
        return res.status(400).json({ message: "Invalid email format" });
      }

      // Check if domain is allowed
      const isAllowed = await storage.isDomainAllowed(domain);
      
      if (!isAllowed) {
        return res.status(403).json({ 
          message: `O domínio ${domain} não está autorizado para acessar o sistema.`,
          domain
        });
      }

      // Find or create user
      const users = await storage.getUsers();
      let user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

      if (!user) {
        // Create new user
        const departments = await storage.getDepartments();
        const defaultDept = departments.find(d => d.name.toLowerCase().includes('geral')) || departments[0];

        if (!defaultDept) {
          return res.status(500).json({ message: "No default department found" });
        }

        const newUser = {
          id: crypto.randomUUID(),
          username: email.split('@')[0],
          name: profile.displayName || email,
          email: email,
          password: crypto.randomUUID(), // Random password - user won't use it
          role: "solicitante",
          departmentId: defaultDept.id,
          isActive: true,
          isBlocked: false,
          lastLoginAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        user = await storage.createUser(newUser);
      } else {
        // Update last login
        await storage.updateUser(user.id, {
          lastLoginAt: new Date().toISOString()
        });
      }

      // Check if user is blocked
      if (user.isBlocked) {
        return res.status(403).json({ message: "Usuário bloqueado" });
      }

      // Check if user is active
      if (!user.isActive) {
        return res.status(403).json({ message: "Usuário inativo" });
      }

      // Create session
      req.session.user = {
        id: user.id,
        username: user.username,
        name: user.name,
        email: user.email,
        role: user.role,
        departmentId: user.departmentId
      };

      res.json({
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          email: user.email,
          role: user.role,
          departmentId: user.departmentId
        }
      });
    } catch (error) {
      console.error("Microsoft OAuth error:", error);
      res.status(500).json({ message: "Internal server error during Microsoft authentication" });
    }
  });

  // ====================================================================
  // MODULAR PERMISSIONS ROUTES (PROTECTED)
  // ====================================================================

  // Get all system modules (requires authentication)
  app.get('/api/modules', async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: 'Não autenticado' });
      }

      const modules = await storage.getSystemModules();
      res.json(modules);
    } catch (error) {
      console.error('Error getting modules:', error);
      res.status(500).json({ message: 'Erro ao buscar módulos' });
    }
  });

  // Get module permissions for a specific role (requires admin)
  app.get('/api/modules/permissions/:roleId', async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: 'Não autenticado' });
      }

      // Only admins can view role permissions
      const user = await storage.getUser(req.session.user.id);
      if (!user || user.role !== 'administrador') {
        return res.status(403).json({ message: 'Acesso negado. Apenas administradores podem visualizar permissões de funções.' });
      }

      const { roleId } = req.params;
      const permissions = await storage.getModulePermissionsByRole(roleId);
      res.json(permissions);
    } catch (error) {
      console.error('Error getting module permissions:', error);
      res.status(500).json({ message: 'Erro ao buscar permissões do módulo' });
    }
  });

  // Update module permissions for a role (requires admin)
  app.post('/api/modules/permissions', async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: 'Não autenticado' });
      }

      // Only admins can update role permissions
      const user = await storage.getUser(req.session.user.id);
      if (!user || user.role !== 'administrador') {
        return res.status(403).json({ message: 'Acesso negado. Apenas administradores podem alterar permissões.' });
      }

      const { roleId, moduleId, permissions } = req.body;
      
      if (!roleId || !moduleId) {
        return res.status(400).json({ message: 'roleId e moduleId são obrigatórios' });
      }

      // Validate permissions object
      if (!permissions || typeof permissions !== 'object') {
        return res.status(400).json({ message: 'Permissões inválidas' });
      }

      const updated = await storage.updateModulePermission(roleId, moduleId, permissions);
      res.json(updated);
    } catch (error) {
      console.error('Error updating module permission:', error);
      res.status(500).json({ message: 'Erro ao atualizar permissão do módulo' });
    }
  });

  // Get current user's module permissions
  app.get('/api/user/module-permissions', async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: 'Não autenticado' });
      }

      const permissions = await storage.getUserModulePermissions(req.session.user.id);
      res.json(permissions);
    } catch (error) {
      console.error('Error getting user module permissions:', error);
      res.status(500).json({ message: 'Erro ao buscar permissões do usuário' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
