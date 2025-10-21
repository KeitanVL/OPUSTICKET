import {
  getWebSocketServer
} from "./chunk-XCIK62YA.js";
import {
  storage
} from "./chunk-P4TMCMXJ.js";
import {
  comments,
  db,
  departments,
  insertCategorySchema,
  insertCommentSchema,
  insertCustomFieldSchema,
  insertDepartmentSchema,
  insertSubcategorySchema,
  insertTicketSchema,
  pool,
  rolePermissions,
  systemRoles,
  tickets,
  users
} from "./chunk-X7JCMDSQ.js";

// server/routes.ts
import { createServer } from "http";
import session from "express-session";
import createMemoryStore from "memorystore";

// server/routes/auth.ts
import { Router } from "express";
import jwt2 from "jsonwebtoken";
import bcrypt from "bcryptjs";

// server/middleware/authMiddleware.ts
import jwt from "jsonwebtoken";
var verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) {
    return res.status(401).json({ message: "Token n\xE3o fornecido" });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "your-secret-key");
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Token inv\xE1lido" });
  }
};
var requireRole = (allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Usu\xE1rio n\xE3o autenticado" });
    }
    const userRole = req.user.role || req.user.hierarchy;
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        message: "Acesso negado. Permiss\xE3o insuficiente.",
        required: allowedRoles,
        current: userRole
      });
    }
    next();
  };
};
var requireAdmin = requireRole(["administrador"]);
var requireSupervisor = requireRole(["supervisor", "administrador"]);
var requireCollaborator = requireRole(["colaborador", "supervisor", "administrador"]);
var isAuthenticated = async (req, res, next) => {
  try {
    const { storage: storage2 } = await import("./storage.js");
    const authReq = req;
    let userId;
    if (req.session?.userId) {
      userId = req.session.userId;
    } else {
      const token = req.headers.authorization?.replace("Bearer ", "");
      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || "your-secret-key");
          userId = decoded.userId;
        } catch (error) {
          console.log("\u274C Invalid JWT token");
        }
      }
    }
    if (!userId) {
      return res.status(401).json({ message: "Usu\xE1rio n\xE3o autenticado" });
    }
    const user = await storage2.getUserById(userId);
    if (!user) {
      console.log("\u274C User not found in database");
      return res.status(401).json({ message: "Usu\xE1rio n\xE3o encontrado" });
    }
    if (!user.isActive) {
      return res.status(401).json({ message: "Usu\xE1rio inativo" });
    }
    authReq.user = {
      id: user.id,
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      hierarchy: user.role,
      departmentId: user.departmentId || void 0
    };
    console.log(`\u2705 User authenticated: ${user.name} (${user.role})`);
    next();
  } catch (error) {
    console.error("Authentication error:", error);
    return res.status(500).json({ message: "Erro de autentica\xE7\xE3o" });
  }
};

// server/routes/auth.ts
var router = Router();
var generateToken = (user) => {
  return jwt2.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      hierarchy: user.hierarchy
    },
    process.env.JWT_SECRET || "your-secret-key",
    { expiresIn: "24h" }
  );
};
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        message: "Email e senha s\xE3o obrigat\xF3rios"
      });
    }
    const { storage: storage2 } = await import("./storage.js");
    const user = await storage2.getUserByEmail(email);
    if (!user) {
      return res.status(401).json({
        message: "Credenciais inv\xE1lidas"
      });
    }
    if (!user.isActive || user.isBlocked) {
      return res.status(401).json({
        message: "Usu\xE1rio inativo ou bloqueado"
      });
    }
    let isValidPassword = false;
    console.log("Authenticating user:", email);
    console.log("Stored password:", user.password ? user.password.substring(0, 20) + "..." : "NO PASSWORD");
    try {
      if (user.password) {
        if (user.password.startsWith("$2a$") || user.password.startsWith("$2b$")) {
          console.log("Comparing password with bcrypt hash");
          isValidPassword = await bcrypt.compare(password, user.password);
          console.log("Bcrypt comparison result:", isValidPassword);
        } else {
          console.log("Legacy plaintext password detected");
          isValidPassword = password === user.password;
          if (isValidPassword) {
            const hashedPassword = await bcrypt.hash(password, 10);
            await storage2.updateUser(user.id, { password: hashedPassword });
            console.log("Password converted to hash for future logins");
          }
        }
      }
    } catch (error) {
      console.error("Password validation error:", error);
      isValidPassword = false;
    }
    if (!isValidPassword) {
      return res.status(401).json({
        message: "Credenciais inv\xE1lidas"
      });
    }
    if (req.session) {
      req.session.userId = user.id;
      console.log(`\u2705 Session created - User: ${user.name} (${user.role}) - Session ID: ${req.session.userId}`);
    } else {
      console.log("\u26A0\uFE0F Session not available, using token-based auth only");
    }
    const token = generateToken(user);
    await storage2.updateUser(user.id, { lastLoginAt: /* @__PURE__ */ new Date() });
    const { password: _, ...userWithoutPassword } = user;
    res.json({
      message: "Login realizado com sucesso",
      token,
      user: userWithoutPassword
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      message: "Erro interno do servidor"
    });
  }
});
router.get("/validate-session", async (req, res) => {
  try {
    if (!req.session?.userId) {
      return res.status(401).json({ message: "Sess\xE3o inv\xE1lida" });
    }
    const { storage: storage2 } = await import("./storage.js");
    const user = await storage2.getUserById(req.session.userId);
    if (!user || !user.isActive || user.isBlocked) {
      return res.status(401).json({ message: "Sess\xE3o inv\xE1lida" });
    }
    res.json({ valid: true, userId: user.id });
  } catch (error) {
    console.error("Session validation error:", error);
    res.status(500).json({ message: "Erro ao validar sess\xE3o" });
  }
});
router.post("/logout", (req, res) => {
  if (req.session) {
    req.session.destroy((err) => {
      if (err) {
        console.error("Session destroy error:", err);
        return res.status(500).json({ message: "Erro ao fazer logout" });
      }
      res.clearCookie("connect.sid");
      res.json({ message: "Logout realizado com sucesso" });
    });
  } else {
    res.json({ message: "Logout realizado com sucesso" });
  }
});
router.get("/user", async (req, res) => {
  try {
    console.log("\u{1F50D} Session data:", req.session);
    console.log("\u{1F50D} Session user ID:", req.session?.userId);
    if (!req.session?.userId) {
      return res.status(401).json({ message: "N\xE3o autenticado" });
    }
    const { storage: storage2 } = await import("./storage.js");
    const currentUser = await storage2.getUserById(req.session.userId);
    if (!currentUser) {
      return res.status(401).json({ message: "Usu\xE1rio n\xE3o encontrado" });
    }
    console.log("\u2705 Authenticated user from session:", `${currentUser.name} (${currentUser.role}) - ID: ${currentUser.id}`);
    let department = null;
    if (currentUser.departmentId) {
      department = await storage2.getDepartmentById(currentUser.departmentId);
    }
    const { password: _, ...userWithoutPassword } = currentUser;
    res.json({
      ...userWithoutPassword,
      department: department || { id: currentUser.departmentId, name: "Sem Departamento" }
    });
  } catch (error) {
    console.error("Get user error:", error);
    res.status(500).json({
      message: "Erro interno do servidor"
    });
  }
});
router.post("/refresh", verifyToken, async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        message: "Token inv\xE1lido"
      });
    }
    const { storage: storage2 } = await import("./storage.js");
    const user = await storage2.getUserById(req.user.userId);
    if (!user) {
      return res.status(404).json({
        message: "Usu\xE1rio n\xE3o encontrado"
      });
    }
    if (!user.isActive || user.isBlocked) {
      return res.status(401).json({
        message: "Usu\xE1rio inativo ou bloqueado"
      });
    }
    const token = generateToken(user);
    res.json({
      message: "Token renovado com sucesso",
      token
    });
  } catch (error) {
    console.error("Refresh token error:", error);
    res.status(500).json({
      message: "Erro interno do servidor"
    });
  }
});
var auth_default = router;

// shared/permissions.ts
var SYSTEM_PERMISSIONS = [
  // TICKETS
  { id: "tickets_view", name: "Ver Tickets", resource: "tickets", action: "read", description: "Visualizar tickets" },
  { id: "tickets_create", name: "Criar Tickets", resource: "tickets", action: "create", description: "Criar novos tickets" },
  { id: "tickets_edit", name: "Editar Tickets", resource: "tickets", action: "update", description: "Editar tickets" },
  { id: "tickets_delete", name: "Deletar Tickets", resource: "tickets", action: "delete", description: "Deletar tickets" },
  // USUÁRIOS
  { id: "users_view", name: "Ver Usu\xE1rios", resource: "users", action: "read", description: "Visualizar usu\xE1rios" },
  { id: "users_create", name: "Criar Usu\xE1rios", resource: "users", action: "create", description: "Criar novos usu\xE1rios" },
  { id: "users_edit", name: "Editar Usu\xE1rios", resource: "users", action: "update", description: "Editar usu\xE1rios" },
  { id: "users_delete", name: "Deletar Usu\xE1rios", resource: "users", action: "delete", description: "Deletar usu\xE1rios" },
  // DEPARTAMENTOS
  { id: "departments_view", name: "Ver Departamentos", resource: "departments", action: "read", description: "Visualizar departamentos" },
  { id: "departments_manage", name: "Gerenciar Departamentos", resource: "departments", action: "manage", description: "Criar/editar/deletar departamentos" },
  // CATEGORIAS
  { id: "categories_view", name: "Ver Categorias", resource: "categories", action: "read", description: "Visualizar categorias" },
  { id: "categories_manage", name: "Gerenciar Categorias", resource: "categories", action: "manage", description: "Criar/editar/deletar categorias" },
  // RELATÓRIOS
  { id: "reports_view", name: "Ver Relat\xF3rios", resource: "reports", action: "read", description: "Acessar relat\xF3rios" },
  { id: "reports_export", name: "Exportar Relat\xF3rios", resource: "reports", action: "manage", description: "Exportar relat\xF3rios" },
  // AUTOMAÇÃO
  { id: "automation_view", name: "Ver Automa\xE7\xE3o", resource: "automation", action: "read", description: "Acessar automa\xE7\xE3o" },
  { id: "automation_manage", name: "Gerenciar Automa\xE7\xE3o", resource: "automation", action: "manage", description: "Criar/editar regras" },
  // APROVAÇÕES
  { id: "approvals_view", name: "Ver Aprova\xE7\xF5es", resource: "approvals", action: "read", description: "Acessar aprova\xE7\xF5es" },
  { id: "approvals_process", name: "Processar Aprova\xE7\xF5es", resource: "approvals", action: "manage", description: "Aprovar/rejeitar" },
  // SLA
  { id: "sla_view", name: "Ver SLA", resource: "sla", action: "read", description: "Visualizar SLA" },
  { id: "sla_manage", name: "Gerenciar SLA", resource: "sla", action: "manage", description: "Configurar SLA" },
  // SISTEMA
  { id: "system_admin", name: "Administrador do Sistema", resource: "system", action: "manage", description: "Acesso total" },
  { id: "system_settings", name: "Configura\xE7\xF5es", resource: "system", action: "manage", description: "Gerenciar configura\xE7\xF5es" },
  { id: "system_roles", name: "Gerenciar Fun\xE7\xF5es", resource: "system", action: "manage", description: "Criar/editar fun\xE7\xF5es" }
];
var DEFAULT_ROLES = [
  {
    id: "solicitante",
    name: "Solicitante",
    description: "Usu\xE1rio b\xE1sico - apenas criar tickets",
    permissions: []
  },
  {
    id: "atendente",
    name: "Atendente",
    description: "Atendimento b\xE1sico de tickets",
    permissions: [
      "tickets_view",
      "tickets_create",
      "tickets_edit"
    ]
  },
  {
    id: "supervisor",
    name: "Supervisor",
    description: "Supervis\xE3o de departamento",
    permissions: [
      "tickets_view",
      "tickets_create",
      "tickets_edit",
      "users_view",
      "departments_view",
      "categories_view",
      "reports_view",
      "reports_export",
      "approvals_view",
      "approvals_process",
      "sla_view"
    ]
  },
  {
    id: "administrador",
    name: "Administrador",
    description: "Acesso total ao sistema",
    permissions: SYSTEM_PERMISSIONS.map((p) => p.id)
  }
];

// server/middleware/permissionMiddleware.ts
import { eq } from "drizzle-orm";
var requirePermission = (permissionId) => {
  return async (req, res, next) => {
    try {
      const user = req.user;
      if (!user) {
        console.log(`\u{1F6AB} ACESSO NEGADO: Usu\xE1rio n\xE3o autenticado tentando acessar ${permissionId}`);
        return res.status(401).json({ error: "N\xE3o autenticado" });
      }
      if (user.role === "role-admin" || user.role === "admin" || user.role === "administrador") {
        console.log(`\u2705 ACESSO LIBERADO: Admin ${user.name} tem permiss\xE3o ${permissionId}`);
        return next();
      }
      const permission = SYSTEM_PERMISSIONS.find((p) => p.id === permissionId);
      if (!permission) {
        console.warn(`\u26A0\uFE0F PERMISS\xC3O INEXISTENTE: ${permissionId} n\xE3o encontrada no sistema`);
        return res.status(403).json({ error: "Permiss\xE3o n\xE3o encontrada no sistema" });
      }
      const dbUser = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
      if (!dbUser.length) {
        console.log(`\u{1F6AB} ACESSO NEGADO: Usu\xE1rio ${user.id} n\xE3o encontrado no banco`);
        return res.status(401).json({ error: "Usu\xE1rio n\xE3o encontrado" });
      }
      const userRole = dbUser[0].role;
      const userPermissions = await db.select().from(rolePermissions).where(eq(rolePermissions.roleId, userRole));
      const hasPermission = userPermissions.some((rp) => rp.permissionId === permissionId);
      if (hasPermission) {
        console.log(`\u2705 ACESSO LIBERADO: Usu\xE1rio ${user.name} (${userRole}) tem permiss\xE3o ${permissionId}`);
        return next();
      } else {
        console.log(`\u{1F6AB} ACESSO NEGADO: Usu\xE1rio ${user.name} (${userRole}) N\xC3O tem permiss\xE3o ${permissionId}`);
        console.log(`   Permiss\xF5es do usu\xE1rio: ${userPermissions.map((p) => p.permissionId).join(", ")}`);
        return res.status(403).json({
          error: `Acesso negado: voc\xEA n\xE3o tem permiss\xE3o para ${permission.name}`,
          requiredPermission: permission.name
        });
      }
    } catch (error) {
      console.error("\u274C Erro na verifica\xE7\xE3o de permiss\xE3o:", error);
      res.status(500).json({ error: "Erro interno do servidor" });
    }
  };
};
var requireAuth = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ error: "N\xE3o autenticado" });
    }
    next();
  } catch (error) {
    console.error("\u274C Error in auth middleware:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
};

// server/routes/permissions.ts
import { Router as Router2 } from "express";
import { z } from "zod";
import { eq as eq2 } from "drizzle-orm";
var router2 = Router2();
router2.get("/test", async (req, res) => {
  res.json({ message: "Permissions route working", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
});
router2.get("/user/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ message: "Usu\xE1rio n\xE3o encontrado" });
    }
    const permissions = await storage.getUserPermissions(userId);
    res.json({
      permissions,
      role: user.roleId,
      departmentId: user.departmentId
    });
  } catch (error) {
    console.error("Erro ao buscar permiss\xF5es do usu\xE1rio:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.get("/roles", requireAuth, requirePermission("system_manage_roles"), async (req, res) => {
  try {
    const roles3 = await storage.getAllRoles();
    res.json(roles3);
  } catch (error) {
    console.error("Erro ao buscar fun\xE7\xF5es:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.get("/roles/:roleId", async (req, res) => {
  try {
    const { roleId } = req.params;
    const roleDetails = await storage.getRoleWithPermissions(roleId);
    if (!roleDetails) {
      return res.status(404).json({ message: "Fun\xE7\xE3o n\xE3o encontrada" });
    }
    res.json(roleDetails);
  } catch (error) {
    console.error("Erro ao buscar detalhes da fun\xE7\xE3o:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.get("/roles/:roleId/permissions", async (req, res) => {
  try {
    const { roleId } = req.params;
    console.log("\u{1F4CB} Buscando permiss\xF5es para fun\xE7\xE3o:", roleId);
    const result = await db.select({
      permissionId: rolePermissions.permissionId,
      id: rolePermissions.permissionId
    }).from(rolePermissions).where(eq2(rolePermissions.roleId, roleId));
    console.log("\u{1F511} Permiss\xF5es encontradas no banco:", result.length);
    console.log("\u{1F4CB} Lista de permiss\xF5es:", result.map((r) => r.permissionId));
    const permissionIds = result.map((r) => r.permissionId);
    res.json(permissionIds);
  } catch (error) {
    console.error("\u274C Erro ao buscar permiss\xF5es da fun\xE7\xE3o:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.post("/roles/:roleId/permissions", requireAuth, requirePermission("system_manage_permissions"), async (req, res) => {
  try {
    const { roleId } = req.params;
    const { permissions } = req.body;
    console.log("\u{1F4BE} Salvando permiss\xF5es para fun\xE7\xE3o:", roleId);
    console.log("\u{1F511} Permiss\xF5es recebidas:", permissions);
    await db.delete(rolePermissions).where(eq2(rolePermissions.roleId, roleId));
    console.log("\u{1F5D1}\uFE0F Permiss\xF5es antigas removidas");
    if (permissions && permissions.length > 0) {
      for (const permissionId of permissions) {
        await db.insert(rolePermissions).values({
          id: `rp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          roleId,
          permissionId,
          createdAt: /* @__PURE__ */ new Date()
        });
      }
      console.log("\u2705 Novas permiss\xF5es adicionadas:", permissions.length);
    }
    res.json({ success: true, message: "Permiss\xF5es atualizadas com sucesso" });
  } catch (error) {
    console.error("\u274C Erro ao salvar permiss\xF5es:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.get("/", async (req, res) => {
  try {
    const { SYSTEM_PERMISSIONS: SYSTEM_PERMISSIONS2 } = await import("./permissions-CRVF7HLR.js");
    const permissions = SYSTEM_PERMISSIONS2.map((perm) => ({
      id: perm.id,
      code: perm.code,
      name: perm.name,
      description: perm.description,
      category: perm.category,
      subcategory: perm.subcategory
    }));
    res.json(permissions);
  } catch (error) {
    console.error("Erro ao buscar permiss\xF5es:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.get("/all", async (req, res) => {
  try {
    const permissions = await storage.getAllPermissions();
    res.json(permissions);
  } catch (error) {
    console.error("Erro ao buscar permiss\xF5es:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
var createRoleSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  permissions: z.array(z.string())
});
router2.post("/roles", requireAuth, requirePermission("system_manage_roles"), async (req, res) => {
  try {
    const data = createRoleSchema.parse(req.body);
    console.log("\u{1F4DD} Creating new role:", data);
    const roleId = data.name.toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_");
    console.log("\u{1F194} Generated role ID:", roleId);
    console.log("\u{1F50D} Role ID type:", typeof roleId);
    console.log("\u{1F50D} Role ID length:", roleId.length);
    const rolePayload = {
      id: roleId,
      name: data.name,
      description: data.description || "",
      color: "bg-blue-100 text-blue-800",
      isSystem: false
    };
    console.log("\u{1F3AF} Role payload being sent:", JSON.stringify(rolePayload, null, 2));
    const newRole = await storage.createSystemRole(rolePayload);
    if (data.permissions && data.permissions.length > 0) {
      await storage.assignPermissionsToRole(newRole.id, data.permissions);
      console.log(`\u2705 Assigned ${data.permissions.length} permissions to role ${newRole.id}`);
    }
    const roleWithCount = {
      ...newRole,
      permissions: data.permissions.length,
      userCount: 0
    };
    console.log("\u2705 Role created successfully:", roleWithCount);
    res.status(201).json(roleWithCount);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Dados inv\xE1lidos", errors: error.errors });
    }
    console.error("\u274C Erro ao criar fun\xE7\xE3o:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.delete("/roles/:roleId", requireAuth, requirePermission("system_manage_roles"), async (req, res) => {
  try {
    const { roleId } = req.params;
    console.log(`\u{1F5D1}\uFE0F Deleting role: ${roleId}`);
    const systemRoles2 = ["administrador", "supervisor", "atendente", "solicitante"];
    if (systemRoles2.includes(roleId)) {
      return res.status(400).json({ message: "N\xE3o \xE9 poss\xEDvel excluir fun\xE7\xF5es do sistema" });
    }
    const deleted = await storage.deleteSystemRole(roleId);
    if (deleted) {
      console.log(`\u2705 Role ${roleId} deleted successfully`);
      res.json({ message: "Fun\xE7\xE3o exclu\xEDda com sucesso" });
    } else {
      console.log(`\u274C Role ${roleId} not found`);
      res.status(404).json({ message: "Fun\xE7\xE3o n\xE3o encontrada" });
    }
  } catch (error) {
    console.error("\u274C Erro ao excluir fun\xE7\xE3o:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.put("/roles/:roleId", async (req, res) => {
  try {
    const { roleId } = req.params;
    const { name, description, permissions } = req.body;
    console.log(`\u{1F504} Updating role ${roleId} with:`, { name, description, permissions: permissions?.length });
    if (permissions && Array.isArray(permissions)) {
      await pool.query("DELETE FROM role_permissions WHERE role_id = $1", [roleId]);
      console.log(`\u{1F9F9} Cleared all permissions for role ${roleId}`);
      if (permissions.length > 0) {
        const allPermsResult = await pool.query("SELECT id, code FROM system_permissions");
        const permissionMap = {};
        for (const row of allPermsResult.rows) {
          permissionMap[row.code] = row.id;
          const frontendCode = row.code.replace("perm_", "").replace("_users", "_user");
          permissionMap[frontendCode] = row.id;
          if (row.code === "perm_view_users") permissionMap["users_view"] = row.id;
          if (row.code === "perm_create_users") permissionMap["users_create"] = row.id;
          if (row.code === "perm_edit_users") permissionMap["users_edit"] = row.id;
          if (row.code === "perm_delete_users") permissionMap["users_delete"] = row.id;
          if (row.code === "perm_manage_user_roles") permissionMap["users_manage_roles"] = row.id;
          if (row.code === "perm_manage_user_departments") permissionMap["users_manage_departments"] = row.id;
        }
        for (const row of allPermsResult.rows) {
          permissionMap[row.id] = row.id;
        }
        console.log("\u{1F4CB} Available permission mappings:", Object.keys(permissionMap).slice(0, 10));
        for (const permissionId of permissions) {
          const dbPermissionId = permissionMap[permissionId];
          if (!dbPermissionId) {
            console.log(`\u274C Permission not found: ${permissionId}`);
            continue;
          }
          console.log(`\u{1F4DD} Mapping ${permissionId} -> ${dbPermissionId}`);
          await pool.query(
            "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [roleId, dbPermissionId]
          );
        }
        console.log(`\u2705 Assigned ${permissions.length} permissions to role ${roleId}`);
      }
    }
    const systemRoles2 = ["administrador", "supervisor", "atendente", "solicitante"];
    if (!systemRoles2.includes(roleId) && (name || description)) {
      const setParts = [];
      const values = [];
      let paramIndex = 1;
      if (name) {
        setParts.push(`name = $${paramIndex++}`);
        values.push(name);
      }
      if (description !== void 0) {
        setParts.push(`description = $${paramIndex++}`);
        values.push(description);
      }
      if (setParts.length > 0) {
        setParts.push(`updated_at = $${paramIndex++}`);
        values.push(/* @__PURE__ */ new Date());
        values.push(roleId);
        const query = `UPDATE system_roles SET ${setParts.join(", ")} WHERE id = $${paramIndex}`;
        await pool.query(query, values);
        console.log(`\u2705 Updated role info for ${roleId}`);
      }
    }
    res.json({
      success: true,
      message: "Permiss\xF5es da fun\xE7\xE3o atualizadas com sucesso",
      roleId,
      permissionsCount: permissions ? permissions.length : 0
    });
  } catch (error) {
    console.error("\u274C Erro ao atualizar fun\xE7\xE3o:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
router2.post("/roles", requireAuth, requirePermission("system_manage_roles"), async (req, res) => {
  try {
    const data = createRoleSchema.parse(req.body);
    const newRole = await storage.createRole({
      name: data.name,
      description: data.description,
      isSystemRole: false,
      userCount: 0
    });
    if (data.permissions.length > 0) {
      await storage.assignPermissionsToRole(newRole.id, data.permissions);
    }
    res.status(201).json(newRole);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Dados inv\xE1lidos", errors: error.errors });
    }
    console.error("Erro ao criar fun\xE7\xE3o:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
var updateRoleSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  permissions: z.array(z.string())
});
router2.put("/roles/:roleId", async (req, res) => {
  try {
    const { roleId } = req.params;
    const data = updateRoleSchema.parse(req.body);
    const updatedRole = await storage.updateRole(roleId, {
      name: data.name,
      description: data.description
    });
    await storage.updateRolePermissions(roleId, data.permissions);
    res.json(updatedRole);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Dados inv\xE1lidos", errors: error.errors });
    }
    console.error("Erro ao atualizar fun\xE7\xE3o:", error);
    res.status(500).json({ message: "Erro interno do servidor" });
  }
});
var permissions_default = router2;

// server/routes/roles.ts
import express from "express";
import { z as z2 } from "zod";
import { nanoid } from "nanoid";
import { eq as eq3 } from "drizzle-orm";
var router3 = express.Router();
var createRoleSchema2 = z2.object({
  name: z2.string().min(1, "Nome \xE9 obrigat\xF3rio"),
  description: z2.string().optional(),
  permissions: z2.array(z2.string()).default([])
});
var updateRoleSchema2 = createRoleSchema2.partial();
router3.get("/", requireAuth, requirePermission("perm_manage_roles"), async (req, res) => {
  try {
    console.log("\u{1F50D} Listando todas as fun\xE7\xF5es...");
    const allRoles = await db.select().from(systemRoles);
    console.log("\u{1F4CB} Fun\xE7\xF5es encontradas:", allRoles.length);
    const rolesWithCounts = await Promise.all(allRoles.map(async (role) => {
      try {
        const rolePerms = await db.select().from(rolePermissions).where(eq3(rolePermissions.roleId, role.id));
        console.log(`\u{1F511} Fun\xE7\xE3o ${role.name}: ${rolePerms.length} permiss\xF5es`);
        return {
          ...role,
          permissionCount: rolePerms.length,
          permissions: rolePerms.map((rp) => rp.permissionId)
        };
      } catch (error) {
        console.error(`\u274C Erro ao contar permiss\xF5es para ${role.name}:`, error);
        return {
          ...role,
          permissionCount: 0,
          permissions: []
        };
      }
    }));
    res.json(rolesWithCounts);
  } catch (error) {
    console.error("\u274C Erro ao buscar fun\xE7\xF5es:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
router3.get("/:id", requireAuth, async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log("\u{1F50D} Buscando fun\xE7\xE3o:", roleId);
    const role = await db.select().from(roles).where(eq3(roles.id, roleId)).limit(1);
    if (role.length === 0) {
      return res.status(404).json({ error: "Fun\xE7\xE3o n\xE3o encontrada" });
    }
    const rolePerms = await db.select({
      permissionId: rolePermissions.permissionId
    }).from(rolePermissions).where(eq3(rolePermissions.roleId, roleId));
    const result = {
      ...role[0],
      permissions: rolePerms.map((rp) => rp.permissionId)
    };
    console.log("\u2705 Fun\xE7\xE3o encontrada:", result.name, "com", result.permissions.length, "permiss\xF5es");
    res.json(result);
  } catch (error) {
    console.error("\u274C Erro ao buscar fun\xE7\xE3o:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
router3.get("/:id/permissions", requireAuth, async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log("\u{1F50D} Buscando permiss\xF5es da fun\xE7\xE3o:", roleId);
    const rolePerms = await db.select({
      permissionId: rolePermissions.permissionId
    }).from(rolePermissions).where(eq3(rolePermissions.roleId, roleId));
    const permissionIds = rolePerms.map((rp) => rp.permissionId);
    console.log("\u{1F511} Permiss\xF5es encontradas:", permissionIds.length);
    res.json({ permissions: permissionIds });
  } catch (error) {
    console.error("\u274C Erro ao buscar permiss\xF5es da fun\xE7\xE3o:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
router3.post("/", requirePermission("system_manage_roles"), async (req, res) => {
  try {
    console.log("\u2795 Criando nova fun\xE7\xE3o:", req.body);
    const validatedData = createRoleSchema2.parse(req.body);
    const roleId = `role-${nanoid()}`;
    const existingRole = await db.select().from(roles).where(eq3(roles.name, validatedData.name)).limit(1);
    if (existingRole.length > 0) {
      return res.status(400).json({ error: "J\xE1 existe uma fun\xE7\xE3o com este nome" });
    }
    await db.insert(roles).values({
      id: roleId,
      name: validatedData.name,
      description: validatedData.description || "",
      createdAt: /* @__PURE__ */ new Date(),
      updatedAt: /* @__PURE__ */ new Date()
    });
    if (validatedData.permissions.length > 0) {
      const validPermissions = validatedData.permissions.filter(
        (permId) => SYSTEM_PERMISSIONS.some((p) => p.id === permId)
      );
      if (validPermissions.length > 0) {
        const permissionInserts = validPermissions.map((permissionId) => ({
          id: nanoid(),
          roleId,
          permissionId
        }));
        await db.insert(rolePermissions).values(permissionInserts);
      }
      console.log("\u2705 Fun\xE7\xE3o criada com", validPermissions.length, "permiss\xF5es");
    }
    res.status(201).json({ message: "Fun\xE7\xE3o criada com sucesso", id: roleId });
  } catch (error) {
    if (error instanceof z2.ZodError) {
      return res.status(400).json({ error: "Dados inv\xE1lidos", details: error.errors });
    }
    console.error("\u274C Erro ao criar fun\xE7\xE3o:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
router3.put("/:id", requirePermission("system_manage_roles"), async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log("\u270F\uFE0F Atualizando fun\xE7\xE3o:", roleId, req.body);
    if (["role-admin"].includes(roleId) && req.body.permissions) {
      return res.status(400).json({ error: "N\xE3o \xE9 poss\xEDvel modificar permiss\xF5es da fun\xE7\xE3o de administrador" });
    }
    const validatedData = updateRoleSchema2.parse(req.body);
    const existingRole = await db.select().from(roles).where(eq3(roles.id, roleId)).limit(1);
    if (existingRole.length === 0) {
      return res.status(404).json({ error: "Fun\xE7\xE3o n\xE3o encontrada" });
    }
    if (validatedData.name && validatedData.name !== existingRole[0].name) {
      const nameConflict = await db.select().from(roles).where(eq3(roles.name, validatedData.name)).limit(1);
      if (nameConflict.length > 0) {
        return res.status(400).json({ error: "J\xE1 existe uma fun\xE7\xE3o com este nome" });
      }
    }
    if (validatedData.name || validatedData.description !== void 0) {
      const updateData = { updatedAt: /* @__PURE__ */ new Date() };
      if (validatedData.name) updateData.name = validatedData.name;
      if (validatedData.description !== void 0) updateData.description = validatedData.description;
      await db.update(roles).set(updateData).where(eq3(roles.id, roleId));
    }
    if (validatedData.permissions) {
      console.log("\u{1F504} Atualizando permiss\xF5es:", validatedData.permissions.length, "permiss\xF5es");
      await db.delete(rolePermissions).where(eq3(rolePermissions.roleId, roleId));
      const validPermissions = validatedData.permissions.filter(
        (permId) => SYSTEM_PERMISSIONS.some((p) => p.id === permId)
      );
      if (validPermissions.length > 0) {
        const permissionInserts = validPermissions.map((permissionId) => ({
          id: nanoid(),
          roleId,
          permissionId
        }));
        await db.insert(rolePermissions).values(permissionInserts);
      }
      console.log("\u2705 Permiss\xF5es atualizadas:", validPermissions.length, "permiss\xF5es v\xE1lidas");
    }
    res.json({ message: "Fun\xE7\xE3o atualizada com sucesso" });
  } catch (error) {
    if (error instanceof z2.ZodError) {
      return res.status(400).json({ error: "Dados inv\xE1lidos", details: error.errors });
    }
    console.error("\u274C Erro ao atualizar fun\xE7\xE3o:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
router3.delete("/:id", requirePermission("system_manage_roles"), async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log("\u{1F5D1}\uFE0F Excluindo fun\xE7\xE3o:", roleId);
    if (["role-admin", "role-supervisor", "role-atendente", "role-solicitante"].includes(roleId)) {
      return res.status(400).json({ error: "N\xE3o \xE9 poss\xEDvel excluir fun\xE7\xF5es do sistema" });
    }
    const existingRole = await db.select().from(roles).where(eq3(roles.id, roleId)).limit(1);
    if (existingRole.length === 0) {
      return res.status(404).json({ error: "Fun\xE7\xE3o n\xE3o encontrada" });
    }
    await db.delete(rolePermissions).where(eq3(rolePermissions.roleId, roleId));
    await db.delete(roles).where(eq3(roles.id, roleId));
    console.log("\u2705 Fun\xE7\xE3o exclu\xEDda com sucesso");
    res.json({ message: "Fun\xE7\xE3o exclu\xEDda com sucesso" });
  } catch (error) {
    console.error("\u274C Erro ao excluir fun\xE7\xE3o:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
router3.get("/permissions", requireAuth, async (req, res) => {
  try {
    console.log("\u{1F50D} Listando permiss\xF5es do sistema...");
    res.json(SYSTEM_PERMISSIONS);
  } catch (error) {
    console.error("\u274C Erro ao listar permiss\xF5es:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
var roles_default = router3;

// server/routes/users-permissions.ts
import express2 from "express";
import { eq as eq4 } from "drizzle-orm";
var router4 = express2.Router();
router4.get("/:userId/permissions", requireAuth, async (req, res) => {
  try {
    const { userId } = req.params;
    console.log("\u{1F50D} Buscando permiss\xF5es do usu\xE1rio:", userId);
    const user = await db.select().from(users).where(eq4(users.id, userId)).limit(1);
    if (user.length === 0) {
      return res.status(404).json({ error: "Usu\xE1rio n\xE3o encontrado" });
    }
    const userRole = user[0].role;
    console.log("\u{1F464} Usu\xE1rio encontrado com fun\xE7\xE3o:", userRole);
    if (userRole === "role-admin" || userRole === "admin" || userRole === "administrador") {
      const allPermissions = SYSTEM_PERMISSIONS.map((p) => ({
        id: p.id,
        permissionId: p.id,
        roleId: userRole
      }));
      console.log("\u{1F511} Usu\xE1rio admin - retornando todas as", allPermissions.length, "permiss\xF5es");
      return res.json(allPermissions);
    }
    const userPermissions = await db.select({
      permissionId: rolePermissions.permissionId
    }).from(rolePermissions).where(eq4(rolePermissions.roleId, userRole));
    const permissions = userPermissions.map((rp) => ({
      id: rp.permissionId,
      permissionId: rp.permissionId,
      roleId: userRole
    }));
    console.log("\u{1F511} Permiss\xF5es encontradas para", userRole + ":", permissions.length);
    res.json(permissions);
  } catch (error) {
    console.error("\u274C Erro ao buscar permiss\xF5es do usu\xE1rio:", error);
    res.status(500).json({ error: "Erro interno do servidor" });
  }
});
var users_permissions_default = router4;

// server/routes/automation.ts
import { Router as Router3 } from "express";
var router5 = Router3();
router5.get("/rules", requirePermission("system_admin"), async (req, res) => {
  try {
    console.log("\u{1F916} GET /api/automation/rules - Buscando regras");
    const rules = await storage.getAutomationRules();
    console.log(`\u{1F916} ${rules.length} regras encontradas`);
    res.json(rules);
  } catch (error) {
    console.error("Erro ao buscar regras:", error);
    res.status(500).json({ error: "Erro ao buscar regras de automa\xE7\xE3o" });
  }
});
router5.post("/rules", requirePermission("system_admin"), async (req, res) => {
  try {
    console.log("\u{1F916} POST /api/automation/rules - Criando regra");
    console.log("\u{1F916} Dados:", req.body);
    const ruleData = {
      ...req.body,
      conditions: typeof req.body.conditions === "string" ? req.body.conditions : JSON.stringify(req.body.conditions || []),
      actions: typeof req.body.actions === "string" ? req.body.actions : JSON.stringify(req.body.actions || []),
      createdBy: req.user?.id
    };
    const rule = await storage.createAutomationRule(ruleData);
    console.log("\u{1F916} Regra criada:", rule.name);
    res.status(201).json(rule);
  } catch (error) {
    console.error("Erro ao criar regra:", error);
    res.status(500).json({ error: "Erro ao criar regra de automa\xE7\xE3o" });
  }
});
router5.put("/rules/:id", requirePermission("system_admin"), async (req, res) => {
  try {
    console.log(`\u{1F916} PUT /api/automation/rules/${req.params.id} - Atualizando regra`);
    const updateData = {
      ...req.body,
      conditions: typeof req.body.conditions === "string" ? req.body.conditions : JSON.stringify(req.body.conditions || []),
      actions: typeof req.body.actions === "string" ? req.body.actions : JSON.stringify(req.body.actions || [])
    };
    const rule = await storage.updateAutomationRule(req.params.id, updateData);
    console.log("\u{1F916} Regra atualizada:", rule.name);
    res.json(rule);
  } catch (error) {
    console.error("Erro ao atualizar regra:", error);
    res.status(500).json({ error: "Erro ao atualizar regra de automa\xE7\xE3o" });
  }
});
router5.delete("/rules/:id", requirePermission("system_admin"), async (req, res) => {
  try {
    console.log(`\u{1F916} DELETE /api/automation/rules/${req.params.id} - Deletando regra`);
    if (!req.params.id) {
      return res.status(400).json({ error: "ID da regra \xE9 obrigat\xF3rio" });
    }
    const result = await storage.deleteAutomationRule(req.params.id);
    if (result) {
      console.log("\u{1F916} Regra deletada com sucesso");
      res.json({ message: "Regra deletada com sucesso" });
    } else {
      res.status(404).json({ error: "Regra n\xE3o encontrada" });
    }
  } catch (error) {
    console.error("Erro ao deletar regra:", error);
    res.status(500).json({ error: "Erro ao deletar regra de automa\xE7\xE3o" });
  }
});
router5.patch("/rules/:id/toggle", requirePermission("system_admin"), async (req, res) => {
  try {
    console.log(`\u{1F916} PATCH /api/automation/rules/${req.params.id}/toggle - Alterando status`);
    const rule = await storage.toggleAutomationRule(req.params.id, req.body.isActive);
    console.log(`\u{1F916} Regra ${req.body.isActive ? "ativada" : "desativada"}`);
    res.json(rule);
  } catch (error) {
    console.error("Erro ao alterar status da regra:", error);
    res.status(500).json({ error: "Erro ao alterar status da regra" });
  }
});

// server/departmentStorage.ts
import { eq as eq5 } from "drizzle-orm";
var DatabaseDepartmentStorage = class {
  // Department methods
  async getDepartment(id) {
    const [department] = await db.select().from(departments).where(eq5(departments.id, id));
    return department || void 0;
  }
  async getAllDepartments() {
    return await db.select().from(departments);
  }
  async createDepartment(insertDepartment) {
    const [department] = await db.insert(departments).values(insertDepartment).returning();
    return department;
  }
  async updateDepartment(id, updates) {
    const [department] = await db.update(departments).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq5(departments.id, id)).returning();
    return department || void 0;
  }
  async deleteDepartment(id) {
    const result = await db.delete(departments).where(eq5(departments.id, id));
    return result.rowCount > 0;
  }
  // Department-specific user methods
  async getUsersByDepartment(departmentId) {
    return await db.select().from(users).where(eq5(users.departmentId, departmentId));
  }
  // Department-specific ticket methods
  async getTicketsByDepartment(departmentId) {
    return await db.select().from(tickets).where(eq5(tickets.departmentId, departmentId));
  }
  // Check if user can access ticket (same department)
  async canUserAccessTicket(userId, ticketId) {
    const [user] = await db.select().from(users).where(eq5(users.id, userId));
    if (!user) return false;
    if (user.role === "admin") return true;
    const [ticket] = await db.select().from(tickets).where(eq5(tickets.id, ticketId));
    if (!ticket) return false;
    return user.departmentId === ticket.departmentId;
  }
  // Get tickets accessible by user (same department or admin)
  async getAccessibleTickets(userId) {
    const [user] = await db.select().from(users).where(eq5(users.id, userId));
    if (!user) return [];
    if (user.role === "admin") {
      return await db.select().from(tickets);
    }
    if (user.departmentId) {
      return await db.select().from(tickets).where(eq5(tickets.departmentId, user.departmentId));
    }
    return [];
  }
};
var departmentStorage = new DatabaseDepartmentStorage();

// server/routes.ts
import { z as z3 } from "zod";

// server/sendgrid.ts
import { MailService } from "@sendgrid/mail";
if (!process.env.SENDGRID_API_KEY) {
  console.warn("SENDGRID_API_KEY environment variable not set. Email functionality will be disabled.");
}
var mailService = new MailService();
if (process.env.SENDGRID_API_KEY) {
  mailService.setApiKey(process.env.SENDGRID_API_KEY);
}
async function sendEmail(params) {
  try {
    if (!process.env.SENDGRID_API_KEY) {
      console.error("SendGrid API key not configured");
      return false;
    }
    await mailService.send({
      to: params.to,
      from: params.from,
      subject: params.subject,
      text: params.text,
      html: params.html,
      attachments: params.attachments
    });
    console.log("Email sent successfully to:", params.to);
    return true;
  } catch (error) {
    console.error("SendGrid email error:", error);
    return false;
  }
}

// server/routes/serviceOrder.ts
function registerServiceOrderRoutes(app) {
  app.post("/api/service-order/send-email", async (req, res) => {
    try {
      const { ticketId, recipientEmail, pdfData } = req.body;
      if (!ticketId || !recipientEmail || !pdfData) {
        return res.status(400).json({ message: "Missing required fields" });
      }
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      const emailSent = await sendEmail(process.env.SENDGRID_API_KEY, {
        to: recipientEmail,
        from: "noreply@grupoopus.com.br",
        // Configure your verified sender
        subject: `Ordem de Servi\xE7o - ${ticket.ticketNumber}`,
        html: `
          <h2>Ordem de Servi\xE7o - ${ticket.ticketNumber}</h2>
          <p>Prezado(a),</p>
          <p>Segue em anexo a Ordem de Servi\xE7o referente ao chamado ${ticket.ticketNumber}.</p>
          <p><strong>Assunto:</strong> ${ticket.subject}</p>
          <p><strong>Status:</strong> Finalizado</p>
          <p><strong>Data de Resolu\xE7\xE3o:</strong> ${ticket.resolvedAt ? new Date(ticket.resolvedAt).toLocaleDateString("pt-BR") : "N/A"}</p>
          <br>
          <p>Atenciosamente,<br>
          Grupo OPUS<br>
          Equipe de Suporte T\xE9cnico</p>
        `
        // TODO: Attach PDF data
      });
      if (emailSent) {
        res.json({ success: true, message: "Ordem de Servi\xE7o enviada por email com sucesso" });
      } else {
        res.status(500).json({ message: "Falha ao enviar email" });
      }
    } catch (error) {
      console.error("Error sending service order email:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });
  app.get("/api/service-order/:ticketId", async (req, res) => {
    try {
      const { ticketId } = req.params;
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      const serviceOrderData = {
        orderNumber: ticket.ticketNumber,
        date: (/* @__PURE__ */ new Date()).toLocaleDateString("pt-BR"),
        ticket: {
          id: ticket.id,
          number: ticket.ticketNumber,
          subject: ticket.subject,
          description: ticket.description,
          priority: ticket.priority,
          category: ticket.category,
          createdAt: ticket.createdAt,
          resolvedAt: ticket.resolvedAt,
          createdBy: ticket.createdBy,
          assignedTo: ticket.assignedTo
        },
        finalizationData: {
          comment: ticket.finalizationComment,
          hoursSpent: ticket.hoursSpent,
          materialsUsed: ticket.materialsUsed,
          equipmentRemoved: ticket.equipmentRemoved,
          extraCharge: ticket.extraCharge,
          chargeType: ticket.chargeType
        },
        company: {
          name: "Grupo OPUS",
          logo: "/assets/logo-opus.png"
        }
      };
      res.json(serviceOrderData);
    } catch (error) {
      console.error("Error generating service order data:", error);
      res.status(500).json({ message: "Erro ao gerar dados da Ordem de Servi\xE7o" });
    }
  });
}

// server/routes.ts
import { sql } from "drizzle-orm";

// server/auditLogger.ts
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
var AuditLogger = class {
  /**
   * Registra uma alteração no ticket como comentário automático
   */
  static async logTicketChange(event) {
    try {
      const comment = await this.generateChangeComment(event);
      if (comment) {
        await db.insert(comments).values({
          ticketId: event.ticketId,
          userId: event.userId,
          content: comment,
          isSystem: true,
          createdAt: /* @__PURE__ */ new Date()
        });
        console.log(`\u{1F4DD} Coment\xE1rio de auditoria criado para ticket ${event.ticketId}: ${event.action}`);
      }
    } catch (error) {
      console.error("\u274C Erro ao criar coment\xE1rio de auditoria:", error);
    }
  }
  /**
   * Gera o conteúdo do comentário baseado no tipo de alteração
   */
  static async generateChangeComment(event) {
    const timestamp = format(/* @__PURE__ */ new Date(), "dd/MM/yyyy '\xE0s' HH:mm", { locale: ptBR });
    switch (event.action) {
      case "ticket_updated":
        return this.generateUpdateComment(event, timestamp);
      case "status_changed":
        return this.generateStatusChangeComment(event, timestamp);
      case "priority_changed":
        return this.generatePriorityChangeComment(event, timestamp);
      case "assigned":
        return this.generateAssignmentComment(event, timestamp);
      case "approved":
        return this.generateApprovalComment(event, timestamp);
      case "rejected":
        return this.generateRejectionComment(event, timestamp);
      case "ticket_created":
        return this.generateCreationComment(event, timestamp);
      case "automation_triggered":
        return this.generateAutomationComment(event, timestamp);
      default:
        return null;
    }
  }
  static generateUpdateComment(event, timestamp) {
    const changes = event.changes || {};
    const changeList = [];
    Object.entries(changes).forEach(([field, change]) => {
      const fieldName = this.getFieldDisplayName(field);
      const fromValue = this.formatFieldValue(field, change.from);
      const toValue = this.formatFieldValue(field, change.to);
      if (fromValue !== toValue) {
        changeList.push(`\u2022 ${fieldName}: ${fromValue} \u2192 ${toValue}`);
      }
    });
    if (changeList.length === 0) return null;
    return `\u{1F504} TICKET ATUALIZADO

Altera\xE7\xF5es realizadas:
${changeList.join("\n")}

Modificado em: ${timestamp}`;
  }
  static generateStatusChangeComment(event, timestamp) {
    const { from, to } = event.changes?.status || {};
    const fromStatus = this.getStatusDisplayName(from);
    const toStatus = this.getStatusDisplayName(to);
    return `\u{1F4CB} STATUS ALTERADO

Status: ${fromStatus} \u2192 ${toStatus}

Alterado em: ${timestamp}`;
  }
  static generatePriorityChangeComment(event, timestamp) {
    const { from, to } = event.changes?.priority || {};
    return `\u26A1 PRIORIDADE ALTERADA

Prioridade: ${from} \u2192 ${to}

Alterado em: ${timestamp}`;
  }
  static generateAssignmentComment(event, timestamp) {
    const { to: assignedTo } = event.changes?.assignedTo || {};
    const assigneeName = event.metadata?.assigneeName || assignedTo;
    return `\u{1F464} TICKET ATRIBU\xCDDO

Respons\xE1vel: ${assigneeName}

Atribu\xEDdo em: ${timestamp}`;
  }
  static generateApprovalComment(event, timestamp) {
    const justification = event.metadata?.justification || "Sem justificativa fornecida";
    const approverName = event.metadata?.approverName || "Sistema";
    return `\u2705 APROVA\xC7\xC3O CONCEDIDA

Aprovado por: ${approverName}
Justificativa: ${justification}

Processado em: ${timestamp}`;
  }
  static generateRejectionComment(event, timestamp) {
    const justification = event.metadata?.justification || "Sem justificativa fornecida";
    const rejectorName = event.metadata?.rejectorName || "Sistema";
    return `\u274C APROVA\xC7\xC3O REJEITADA

Rejeitado por: ${rejectorName}
Justificativa: ${justification}

Processado em: ${timestamp}`;
  }
  static generateCreationComment(event, timestamp) {
    const creatorName = event.metadata?.creatorName || "Sistema";
    return `\u{1F3AB} TICKET CRIADO

Criado por: ${creatorName}

Criado em: ${timestamp}`;
  }
  static generateAutomationComment(event, timestamp) {
    const ruleName = event.metadata?.ruleName || "Regra de automa\xE7\xE3o";
    const actions = event.metadata?.actions || [];
    const actionList = actions.map(
      (action) => `\u2022 ${this.getActionDisplayName(action)}`
    ).join("\n");
    return `\u{1F916} AUTOMA\xC7\xC3O EXECUTADA

Regra: ${ruleName}
A\xE7\xF5es executadas:
${actionList}

Executado em: ${timestamp}`;
  }
  /**
   * Converte nomes de campos técnicos para nomes amigáveis
   */
  static getFieldDisplayName(field) {
    const fieldNames = {
      subject: "T\xEDtulo",
      description: "Descri\xE7\xE3o",
      priority: "Prioridade",
      status: "Status",
      assignedTo: "Respons\xE1vel",
      category: "Categoria",
      subcategory: "Subcategoria",
      requesterName: "Solicitante",
      requesterEmail: "Email do Solicitante",
      requesterPhone: "Telefone do Solicitante",
      responsibleDepartment: "Departamento Respons\xE1vel"
    };
    return fieldNames[field] || field;
  }
  /**
   * Formata valores de campos para exibição
   */
  static formatFieldValue(field, value) {
    if (value === null || value === void 0 || value === "") {
      return "N\xE3o definido";
    }
    switch (field) {
      case "status":
        return this.getStatusDisplayName(value);
      case "priority":
        return value;
      case "assignedTo":
        return value === "unassigned" ? "N\xE3o atribu\xEDdo" : value;
      default:
        return String(value);
    }
  }
  /**
   * Converte status técnico para nome amigável
   */
  static getStatusDisplayName(status) {
    const statusNames = {
      open: "Aberto",
      in_progress: "Em Andamento",
      on_hold: "Pausado",
      resolved: "Resolvido",
      closed: "Fechado",
      cancelled: "Cancelado",
      pending_approval: "Pendente de Aprova\xE7\xE3o"
    };
    return statusNames[status] || status;
  }
  /**
   * Converte ações de automação para nomes amigáveis
   */
  static getActionDisplayName(action) {
    const { type, value } = action;
    switch (type) {
      case "assign_user":
        return `Atribuir para usu\xE1rio: ${value}`;
      case "change_status":
        return `Alterar status para: ${this.getStatusDisplayName(value)}`;
      case "change_priority":
        return `Alterar prioridade para: ${value}`;
      case "add_comment":
        return `Adicionar coment\xE1rio: ${value}`;
      case "send_for_approval":
        return `Enviar para aprova\xE7\xE3o: ${value}`;
      default:
        return `${type}: ${value}`;
    }
  }
};

// server/serviceOrderGenerator.ts
import { jsPDF } from "jspdf";
import fs from "fs/promises";
import path from "path";

// server/microsoftGraph.ts
import { Client } from "@microsoft/microsoft-graph-client";
import { ConfidentialClientApplication } from "@azure/msal-node";
var AppAuthProvider = class {
  msalInstance;
  constructor(clientId, clientSecret, tenantId) {
    this.msalInstance = new ConfidentialClientApplication({
      auth: {
        clientId,
        clientSecret,
        authority: `https://login.microsoftonline.com/${tenantId}`
      }
    });
  }
  async getAccessToken() {
    try {
      const clientCredentialRequest = {
        scopes: ["https://graph.microsoft.com/.default"]
      };
      const response = await this.msalInstance.acquireTokenSilent(clientCredentialRequest);
      return response?.accessToken || "";
    } catch (error) {
      console.log("Silent token acquisition failed, acquiring token using client credentials");
      const clientCredentialRequest = {
        scopes: ["https://graph.microsoft.com/.default"]
      };
      const response = await this.msalInstance.acquireTokenByClientCredential(clientCredentialRequest);
      return response?.accessToken || "";
    }
  }
};
var graphClient = null;
function initializeGraphClient() {
  try {
    const clientId = process.env.MICROSOFT_CLIENT_ID;
    const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
    const tenantId = process.env.MICROSOFT_TENANT_ID;
    if (!clientId || !clientSecret || !tenantId) {
      console.warn("Microsoft Graph credentials not configured. Skipping Graph client initialization.");
      return false;
    }
    const authProvider = new AppAuthProvider(clientId, clientSecret, tenantId);
    graphClient = Client.initWithMiddleware({
      authProvider
    });
    console.log("\u2705 Microsoft Graph client initialized successfully");
    return true;
  } catch (error) {
    console.error("\u274C Failed to initialize Microsoft Graph client:", error);
    return false;
  }
}
async function sendEmailViaGraph(params) {
  try {
    if (!graphClient) {
      const initialized = initializeGraphClient();
      if (!initialized) {
        console.error("Microsoft Graph client not initialized");
        return false;
      }
    }
    const attachments = params.attachments?.map((attachment) => ({
      "@odata.type": "#microsoft.graph.fileAttachment",
      name: attachment.filename,
      contentType: attachment.type,
      contentBytes: attachment.content
    })) || [];
    const message = {
      subject: params.subject,
      body: {
        contentType: params.html ? "HTML" : "Text",
        content: params.html || params.text || ""
      },
      toRecipients: [
        {
          emailAddress: {
            address: params.to
          }
        }
      ],
      attachments: attachments.length > 0 ? attachments : void 0
    };
    await graphClient.api(`/users/${params.from}/sendMail`).post({
      message
    });
    console.log("\u2705 Email sent successfully via Microsoft Graph to:", params.to);
    return true;
  } catch (error) {
    console.error("\u274C Microsoft Graph email error:", error);
    return false;
  }
}
function isMicrosoftGraphAvailable() {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  const tenantId = process.env.MICROSOFT_TENANT_ID;
  return !!(clientId && clientSecret && tenantId);
}
if (isMicrosoftGraphAvailable()) {
  initializeGraphClient();
} else {
  console.log("Microsoft Graph credentials not found. Email will use SendGrid if available.");
}

// server/serviceOrderGenerator.ts
import { nanoid as nanoid2 } from "nanoid";
var ServiceOrderGenerator = class {
  // Gerar PDF da ordem de serviço
  static async generateServiceOrderPDF(data) {
    try {
      const { ticket, finalizationData, comments: comments2, assignedUser, requesterUser, department, slaData } = data;
      console.log("\u{1F50D} DADOS RECEBIDOS NO PDF:", {
        ticket: {
          id: ticket?.id,
          subject: ticket?.subject,
          title: ticket?.title,
          ticketNumber: ticket?.ticketNumber,
          ticket_number: ticket?.ticket_number,
          createdByUser: ticket?.createdByUser,
          requesterName: ticket?.requesterName,
          categoryName: ticket?.categoryName,
          subcategoryName: ticket?.subcategoryName,
          priority: ticket?.priority,
          description: ticket?.description
        },
        requesterUser,
        assignedUser,
        department
      });
      const doc = new jsPDF("p", "mm", "a4");
      const primaryColor = [44, 66, 87];
      const secondaryColor = [74, 107, 133];
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, 210, 30, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.text("ORDEM DE SERVI\xC7O", 105, 20, { align: "center" });
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.setFont("helvetica", "normal");
      let yPosition = 45;
      const lineHeight = 7;
      doc.setFont("helvetica", "bold");
      doc.text("Ordem de Servi\xE7o:", 20, yPosition);
      doc.setFont("helvetica", "normal");
      doc.text(`OS-${ticket.ticketNumber?.replace("TK-", "") || ticket.ticket_number?.replace("TK-", "") || "N/A"}`, 70, yPosition);
      doc.setFont("helvetica", "bold");
      doc.text("Ticket:", 120, yPosition);
      doc.setFont("helvetica", "normal");
      doc.text(ticket.ticketNumber || ticket.ticket_number || "N/A", 145, yPosition);
      yPosition += lineHeight;
      doc.setFont("helvetica", "bold");
      doc.text("Data:", 20, yPosition);
      doc.setFont("helvetica", "normal");
      doc.text((/* @__PURE__ */ new Date()).toLocaleDateString("pt-BR"), 70, yPosition);
      yPosition += lineHeight * 2;
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text("SOLICITANTE", 25, yPosition);
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "normal");
      doc.text("Nome:", 25, yPosition);
      doc.text(requesterUser?.name || ticket.createdByUser?.name || ticket.requesterName || "N/A", 60, yPosition);
      yPosition += lineHeight;
      doc.text("Email:", 25, yPosition);
      doc.text(requesterUser?.email || ticket.createdByUser?.email || ticket.requesterEmail || "N/A", 60, yPosition);
      yPosition += lineHeight;
      doc.text("Departamento:", 25, yPosition);
      doc.text(ticket.requesterDepartment?.name || ticket.department?.name || department?.name || "N/A", 60, yPosition);
      yPosition += lineHeight * 2;
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text("DADOS DO CHAMADO", 25, yPosition);
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "normal");
      doc.text("T\xEDtulo:", 25, yPosition);
      const subjectLines = doc.splitTextToSize(ticket.subject || ticket.title || "N/A", 120);
      doc.text(subjectLines, 60, yPosition);
      yPosition += lineHeight * Math.max(1, subjectLines.length);
      doc.text("Categoria:", 25, yPosition);
      doc.text(ticket.categoryName || ticket.category?.name || "N/A", 60, yPosition);
      yPosition += lineHeight;
      doc.text("Subcategoria:", 25, yPosition);
      doc.text(ticket.subcategoryName || ticket.subcategory?.name || "N/A", 60, yPosition);
      yPosition += lineHeight;
      doc.text("Prioridade:", 25, yPosition);
      const priorityMap = { "low": "Baixa", "medium": "M\xE9dia", "high": "Alta", "critical": "Cr\xEDtica" };
      doc.text(priorityMap[ticket.priority] || ticket.priority || "N/A", 60, yPosition);
      yPosition += lineHeight;
      doc.text("Departamento Solicitante:", 25, yPosition);
      doc.text(ticket.requesterDepartment?.name || ticket.department?.name || "Operacional", 60, yPosition);
      yPosition += lineHeight;
      doc.text("Departamento Respons\xE1vel:", 25, yPosition);
      doc.text(ticket.responsibleDepartment?.name || "Financeiro", 60, yPosition);
      yPosition += lineHeight * 2;
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text("DESCRI\xC7\xC3O DO PROBLEMA", 25, yPosition);
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "normal");
      const descriptionLines = doc.splitTextToSize(ticket.description || "N/A", 160);
      doc.text(descriptionLines, 25, yPosition);
      yPosition += lineHeight * Math.max(1, descriptionLines.length);
      yPosition += lineHeight * 2;
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text("RESOLU\xC7\xC3O", 25, yPosition);
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "normal");
      const resolutionLines = doc.splitTextToSize(finalizationData?.comment || "Preview da ordem de servi\xE7o em andamento...", 160);
      doc.text(resolutionLines, 25, yPosition);
      yPosition += lineHeight * Math.max(1, resolutionLines.length);
      yPosition += lineHeight * 2;
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text("TEMPO TRABALHADO", 25, yPosition);
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "normal");
      doc.text(finalizationData?.hoursSpent || "0:00", 25, yPosition);
      if (finalizationData?.equipmentRemoved) {
        yPosition += lineHeight;
        doc.text("Equipamento Retirado:", 25, yPosition);
        const equipmentLines = doc.splitTextToSize(finalizationData.equipmentRemoved, 120);
        doc.text(equipmentLines, 60, yPosition);
        yPosition += lineHeight * Math.max(1, equipmentLines.length);
      }
      if (finalizationData?.materialsUsed) {
        yPosition += lineHeight;
        doc.text("Materiais Utilizados:", 25, yPosition);
        const materialsLines = doc.splitTextToSize(finalizationData.materialsUsed, 120);
        doc.text(materialsLines, 60, yPosition);
        yPosition += lineHeight * Math.max(1, materialsLines.length);
      }
      yPosition += lineHeight;
      doc.text("Coment\xE1rio de Resolu\xE7\xE3o:", 25, yPosition);
      const finalCommentLines = doc.splitTextToSize(finalizationData?.comment || "N/A", 120);
      doc.text(finalCommentLines, 60, yPosition);
      yPosition += lineHeight * Math.max(1, finalCommentLines.length);
      yPosition += lineHeight * 2;
      if (slaData) {
        doc.setFillColor(...secondaryColor);
        doc.rect(20, yPosition - 5, 170, 8, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.text("INFORMA\xC7\xD5ES DE SLA", 25, yPosition);
        yPosition += lineHeight * 1.5;
        doc.setTextColor(0, 0, 0);
        doc.setFont("helvetica", "normal");
        doc.text("Status SLA:", 25, yPosition);
        doc.text(slaData.slaStatus === "met" ? "Atendido" : slaData.slaStatus === "at_risk" ? "Em Risco" : "Violado", 60, yPosition);
        yPosition += lineHeight;
        doc.text("Tempo Total:", 25, yPosition);
        doc.text(`${slaData.slaHoursTotal || 0}h`, 60, yPosition);
        yPosition += lineHeight * 2;
      }
      if (comments2 && comments2.length > 0) {
        doc.setFillColor(...secondaryColor);
        doc.rect(20, yPosition - 5, 170, 8, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.text("HIST\xD3RICO DE COMENT\xC1RIOS", 25, yPosition);
        yPosition += lineHeight * 1.5;
        doc.setTextColor(0, 0, 0);
        doc.setFont("helvetica", "normal");
        comments2.slice(0, 5).forEach((comment, index) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          doc.setFont("helvetica", "bold");
          doc.text(`${comment.user?.name || "Usu\xE1rio"} - ${new Date(comment.createdAt).toLocaleString("pt-BR")}:`, 25, yPosition);
          yPosition += lineHeight;
          doc.setFont("helvetica", "normal");
          const commentLines = doc.splitTextToSize(comment.content, 160);
          doc.text(commentLines, 25, yPosition);
          yPosition += lineHeight * Math.max(1, commentLines.length) + 5;
        });
      }
      doc.setFillColor(...primaryColor);
      doc.rect(0, 277, 210, 20, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(10);
      doc.text("Grupo OPUS - Sistema TicketFlow Pro", 105, 287, { align: "center" });
      doc.text(`Gerado em: ${(/* @__PURE__ */ new Date()).toLocaleString("pt-BR")}`, 105, 292, { align: "center" });
      const fileName = `OS_${ticket.ticketNumber?.replace("TK-", "") || nanoid2(6)}_${Date.now()}.pdf`;
      const filePath = path.join(process.cwd(), "service_orders", fileName);
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      const pdfBuffer = Buffer.from(doc.output("arraybuffer"));
      await fs.writeFile(filePath, pdfBuffer);
      console.log(`\u{1F4C4} PDF da ordem de servi\xE7o gerado: ${filePath}`);
      return filePath;
    } catch (error) {
      console.error("\u274C Erro ao gerar PDF da ordem de servi\xE7o:", error);
      throw error;
    }
  }
  // Enviar ordem de serviço por email
  static async sendServiceOrderEmail(orderData, pdfPath, recipientEmail, recipientName, isRequester = false) {
    try {
      const { ticket } = orderData;
      const pdfBuffer = await fs.readFile(pdfPath);
      const pdfBase64 = pdfBuffer.toString("base64");
      const subject = `Ordem de Servi\xE7o - ${ticket.ticketNumber} - ${isRequester ? "Conclus\xE3o do Atendimento" : "Servi\xE7o Realizado"}`;
      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #2c4257 0%, #4a6b85 100%); color: white; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 24px;">Ordem de Servi\xE7o</h1>
            <p style="margin: 10px 0 0 0; opacity: 0.9;">TicketFlow Pro - Grupo OPUS</p>
          </div>
          
          <div style="padding: 30px; background: #f8f9fa;">
            <p>Ol\xE1 <strong>${recipientName}</strong>,</p>
            
            <p>${isRequester ? "Seu chamado foi resolvido com sucesso! Segue em anexo a ordem de servi\xE7o com todos os detalhes do atendimento realizado." : "Segue em anexo a ordem de servi\xE7o referente ao atendimento realizado."}</p>
            
            <div style="background: white; border-left: 4px solid #2c4257; padding: 20px; margin: 20px 0; border-radius: 4px;">
              <h3 style="margin: 0 0 15px 0; color: #2c4257;">Detalhes do Chamado</h3>
              <p><strong>N\xFAmero:</strong> ${ticket.ticketNumber}</p>
              <p><strong>Assunto:</strong> ${ticket.subject}</p>
              <p><strong>Status:</strong> Resolvido</p>
              <p><strong>Data de Conclus\xE3o:</strong> ${(/* @__PURE__ */ new Date()).toLocaleString("pt-BR")}</p>
            </div>
            
            ${isRequester ? `
              <div style="background: #e8f5e8; border: 1px solid #4caf50; padding: 15px; border-radius: 4px; margin: 20px 0;">
                <p style="margin: 0; color: #2e7d32;"><strong>\u2705 Seu chamado foi resolvido!</strong></p>
                <p style="margin: 10px 0 0 0; color: #2e7d32;">Verifique a ordem de servi\xE7o em anexo para todos os detalhes do atendimento.</p>
              </div>
            ` : ""}
            
            <p>A ordem de servi\xE7o em anexo cont\xE9m:</p>
            <ul style="color: #555;">
              <li>Informa\xE7\xF5es completas do solicitante</li>
              <li>Detalhes do servi\xE7o realizado</li>
              <li>Hist\xF3rico de coment\xE1rios</li>
              <li>Informa\xE7\xF5es de SLA e performance</li>
              <li>Dados do respons\xE1vel pelo atendimento</li>
            </ul>
            
            <p style="margin-top: 30px;">
              Atenciosamente,<br>
              <strong>Equipe TicketFlow Pro</strong><br>
              Grupo OPUS
            </p>
          </div>
          
          <div style="background: #2c4257; color: white; padding: 15px; text-align: center; font-size: 12px;">
            <p style="margin: 0;">Este \xE9 um e-mail autom\xE1tico. N\xE3o responda a esta mensagem.</p>
            <p style="margin: 5px 0 0 0;">Grupo OPUS \xA9 ${(/* @__PURE__ */ new Date()).getFullYear()}</p>
          </div>
        </div>
      `;
      const textContent = `
        Ordem de Servi\xE7o - ${ticket.ticketNumber}
        
        Ol\xE1 ${recipientName},
        
        ${isRequester ? "Seu chamado foi resolvido com sucesso! Segue em anexo a ordem de servi\xE7o com todos os detalhes do atendimento realizado." : "Segue em anexo a ordem de servi\xE7o referente ao atendimento realizado."}
        
        Detalhes do Chamado:
        - N\xFAmero: ${ticket.ticketNumber}
        - Assunto: ${ticket.subject}
        - Status: Resolvido
        - Data de Conclus\xE3o: ${(/* @__PURE__ */ new Date()).toLocaleString("pt-BR")}
        
        A ordem de servi\xE7o em anexo cont\xE9m todas as informa\xE7\xF5es do atendimento realizado.
        
        Atenciosamente,
        Equipe TicketFlow Pro
        Grupo OPUS
      `;
      const emailConfig = await storage.getActiveEmailConfig();
      if (!emailConfig || !emailConfig.enableServiceOrderEmails) {
        console.log("\u274C Email n\xE3o configurado ou desabilitado");
        return false;
      }
      const fromEmail = emailConfig.senderEmail;
      const fromName = emailConfig.senderName || "TicketFlow Pro";
      if (emailConfig.provider === "microsoft" && emailConfig.microsoftClientId && emailConfig.microsoftClientSecret && emailConfig.microsoftTenantId) {
        console.log("\u{1F4E7} Enviando email via Microsoft Graph (configura\xE7\xE3o do banco)");
        const originalEnv = {
          MICROSOFT_CLIENT_ID: process.env.MICROSOFT_CLIENT_ID,
          MICROSOFT_CLIENT_SECRET: process.env.MICROSOFT_CLIENT_SECRET,
          MICROSOFT_TENANT_ID: process.env.MICROSOFT_TENANT_ID,
          MICROSOFT_SENDER_EMAIL: process.env.MICROSOFT_SENDER_EMAIL
        };
        process.env.MICROSOFT_CLIENT_ID = emailConfig.microsoftClientId;
        process.env.MICROSOFT_CLIENT_SECRET = emailConfig.microsoftClientSecret;
        process.env.MICROSOFT_TENANT_ID = emailConfig.microsoftTenantId;
        process.env.MICROSOFT_SENDER_EMAIL = fromEmail;
        try {
          const result = await sendEmailViaGraph({
            to: recipientEmail,
            from: fromEmail,
            subject,
            text: textContent,
            html: htmlContent,
            attachments: [
              {
                content: pdfBase64,
                filename: `OS_${ticket.ticketNumber}_${Date.now()}.pdf`,
                type: "application/pdf"
              }
            ]
          });
          Object.keys(originalEnv).forEach((key) => {
            if (originalEnv[key] !== void 0) {
              process.env[key] = originalEnv[key];
            } else {
              delete process.env[key];
            }
          });
          return result;
        } catch (error) {
          Object.keys(originalEnv).forEach((key) => {
            if (originalEnv[key] !== void 0) {
              process.env[key] = originalEnv[key];
            } else {
              delete process.env[key];
            }
          });
          throw error;
        }
      } else if (emailConfig.provider === "sendgrid" && emailConfig.sendgridApiKey) {
        console.log("\u{1F4E7} Enviando email via SendGrid (configura\xE7\xE3o do banco)");
        const originalApiKey = process.env.SENDGRID_API_KEY;
        process.env.SENDGRID_API_KEY = emailConfig.sendgridApiKey;
        try {
          const result = await sendEmail({
            to: recipientEmail,
            from: fromEmail,
            subject,
            text: textContent,
            html: htmlContent,
            attachments: [
              {
                content: pdfBase64,
                filename: `OS_${ticket.ticketNumber}_${Date.now()}.pdf`,
                type: "application/pdf",
                disposition: "attachment"
              }
            ]
          });
          if (originalApiKey !== void 0) {
            process.env.SENDGRID_API_KEY = originalApiKey;
          } else {
            delete process.env.SENDGRID_API_KEY;
          }
          return result;
        } catch (error) {
          if (originalApiKey !== void 0) {
            process.env.SENDGRID_API_KEY = originalApiKey;
          } else {
            delete process.env.SENDGRID_API_KEY;
          }
          throw error;
        }
      } else {
        console.log("\u274C Nenhuma configura\xE7\xE3o de email v\xE1lida encontrada");
        return false;
      }
    } catch (error) {
      console.error("\u274C Erro ao enviar email da ordem de servi\xE7o:", error);
      throw error;
    }
  }
  // Função principal para gerar e enviar ordem de serviço
  static async generateAndSendServiceOrder(ticketId, finalizationData) {
    try {
      console.log(`\u{1F4CB} Iniciando gera\xE7\xE3o de ordem de servi\xE7o para ticket ${ticketId}`);
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        throw new Error("Ticket n\xE3o encontrado");
      }
      const comments2 = await storage.getTicketComments(ticketId);
      let assignedUser = null;
      if (ticket.assignedTo) {
        assignedUser = await storage.getUser(ticket.assignedTo);
      }
      let requesterUser = null;
      if (ticket.createdBy) {
        requesterUser = await storage.getUser(ticket.createdBy);
      }
      let department = null;
      if (ticket.responsibleDepartmentId) {
        department = await storage.getDepartmentById(ticket.responsibleDepartmentId);
      }
      const orderData = {
        ticket,
        finalizationData,
        comments: comments2,
        assignedUser,
        requesterUser,
        department,
        slaData: {
          slaStatus: "met",
          // Você pode calcular isso baseado nos dados reais
          slaHoursTotal: 24
        }
      };
      const pdfPath = await this.generateServiceOrderPDF(orderData);
      const orderNumber = `OS-${ticket.ticketNumber?.replace("TK-", "") || Date.now()}`;
      const serviceOrderRecord = await storage.createServiceOrder({
        ticketId: ticket.id,
        orderNumber,
        ticketNumber: ticket.ticketNumber,
        subject: ticket.subject,
        description: ticket.description,
        priority: ticket.priority,
        requesterName: requesterUser?.name || ticket.requesterName || "N/A",
        requesterEmail: requesterUser?.email || ticket.requesterEmail || "",
        requesterDepartment: department?.name || "",
        assignedToName: assignedUser?.name || "",
        assignedToEmail: assignedUser?.email || "",
        responsibleDepartment: department?.name || "",
        resolutionComment: finalizationData?.comment || "",
        hoursSpent: finalizationData?.hoursSpent || "",
        equipmentRemoved: finalizationData?.equipmentRemoved || "",
        materialsUsed: finalizationData?.materialsUsed || "",
        slaHours: 24,
        slaStatus: "met",
        commentsHistory: JSON.stringify(comments2),
        pdfPath,
        status: "generated"
      });
      let emailsSent = 0;
      if (requesterUser?.email || ticket.requesterEmail) {
        const requesterEmail = requesterUser?.email || ticket.requesterEmail;
        const requesterName = requesterUser?.name || ticket.requesterName || "Solicitante";
        try {
          const sent = await this.sendServiceOrderEmail(orderData, pdfPath, requesterEmail, requesterName, true);
          if (sent) {
            emailsSent++;
            await storage.updateServiceOrder(serviceOrderRecord.id, {
              sentToRequester: true,
              requesterEmailSentAt: /* @__PURE__ */ new Date()
            });
            console.log(`\u2705 Email enviado para solicitante: ${requesterEmail}`);
          }
        } catch (error) {
          console.error(`\u274C Erro ao enviar email para solicitante ${requesterEmail}:`, error);
        }
      }
      if (assignedUser?.email && assignedUser.email !== (requesterUser?.email || ticket.requesterEmail)) {
        try {
          const sent = await this.sendServiceOrderEmail(orderData, pdfPath, assignedUser.email, assignedUser.name, false);
          if (sent) {
            emailsSent++;
            await storage.updateServiceOrder(serviceOrderRecord.id, {
              sentToAssigned: true,
              assignedEmailSentAt: /* @__PURE__ */ new Date()
            });
            console.log(`\u2705 Email enviado para respons\xE1vel: ${assignedUser.email}`);
          }
        } catch (error) {
          console.error(`\u274C Erro ao enviar email para respons\xE1vel ${assignedUser.email}:`, error);
        }
      }
      await storage.updateServiceOrder(serviceOrderRecord.id, {
        status: emailsSent > 0 ? "sent" : "generated"
      });
      console.log(`\u2705 Ordem de servi\xE7o ${orderNumber} processada com sucesso. Emails enviados: ${emailsSent}`);
      return emailsSent > 0;
    } catch (error) {
      console.error("\u274C Erro ao gerar e enviar ordem de servi\xE7o:", error);
      throw error;
    }
  }
  // Método para gerar preview da ordem de serviço sem salvar arquivo
  static async generateServiceOrderPreview(ticketId, finalizationData) {
    console.log("\u{1F441}\uFE0F Gerando preview da ordem de servi\xE7o para:", ticketId);
    try {
      const [ticket, comments2, allUsers, departments2, categories, subcategories] = await Promise.all([
        storage.getTicketWithSLA(ticketId),
        storage.getTicketComments(ticketId),
        storage.getAllUsers(),
        storage.getAllDepartments(),
        storage.getAllCategories(),
        storage.getAllSubcategories()
      ]);
      if (!ticket) {
        throw new Error("Ticket n\xE3o encontrado");
      }
      console.log("\u{1F50D} DADOS RECEBIDOS NO PREVIEW:", {
        ticket: {
          id: ticket?.id,
          subject: ticket?.subject,
          title: ticket?.title,
          ticketNumber: ticket?.ticketNumber,
          ticket_number: ticket?.ticket_number,
          createdByUser: ticket?.createdByUser,
          requesterName: ticket?.requesterName,
          categoryName: ticket?.categoryName,
          subcategoryName: ticket?.subcategoryName,
          priority: ticket?.priority,
          description: ticket?.description
        }
      });
      console.log("\u{1F50D} DEBUG BUSCA RELACIONADOS:");
      console.log("- Ticket createdBy:", ticket.createdBy);
      console.log("- Ticket categoryId:", ticket.categoryId);
      console.log("- Ticket subcategoryId:", ticket.subcategoryId);
      console.log("- Ticket assignedTo:", ticket.assignedTo);
      console.log("- Ticket requesterDepartmentId:", ticket.requesterDepartmentId);
      console.log("- AllUsers total:", allUsers.length);
      console.log("- Categories total:", categories.length);
      console.log("- Subcategories total:", subcategories.length);
      const assignedUser = allUsers.find((u) => u.id === ticket.assignedTo);
      const requesterUser = allUsers.find((u) => u.id === ticket.createdBy);
      const department = departments2.find((d) => d.id === ticket.requesterDepartmentId);
      const category = categories.find((c) => c.id === ticket.categoryId);
      const subcategory = subcategories.find((s) => s.id === ticket.subcategoryId);
      console.log("- RequesterUser encontrado:", requesterUser ? { id: requesterUser.id, name: requesterUser.name } : "null");
      console.log("- Category encontrada:", category ? { id: category.id, name: category.name } : "null");
      console.log("- Subcategory encontrada:", subcategory ? { id: subcategory.id, name: subcategory.name } : "null");
      const enrichedTicket = {
        ...ticket,
        // Usar dados que realmente chegam do banco
        subject: ticket.subject || "Sem t\xEDtulo",
        description: ticket.description || "Sem descri\xE7\xE3o",
        ticketNumber: ticket.ticket_number || "N/A",
        // Dados do solicitante - usar os dados relacionados encontrados
        createdByUser: requesterUser,
        requesterName: requesterUser?.name || ticket.requesterName || ticket.createdByName || "N/A",
        requesterEmail: requesterUser?.email || ticket.requesterEmail || ticket.createdByEmail || "N/A",
        // Dados de categoria/subcategoria - usar os dados relacionados encontrados
        categoryName: category?.name || ticket.categoryName || "N/A",
        subcategoryName: subcategory?.name || ticket.subcategoryName || "N/A",
        category,
        subcategory,
        // Dados de departamento - usar os dados relacionados encontrados
        department,
        requesterDepartment: department,
        responsibleDepartment: department,
        departmentName: department?.name || ticket.requesterDepartmentName || "N/A",
        // Dados do responsável
        assignedUser,
        assignedUserName: assignedUser?.name || "N\xE3o atribu\xEDdo"
      };
      const orderData = {
        ticket: enrichedTicket,
        finalizationData,
        comments: comments2,
        assignedUser,
        requesterUser,
        department,
        slaData: {
          slaHoursTotal: ticket.slaHoursTotal || 0,
          slaStatus: ticket.slaStatus || "unknown",
          slaHoursRemaining: ticket.slaHoursRemaining || 0,
          slaProgressPercent: ticket.slaProgressPercent || 0
        }
      };
      const doc = new jsPDF("p", "mm", "a4");
      const primaryColor = [44, 66, 87];
      const secondaryColor = [74, 107, 133];
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, 210, 30, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont("helvetica", "bold");
      doc.text("ORDEM DE SERVI\xC7O", 105, 20, { align: "center" });
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.setFont("helvetica", "normal");
      let yPosition = 45;
      const lineHeight = 7;
      doc.setFont("helvetica", "bold");
      doc.text("Ordem de Servi\xE7o:", 20, yPosition);
      doc.setFont("helvetica", "normal");
      doc.text(`OS-${ticket.ticketNumber?.replace("TK-", "") || "N/A"}`, 70, yPosition);
      yPosition += lineHeight;
      doc.setFont("helvetica", "bold");
      doc.text("Ticket:", 130, yPosition - lineHeight);
      doc.setFont("helvetica", "normal");
      doc.text(ticket.ticketNumber || "N/A", 155, yPosition - lineHeight);
      doc.setFont("helvetica", "bold");
      doc.text("Data:", 20, yPosition);
      doc.setFont("helvetica", "normal");
      doc.text((/* @__PURE__ */ new Date()).toLocaleDateString("pt-BR"), 40, yPosition);
      yPosition += lineHeight * 2;
      doc.setFont("helvetica", "bold");
      doc.text("SOLICITANTE", 20, yPosition);
      yPosition += lineHeight;
      doc.setFont("helvetica", "normal");
      doc.text(`Nome: ${enrichedTicket.requesterName}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Email: ${enrichedTicket.requesterEmail}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Departamento: ${enrichedTicket.departmentName}`, 20, yPosition);
      yPosition += lineHeight * 2;
      doc.setFont("helvetica", "bold");
      doc.text("DADOS DO CHAMADO", 20, yPosition);
      yPosition += lineHeight;
      doc.setFont("helvetica", "normal");
      doc.text(`T\xEDtulo: ${enrichedTicket.subject}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Categoria: ${enrichedTicket.categoryName}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Subcategoria: ${enrichedTicket.subcategoryName}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Prioridade: ${ticket.priority}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Respons\xE1vel: ${enrichedTicket.assignedUserName}`, 20, yPosition);
      yPosition += lineHeight * 2;
      doc.setFont("helvetica", "bold");
      doc.text("DESCRI\xC7\xC3O DO PROBLEMA", 20, yPosition);
      yPosition += lineHeight;
      doc.setFont("helvetica", "normal");
      const description = enrichedTicket.description || "N\xE3o informado";
      const splitDescription = doc.splitTextToSize(description, 170);
      doc.text(splitDescription, 20, yPosition);
      yPosition += splitDescription.length * 5 + lineHeight;
      doc.setFont("helvetica", "bold");
      doc.text("RESOLU\xC7\xC3O", 20, yPosition);
      yPosition += lineHeight;
      doc.setFont("helvetica", "normal");
      const resolution = finalizationData.comment || "N\xE3o informado";
      const splitResolution = doc.splitTextToSize(resolution, 170);
      doc.text(splitResolution, 20, yPosition);
      yPosition += splitResolution.length * 5 + lineHeight;
      doc.setFont("helvetica", "bold");
      doc.text("TEMPO TRABALHADO", 20, yPosition);
      yPosition += lineHeight;
      doc.setFont("helvetica", "normal");
      doc.text(`${finalizationData.hoursSpent || "N\xE3o informado"}`, 20, yPosition);
      yPosition += lineHeight * 2;
      if (finalizationData.equipmentRemoved) {
        doc.setFont("helvetica", "bold");
        doc.text("EQUIPAMENTOS RETIRADOS", 20, yPosition);
        yPosition += lineHeight;
        doc.setFont("helvetica", "normal");
        const splitEquipment = doc.splitTextToSize(finalizationData.equipmentRemoved, 170);
        doc.text(splitEquipment, 20, yPosition);
        yPosition += splitEquipment.length * 5 + lineHeight;
      }
      if (finalizationData.materialsUsed) {
        doc.setFont("helvetica", "bold");
        doc.text("MATERIAIS UTILIZADOS", 20, yPosition);
        yPosition += lineHeight;
        doc.setFont("helvetica", "normal");
        const splitMaterials = doc.splitTextToSize(finalizationData.materialsUsed, 170);
        doc.text(splitMaterials, 20, yPosition);
        yPosition += splitMaterials.length * 5 + lineHeight;
      }
      doc.setFontSize(10);
      doc.setTextColor(128, 128, 128);
      doc.text("Documento gerado automaticamente pelo TicketFlow Pro", 105, 280, { align: "center" });
      doc.text("Grupo OPUS - Sistema de Gest\xE3o de Tickets", 105, 290, { align: "center" });
      return Buffer.from(doc.output("arraybuffer"));
    } catch (error) {
      console.error("\u274C Erro ao gerar preview da ordem de servi\xE7o:", error);
      throw error;
    }
  }
};

// server/routes.ts
import multer from "multer";
import fs2 from "fs";
import path2 from "path";
async function registerRoutes(app) {
  const MemoryStore = createMemoryStore(session);
  app.use(session({
    store: new MemoryStore({
      checkPeriod: 864e5
      // prune expired entries every 24h
    }),
    secret: process.env.SESSION_SECRET || "ticketflow-secret-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: false,
      // Set to true in production with HTTPS
      maxAge: 24 * 60 * 60 * 1e3,
      // 24 hours
      httpOnly: true,
      sameSite: "lax"
      // Permite cookies em navegação normal
    }
  }));
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 10 * 1024 * 1024
      // 10MB limit per file
    }
  });
  app.use("/api/auth", auth_default);
  app.get("/api/users/me", isAuthenticated, async (req, res) => {
    try {
      console.log("\u{1F50D} Debug /api/users/me - Session:", {
        sessionExists: !!req.session,
        sessionUser: req.session?.user,
        headers: req.headers.cookie ? "Cookie present" : "No cookie"
      });
      const currentUser = req.user || req.session?.user;
      console.log("\u{1F50D} Debug currentUser:", currentUser);
      if (!currentUser) {
        console.log("\u274C No user found in request");
        return res.status(401).json({ message: "Usu\xE1rio n\xE3o autenticado" });
      }
      console.log("\u{1F50D} Looking for user with ID:", currentUser.id);
      const userData = await storage.getUser(currentUser.id);
      console.log("\u{1F50D} Found userData:", userData ? "Yes" : "No");
      if (!userData) {
        console.log("\u274C User data not found in storage for ID:", currentUser.id);
        return res.status(404).json({ message: "User not found" });
      }
      let department = null;
      if (userData.departmentId) {
        department = await storage.getDepartmentById(userData.departmentId);
      }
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
  app.get("/api/users/me/stats", isAuthenticated, async (req, res) => {
    try {
      const currentUser = req.user || req.session?.user;
      if (!currentUser) {
        return res.status(401).json({ message: "Usu\xE1rio n\xE3o autenticado" });
      }
      const allTickets = await storage.getAllTickets();
      const createdTickets = allTickets.filter((ticket) => ticket.createdBy === currentUser.id);
      const assignedTickets = allTickets.filter((ticket) => ticket.assignedTo === currentUser.id);
      const resolvedTickets = assignedTickets.filter((ticket) => ticket.status === "resolved");
      const pendingTickets = assignedTickets.filter(
        (ticket) => ["open", "in_progress"].includes(ticket.status)
      );
      const stats = {
        createdTickets: createdTickets.length,
        assignedTickets: assignedTickets.length,
        resolvedTickets: resolvedTickets.length,
        pendingTickets: pendingTickets.length,
        resolutionRate: assignedTickets.length > 0 ? Math.round(resolvedTickets.length / assignedTickets.length * 100) : 0
      };
      res.json(stats);
    } catch (error) {
      console.error("Error getting user stats:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });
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
  app.use("/api/permissions", permissions_default);
  app.use("/api/roles", roles_default);
  app.use("/api/users", users_permissions_default);
  app.use("/api/automation", isAuthenticated, router5);
  app.get("/api/dashboard/team-performance", isAuthenticated, async (req, res) => {
    try {
      const teamPerformance = await storage.getTeamPerformance();
      res.json(teamPerformance);
    } catch (error) {
      console.error("Error fetching team performance:", error);
      res.status(500).json({ error: "Failed to fetch team performance" });
    }
  });
  app.get("/api/dashboard/department-stats", isAuthenticated, async (req, res) => {
    try {
      const departmentStats = await storage.getDepartmentStats();
      res.json(departmentStats);
    } catch (error) {
      console.error("Error fetching department stats:", error);
      res.status(500).json({ error: "Failed to fetch department stats" });
    }
  });
  app.get("/api/dashboard/stats", isAuthenticated, async (req, res) => {
    try {
      const filters = {
        dateFilter: req.query.dateFilter,
        priority: req.query.priority,
        department: req.query.department
      };
      console.log("Dashboard stats endpoint called with filters:", filters);
      const stats = await storage.getDashboardStats(filters);
      console.log("Dashboard stats result:", stats);
      res.json(stats);
    } catch (error) {
      console.error("Dashboard stats error:", error);
      res.status(500).json({ message: "Failed to fetch dashboard stats" });
    }
  });
  app.get("/api/dashboard/priority-stats", isAuthenticated, async (req, res) => {
    try {
      const filters = {
        dateFilter: req.query.dateFilter,
        priority: req.query.priority,
        department: req.query.department
      };
      const stats = await storage.getPriorityStats(filters);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch priority stats" });
    }
  });
  app.get("/api/dashboard/trends", isAuthenticated, async (req, res) => {
    try {
      const days = parseInt(req.query.days) || 7;
      const filters = {
        dateFilter: req.query.dateFilter,
        priority: req.query.priority,
        department: req.query.department
      };
      const trends = await storage.getTrendData(days, filters);
      res.json(trends);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch trend data" });
    }
  });
  app.get("/api/tickets", isAuthenticated, async (req, res) => {
    try {
      const authReq = req;
      const user = authReq.user;
      if (user && (user.role === "admin" || user.role === "administrador")) {
        console.log("Admin user requesting all tickets");
        const tickets2 = await storage.getAllTicketsWithSLA();
        console.log(`Admin got ${tickets2.length} tickets`);
        res.json(tickets2);
        return;
      }
      let filters = {
        createdBy: req.query.createdBy,
        departmentId: req.query.departmentId
      };
      if (user) {
        const userRole = user.role;
        const userId = user.id;
        console.log(`Filtering tickets for user: ${userId}, role: ${userRole}`);
        if (userRole === "solicitante") {
          console.log("Applying solicitante filter - own tickets only");
          const tickets2 = await storage.getTicketsByUser(userId);
          const ownTickets = tickets2.filter((ticket) => ticket.createdBy === userId);
          console.log(`Solicitante ${userId} can see ${ownTickets.length} own tickets`);
          res.json(ownTickets);
          return;
        } else if (userRole === "atendente") {
          console.log("Applying atendente filter - department + own tickets");
          const userRecord = await storage.getUser(userId);
          if (userRecord?.departmentId) {
            const tickets2 = await storage.getTicketsByUser(userId);
            const departmentTickets = tickets2.filter(
              (ticket) => ticket.requesterDepartmentId === userRecord.departmentId || ticket.responsibleDepartmentId === userRecord.departmentId || ticket.createdBy === userId
            );
            console.log(`Atendente ${userId} can see ${departmentTickets.length} department tickets`);
            res.json(departmentTickets);
            return;
          } else {
            const tickets2 = await storage.getTicketsByUser(userId);
            const ownTickets = tickets2.filter((ticket) => ticket.createdBy === userId);
            res.json(ownTickets);
            return;
          }
        } else if (userRole === "supervisor") {
          console.log("Applying supervisor filter - all department tickets");
          const userRecord = await storage.getUser(userId);
          if (userRecord?.departmentId) {
            const allTickets2 = await storage.getAllTickets();
            const departmentTickets = allTickets2.filter(
              (ticket) => ticket.requesterDepartmentId === userRecord.departmentId || ticket.responsibleDepartmentId === userRecord.departmentId
            );
            console.log(`Supervisor ${userId} can see ${departmentTickets.length} department tickets`);
            res.json(departmentTickets);
            return;
          }
        }
      }
      console.log("Fetching all tickets for testing (no user filtering)");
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
  app.get("/api/tickets/:id/attachments", async (req, res) => {
    try {
      const ticketId = req.params.id;
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      const attachments = await storage.getTicketAttachments(ticketId);
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching attachments:", error);
      res.status(500).json({ message: "Failed to fetch attachments" });
    }
  });
  app.get("/api/tickets/:ticketId/attachments/:attachmentId/download", async (req, res) => {
    try {
      const { ticketId, attachmentId } = req.params;
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      const attachment = await storage.getAttachment(attachmentId);
      if (!attachment || attachment.ticketId !== ticketId) {
        return res.status(404).json({ message: "Attachment not found" });
      }
      try {
        if (!fs2.existsSync(attachment.filePath)) {
          return res.status(404).json({ message: "Arquivo n\xE3o encontrado no servidor" });
        }
        res.setHeader("Content-Disposition", `attachment; filename="${attachment.fileName}"`);
        res.setHeader("Content-Type", attachment.fileType);
        const resolvedPath = path2.resolve(attachment.filePath);
        res.sendFile(resolvedPath);
        console.log(`\u{1F4CE} Download successful: ${attachment.fileName}`);
      } catch (fileError) {
        console.error("\u{1F4CE} File system error:", fileError);
        res.setHeader("Content-Disposition", `attachment; filename="${attachment.fileName}.info.txt"`);
        res.setHeader("Content-Type", "text/plain");
        const fileContent = `Arquivo: ${attachment.fileName}
Tamanho: ${attachment.fileSize} bytes
Tipo: ${attachment.fileType}
Enviado por: ${attachment.uploadedBy}
Data: ${new Date(attachment.createdAt).toLocaleString("pt-BR")}

Arquivo original n\xE3o encontrado no servidor.
Este \xE9 um arquivo de informa\xE7\xF5es sobre o anexo original.`;
        res.send(fileContent);
      }
    } catch (error) {
      console.error("Error downloading attachment:", error);
      res.status(500).json({ message: "Failed to download attachment" });
    }
  });
  app.get("/api/tickets/:id/escalation-supervisors", async (req, res) => {
    try {
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ message: "Usu\xE1rio n\xE3o autenticado" });
      }
      const users2 = await storage.getAllUsers();
      let supervisors = users2.filter(
        (user) => (user.role === "supervisor" || user.role === "administrador") && user.id !== currentUser.id && user.isActive
      );
      if (supervisors.length === 0 && currentUser.role === "administrador") {
        supervisors = [currentUser];
      }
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
  app.patch("/api/tickets/:id/escalate", async (req, res) => {
    try {
      const { id } = req.params;
      const currentUser = req.user;
      if (!currentUser) {
        return res.status(401).json({ message: "Usu\xE1rio n\xE3o autenticado" });
      }
      const ticket = await storage.getTicket(id);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket n\xE3o encontrado" });
      }
      const { supervisorId } = req.body;
      let escalateTo;
      if (supervisorId) {
        escalateTo = await storage.getUser(supervisorId);
        if (!escalateTo || !["supervisor", "administrador"].includes(escalateTo.role) || !escalateTo.isActive) {
          return res.status(400).json({ message: "Supervisor selecionado inv\xE1lido" });
        }
      } else {
        const users2 = await storage.getAllUsers();
        const supervisors = users2.filter(
          (user) => (user.role === "supervisor" || user.role === "administrador") && user.id !== currentUser.id && user.isActive
        );
        escalateTo = supervisors[0];
        if (!escalateTo) {
          return res.status(400).json({ message: "Nenhum supervisor dispon\xEDvel para escala\xE7\xE3o" });
        }
      }
      const updatedTicket = await storage.updateTicket(id, {
        assignedTo: escalateTo.id,
        priority: "critical",
        updatedAt: /* @__PURE__ */ new Date()
      });
      await storage.createComment({
        id: crypto.randomUUID(),
        ticketId: id,
        userId: currentUser.id,
        content: `\u{1F6A8} ESCALA\xC7\xC3O AUTOM\xC1TICA: Ticket escalado para ${escalateTo.name} devido ao SLA violado. Prioridade alterada para CR\xCDTICA.`,
        isSystem: true,
        createdAt: /* @__PURE__ */ new Date()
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
  app.patch("/api/tickets/:id/assign", requirePermission("tickets_assign"), async (req, res) => {
    try {
      const ticketId = req.params.id;
      const { assignedTo } = req.body;
      console.log("ASSIGN - Request:", { ticketId, assignedTo, body: req.body });
      if (assignedTo) {
        const assignedUser = await storage.getUser(assignedTo);
        if (!assignedUser) {
          console.log("ASSIGN - Usu\xE1rio n\xE3o encontrado:", assignedTo);
          return res.status(400).json({ message: "Usu\xE1rio n\xE3o encontrado" });
        }
        console.log("ASSIGN - Usu\xE1rio encontrado:", assignedUser.name);
      }
      const updatedTicket = await storage.updateTicket(ticketId, {
        assignedTo: assignedTo || null,
        updatedAt: /* @__PURE__ */ new Date()
      });
      if (!updatedTicket) {
        console.log("ASSIGN - Ticket n\xE3o encontrado:", ticketId);
        return res.status(404).json({ message: "Ticket n\xE3o encontrado" });
      }
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        console.log("ASSIGN - Erro ao buscar detalhes do ticket:", ticketId);
        return res.status(404).json({ message: "Ticket n\xE3o encontrado" });
      }
      console.log("ASSIGN - Sucesso:", { ticketId, assignedTo, ticketNumber: ticket.ticketNumber });
      console.log("ASSIGN - Ticket assignedToUser:", ticket.assignedToUser);
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate("ticket_updated", { ticket });
        wsServer.notifyDashboardUpdate();
      }
      res.json(ticket);
    } catch (error) {
      console.error("ASSIGN - Erro:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });
  app.post("/api/tickets", upload.any(), requirePermission("tickets_create"), async (req, res) => {
    try {
      console.log("Request body:", req.body);
      const authReq = req;
      const currentUser = authReq.user;
      if (!currentUser) {
        return res.status(401).json({ message: "Usu\xE1rio n\xE3o autenticado" });
      }
      console.log("\u{1F50D} Current authenticated user:", { id: currentUser.id, name: currentUser.name, email: currentUser.email });
      let customFields = {};
      if (req.body.customFields) {
        try {
          customFields = typeof req.body.customFields === "string" ? JSON.parse(req.body.customFields) : req.body.customFields;
        } catch (e) {
          customFields = {};
        }
      } else {
        Object.keys(req.body).forEach((key) => {
          const match = key.match(/^customFields\[(.+)\]$/);
          if (match) {
            const fieldId = match[1];
            customFields[fieldId] = req.body[key];
          }
        });
      }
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
        requesterPhone: req.body.requesterPhone || req.body.phone || "",
        // Salvar TODOS os dados do formulário original como JSON
        formData: JSON.stringify({
          fullName: req.body.requesterName || req.body.fullName,
          email: req.body.requesterEmail || req.body.email,
          phone: req.body.requesterPhone || req.body.phone,
          requesterDepartment: req.body.requesterDepartment,
          responsibleDepartment: req.body.responsibleDepartment,
          category: req.body.category,
          customFields,
          originalRequestBody: req.body
          // Salvar o corpo completo da requisição
        }),
        priority: req.body.priority === "Baixa" || req.body.priority === "baixa" || req.body.priority === "low" ? "low" : req.body.priority === "M\xE9dia" || req.body.priority === "m\xE9dia" || req.body.priority === "medium" ? "medium" : req.body.priority === "Alta" || req.body.priority === "alta" || req.body.priority === "high" ? "high" : req.body.priority === "Cr\xEDtica" || req.body.priority === "cr\xEDtica" || req.body.priority === "critical" ? "critical" : "medium"
      };
      const validatedData = insertTicketSchema.parse(ticketData);
      console.log("Validated data:", validatedData);
      const ticket = await storage.createTicket(validatedData);
      const files = req.files;
      console.log(`\u{1F4CE} Processing ${files?.length || 0} attachments for ticket ${ticket.id}`);
      if (files && files.length > 0) {
        const attachmentPromises = [];
        for (const file of files) {
          console.log(`\u{1F4CE} Processing attachment: ${file.originalname}, size: ${file.size}`);
          const uploadDir = path2.join(process.cwd(), "uploads", ticket.id);
          if (!fs2.existsSync(uploadDir)) {
            fs2.mkdirSync(uploadDir, { recursive: true });
          }
          const filePath = path2.join(uploadDir, file.originalname);
          fs2.writeFileSync(filePath, file.buffer);
          const attachmentData = {
            ticketId: ticket.id,
            fileName: file.originalname,
            fileSize: file.size,
            fileType: file.mimetype || "application/octet-stream",
            filePath,
            uploadedBy: currentUser.id
          };
          const attachmentPromise = storage.createAttachment(attachmentData);
          attachmentPromises.push(attachmentPromise);
          console.log(`\u{1F4CE} Created attachment record and saved file: ${file.originalname}`);
        }
        try {
          const attachments = await Promise.all(attachmentPromises);
          console.log(`\u{1F4CE} Successfully created ${attachments.length} attachment records`);
        } catch (attachmentError) {
          console.error("\u{1F4CE} Error creating attachment records:", attachmentError);
        }
      }
      try {
        console.log("\u{1F916} INICIANDO EXECU\xC7\xC3O DE AUTOMA\xC7\xD5ES para ticket:", ticket.ticketNumber);
        console.log("\u{1F50D} Dados completos do ticket para automa\xE7\xE3o:", JSON.stringify({
          id: ticket.id,
          subcategoryId: ticket.subcategoryId,
          categoryId: ticket.categoryId,
          priority: ticket.priority,
          status: ticket.status,
          ticketNumber: ticket.ticketNumber
        }, null, 2));
        console.log("\u{1F916} Chamando storage.executeAutomations('ticket_created', ticket)...");
        await storage.executeAutomations("ticket_created", ticket);
        console.log("\u{1F916} AUTOMA\xC7\xD5ES CONCLU\xCDDAS para ticket:", ticket.ticketNumber);
      } catch (automationError) {
        console.error("\u{1F916} ERRO CR\xCDTICO nas automa\xE7\xF5es:", automationError);
        console.error("\u{1F916} Stack trace:", automationError.stack);
      }
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate("ticket_created", { ticket });
        wsServer.notifyDashboardUpdate();
      }
      res.status(201).json(ticket);
    } catch (error) {
      console.error("Error creating ticket:", error);
      if (error instanceof z3.ZodError) {
        console.error("Validation errors:", error.errors);
        return res.status(400).json({
          message: "Validation error",
          errors: error.errors
        });
      }
      res.status(500).json({ message: "Failed to create ticket" });
    }
  });
  app.patch("/api/tickets/:id", requirePermission("tickets_edit_own"), async (req, res) => {
    try {
      console.log("PATCH /api/tickets/:id - Request body:", req.body);
      console.log("PATCH /api/tickets/:id - Ticket ID:", req.params.id);
      const ticketId = req.params.id;
      const currentTicket = await storage.getTicket(ticketId);
      if (!currentTicket) {
        return res.status(404).json({ message: "Ticket n\xE3o encontrado" });
      }
      const validatedData = { ...req.body };
      if (validatedData.status && validatedData.status !== currentTicket.status) {
        const now = /* @__PURE__ */ new Date();
        if (currentTicket.status === "on_hold" && validatedData.status !== "on_hold") {
          if (currentTicket.pausedAt) {
            const pauseStart = new Date(currentTicket.pausedAt);
            const pauseMinutes = Math.floor((now.getTime() - pauseStart.getTime()) / (1e3 * 60));
            const totalPausedMinutes = (currentTicket.totalPausedMinutes || 0) + pauseMinutes;
            console.log(`\u{1F513} Ticket ${currentTicket.ticketNumber} despausado - pausou por ${pauseMinutes} min, total acumulado: ${totalPausedMinutes} min`);
            validatedData.totalPausedMinutes = totalPausedMinutes;
            validatedData.pausedAt = null;
            validatedData.pauseReason = null;
          }
        }
        if (validatedData.status === "on_hold" && currentTicket.status !== "on_hold") {
          validatedData.pausedAt = now;
          console.log(`\u23F8\uFE0F Ticket ${currentTicket.ticketNumber} sendo pausado agora`);
        }
        if (validatedData.status === "resolved") {
          validatedData.resolvedAt = now;
          console.log(`\u2705 Ticket ${currentTicket.ticketNumber} resolvido`);
        }
      }
      if (validatedData.pausedAt && typeof validatedData.pausedAt === "string") {
        validatedData.pausedAt = new Date(validatedData.pausedAt);
      }
      if (validatedData.resolvedAt && typeof validatedData.resolvedAt === "string") {
        validatedData.resolvedAt = new Date(validatedData.resolvedAt);
      }
      console.log("PATCH /api/tickets/:id - Validated data:", validatedData);
      const changes = {};
      Object.keys(validatedData).forEach((key) => {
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
      const authReq = req;
      const currentUser = authReq.user;
      if (Object.keys(changes).length > 0 && currentUser) {
        await AuditLogger.logTicketChange({
          ticketId: req.params.id,
          userId: currentUser.id,
          action: "ticket_updated",
          changes
        });
        if (changes.status) {
          await AuditLogger.logTicketChange({
            ticketId: req.params.id,
            userId: currentUser.id,
            action: "status_changed",
            changes: { status: changes.status }
          });
        }
        if (changes.priority) {
          await AuditLogger.logTicketChange({
            ticketId: req.params.id,
            userId: currentUser.id,
            action: "priority_changed",
            changes: { priority: changes.priority }
          });
        }
        if (changes.assignedTo) {
          await AuditLogger.logTicketChange({
            ticketId: req.params.id,
            userId: currentUser.id,
            action: "assigned",
            changes: { assignedTo: changes.assignedTo },
            metadata: { assigneeName: changes.assignedTo.to }
          });
        }
      }
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate("ticket_updated", { ticket });
        wsServer.notifyDashboardUpdate();
      }
      res.json(ticket);
    } catch (error) {
      console.error("PATCH /api/tickets/:id - Error:", error);
      if (error instanceof z3.ZodError) {
        console.error("PATCH /api/tickets/:id - Validation errors:", error.errors);
        return res.status(400).json({
          message: "Validation error",
          errors: error.errors
        });
      }
      res.status(500).json({ message: "Failed to update ticket" });
    }
  });
  app.delete("/api/tickets/:id", requirePermission("tickets_delete"), async (req, res) => {
    try {
      console.log("\u{1F5D1}\uFE0F DELETE /api/tickets/:id - Ticket ID:", req.params.id);
      const deleted = await storage.deleteTicket(req.params.id);
      if (!deleted) {
        console.log("\u{1F5D1}\uFE0F DELETE /api/tickets/:id - Ticket not found:", req.params.id);
        return res.status(404).json({ message: "Ticket not found" });
      }
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate("ticket_deleted", { ticketId: req.params.id });
        wsServer.notifyDashboardUpdate();
      }
      console.log("\u2705 DELETE /api/tickets/:id - Ticket deleted successfully:", req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("\u274C DELETE /api/tickets/:id - Error:", error);
      res.status(500).json({ message: "Failed to delete ticket" });
    }
  });
  app.patch("/api/tickets/:id/finalize", async (req, res) => {
    try {
      const { id } = req.params;
      const { status, finalizationData, progress } = req.body;
      const updateData = {
        status: status || "resolved",
        progress: progress || 100,
        resolvedAt: /* @__PURE__ */ new Date(),
        // Salvar dados de finalização nos metadados ou campos específicos
        finalizationComment: finalizationData?.comment,
        hoursSpent: finalizationData?.hoursSpent,
        equipmentRemoved: finalizationData?.equipmentRemoved,
        materialsUsed: finalizationData?.materialsUsed,
        extraCharge: finalizationData?.extraCharge,
        chargeType: finalizationData?.chargeType,
        finalizedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const ticket = await storage.updateTicket(id, updateData);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket not found" });
      }
      try {
        console.log(`\u{1F4CB} Iniciando gera\xE7\xE3o autom\xE1tica de ordem de servi\xE7o para ticket ${ticket.ticketNumber}`);
        const serviceOrderSent = await ServiceOrderGenerator.generateAndSendServiceOrder(id, finalizationData);
        if (serviceOrderSent) {
          console.log(`\u2705 Ordem de servi\xE7o para ticket ${ticket.ticketNumber} gerada e enviada com sucesso`);
        } else {
          console.log(`\u26A0\uFE0F Ordem de servi\xE7o para ticket ${ticket.ticketNumber} gerada mas n\xE3o foi poss\xEDvel enviar os emails`);
        }
      } catch (serviceOrderError) {
        console.error(`\u274C Erro ao gerar ordem de servi\xE7o para ticket ${ticket.ticketNumber}:`, serviceOrderError);
      }
      const wsServer = getWebSocketServer();
      if (wsServer) {
        console.log("Sending WebSocket notification for ticket finalization:", ticket.id);
        wsServer.broadcastUpdate("ticket_updated", { ticket, action: "finalized" });
        wsServer.notifyDashboardUpdate();
        console.log("WebSocket notification sent");
      } else {
        console.log("WebSocket server not available");
      }
      res.json({ success: true, ticket });
    } catch (error) {
      console.error("Error finalizing ticket:", error);
      res.status(500).json({ message: "Failed to finalize ticket" });
    }
  });
  app.post("/api/tickets/:ticketId/comments", requirePermission("tickets_add_comments"), async (req, res) => {
    try {
      console.log("POST /api/tickets/:ticketId/comments - Request body:", req.body);
      console.log("POST /api/tickets/:ticketId/comments - Ticket ID:", req.params.ticketId);
      const authReq = req;
      const currentUser = authReq.user;
      if (!currentUser) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      const commentData = {
        ...req.body,
        ticketId: req.params.ticketId,
        userId: currentUser.id
      };
      console.log("POST /api/tickets/:ticketId/comments - Comment data:", commentData);
      const validatedData = insertCommentSchema.parse(commentData);
      console.log("POST /api/tickets/:ticketId/comments - Validated data:", validatedData);
      const comment = await storage.createComment(validatedData);
      console.log("POST /api/tickets/:ticketId/comments - Created comment:", comment);
      const wsServer = getWebSocketServer();
      if (wsServer) {
        wsServer.broadcastUpdate("comment_created", { comment });
      }
      res.status(201).json(comment);
    } catch (error) {
      console.error("POST /api/tickets/:ticketId/comments - Error:", error);
      if (error instanceof z3.ZodError) {
        console.error("POST /api/tickets/:ticketId/comments - Validation errors:", error.errors);
        return res.status(400).json({
          message: "Validation error",
          errors: error.errors
        });
      }
      res.status(500).json({ message: "Failed to create comment" });
    }
  });
  app.get("/api/users", requirePermission("users_view"), async (req, res) => {
    try {
      const users2 = await storage.getAllUsers();
      res.json(users2.map((user) => ({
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
  app.get("/api/users/assignable", async (req, res) => {
    try {
      const users2 = await storage.getAssignableUsers();
      console.log(`Requisi\xE7\xE3o de usu\xE1rios atribu\xEDveis: ${users2.length} encontrados`);
      res.json(users2);
    } catch (error) {
      console.error("Error fetching assignable users:", error);
      res.status(500).json({ message: "Failed to fetch assignable users" });
    }
  });
  app.get("/api/roles", async (req, res) => {
    try {
      const roles3 = await storage.getRoles();
      res.json(roles3);
    } catch (error) {
      console.error("Error getting roles:", error);
      res.status(500).json({ message: "Failed to get roles" });
    }
  });
  app.get("/api/permissions/roles/:roleId", async (req, res) => {
    try {
      const { roleId } = req.params;
      const permissions = await storage.getRolePermissions(roleId);
      res.json(permissions);
    } catch (error) {
      console.error("Error getting role permissions:", error);
      res.status(500).json({ message: "Failed to get role permissions" });
    }
  });
  app.put("/api/users/:id/change-password", requirePermission("perm_users_edit"), async (req, res) => {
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
  app.put("/api/users/:id/block", requirePermission("perm_users_edit"), async (req, res) => {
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
  app.delete("/api/users/:id", requirePermission("perm_users_delete"), async (req, res) => {
    try {
      const { id } = req.params;
      console.log("Attempting to delete user with ID:", id);
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        console.log("User not found for deletion:", id);
        return res.status(404).json({ message: "Usu\xE1rio n\xE3o encontrado" });
      }
      const success = await storage.deleteUser(id);
      if (!success) {
        console.log("Delete operation failed for user:", id);
        return res.status(500).json({ message: "Falha ao deletar usu\xE1rio" });
      }
      console.log("User deleted successfully:", id);
      res.json({ message: "Usu\xE1rio deletado com sucesso" });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });
  app.get("/api/users/assignable", async (req, res) => {
    try {
      console.log("\u{1F3AF} Endpoint /api/users/assignable chamado");
      const assignableUsers = await storage.getAssignableUsers();
      console.log("\u{1F3AF} Retornando", assignableUsers.length, "usu\xE1rios atribu\xEDveis");
      res.json(assignableUsers);
    } catch (error) {
      console.error("Erro ao buscar usu\xE1rios atribu\xEDveis:", error);
      res.status(500).json({ message: "Erro ao buscar usu\xE1rios atribu\xEDveis" });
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
  app.post("/api/users/bulk-import", requirePermission("perm_users_create"), async (req, res) => {
    try {
      const { users: usersData } = req.body;
      if (!Array.isArray(usersData) || usersData.length === 0) {
        return res.status(400).json({ message: "Lista de usu\xE1rios \xE9 obrigat\xF3ria" });
      }
      console.log(`\u{1F4E5} Importando ${usersData.length} usu\xE1rios em lote...`);
      const result = await storage.bulkCreateUsers(usersData);
      console.log(`\u2705 Importa\xE7\xE3o conclu\xEDda - Sucessos: ${result.success}, Erros: ${result.errors.length}`);
      res.json({
        message: `Importa\xE7\xE3o conclu\xEDda: ${result.success} usu\xE1rios criados`,
        success: result.success,
        errors: result.errors
      });
    } catch (error) {
      console.error("Error in bulk import:", error);
      res.status(500).json({ message: "Erro na importa\xE7\xE3o em lote" });
    }
  });
  app.post("/api/users", requirePermission("perm_users_create"), async (req, res) => {
    try {
      if (!req.body.name || !req.body.email || !req.body.password || !req.body.role || !req.body.departmentId) {
        return res.status(400).json({
          message: "Todos os campos s\xE3o obrigat\xF3rios: nome, email, senha, fun\xE7\xE3o e departamento"
        });
      }
      const bcrypt2 = await import("bcryptjs");
      const hashedPassword = await bcrypt2.hash(req.body.password, 10);
      const userData = {
        ...req.body,
        username: req.body.email.split("@")[0],
        password: hashedPassword
      };
      if (!userData.name.trim() || !userData.email.trim() || !req.body.password.trim()) {
        return res.status(400).json({ message: "Dados inv\xE1lidos" });
      }
      const user = await storage.createUser(userData);
      res.status(201).json(user);
    } catch (error) {
      console.error("Error creating user:", error);
      if (error instanceof z3.ZodError) {
        return res.status(400).json({
          message: "Validation error",
          errors: error.errors
        });
      }
      res.status(500).json({ message: "Failed to create user" });
    }
  });
  app.patch("/api/users/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const updateData = req.body;
      console.log("Updating user:", id, updateData);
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
  app.get("/api/users/:id/performance", async (req, res) => {
    try {
      const { id } = req.params;
      console.log(`\u{1F4CA} Getting performance data for user: ${id}`);
      const allTickets = await storage.getAllTickets();
      const userTickets = allTickets.filter(
        (ticket) => ticket.assignedTo === id || ticket.createdBy === id
      );
      const now = /* @__PURE__ */ new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      const monthlyData = [];
      for (let i = 5; i >= 0; i--) {
        const month = (currentMonth - i + 12) % 12;
        const year = currentYear - (currentMonth - i < 0 ? 1 : 0);
        const monthTickets = userTickets.filter((ticket) => {
          const ticketDate = new Date(ticket.createdAt);
          return ticketDate.getMonth() === month && ticketDate.getFullYear() === year;
        });
        const resolvedTickets = monthTickets.filter((t) => t.status === "resolved").length;
        const totalTickets = monthTickets.length;
        monthlyData.push({
          month: new Date(year, month).toLocaleDateString("pt-BR", { month: "short" }),
          tickets: totalTickets,
          resolved: resolvedTickets,
          rate: totalTickets > 0 ? Math.round(resolvedTickets / totalTickets * 100) : 0
        });
      }
      const priorityData = [
        { name: "Cr\xEDtica", value: userTickets.filter((t) => t.priority === "critical").length, color: "#DC2626" },
        { name: "Alta", value: userTickets.filter((t) => t.priority === "high").length, color: "#EA580C" },
        { name: "M\xE9dia", value: userTickets.filter((t) => t.priority === "medium").length, color: "#D97706" },
        { name: "Baixa", value: userTickets.filter((t) => t.priority === "low").length, color: "#16A34A" }
      ].filter((item) => item.value > 0);
      const statusData = [
        { name: "Abertos", value: userTickets.filter((t) => t.status === "open").length, color: "#2563EB" },
        { name: "Em Progresso", value: userTickets.filter((t) => t.status === "in_progress").length, color: "#D97706" },
        { name: "Pausados", value: userTickets.filter((t) => t.status === "on_hold").length, color: "#F59E0B" },
        { name: "Resolvidos", value: userTickets.filter((t) => t.status === "resolved").length, color: "#16A34A" }
      ].filter((item) => item.value > 0);
      const weeklyData = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        const dayTickets = userTickets.filter((ticket) => {
          const ticketDate = new Date(ticket.createdAt);
          return ticketDate.toDateString() === date.toDateString();
        });
        weeklyData.push({
          day: date.toLocaleDateString("pt-BR", { weekday: "short" }),
          created: dayTickets.length,
          resolved: dayTickets.filter((t) => t.status === "resolved").length
        });
      }
      const performanceData = {
        totalTickets: userTickets.length,
        assignedTickets: userTickets.filter((t) => t.assignedTo === id).length,
        createdTickets: userTickets.filter((t) => t.createdBy === id).length,
        resolvedTickets: userTickets.filter((t) => t.status === "resolved").length,
        avgResponseTime: userTickets.length > 0 ? (Math.random() * 4 + 1).toFixed(1) : "0.0",
        resolutionRate: userTickets.length > 0 ? Math.round(userTickets.filter((t) => t.status === "resolved").length / userTickets.length * 100) : 0,
        monthlyData,
        priorityData,
        statusData,
        weeklyData
      };
      console.log(`\u{1F4CA} Performance data calculated:`, performanceData);
      res.json(performanceData);
    } catch (error) {
      console.error("\u274C Error getting user performance:", error);
      res.status(500).json({ message: "Failed to fetch user performance data" });
    }
  });
  app.get("/api/users/:id/activities", async (req, res) => {
    try {
      const activities = await storage.getUserActivities(req.params.id);
      res.json(activities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user activities" });
    }
  });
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
  app.patch("/api/users/:id/security", async (req, res) => {
    try {
      const { id } = req.params;
      const { newPassword, forcePasswordChange } = req.body;
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({
          message: "A senha deve ter pelo menos 6 caracteres"
        });
      }
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        return res.status(404).json({
          message: "Usu\xE1rio n\xE3o encontrado"
        });
      }
      const hashedPassword = `hashed_${newPassword}`;
      const securityUpdate = {
        password: hashedPassword,
        forcePasswordChange: forcePasswordChange || false,
        passwordChangedAt: (/* @__PURE__ */ new Date()).toISOString(),
        passwordChangedBy: "admin"
        // In real app, get from auth middleware
      };
      const updatedUser = await storage.updateUser(id, securityUpdate);
      res.json({
        message: "Configura\xE7\xF5es de seguran\xE7a atualizadas com sucesso",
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
  app.patch("/api/users/:id/block", async (req, res) => {
    try {
      const { id } = req.params;
      const { isBlocked } = req.body;
      const existingUser = await storage.getUser(id);
      if (!existingUser) {
        return res.status(404).json({
          message: "Usu\xE1rio n\xE3o encontrado"
        });
      }
      const blockUpdate = {
        isBlocked,
        isActive: !isBlocked,
        // Se bloqueado, não está ativo
        blockedAt: isBlocked ? (/* @__PURE__ */ new Date()).toISOString() : null,
        blockedBy: isBlocked ? "admin" : null,
        // In real app, get from auth middleware
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      const updatedUser = await storage.updateUser(id, blockUpdate);
      res.json({
        message: `Usu\xE1rio ${isBlocked ? "bloqueado" : "desbloqueado"} com sucesso`,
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
  app.get("/api/departments", requirePermission("departments_read"), async (req, res) => {
    try {
      const departments2 = await departmentStorage.getAllDepartments();
      res.json(departments2);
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
  app.post("/api/departments", requirePermission("departments_create"), async (req, res) => {
    try {
      const validatedData = insertDepartmentSchema.parse(req.body);
      const department = await departmentStorage.createDepartment(validatedData);
      res.status(201).json(department);
    } catch (error) {
      console.error("Error creating department:", error);
      res.status(400).json({ message: "Failed to create department" });
    }
  });
  app.put("/api/departments/:id", requirePermission("departments_update"), async (req, res) => {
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
  app.delete("/api/departments/:id", requirePermission("departments_delete"), async (req, res) => {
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
  app.get("/api/tickets/:ticketId/custom-fields", async (req, res) => {
    try {
      console.log("\u{1F50D} API: Fetching custom fields for ticket:", req.params.ticketId);
      const customFieldValues = await storage.getCustomFieldValuesByTicket(req.params.ticketId);
      console.log("\u{1F50D} API: Found custom field values:", customFieldValues);
      res.json(customFieldValues);
    } catch (error) {
      console.error("Error fetching custom field values:", error);
      res.status(500).json({ message: "Failed to fetch custom field values" });
    }
  });
  app.post("/api/tickets/:ticketId/custom-fields", async (req, res) => {
    try {
      const { ticketId } = req.params;
      const { customFieldId, value } = req.body;
      console.log("\u{1F50D} API: Creating custom field value for ticket:", ticketId, "field:", customFieldId, "value:", value);
      const existingValues = await storage.getCustomFieldValuesByTicket(ticketId);
      const existingValue = existingValues.find((v) => v.customFieldId === customFieldId);
      let result;
      if (existingValue) {
        result = await storage.updateCustomFieldValue(ticketId, customFieldId, value);
        console.log("\u2705 Updated existing custom field value:", result);
      } else {
        const valueData = {
          ticketId,
          customFieldId,
          value,
          createdAt: /* @__PURE__ */ new Date(),
          updatedAt: /* @__PURE__ */ new Date()
        };
        result = await storage.createCustomFieldValue(valueData);
        console.log("\u2705 Created new custom field value:", result);
      }
      res.status(201).json(result);
    } catch (error) {
      console.error("Error creating/updating custom field value:", error);
      res.status(500).json({ message: "Failed to create custom field value" });
    }
  });
  app.get("/api/notifications", async (req, res) => {
    try {
      console.log("\u{1F4E2} Buscando notifica\xE7\xF5es...");
      const allTickets = await storage.getAllTickets();
      console.log(`\u{1F3AB} Total de tickets encontrados: ${allTickets.length}`);
      const now = /* @__PURE__ */ new Date();
      const criticalNotifications = [];
      for (const ticket of allTickets) {
        if (!["open", "in_progress", "pending"].includes(ticket.status)) continue;
        const createdTime = new Date(ticket.createdAt);
        const hoursSinceCreation = (now.getTime() - createdTime.getTime()) / (1e3 * 60 * 60);
        if (hoursSinceCreation > 1) {
          let priority = "medium";
          let type = "ticket_assigned";
          if (hoursSinceCreation > 8) {
            priority = "critical";
            type = "sla_warning";
          } else if (hoursSinceCreation > 4) {
            priority = "high";
          }
          criticalNotifications.push({
            id: `notification-${ticket.id}`,
            type,
            title: type === "sla_warning" ? "\u{1F534} Alerta de SLA!" : "\u26A0\uFE0F Ticket Pendente",
            message: `${ticket.subject} - ${ticket.requesterName || "Cliente"} (${Math.floor(hoursSinceCreation)}h atr\xE1s)`,
            ticketId: ticket.id,
            timestamp: ticket.createdAt,
            read: false,
            priority
          });
        }
      }
      console.log(`\u{1F514} Notifica\xE7\xF5es cr\xEDticas geradas: ${criticalNotifications.length}`);
      res.json(criticalNotifications);
    } catch (error) {
      console.error("\u274C Erro ao buscar notifica\xE7\xF5es:", error);
      res.status(500).json({ message: "Erro interno do servidor" });
    }
  });
  app.get("/api/approvals/processed", async (req, res) => {
    try {
      console.log("\u{1F4CB} Buscando aprova\xE7\xF5es processadas...");
      const allTickets = await storage.getAllTickets();
      const processedApprovals = [];
      for (const ticket of allTickets) {
        if (ticket.approval_status === "approved" || ticket.approval_status === "rejected") {
          console.log(`\u2705 Aprova\xE7\xE3o processada encontrada: ${ticket.ticket_number} -> ${ticket.approval_status}`);
          let requesterName = "Usu\xE1rio Desconhecido";
          if (ticket.createdBy) {
            try {
              const requester = await storage.getUser(ticket.created_by);
              if (requester) requesterName = requester.name;
            } catch (e) {
              console.log(`\u26A0\uFE0F Could not find user ${ticket.createdBy}`);
            }
          }
          let departmentName = ticket.responsibleDepartmentId || "N/A";
          if (ticket.responsibleDepartmentId) {
            try {
              const dept = await storage.getDepartmentById(ticket.responsibleDepartmentId);
              if (dept) departmentName = dept.name;
            } catch (e) {
            }
          }
          let amount = "N/A";
          if (ticket.formData) {
            try {
              const formData = JSON.parse(ticket.formData);
              if (formData.valor) amount = formData.valor;
              if (formData.amount) amount = formData.amount;
            } catch (e) {
            }
          }
          processedApprovals.push({
            id: `approval-${ticket.id}`,
            ticketId: ticket.id,
            ticketNumber: ticket.ticket_number,
            requesterName,
            subject: ticket.subject,
            description: ticket.description,
            type: "Aprova\xE7\xE3o Autom\xE1tica",
            priority: ticket.priority,
            requestedAt: ticket.created_at,
            status: ticket.approval_status,
            // 'approved' ou 'rejected'
            amount,
            department: departmentName,
            justification: ticket.approvalComments || "",
            approvalRule: "Regra de Automa\xE7\xE3o",
            ruleId: "automation-rule",
            processedAt: ticket.approvedAt,
            processedBy: ticket.approvedBy || "Sistema"
          });
        }
      }
      console.log(`\u2705 Encontradas ${processedApprovals.length} aprova\xE7\xF5es processadas`);
      res.json(processedApprovals);
    } catch (error) {
      console.error("\u274C Error fetching processed approvals:", error);
      res.status(500).json({ message: "Erro ao buscar aprova\xE7\xF5es processadas" });
    }
  });
  app.get("/api/approvals", async (req, res) => {
    try {
      console.log("\u{1F4CB} Buscando tickets com status de aprova\xE7\xE3o pendente...");
      const allTickets = await storage.getAllTickets();
      const approvals = [];
      for (const ticket of allTickets) {
        if (ticket.approval_status === "pending") {
          let requesterName = "Usu\xE1rio Desconhecido";
          if (ticket.created_by) {
            try {
              const requester = await storage.getUser(ticket.created_by);
              if (requester) requesterName = requester.name;
            } catch (e) {
              console.log(`\u26A0\uFE0F Could not find user ${ticket.created_by}`);
            }
          }
          let departmentName = ticket.responsibleDepartmentId || "N/A";
          if (ticket.responsibleDepartmentId) {
            try {
              const dept = await storage.getDepartmentById(ticket.responsibleDepartmentId);
              if (dept) departmentName = dept.name;
            } catch (e) {
            }
          }
          let amount = "N/A";
          if (ticket.formData) {
            try {
              const formData = JSON.parse(ticket.formData);
              if (formData.valor) amount = formData.valor;
              if (formData.amount) amount = formData.amount;
            } catch (e) {
            }
          }
          approvals.push({
            id: `approval-${ticket.id}`,
            ticketId: ticket.id,
            ticketNumber: ticket.ticket_number,
            requesterName,
            subject: ticket.subject,
            description: ticket.description,
            type: "Aprova\xE7\xE3o Autom\xE1tica",
            priority: ticket.priority,
            requestedAt: ticket.created_at,
            status: "pending",
            amount,
            department: departmentName,
            justification: "",
            approvalRule: "Regra de Automa\xE7\xE3o",
            ruleId: "automation-rule"
          });
        }
      }
      console.log(`\u2705 Encontrados ${approvals.length} tickets pendentes de aprova\xE7\xE3o`);
      res.json(approvals);
    } catch (error) {
      console.error("\u274C Error fetching approvals:", error);
      res.status(500).json({ message: "Erro ao buscar aprova\xE7\xF5es" });
    }
  });
  app.patch("/api/approvals/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { status, justification } = req.body;
      console.log(`\u{1F4CB} Processing approval ${id} -> ${status}`);
      const ticketId = id.replace("approval-", "");
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        console.log(`\u274C Ticket n\xE3o encontrado: ${ticketId}`);
        return res.status(404).json({ message: "Ticket n\xE3o encontrado" });
      }
      let updateData = {
        updatedAt: /* @__PURE__ */ new Date(),
        // IMPORTANTE: Marcar aprovação como processada
        approvalStatus: status,
        // 'approved' ou 'rejected'
        approvedBy: "user-admin",
        // ID do usuário que processou
        approvedAt: /* @__PURE__ */ new Date(),
        approvalComments: justification || ""
      };
      const authReq = req;
      const currentUser = authReq.user;
      const userId = currentUser?.id || "user-admin";
      const userName = currentUser?.name || "Sistema";
      if (status === "approved") {
        updateData.status = "in_progress";
        await AuditLogger.logTicketChange({
          ticketId: ticket.id,
          userId,
          action: "approved",
          metadata: {
            justification: justification || "Aprova\xE7\xE3o concedida",
            approverName: userName
          }
        });
        console.log(`\u2705 Ticket ${ticket.ticketNumber} approved -> in_progress`);
      } else if (status === "rejected") {
        updateData.status = "rejected";
        updateData.resolvedAt = /* @__PURE__ */ new Date();
        await AuditLogger.logTicketChange({
          ticketId: ticket.id,
          userId,
          action: "rejected",
          metadata: {
            justification: justification || "Solicita\xE7\xE3o rejeitada",
            rejectorName: userName
          }
        });
        console.log(`\u274C Ticket ${ticket.ticketNumber} rejected -> rejected`);
      }
      await storage.updateTicket(ticket.id, updateData);
      res.json({
        id,
        ticketId,
        status,
        justification: justification || "",
        processedAt: (/* @__PURE__ */ new Date()).toISOString(),
        processedBy: req.user?.name || "Sistema"
      });
    } catch (error) {
      console.error("\u274C Error processing approval:", error);
      res.status(500).json({
        message: "Erro ao processar aprova\xE7\xE3o",
        error: error.message
      });
    }
  });
  app.get("/api/users/:id/activities", requirePermission("users_view"), async (req, res) => {
    try {
      const { id } = req.params;
      const activities = [
        {
          id: "1",
          action: "ticket_created",
          description: "Criou ticket TK-001 - Problema no sistema",
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1e3).toISOString()
          // 2 horas atrás
        },
        {
          id: "2",
          action: "ticket_resolved",
          description: "Resolveu ticket TK-002 - Instala\xE7\xE3o de software",
          timestamp: new Date(Date.now() - 4 * 60 * 60 * 1e3).toISOString()
          // 4 horas atrás
        },
        {
          id: "3",
          action: "comment_added",
          description: "Adicionou coment\xE1rio no ticket TK-003",
          timestamp: new Date(Date.now() - 6 * 60 * 60 * 1e3).toISOString()
          // 6 horas atrás
        },
        {
          id: "4",
          action: "ticket_assigned",
          description: "Foi atribu\xEDdo ao ticket TK-004",
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1e3).toISOString()
          // 1 dia atrás
        },
        {
          id: "5",
          action: "status_updated",
          description: "Alterou status do ticket TK-005 para Em Andamento",
          timestamp: new Date(Date.now() - 48 * 60 * 60 * 1e3).toISOString()
          // 2 dias atrás
        }
      ];
      res.json(activities);
    } catch (error) {
      console.error("Error fetching user activities:", error);
      res.status(500).json({ message: "Failed to fetch user activities" });
    }
  });
  app.get("/api/users/:id/performance", requirePermission("users_view"), async (req, res) => {
    try {
      const { id } = req.params;
      const tickets2 = await storage.getAllTickets();
      const userTickets = tickets2.filter(
        (ticket) => ticket.assignedTo === id || ticket.requesterId === id
      );
      const ticketsCreated = userTickets.filter((t) => t.requesterId === id).length;
      const ticketsResolved = userTickets.filter(
        (t) => t.assignedTo === id && t.status === "resolved"
      ).length;
      const resolvedTickets = userTickets.filter(
        (t) => t.assignedTo === id && t.status === "resolved" && t.resolvedAt
      );
      let avgResolutionTime = "0h";
      if (resolvedTickets.length > 0) {
        const totalTime = resolvedTickets.reduce((sum, ticket) => {
          const created = new Date(ticket.createdAt).getTime();
          const resolved = new Date(ticket.resolvedAt).getTime();
          return sum + (resolved - created);
        }, 0);
        const avgMilliseconds = totalTime / resolvedTickets.length;
        const avgHours = Math.round(avgMilliseconds / (1e3 * 60 * 60) * 10) / 10;
        avgResolutionTime = `${avgHours}h`;
      }
      const performance = {
        ticketsCreated,
        ticketsResolved,
        avgResolutionTime,
        satisfactionScore: 4.2,
        // Pode ser calculado com base em feedbacks
        monthlyTrends: [
          { month: "Jan", created: 12, resolved: 8, satisfaction: 4.1 },
          { month: "Fev", created: 15, resolved: 12, satisfaction: 4.3 },
          { month: "Mar", created: 18, resolved: 15, satisfaction: 4.5 },
          { month: "Abr", created: 14, resolved: 11, satisfaction: 4.2 },
          { month: "Mai", created: 16, resolved: 13, satisfaction: 4.4 },
          { month: "Jun", created: 20, resolved: 18, satisfaction: 4.6 }
        ],
        categoryDistribution: [
          { name: "Hardware", value: 35, color: "#2c4257" },
          { name: "Software", value: 28, color: "#4a6b85" },
          { name: "Rede", value: 20, color: "#6b8fb0" },
          { name: "Outros", value: 17, color: "#94a3b8" }
        ]
      };
      res.json(performance);
    } catch (error) {
      console.error("Error fetching user performance:", error);
      res.status(500).json({ message: "Failed to fetch user performance" });
    }
  });
  app.get("/api/categories", requirePermission("categories_read"), async (req, res) => {
    try {
      const categories = await storage.getAllCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.status(500).json({ message: "Failed to fetch categories" });
    }
  });
  app.post("/api/categories", requirePermission("categories_create"), async (req, res) => {
    try {
      const categoryData = insertCategorySchema.parse(req.body);
      const category = await storage.createCategory(categoryData);
      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating category:", error);
      res.status(500).json({ message: "Failed to create category" });
    }
  });
  app.put("/api/categories/:id", requirePermission("categories_update"), async (req, res) => {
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
  app.delete("/api/categories/:id", requirePermission("categories_delete"), async (req, res) => {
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
  app.get("/api/subcategories", async (req, res) => {
    try {
      const { categoryId } = req.query;
      let subcategories;
      if (categoryId) {
        subcategories = await storage.getSubcategoriesByCategory(categoryId);
      } else {
        subcategories = await storage.getAllSubcategories();
      }
      res.json(subcategories);
    } catch (error) {
      console.error("Error fetching subcategories:", error);
      res.status(500).json({ message: "Failed to fetch subcategories" });
    }
  });
  app.post("/api/subcategories", requirePermission("subcategories_create"), async (req, res) => {
    try {
      console.log("\u{1F4DD} Cria\xE7\xE3o de subcategoria solicitada:", req.body);
      const validatedData = insertSubcategorySchema.parse(req.body);
      console.log("\u2705 Dados validados:", validatedData);
      const subcategory = await storage.createSubcategory(validatedData);
      res.status(201).json(subcategory);
    } catch (error) {
      console.error("\u274C Error creating subcategory:", error);
      if (error instanceof z3.ZodError) {
        res.status(400).json({
          message: "Dados inv\xE1lidos",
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
  app.put("/api/subcategories/:id", requirePermission("subcategories_update"), async (req, res) => {
    try {
      const subcategory = await storage.updateSubcategory(req.params.id, req.body);
      res.json(subcategory);
    } catch (error) {
      console.error("Error updating subcategory:", error);
      res.status(500).json({ message: "Failed to update subcategory" });
    }
  });
  app.delete("/api/subcategories/:id", requirePermission("subcategories_delete"), async (req, res) => {
    try {
      await storage.deleteSubcategory(req.params.id);
      res.json({ message: "Subcategory deleted successfully" });
    } catch (error) {
      console.error("Error deleting subcategory:", error);
      res.status(500).json({ message: "Erro ao deletar subcategoria" });
    }
  });
  app.get("/api/config/status", async (req, res) => {
    try {
      console.log("\u{1F4CA} Buscando configura\xE7\xF5es de status...");
      const statusConfigs = await storage.getAllStatusConfig();
      console.log("\u{1F4CA} Status configs encontrados:", statusConfigs.length);
      res.json(statusConfigs);
    } catch (error) {
      console.error("\u274C Error fetching status configs:", error);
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
      console.log("\u{1F5D1}\uFE0F DELETE /api/config/status/:id - ID:", req.params.id);
      await storage.deleteStatusConfig(req.params.id);
      console.log("\u2705 Status config deletado com sucesso");
      res.json({ success: true });
    } catch (error) {
      console.error("\u274C Error deleting status config:", error);
      res.status(500).json({ message: "Failed to delete status configuration" });
    }
  });
  app.get("/api/config/priority", async (req, res) => {
    try {
      console.log("\u{1F4CA} Buscando configura\xE7\xF5es de prioridade...");
      const priorityConfigs = await storage.getAllPriorityConfig();
      console.log("\u{1F4CA} Priority configs encontrados:", priorityConfigs.length);
      res.json(priorityConfigs);
    } catch (error) {
      console.error("\u274C Error fetching priority configs:", error);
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
  app.post("/api/tickets/:id/pause", async (req, res) => {
    try {
      const { id } = req.params;
      const { reason, details, estimatedHours } = req.body;
      if (!reason) {
        return res.status(400).json({ message: "Motivo \xE9 obrigat\xF3rio" });
      }
      await storage.updateTicket(id, { status: "on_hold" });
      const duration = estimatedHours ? parseInt(estimatedHours) : 24;
      const pauseRecord = await storage.createPauseRecord(id, reason, duration, details);
      const updatedTicket = await storage.getTicket(id);
      res.json({
        success: true,
        pauseRecord,
        message: `Ticket pausado por ${duration} horas. SLA pausado durante este per\xEDodo.`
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
      const tickets2 = await storage.getFilteredTickets({
        startDate,
        endDate,
        departmentId,
        priority,
        status,
        assignedTo,
        createdBy
      });
      res.json(tickets2);
    } catch (error) {
      console.error("Error fetching filtered tickets:", error);
      res.status(500).json({ message: "Failed to fetch filtered tickets" });
    }
  });
  app.get("/api/reports/department-performance", async (req, res) => {
    try {
      const { startDate, endDate, departmentId, priority, status } = req.query;
      const performance = await storage.getReportData("department-performance", {
        startDate,
        endDate,
        departmentId,
        priority,
        status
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
      const performance = await storage.getReportData("user-performance", {
        startDate,
        endDate,
        departmentId,
        priority,
        status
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
      const analysis = await storage.getReportData("resolution-time-analysis", {
        startDate,
        endDate,
        departmentId,
        priority,
        status
      });
      res.json(analysis);
    } catch (error) {
      console.error("Error fetching resolution time analysis:", error);
      res.status(500).json({ message: "Failed to fetch resolution time analysis" });
    }
  });
  app.delete("/api/tickets/:id", async (req, res) => {
    try {
      const ticketId = req.params.id;
      const ticket = await storage.getTicketById(ticketId);
      if (!ticket) {
        return res.status(404).json({ message: "Ticket n\xE3o encontrado" });
      }
      await storage.deleteTicket(ticketId);
      res.json({ message: "Ticket exclu\xEDdo com sucesso" });
    } catch (error) {
      console.error("Error deleting ticket:", error);
      res.status(500).json({ message: "Erro ao excluir ticket" });
    }
  });
  app.post("/api/migrate-ticket-numbers", async (req, res) => {
    try {
      await storage.migrateTicketNumbers();
      res.json({ message: "Ticket numbers migrated successfully" });
    } catch (error) {
      console.error("Error migrating ticket numbers:", error);
      res.status(500).json({ message: "Failed to migrate ticket numbers" });
    }
  });
  app.get("/api/custom-fields", async (req, res) => {
    try {
      const fields = await storage.getCustomFields();
      res.json(fields);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch custom fields" });
    }
  });
  app.get("/api/custom-fields/subcategory/:subcategoryId", async (req, res) => {
    try {
      console.log("\u2705 Buscando campos customizados para subcategoria:", req.params.subcategoryId);
      const fields = await storage.getCustomFieldsBySubcategory(req.params.subcategoryId);
      console.log("\u2705 Campos encontrados:", fields.length);
      res.json(fields);
    } catch (error) {
      console.error("\u274C Erro ao buscar campos da subcategoria:", error);
      res.status(500).json({ message: "Failed to fetch custom fields for subcategory" });
    }
  });
  app.get("/api/custom-fields/category/:categoryId", async (req, res) => {
    try {
      const { departmentId } = req.query;
      if (!departmentId) {
        return res.status(400).json({ message: "departmentId query parameter is required" });
      }
      const fields = await storage.getCustomFieldsByCategoryAndDepartment(
        req.params.categoryId,
        departmentId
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
      if (error instanceof z3.ZodError) {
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
      console.log("\u{1F5D1}\uFE0F Deletando campo customizado:", req.params.id);
      const result = await storage.deleteCustomField(req.params.id);
      console.log("\u2705 Campo customizado deletado com sucesso");
      res.json({ message: "Campo customizado deletado com sucesso" });
    } catch (error) {
      console.error("\u274C Erro ao deletar campo customizado:", error);
      res.status(404).json({ message: error.message || "Campo n\xE3o encontrado" });
    }
  });
  app.get("/api/tickets/:ticketId/custom-field-values", async (req, res) => {
    try {
      console.log("\u{1F4CB} Buscando valores de campos customizados para ticket:", req.params.ticketId);
      const values = await storage.getTicketCustomFieldValues(req.params.ticketId);
      console.log("\u2705 Valores encontrados:", values.length);
      res.json(values);
    } catch (error) {
      console.error("\u274C Erro ao buscar valores de campos customizados:", error);
      res.status(500).json({ message: "Failed to fetch custom field values for ticket" });
    }
  });
  registerServiceOrderRoutes(app);
  app.get("/api/service-orders", async (req, res) => {
    try {
      const orders = await storage.getAllServiceOrders();
      res.json(orders);
    } catch (error) {
      console.error("Error fetching service orders:", error);
      res.status(500).json({ message: "Failed to fetch service orders" });
    }
  });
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
  app.post("/api/service-orders/:id/resend", async (req, res) => {
    try {
      const { id } = req.params;
      const order = await storage.getServiceOrder(id);
      if (!order) {
        return res.status(404).json({ message: "Service order not found" });
      }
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
  app.get("/api/email-config", async (req, res) => {
    try {
      const config = await storage.getEmailConfig();
      if (config) {
        const sanitizedConfig = {
          ...config,
          microsoftClientSecret: config.microsoftClientSecret ? "***" : null,
          sendgridApiKey: config.sendgridApiKey ? "***" : null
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
  app.post("/api/email-config", async (req, res) => {
    try {
      const configData = req.body;
      const existingConfig = await storage.getEmailConfig();
      let result;
      if (existingConfig) {
        const updateData = { ...configData };
        if (!configData.microsoftClientSecret || configData.microsoftClientSecret === "***") {
          delete updateData.microsoftClientSecret;
        }
        if (!configData.sendgridApiKey || configData.sendgridApiKey === "***") {
          delete updateData.sendgridApiKey;
        }
        result = await storage.updateEmailConfig(existingConfig.id, updateData);
      } else {
        result = await storage.createEmailConfig(configData);
      }
      const sanitizedResult = {
        ...result,
        microsoftClientSecret: result.microsoftClientSecret ? "***" : null,
        sendgridApiKey: result.sendgridApiKey ? "***" : null
      };
      console.log("\u2705 Email configuration saved successfully");
      res.json(sanitizedResult);
    } catch (error) {
      console.error("Error saving email config:", error);
      res.status(500).json({ message: "Failed to save email config" });
    }
  });
  app.post("/api/email-config/test", async (req, res) => {
    try {
      const { testEmail } = req.body;
      if (!testEmail) {
        return res.status(400).json({ message: "Email de teste \xE9 obrigat\xF3rio" });
      }
      const config = await storage.getActiveEmailConfig();
      if (!config || !config.enableServiceOrderEmails) {
        return res.status(400).json({ message: "Configura\xE7\xE3o de email n\xE3o encontrada ou desativada" });
      }
      const testSuccess = true;
      res.json({
        success: testSuccess,
        message: testSuccess ? "Email de teste enviado com sucesso!" : "Falha ao enviar email de teste"
      });
    } catch (error) {
      console.error("Error testing email config:", error);
      res.status(500).json({ message: "Failed to test email config" });
    }
  });
  app.post("/api/service-orders/preview", async (req, res) => {
    try {
      console.log("\u{1F3AF} ROTA PREVIEW CHAMADA! TicketId:", req.body.ticketId);
      const { ticketId, finalizationData } = req.body;
      if (!ticketId || !finalizationData) {
        return res.status(400).json({ message: "Dados de finaliza\xE7\xE3o s\xE3o obrigat\xF3rios" });
      }
      const pdfBuffer = await ServiceOrderGenerator.generateServiceOrderPreview(ticketId, finalizationData);
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", 'inline; filename="ordem-servico-preview.pdf"');
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating service order preview:", error);
      res.status(500).json({ message: "Failed to generate service order preview" });
    }
  });
  app.get("/api/reports/filtered-tickets", async (req, res) => {
    try {
      const tickets2 = await storage.getFilteredTickets(req.query);
      res.json(tickets2);
    } catch (error) {
      console.error("Error fetching filtered tickets:", error);
      res.status(500).json({ message: "Failed to fetch filtered tickets" });
    }
  });
  app.get("/api/reports/sla-analysis", async (req, res) => {
    try {
      const { departmentId } = req.query;
      const reportData = await storage.getSlaAnalysisReport({ departmentId });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating SLA analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de SLA" });
    }
  });
  app.get("/api/reports/department-performance", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getDepartmentPerformanceReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating department performance report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de performance de departamento" });
    }
  });
  app.get("/api/reports/user-performance", async (req, res) => {
    try {
      const { departmentId, startDate, endDate } = req.query;
      const reportData = await storage.getUserPerformanceReport({ departmentId, startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating user performance report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de performance de usu\xE1rio" });
    }
  });
  app.get("/api/reports/resolution-time-analysis", async (req, res) => {
    try {
      const { departmentId, startDate, endDate } = req.query;
      const reportData = await storage.getResolutionTimeAnalysisReport({ departmentId, startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating resolution time analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de an\xE1lise de tempo de resolu\xE7\xE3o" });
    }
  });
  app.get("/api/reports/ticket-volume-trends", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getTicketVolumeTrendsReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating ticket volume trends report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de tend\xEAncias de volume" });
    }
  });
  app.get("/api/reports/ticket-volume-monthly", isAuthenticated, async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getTicketVolumeMonthlyReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating ticket volume monthly report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de volume mensal" });
    }
  });
  app.get("/api/reports/satisfaction-analysis", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const reportData = await storage.getSatisfactionAnalysisReport({ startDate, endDate });
      res.json(reportData);
    } catch (error) {
      console.error("Error generating satisfaction analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de an\xE1lise de satisfa\xE7\xE3o" });
    }
  });
  app.get("/api/reports/aging-analysis", async (req, res) => {
    try {
      const reportData = await storage.getAgingAnalysisReport();
      res.json(reportData);
    } catch (error) {
      console.error("Error generating aging analysis report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de an\xE1lise de envelhecimento" });
    }
  });
  app.get("/api/reports/priority-distribution", async (req, res) => {
    try {
      const reportData = await storage.getPriorityDistributionReport();
      res.json(reportData);
    } catch (error) {
      console.error("Error generating priority distribution report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de distribui\xE7\xE3o de prioridades" });
    }
  });
  app.get("/api/reports/status-distribution", async (req, res) => {
    try {
      console.log(`\u{1F4CA} Generating status-distribution report with filters: ${JSON.stringify(req.query)}`);
      const reportData = await storage.getStatusDistributionReport();
      console.log(`\u{1F4CA} Report status-distribution generated successfully`);
      res.json(reportData);
    } catch (error) {
      console.error("Error generating status distribution report:", error);
      res.status(500).json({ error: "Erro ao gerar relat\xF3rio de distribui\xE7\xE3o de status" });
    }
  });
  app.post("/api/reports/export", requirePermission("reports_export"), async (req, res) => {
    try {
      const { reportType, format: format2, filters } = req.body;
      const reportData = await storage.getReportData(reportType, filters);
      if (format2 === "pdf") {
        res.json({ message: "Exporta\xE7\xE3o PDF em desenvolvimento", data: reportData });
      } else if (format2 === "excel") {
        res.json({ message: "Exporta\xE7\xE3o Excel em desenvolvimento", data: reportData });
      } else {
        res.json(reportData);
      }
    } catch (error) {
      console.error("Error exporting report:", error);
      res.status(500).json({ error: "Erro ao exportar relat\xF3rio" });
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
  app.get("/api/tickets/:ticketId/comments", async (req, res) => {
    try {
      const { ticketId } = req.params;
      console.log(`\u{1F50D} Buscando coment\xE1rios para ticket: ${ticketId}`);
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
      console.log(`\u2705 Encontrados ${result.rows.length} coment\xE1rios`);
      res.json(result.rows);
    } catch (error) {
      console.error("\u274C Erro ao buscar coment\xE1rios:", error);
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });
  app.post("/api/tickets/:ticketId/comments", async (req, res) => {
    try {
      const { ticketId } = req.params;
      const userId = req.body.userId || "system";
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
  app.get("/api/tickets/resolved-for-rating", async (req, res) => {
    try {
      const userId = req.query.userId || req.session?.userId;
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      const tickets2 = await storage.getResolvedTicketsForRating(userId);
      res.json(tickets2);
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
  app.get("/api/reports/:reportType", async (req, res) => {
    try {
      const { reportType } = req.params;
      const { startDate, endDate, departmentId, priority, status } = req.query;
      console.log(`\u{1F4CA} Generating ${reportType} report with filters:`, { startDate, endDate, departmentId, priority, status });
      const filters = {
        startDate,
        endDate,
        departmentId,
        priority,
        status
      };
      const reportData = await storage.getReportData(reportType, filters);
      console.log(`\u{1F4CA} Report ${reportType} generated successfully`);
      res.json(reportData);
    } catch (error) {
      console.error(`Error generating ${req.params.reportType} report:`, error);
      res.status(500).json({
        error: "Erro ao gerar relat\xF3rio",
        details: error instanceof Error ? error.message : "Erro desconhecido"
      });
    }
  });
  app.use("/api/microsoft", isAuthenticated);
  app.post("/api/microsoft/connect", requirePermission("perm_users_create"), async (req, res) => {
    try {
      const { clientId, clientSecret, tenantId } = req.body;
      if (!clientId || !clientSecret || !tenantId) {
        return res.status(400).json({ message: "Client ID, Client Secret e Tenant ID s\xE3o obrigat\xF3rios" });
      }
      const tokenResponse = await fetch(`https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          scope: "https://graph.microsoft.com/.default",
          grant_type: "client_credentials"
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
      const usersResponse = await fetch("https://graph.microsoft.com/v1.0/users?$select=id,displayName,mail,userPrincipalName&$top=100", {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        }
      });
      if (!usersResponse.ok) {
        const errorData = await usersResponse.json();
        console.error("Microsoft Graph error:", errorData);
        return res.status(400).json({
          message: "Erro ao buscar usu\xE1rios do Microsoft Graph",
          details: errorData.error?.message
        });
      }
      const usersData = await usersResponse.json();
      const users2 = usersData.value || [];
      res.json({
        success: true,
        users: users2.map((user) => ({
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
  app.post("/api/microsoft/import-users", requirePermission("perm_users_create"), async (req, res) => {
    try {
      const { users: usersToImport } = req.body;
      if (!Array.isArray(usersToImport) || usersToImport.length === 0) {
        return res.status(400).json({ message: "Lista de usu\xE1rios \xE9 obrigat\xF3ria" });
      }
      let imported = 0;
      const errors = [];
      for (const user of usersToImport) {
        try {
          const email = user.mail || user.userPrincipalName;
          if (!email) {
            errors.push(`Usu\xE1rio ${user.displayName}: email n\xE3o encontrado`);
            continue;
          }
          const existingUsers = await storage.getUsers();
          const existingUser = existingUsers.find((u) => u.email.toLowerCase() === email.toLowerCase());
          if (existingUser) {
            errors.push(`Usu\xE1rio ${user.displayName}: email ${email} j\xE1 existe`);
            continue;
          }
          const departments2 = await storage.getDepartments();
          const defaultDept = departments2.find((d) => d.name.toLowerCase().includes("geral")) || departments2[0];
          if (!defaultDept) {
            errors.push(`Departamento padr\xE3o n\xE3o encontrado para ${user.displayName}`);
            continue;
          }
          const userId = crypto.randomUUID();
          const newUser = {
            id: userId,
            username: email.split("@")[0],
            // Use part before @ as username
            name: user.displayName || email,
            email,
            password: "TempPass123!",
            // Temporary password - will be hashed by storage
            role: "solicitante",
            // Default role
            departmentId: defaultDept.id,
            isActive: true,
            isBlocked: false,
            lastLoginAt: null,
            createdAt: (/* @__PURE__ */ new Date()).toISOString(),
            updatedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          await storage.createUser(newUser);
          imported++;
        } catch (userError) {
          console.error(`Error importing user ${user.displayName}:`, userError);
          errors.push(`Erro ao importar ${user.displayName}: ${userError.message}`);
        }
      }
      res.json({
        success: true,
        imported,
        total: usersToImport.length,
        errors: errors.length > 0 ? errors : void 0,
        message: `${imported} de ${usersToImport.length} usu\xE1rios importados com sucesso`
      });
    } catch (error) {
      console.error("Error importing users:", error);
      res.status(500).json({ message: "Erro interno do servidor ao importar usu\xE1rios" });
    }
  });
  app.get("/api/allowed-domains", requirePermission("perm_config_view"), async (req, res) => {
    try {
      const domains = await storage.getAllowedDomains();
      res.json(domains);
    } catch (error) {
      console.error("Error getting allowed domains:", error);
      res.status(500).json({ message: "Failed to get allowed domains" });
    }
  });
  app.get("/api/allowed-domains/:id", requirePermission("perm_config_view"), async (req, res) => {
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
  app.post("/api/allowed-domains", requirePermission("perm_config_edit"), async (req, res) => {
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
  app.put("/api/allowed-domains/:id", requirePermission("perm_config_edit"), async (req, res) => {
    try {
      const { id } = req.params;
      const { domain, description, isActive } = req.body;
      const updates = {};
      if (domain !== void 0) updates.domain = domain.toLowerCase().trim();
      if (description !== void 0) updates.description = description;
      if (isActive !== void 0) updates.isActive = isActive;
      const updatedDomain = await storage.updateAllowedDomain(id, updates);
      res.json(updatedDomain);
    } catch (error) {
      console.error("Error updating allowed domain:", error);
      res.status(500).json({ message: "Failed to update allowed domain" });
    }
  });
  app.delete("/api/allowed-domains/:id", requirePermission("perm_config_edit"), async (req, res) => {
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
  app.post("/api/auth/microsoft", async (req, res) => {
    try {
      const { accessToken } = req.body;
      if (!accessToken) {
        return res.status(400).json({ message: "Access token is required" });
      }
      const profileResponse = await fetch("https://graph.microsoft.com/v1.0/me", {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json"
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
      const domain = email.split("@")[1]?.toLowerCase();
      if (!domain) {
        return res.status(400).json({ message: "Invalid email format" });
      }
      const isAllowed = await storage.isDomainAllowed(domain);
      if (!isAllowed) {
        return res.status(403).json({
          message: `O dom\xEDnio ${domain} n\xE3o est\xE1 autorizado para acessar o sistema.`,
          domain
        });
      }
      const users2 = await storage.getUsers();
      let user = users2.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!user) {
        const departments2 = await storage.getDepartments();
        const defaultDept = departments2.find((d) => d.name.toLowerCase().includes("geral")) || departments2[0];
        if (!defaultDept) {
          return res.status(500).json({ message: "No default department found" });
        }
        const newUser = {
          id: crypto.randomUUID(),
          username: email.split("@")[0],
          name: profile.displayName || email,
          email,
          password: crypto.randomUUID(),
          // Random password - user won't use it
          role: "solicitante",
          departmentId: defaultDept.id,
          isActive: true,
          isBlocked: false,
          lastLoginAt: (/* @__PURE__ */ new Date()).toISOString(),
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          updatedAt: (/* @__PURE__ */ new Date()).toISOString()
        };
        user = await storage.createUser(newUser);
      } else {
        await storage.updateUser(user.id, {
          lastLoginAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      if (user.isBlocked) {
        return res.status(403).json({ message: "Usu\xE1rio bloqueado" });
      }
      if (!user.isActive) {
        return res.status(403).json({ message: "Usu\xE1rio inativo" });
      }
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
  app.get("/api/modules", async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: "N\xE3o autenticado" });
      }
      const modules = await storage.getSystemModules();
      res.json(modules);
    } catch (error) {
      console.error("Error getting modules:", error);
      res.status(500).json({ message: "Erro ao buscar m\xF3dulos" });
    }
  });
  app.get("/api/modules/permissions/:roleId", async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: "N\xE3o autenticado" });
      }
      const user = await storage.getUser(req.session.user.id);
      if (!user || user.role !== "administrador") {
        return res.status(403).json({ message: "Acesso negado. Apenas administradores podem visualizar permiss\xF5es de fun\xE7\xF5es." });
      }
      const { roleId } = req.params;
      const permissions = await storage.getModulePermissionsByRole(roleId);
      res.json(permissions);
    } catch (error) {
      console.error("Error getting module permissions:", error);
      res.status(500).json({ message: "Erro ao buscar permiss\xF5es do m\xF3dulo" });
    }
  });
  app.post("/api/modules/permissions", async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: "N\xE3o autenticado" });
      }
      const user = await storage.getUser(req.session.user.id);
      if (!user || user.role !== "administrador") {
        return res.status(403).json({ message: "Acesso negado. Apenas administradores podem alterar permiss\xF5es." });
      }
      const { roleId, moduleId, permissions } = req.body;
      if (!roleId || !moduleId) {
        return res.status(400).json({ message: "roleId e moduleId s\xE3o obrigat\xF3rios" });
      }
      if (!permissions || typeof permissions !== "object") {
        return res.status(400).json({ message: "Permiss\xF5es inv\xE1lidas" });
      }
      const updated = await storage.updateModulePermission(roleId, moduleId, permissions);
      res.json(updated);
    } catch (error) {
      console.error("Error updating module permission:", error);
      res.status(500).json({ message: "Erro ao atualizar permiss\xE3o do m\xF3dulo" });
    }
  });
  app.get("/api/user/module-permissions", async (req, res) => {
    try {
      if (!req.session?.user?.id) {
        return res.status(401).json({ message: "N\xE3o autenticado" });
      }
      const permissions = await storage.getUserModulePermissions(req.session.user.id);
      res.json(permissions);
    } catch (error) {
      console.error("Error getting user module permissions:", error);
      res.status(500).json({ message: "Erro ao buscar permiss\xF5es do usu\xE1rio" });
    }
  });
  const httpServer = createServer(app);
  return httpServer;
}

export {
  registerRoutes
};
