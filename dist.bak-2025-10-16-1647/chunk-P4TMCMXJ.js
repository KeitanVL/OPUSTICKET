import {
  allowedDomains,
  attachments,
  automationRules,
  categories,
  comments,
  customFieldValues,
  customFields,
  db,
  departments,
  emailConfig,
  moduleRolePermissions,
  priorityConfig,
  rolePermissions,
  serviceOrders,
  slaConfig,
  slaRules,
  statusConfig,
  subcategories,
  systemModules,
  systemPermissions,
  systemRoles,
  ticketRatings,
  tickets,
  users
} from "./chunk-X7JCMDSQ.js";

// server/storage.ts
import { eq, and, desc, or, sql, count, asc, like, inArray, gte, lt, isNotNull, isNull } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
var DatabaseStorage = class {
  // User Management
  async getUser(id) {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || void 0;
  }
  async getUserByEmail(email) {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || void 0;
  }
  async getUserPermissions(userId) {
    try {
      console.log(`\u{1F50D} Getting permissions for user ${userId}`);
      const user = await this.getUser(userId);
      if (!user) {
        console.log(`\u274C User ${userId} not found`);
        return [];
      }
      console.log(`\u{1F464} User ${userId} has role: ${user.role}`);
      const { pool } = await import("./db-KPJWS4TT.js");
      const result = await pool.query(`
        SELECT sp.code 
        FROM role_permissions rp
        JOIN system_permissions sp ON rp.permission_id = sp.id
        WHERE rp.role_id = $1
      `, [user.role]);
      const permissions = result.rows.map((row) => row.code);
      console.log(`\u{1F511} User ${userId} permissions:`, permissions);
      return permissions;
    } catch (error) {
      console.error(`\u274C Error getting permissions for user ${userId}:`, error);
      return [];
    }
  }
  async createUser(user) {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }
  async updateUser(id, updates) {
    const cleanUpdates = { ...updates };
    if (cleanUpdates.departmentId === "") {
      cleanUpdates.departmentId = null;
    }
    const [updatedUser] = await db.update(users).set({ ...cleanUpdates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(users.id, id)).returning();
    if (!updatedUser) {
      throw new Error(`User with id ${id} not found`);
    }
    return updatedUser;
  }
  async getAllUsers() {
    return await db.select().from(users);
  }
  // Alias method for compatibility
  async getUserById(id) {
    return await this.getUser(id);
  }
  async getDepartmentById(id) {
    const [department] = await db.select().from(departments).where(eq(departments.id, id));
    return department || null;
  }
  // Ticket Management  
  async getAllTickets() {
    try {
      const result = await db.execute(sql`
        SELECT 
          id, ticket_number, subject, description, status, priority,
          category_id, subcategory_id, created_by, assigned_to,
          created_at, updated_at, resolved_at, requester_name,
          requester_email, requester_phone, requester_department_id,
          responsible_department_id, approval_status, approval_required_by,
          approval_requested_at, approved_by, approved_at, approval_comments,
          paused_at, pause_reason
        FROM tickets 
        ORDER BY created_at DESC
      `);
      const ticketList = result.rows;
      console.log(`\u{1F3AB} Total de tickets encontrados: ${ticketList.length}`);
      return ticketList;
    } catch (error) {
      console.error("Error in getAllTickets:", error);
      return [];
    }
  }
  async getAllTicketsWithSLA() {
    const result = await db.execute(sql`
      SELECT 
        t.id, t.ticket_number, t.subject, t.description, t.status, t.priority,
        t.category_id, t.subcategory_id, t.created_by, t.assigned_to,
        t.created_at, t.updated_at, t.resolved_at, t.requester_name,
        t.requester_email, t.requester_phone, t.requester_department_id,
        t.responsible_department_id, t.approval_status, t.approval_required_by,
        t.approval_requested_at, t.approved_by, t.approved_at, t.approval_comments,
        t.paused_at, t.pause_reason,
        -- User data (creator)
        u_creator.name as created_by_name,
        u_creator.email as created_by_email,
        -- User data (assignee) 
        u_assigned.name as assigned_to_name,
        u_assigned.email as assigned_to_email,
        -- Department data (requester)
        d_req.name as requester_department_name,
        -- Department data (responsible)
        d_resp.name as responsible_department_name,
        -- Category and subcategory names
        c.name as category_name,
        sc.name as subcategory_name
      FROM tickets t
      LEFT JOIN users u_creator ON t.created_by = u_creator.id
      LEFT JOIN users u_assigned ON t.assigned_to = u_assigned.id  
      LEFT JOIN departments d_req ON t.requester_department_id = d_req.id
      LEFT JOIN departments d_resp ON t.responsible_department_id = d_resp.id
      LEFT JOIN categories c ON t.category_id = c.id
      LEFT JOIN subcategories sc ON t.subcategory_id = sc.id
      ORDER BY t.created_at DESC
    `);
    const ticketList = result.rows;
    const slaRulesList = await this.getSLARules();
    const categoriesList = await this.getAllCategories();
    console.log(`\u{1F4CA} Categories loaded: ${categoriesList?.length || 0}`);
    if (categoriesList?.length > 0) {
      console.log(`\u{1F4DD} Sample categories:`, categoriesList.slice(0, 2).map((c) => ({ id: c.id, name: c.name })));
    }
    const ticketsWithSLA = await Promise.all(ticketList.map(async (ticket) => {
      try {
        let applicableSLA = null;
        let slaHours = 4;
        let slaSourceName = "padr\xE3o";
        if (slaRulesList?.length > 0) {
          if (ticket.subcategoryId) {
            applicableSLA = slaRulesList.find(
              (rule) => rule.subcategoryId === ticket.subcategoryId && rule.isActive
            );
            console.log(`\u{1F50D} SLA rule search by subcategory "${ticket.subcategoryId}":`, applicableSLA ? "FOUND" : "NOT FOUND");
          }
          if (!applicableSLA && ticket.priority) {
            applicableSLA = slaRulesList.find(
              (rule) => rule.priority === ticket.priority && rule.isActive
            );
            console.log(`\u{1F50D} SLA rule search by priority "${ticket.priority}":`, applicableSLA ? "FOUND" : "NOT FOUND");
          }
          if (!applicableSLA && ticket.responsibleDepartmentId) {
            applicableSLA = slaRulesList.find(
              (rule) => rule.departmentId === ticket.responsibleDepartmentId && rule.isActive
            );
            console.log(`\u{1F50D} SLA rule search by department "${ticket.responsibleDepartmentId}":`, applicableSLA ? "FOUND" : "NOT FOUND");
          }
          if (!applicableSLA) {
            applicableSLA = slaRulesList.find(
              (rule) => rule.isDefault && rule.isActive
            );
            console.log(`\u{1F50D} SLA rule search for default rule:`, applicableSLA ? "FOUND" : "NOT FOUND");
          }
          if (applicableSLA) {
            console.log(`\u2705 Found SLA rule: ${JSON.stringify(applicableSLA)}`);
          }
        }
        if (applicableSLA && applicableSLA.resolutionTime) {
          slaHours = applicableSLA.resolutionTime;
          slaSourceName = applicableSLA.name || "configurado";
          console.log(`\u2705 Using SLA rule: ${slaSourceName}, ${slaHours}h for ticket ${ticket.ticketNumber}`);
        } else {
          console.log(`\u26A0\uFE0F No SLA rule found for ticket ${ticket.ticketNumber}, using default 4h`);
        }
        const createdAt = new Date(ticket.created_at || ticket.createdAt);
        const now = /* @__PURE__ */ new Date();
        if (!slaHours || isNaN(slaHours)) {
          slaHours = 4;
        }
        let progressPercent = 0;
        let effectiveHours2 = 0;
        let remainingHours = slaHours;
        let slaStatus = "met";
        try {
          if (ticket.status === "resolved" && ticket.resolved_at) {
            const resolvedAt = new Date(ticket.resolved_at);
            const resolutionMinutes = (resolvedAt.getTime() - createdAt.getTime()) / (1e3 * 60);
            const pausedMinutes = Number(ticket.total_paused_minutes || 0);
            effectiveHours2 = Math.max(0, (resolutionMinutes - pausedMinutes) / 60);
            progressPercent = Math.min(100, effectiveHours2 / slaHours * 100);
            remainingHours = Math.max(0, slaHours - effectiveHours2);
            slaStatus = effectiveHours2 <= slaHours ? "met" : "violated";
          } else if (ticket.status === "on_hold") {
            const totalElapsedMinutes = (now.getTime() - createdAt.getTime()) / (1e3 * 60);
            const pausedMinutes = Number(ticket.total_paused_minutes || 0);
            let currentPauseMinutes = 0;
            if (ticket.paused_at) {
              const pausedAt = new Date(ticket.paused_at);
              currentPauseMinutes = Math.floor((now.getTime() - pausedAt.getTime()) / (1e3 * 60));
            }
            effectiveHours2 = Math.max(0, (totalElapsedMinutes - pausedMinutes - currentPauseMinutes) / 60);
            progressPercent = Math.min(100, effectiveHours2 / slaHours * 100);
            remainingHours = Math.max(0, slaHours - effectiveHours2);
          } else {
            const totalElapsedMinutes = (now.getTime() - createdAt.getTime()) / (1e3 * 60);
            const pausedMinutes = Number(ticket.total_paused_minutes || 0);
            effectiveHours2 = Math.max(0, (totalElapsedMinutes - pausedMinutes) / 60);
            progressPercent = Math.min(100, effectiveHours2 / slaHours * 100);
            remainingHours = Math.max(0, slaHours - effectiveHours2);
          }
          if (ticket.status === "resolved" || ticket.status === "closed") {
          } else if (progressPercent >= 100) {
            slaStatus = "violated";
          } else if (progressPercent >= 80) {
            slaStatus = "at_risk";
          } else {
            slaStatus = "met";
          }
        } catch (error) {
          console.error(`Erro no c\xE1lculo SLA para ticket ${ticket.id}:`, error);
          progressPercent = 0;
          effectiveHours2 = 0;
          remainingHours = slaHours;
          slaStatus = "met";
        }
        let deadline = new Date(createdAt.getTime() + slaHours * 60 * 60 * 1e3);
        if (ticket.status === "on_hold" && ticket.total_paused_minutes) {
          deadline = new Date(deadline.getTime() + Number(ticket.total_paused_minutes) * 60 * 1e3);
        }
        const ticketRef = ticket.ticket_number || ticket.id || "Unknown";
        console.log(`\u{1F4CA} TICKET ${ticketRef}:`, {
          createdAt: createdAt.toISOString(),
          now: now.toISOString(),
          elapsedHours: ((now.getTime() - createdAt.getTime()) / (1e3 * 60 * 60)).toFixed(2),
          slaHours,
          effectiveHours: effectiveHours2.toFixed(2),
          progressPercent: Math.round(progressPercent),
          status: ticket.status,
          slaStatus
        });
        return {
          ...ticket,
          // Map snake_case database fields to camelCase
          ticketNumber: ticket.ticket_number,
          requesterName: ticket.requester_name,
          requesterEmail: ticket.requester_email,
          createdAt: ticket.created_at,
          updatedAt: ticket.updated_at,
          categoryId: ticket.category_id,
          subcategoryId: ticket.subcategory_id,
          createdBy: ticket.created_by,
          assignedTo: ticket.assigned_to,
          resolvedAt: ticket.resolved_at,
          responsibleDepartmentId: ticket.responsible_department_id,
          requesterDepartmentId: ticket.requester_department_id,
          approvalStatus: ticket.approval_status,
          pausedAt: ticket.paused_at,
          // Joined user data
          createdByUser: ticket.created_by_name ? {
            id: ticket.created_by,
            name: ticket.created_by_name,
            email: ticket.created_by_email
          } : null,
          assignedToUser: ticket.assigned_to_name ? {
            id: ticket.assigned_to,
            name: ticket.assigned_to_name,
            email: ticket.assigned_to_email
          } : null,
          // Joined department data
          requesterDepartment: ticket.requester_department_name ? {
            id: ticket.requester_department_id,
            name: ticket.requester_department_name
          } : null,
          responsibleDepartment: ticket.responsible_department_name ? {
            id: ticket.responsible_department_id,
            name: ticket.responsible_department_name
          } : null,
          // Category data
          categoryName: ticket.category_name,
          subcategoryName: ticket.subcategory_name,
          // SLA fields
          slaHoursTotal: slaHours,
          slaHoursRemaining: remainingHours,
          slaProgressPercent: Math.round(progressPercent),
          slaStatus,
          slaSource: slaSourceName,
          slaDeadline: deadline.toLocaleString("pt-BR"),
          effectiveHoursUsed: effectiveHours2
        };
      } catch (error) {
        console.error(`Error calculating SLA for ticket ${ticket.id}:`, error);
        const createdAt = new Date(ticket.created_at || ticket.createdAt);
        const now = /* @__PURE__ */ new Date();
        let progressPercent = 0;
        if (ticket.status === "resolved" || ticket.status === "on_hold") {
          if (ticket.slaProgressPercent) {
            progressPercent = ticket.slaProgressPercent;
          } else {
            const endTime = ticket.resolvedAt ? new Date(ticket.resolvedAt) : now;
            const totalHours = (endTime.getTime() - createdAt.getTime()) / (1e3 * 60 * 60);
            progressPercent = Math.min(100, totalHours / 4 * 100);
          }
        } else {
          const totalHours = (now.getTime() - createdAt.getTime()) / (1e3 * 60 * 60);
          progressPercent = Math.min(100, totalHours / 4 * 100);
        }
        let hoursRemaining = 0;
        if (ticket.status !== "resolved" && ticket.status !== "on_hold") {
          const totalHours = (now.getTime() - createdAt.getTime()) / (1e3 * 60 * 60);
          hoursRemaining = Math.max(0, 4 - totalHours);
        } else {
          hoursRemaining = ticket.slaHoursRemaining || 0;
        }
        return {
          ...ticket,
          // Map snake_case database fields to camelCase
          ticketNumber: ticket.ticket_number,
          requesterName: ticket.requester_name,
          requesterEmail: ticket.requester_email,
          createdAt: ticket.created_at,
          updatedAt: ticket.updated_at,
          categoryId: ticket.category_id,
          subcategoryId: ticket.subcategory_id,
          createdBy: ticket.created_by,
          assignedTo: ticket.assigned_to,
          resolvedAt: ticket.resolved_at,
          responsibleDepartmentId: ticket.responsible_department_id,
          requesterDepartmentId: ticket.requester_department_id,
          approvalStatus: ticket.approval_status,
          pausedAt: ticket.paused_at,
          // Joined user data
          createdByUser: ticket.created_by_name ? {
            id: ticket.created_by,
            name: ticket.created_by_name,
            email: ticket.created_by_email
          } : null,
          assignedToUser: ticket.assigned_to_name ? {
            id: ticket.assigned_to,
            name: ticket.assigned_to_name,
            email: ticket.assigned_to_email
          } : null,
          // Joined department data
          requesterDepartment: ticket.requester_department_name ? {
            id: ticket.requester_department_id,
            name: ticket.requester_department_name
          } : null,
          responsibleDepartment: ticket.responsible_department_name ? {
            id: ticket.responsible_department_id,
            name: ticket.responsible_department_name
          } : null,
          // Category data
          categoryName: ticket.category_name,
          subcategoryName: ticket.subcategory_name,
          // SLA fields
          slaHoursTotal: 4,
          slaHoursRemaining: hoursRemaining,
          slaProgressPercent: Math.round(progressPercent),
          slaStatus: ticket.status === "resolved" || ticket.status === "closed" ? effectiveHours <= 4 ? "met" : "violated" : progressPercent >= 100 ? "violated" : progressPercent >= 80 ? "at_risk" : "met",
          slaSource: "padr\xE3o",
          slaDeadline: new Date(createdAt.getTime() + 4 * 60 * 60 * 1e3).toLocaleString("pt-BR")
        };
      }
    }));
    return ticketsWithSLA;
  }
  async getTicket(id) {
    try {
      const [ticket] = await db.select().from(tickets).where(eq(tickets.id, id)).limit(1);
      if (!ticket) return null;
      let createdByUser = null;
      if (ticket.createdBy) {
        const [creator] = await db.select().from(users).where(eq(users.id, ticket.createdBy)).limit(1);
        if (creator) {
          createdByUser = {
            id: creator.id,
            name: creator.name,
            email: creator.email,
            role: creator.role
          };
        }
      }
      let assignedToUser = null;
      if (ticket.assignedTo) {
        const [assignee] = await db.select().from(users).where(eq(users.id, ticket.assignedTo)).limit(1);
        if (assignee) {
          assignedToUser = {
            id: assignee.id,
            name: assignee.name,
            email: assignee.email,
            role: assignee.role
          };
        }
      }
      let categoryName = null;
      if (ticket.categoryId) {
        const [category] = await db.select().from(categories).where(eq(categories.id, ticket.categoryId)).limit(1);
        categoryName = category?.name || null;
      }
      let subcategoryName = null;
      if (ticket.subcategoryId) {
        const [subcategory] = await db.select().from(subcategories).where(eq(subcategories.id, ticket.subcategoryId)).limit(1);
        subcategoryName = subcategory?.name || null;
      }
      let requesterDepartment = null;
      let responsibleDepartment = null;
      if (ticket.requesterDepartmentId) {
        const [reqDept] = await db.select().from(departments).where(eq(departments.id, ticket.requesterDepartmentId)).limit(1);
        if (reqDept) {
          requesterDepartment = { id: reqDept.id, name: reqDept.name };
        }
      }
      if (ticket.responsibleDepartmentId) {
        const [respDept] = await db.select().from(departments).where(eq(departments.id, ticket.responsibleDepartmentId)).limit(1);
        if (respDept) {
          responsibleDepartment = { id: respDept.id, name: respDept.name };
        }
      }
      const ticketComments = await db.select({
        id: comments.id,
        content: comments.content,
        createdAt: comments.createdAt,
        userId: comments.userId
      }).from(comments).where(eq(comments.ticketId, id)).orderBy(desc(comments.createdAt));
      const enrichedComments = await Promise.all(
        ticketComments.map(async (comment) => {
          let user = null;
          if (comment.userId) {
            const [commentUser] = await db.select().from(users).where(eq(users.id, comment.userId)).limit(1);
            if (commentUser) {
              user = {
                id: commentUser.id,
                name: commentUser.name,
                email: commentUser.email
              };
            }
          }
          return { ...comment, user };
        })
      );
      return {
        ...ticket,
        createdByUser,
        assignedToUser,
        categoryName,
        subcategoryName,
        requesterDepartment,
        responsibleDepartment,
        comments: enrichedComments
      };
    } catch (error) {
      console.error("Error in getTicket:", error);
      throw error;
    }
  }
  async createTicket(ticket) {
    const ticketData = { ...ticket };
    if (!ticketData.ticketNumber) {
      const allTickets = await db.select({ ticketNumber: tickets.ticketNumber }).from(tickets).where(like(tickets.ticketNumber, "TICK-%"));
      let nextNumber = 1;
      if (allTickets.length > 0) {
        const numbers = allTickets.map((t) => parseInt(t.ticketNumber.replace("TICK-", ""))).filter((n) => !isNaN(n));
        if (numbers.length > 0) {
          nextNumber = Math.max(...numbers) + 1;
        }
      }
      let attempts = 0;
      const maxAttempts = 100;
      while (attempts < maxAttempts) {
        const candidateNumber = `TICK-${(nextNumber + attempts).toString().padStart(3, "0")}`;
        const existingTicket = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.ticketNumber, candidateNumber)).limit(1);
        if (existingTicket.length === 0) {
          ticketData.ticketNumber = candidateNumber;
          break;
        }
        attempts++;
      }
      if (attempts >= maxAttempts) {
        throw new Error("Unable to generate unique ticket number");
      }
    }
    console.log("\u{1F3AB} Creating ticket with number:", ticketData.ticketNumber);
    const [newTicket] = await db.insert(tickets).values(ticketData).returning();
    return newTicket;
  }
  async updateTicket(id, updates) {
    const [updatedTicket] = await db.update(tickets).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(tickets.id, id)).returning();
    if (!updatedTicket) {
      throw new Error(`Ticket with id ${id} not found`);
    }
    return updatedTicket;
  }
  async deleteTicket(id) {
    console.log("\u{1F5D1}\uFE0F Deletando ticket:", id);
    try {
      await db.delete(customFieldValues).where(eq(customFieldValues.ticketId, id));
      await db.delete(comments).where(eq(comments.ticketId, id));
      const result = await db.delete(tickets).where(eq(tickets.id, id));
      console.log("\u2705 Ticket deletado com sucesso:", id);
      return true;
    } catch (error) {
      console.error("\u274C Erro ao deletar ticket:", error);
      throw error;
    }
  }
  // Role Management
  async getAllRoles() {
    try {
      const roles = await db.select().from(systemRoles);
      const rolesWithCounts = await Promise.all(roles.map(async (role) => {
        console.log(`\u{1F50D} Contando usu\xE1rios para fun\xE7\xE3o: ${role.id}`);
        const userCount = await db.select({ count: count() }).from(users).where(or(
          eq(users.role, role.id),
          eq(users.role, role.name),
          eq(users.role, role.id.replace("role-", "")),
          ...role.id === "role-admin" ? [eq(users.role, "administrador")] : [],
          ...role.id === "role-supervisor" ? [eq(users.role, "supervisor")] : [],
          ...role.id === "role-atendente" ? [eq(users.role, "atendente")] : [],
          ...role.id === "role-solicitante" ? [eq(users.role, "solicitante")] : []
        ));
        console.log(`\u{1F465} Usu\xE1rios encontrados para ${role.id}:`, userCount[0]?.count || 0);
        console.log(`\u{1F50D} Contando permiss\xF5es para fun\xE7\xE3o: ${role.id}`);
        const permissionCount = await db.select({ count: count() }).from(rolePermissions).where(eq(rolePermissions.roleId, role.id));
        console.log(`\u{1F511} Permiss\xF5es encontradas para ${role.id}:`, permissionCount[0]?.count || 0);
        return {
          ...role,
          permissions: permissionCount[0]?.count || 0,
          userCount: userCount[0]?.count || 0
        };
      }));
      return rolesWithCounts;
    } catch (error) {
      console.error("Error fetching roles with counts:", error);
      return [];
    }
  }
  // Dashboard Stats
  async getDashboardStats(filters) {
    try {
      const ticketsWithSLA = await this.getAllTicketsWithSLA();
      const totalTickets = ticketsWithSLA.length;
      const openTickets = ticketsWithSLA.filter(
        (ticket) => ["open", "in_progress", "on_hold"].includes(ticket.status)
      ).length;
      const today = /* @__PURE__ */ new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      const resolvedToday = ticketsWithSLA.filter((ticket) => {
        if (ticket.status !== "resolved" || !ticket.resolvedAt) return false;
        const resolvedDate = new Date(ticket.resolvedAt);
        return resolvedDate >= today && resolvedDate < tomorrow;
      }).length;
      const avgRating = await db.select({
        avgRating: sql`ROUND(AVG(${ticketRatings.rating}), 1)`,
        totalRatings: count()
      }).from(ticketRatings);
      const resolvedTicketsWithTime = ticketsWithSLA.filter(
        (ticket) => ticket.status === "resolved" && ticket.resolvedAt
      );
      let avgResolutionHours = 0;
      if (resolvedTicketsWithTime.length > 0) {
        const totalMinutes = resolvedTicketsWithTime.reduce((sum, ticket) => {
          const created = new Date(ticket.createdAt);
          const resolved = new Date(ticket.resolvedAt);
          const diffMinutes = (resolved.getTime() - created.getTime()) / (1e3 * 60);
          return sum + diffMinutes;
        }, 0);
        avgResolutionHours = Math.round(totalMinutes / resolvedTicketsWithTime.length / 60 * 10) / 10;
      }
      const satisfactionRating = avgRating[0]?.avgRating || 0;
      const totalRatings = avgRating[0]?.totalRatings || 0;
      const slaAtRisk = ticketsWithSLA.filter(
        (ticket) => ["open", "in_progress", "on_hold"].includes(ticket.status) && (ticket.slaStatus === "at_risk" || ticket.slaStatus === "violated")
      ).length;
      const resolvedTickets = ticketsWithSLA.filter((ticket) => ticket.status === "resolved").length;
      const closedTicketsOnly = ticketsWithSLA.filter((ticket) => ticket.status === "closed").length;
      const result = {
        totalTickets,
        openTickets,
        resolvedToday,
        satisfactionRate: totalRatings > 0 ? `${satisfactionRating}/5` : "N/A",
        avgResolutionTime: `${avgResolutionHours}h`,
        slaAtRisk,
        // ✅ Agora usa dados SLA reais
        closedTickets: resolvedTickets
        // ✅ Apenas tickets resolvidos com sucesso
      };
      console.log("\u{1F4CA} Dashboard stats com dados SLA reais:", {
        ...result,
        debug: {
          violatedSLA: ticketsWithSLA.filter((t) => t.slaStatus === "violated").length,
          atRiskSLA: ticketsWithSLA.filter((t) => t.slaStatus === "at_risk").length,
          resolvedCount: resolvedTickets,
          closedOnlyCount: closedTicketsOnly,
          totalSLAAtRisk: slaAtRisk
        }
      });
      return result;
    } catch (error) {
      console.error("Erro ao buscar estat\xEDsticas do dashboard:", error);
      return {
        totalTickets: 0,
        openTickets: 0,
        resolvedToday: 0,
        satisfactionRate: "N/A",
        avgResolutionTime: "0h",
        slaAtRisk: 0,
        closedTickets: 0
      };
    }
  }
  async getPriorityStats(filters) {
    try {
      const priorityStats = await db.select({
        priority: tickets.priority,
        count: sql`COUNT(*)::int`
      }).from(tickets).groupBy(tickets.priority);
      let critical = 0, high = 0, medium = 0, low = 0;
      let total = 0;
      priorityStats.forEach((stat) => {
        const count2 = stat.count || 0;
        total += count2;
        switch (stat.priority) {
          case "critical":
          case "Cr\xEDtica":
            critical = count2;
            break;
          case "high":
          case "Alta":
            high = count2;
            break;
          case "medium":
          case "M\xE9dia":
            medium = count2;
            break;
          case "low":
          case "Baixa":
            low = count2;
            break;
        }
      });
      const calculatePercentage = (count2) => {
        return total > 0 ? Math.round(count2 / total * 100) : 0;
      };
      return {
        critical: { count: critical, percentage: calculatePercentage(critical) },
        high: { count: high, percentage: calculatePercentage(high) },
        medium: { count: medium, percentage: calculatePercentage(medium) },
        low: { count: low, percentage: calculatePercentage(low) }
      };
    } catch (error) {
      console.error("Erro ao buscar estat\xEDsticas de prioridade:", error);
      return {
        critical: { count: 0, percentage: 0 },
        high: { count: 0, percentage: 0 },
        medium: { count: 0, percentage: 0 },
        low: { count: 0, percentage: 0 }
      };
    }
  }
  async getTrendData(days, filters) {
    try {
      const createdTrends = await db.select({
        date: sql`DATE(${tickets.createdAt})`,
        count: sql`COUNT(*)::int`
      }).from(tickets).groupBy(sql`DATE(${tickets.createdAt})`).orderBy(sql`DATE(${tickets.createdAt}) DESC`).limit(days);
      const resolvedTrends = await db.select({
        date: sql`DATE(${tickets.resolvedAt})`,
        count: sql`COUNT(*)::int`
      }).from(tickets).where(eq(tickets.status, "resolved")).groupBy(sql`DATE(${tickets.resolvedAt})`).orderBy(sql`DATE(${tickets.resolvedAt}) DESC`).limit(days);
      const createdMap = new Map(createdTrends.map((item) => [item.date, item.count]));
      const resolvedMap = new Map(resolvedTrends.map((item) => [item.date, item.count]));
      const trends = [];
      for (let i = days - 1; i >= 0; i--) {
        const date = /* @__PURE__ */ new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split("T")[0];
        trends.push({
          date: date.toLocaleDateString("pt-BR", {
            day: "2-digit",
            month: "2-digit"
          }),
          created: createdMap.get(dateStr) || 0,
          resolved: resolvedMap.get(dateStr) || 0
        });
      }
      return trends;
    } catch (error) {
      console.error("Erro ao buscar dados de tend\xEAncia:", error);
      const totalTickets = await db.select({ count: count() }).from(tickets);
      const totalResolved = await db.select({ count: count() }).from(tickets).where(eq(tickets.status, "resolved"));
      const avgCreated = Math.ceil((totalTickets[0]?.count || 0) / days);
      const avgResolved = Math.ceil((totalResolved[0]?.count || 0) / days);
      return Array.from({ length: days }, (_, i) => ({
        date: new Date(Date.now() - i * 24 * 60 * 60 * 1e3).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit"
        }),
        created: i === 0 ? avgCreated : Math.floor(Math.random() * 3),
        resolved: i === 0 ? avgResolved : Math.floor(Math.random() * 2)
      })).reverse();
    }
  }
  async getTicketsByUser(userId) {
    return await db.select().from(tickets).where(or(
      eq(tickets.createdBy, userId),
      eq(tickets.assignedTo, userId)
    ));
  }
  async getFilteredTickets(filters) {
    return await this.getAllTickets();
  }
  // Method moved after deleteSubcategory - see line 1380
  async getDepartmentStats() {
    try {
      const allTickets = await db.select({
        departmentId: tickets.responsibleDepartmentId,
        departmentName: departments.name,
        status: tickets.status,
        priority: tickets.priority
      }).from(tickets).innerJoin(departments, eq(tickets.responsibleDepartmentId, departments.id));
      const departmentMap = /* @__PURE__ */ new Map();
      allTickets.forEach((ticket) => {
        const deptId = ticket.departmentId;
        if (!departmentMap.has(deptId)) {
          departmentMap.set(deptId, {
            id: deptId,
            name: ticket.departmentName,
            total: 0,
            resolved: 0,
            pending: 0,
            critical: 0
          });
        }
        const dept = departmentMap.get(deptId);
        dept.total++;
        if (ticket.status === "resolved") dept.resolved++;
        if (["open", "in_progress", "on_hold"].includes(ticket.status)) dept.pending++;
        if (ticket.priority === "critical") dept.critical++;
      });
      return Array.from(departmentMap.values()).map((stat) => ({
        department: stat.name,
        // Frontend espera 'department' field
        total: stat.total,
        resolved: stat.resolved,
        pending: stat.pending,
        critical: stat.critical,
        slaCompliance: stat.total > 0 ? Math.round((stat.total - stat.critical) / stat.total * 100) : 100
      }));
    } catch (error) {
      console.error("Erro ao buscar estat\xEDsticas por departamento:", error);
      return [];
    }
  }
  async getDepartmentPerformance() {
    try {
      const allTickets = await db.select({
        departmentId: tickets.responsibleDepartmentId,
        departmentName: departments.name,
        status: tickets.status,
        priority: tickets.priority,
        createdAt: tickets.createdAt,
        resolvedAt: tickets.resolvedAt
      }).from(tickets).innerJoin(departments, eq(tickets.responsibleDepartmentId, departments.id));
      const departmentMap = /* @__PURE__ */ new Map();
      allTickets.forEach((ticket) => {
        const deptId = ticket.departmentId;
        if (!departmentMap.has(deptId)) {
          departmentMap.set(deptId, {
            name: ticket.departmentName,
            tickets: 0,
            resolved: 0,
            pending: 0,
            resolutionTimes: []
          });
        }
        const dept = departmentMap.get(deptId);
        dept.tickets++;
        if (ticket.status === "resolved" || ticket.status === "closed") {
          dept.resolved++;
          if (ticket.resolvedAt && ticket.createdAt) {
            const resolutionTime = (new Date(ticket.resolvedAt).getTime() - new Date(ticket.createdAt).getTime()) / (1e3 * 60 * 60);
            dept.resolutionTimes.push(resolutionTime);
          }
        } else {
          dept.pending++;
        }
      });
      return Array.from(departmentMap.values()).map((dept) => ({
        name: dept.name,
        tickets: dept.tickets,
        resolved: dept.resolved,
        pending: dept.pending,
        avgTime: dept.resolutionTimes.length > 0 ? `${(dept.resolutionTimes.reduce((a, b) => a + b, 0) / dept.resolutionTimes.length).toFixed(1)}h` : "N/A"
      }));
    } catch (error) {
      console.error("Erro ao buscar performance dos departamentos:", error);
      return [];
    }
  }
  async getTicketWithSLA(ticketId) {
    try {
      const result = await db.execute(sql`
        SELECT 
          t.id, t.ticket_number, t.subject, t.description, t.status, t.priority,
          t.category_id, t.subcategory_id, t.created_by, t.assigned_to,
          t.created_at, t.updated_at, t.resolved_at, t.requester_name,
          t.requester_email, t.requester_phone, t.requester_department_id,
          t.responsible_department_id, t.approval_status, t.approval_required_by,
          t.approval_requested_at, t.approved_by, t.approved_at, t.approval_comments,
          t.paused_at, t.pause_reason,
          -- User data (creator)
          u_creator.name as created_by_name,
          u_creator.email as created_by_email,
          -- User data (assignee) 
          u_assigned.name as assigned_to_name,
          u_assigned.email as assigned_to_email,
          -- Department data (requester)
          d_req.name as requester_department_name,
          -- Department data (responsible)
          d_resp.name as responsible_department_name,
          -- Category and subcategory names
          c.name as category_name,
          sc.name as subcategory_name
        FROM tickets t
        LEFT JOIN users u_creator ON t.created_by = u_creator.id
        LEFT JOIN users u_assigned ON t.assigned_to = u_assigned.id  
        LEFT JOIN departments d_req ON t.requester_department_id = d_req.id
        LEFT JOIN departments d_resp ON t.responsible_department_id = d_resp.id
        LEFT JOIN categories c ON t.category_id = c.id
        LEFT JOIN subcategories sc ON t.subcategory_id = sc.id
        WHERE t.id = ${ticketId}
      `);
      if (result.rows.length === 0) {
        return null;
      }
      const ticket = result.rows[0];
      const slaRulesList = await this.getSLARules();
      let applicableSLA = null;
      let slaHours = 4;
      let slaSourceName = "padr\xE3o";
      if (slaRulesList?.length > 0) {
        if (ticket.subcategoryId) {
          applicableSLA = slaRulesList.find(
            (rule) => rule.subcategoryId === ticket.subcategoryId && rule.isActive
          );
        }
        if (!applicableSLA && ticket.priority) {
          applicableSLA = slaRulesList.find(
            (rule) => rule.priority === ticket.priority && rule.isActive
          );
        }
        if (!applicableSLA && ticket.responsibleDepartmentId) {
          applicableSLA = slaRulesList.find(
            (rule) => rule.departmentId === ticket.responsibleDepartmentId && rule.isActive
          );
        }
        if (applicableSLA) {
          slaHours = applicableSLA.resolutionTime;
          slaSourceName = applicableSLA.name;
        }
      }
      const now = /* @__PURE__ */ new Date();
      const createdAt = new Date(ticket.createdAt);
      const elapsedHours = (now.getTime() - createdAt.getTime()) / (1e3 * 60 * 60);
      const progressPercent = Math.min(100, Math.round(elapsedHours / slaHours * 100));
      let slaStatus = "met";
      if (ticket.status === "resolved" || ticket.status === "closed") {
        slaStatus = "met";
      } else if (progressPercent >= 100) {
        slaStatus = "violated";
      } else if (progressPercent >= 80) {
        slaStatus = "at_risk";
      }
      return {
        ...ticket,
        // Map snake_case to camelCase for consistency
        createdBy: ticket.created_by,
        assignedTo: ticket.assigned_to,
        categoryId: ticket.category_id,
        subcategoryId: ticket.subcategory_id,
        ticketNumber: ticket.ticket_number,
        requesterName: ticket.requester_name,
        requesterEmail: ticket.requester_email,
        requesterDepartmentId: ticket.requester_department_id,
        responsibleDepartmentId: ticket.responsible_department_id,
        categoryName: ticket.category_name,
        subcategoryName: ticket.subcategory_name,
        createdByName: ticket.created_by_name,
        createdByEmail: ticket.created_by_email,
        assignedToName: ticket.assigned_to_name,
        assignedToEmail: ticket.assigned_to_email,
        requesterDepartmentName: ticket.requester_department_name,
        responsibleDepartmentName: ticket.responsible_department_name,
        slaHours,
        slaHoursTotal: slaHours,
        slaStatus,
        slaSourceName,
        progressPercent,
        elapsedHours: Math.round(elapsedHours * 100) / 100
      };
    } catch (error) {
      console.error(`Erro ao buscar ticket ${ticketId} com SLA:`, error);
      throw error;
    }
  }
  async getAssignableUsers() {
    const users2 = await this.getAllUsers();
    return users2.filter((user) => user.role !== "solicitante");
  }
  async createComment(comment) {
    const [newComment] = await db.insert(comments).values(comment).returning();
    return newComment;
  }
  async getTicketComments(ticketId) {
    try {
      const ticketComments = await db.select({
        id: comments.id,
        content: comments.content,
        isSystem: comments.isSystem,
        createdAt: comments.createdAt,
        userId: comments.userId,
        userName: users.name,
        userEmail: users.email
      }).from(comments).leftJoin(users, eq(comments.userId, users.id)).where(eq(comments.ticketId, ticketId)).orderBy(desc(comments.createdAt));
      return ticketComments;
    } catch (error) {
      console.error("Error fetching ticket comments:", error);
      throw error;
    }
  }
  async getAllDepartments() {
    try {
      const departmentList = await db.select().from(departments);
      return departmentList;
    } catch (error) {
      console.error("Error fetching departments:", error);
      return [];
    }
  }
  async getAllCategories() {
    try {
      const categoriesResult = await db.select().from(categories);
      return categoriesResult;
    } catch (error) {
      console.error("Error fetching categories:", error);
      return [];
    }
  }
  async getCategoriesByDepartment(departmentId) {
    try {
      const categoriesResult = await db.select().from(categories).where(eq(categories.departmentId, departmentId)).orderBy(asc(categories.name));
      console.log(`\u{1F4CA} Categories for department ${departmentId}: ${categoriesResult.length} categories found`);
      if (categoriesResult.length > 0) {
        console.log(`\u{1F4DD} Sample categories for dept ${departmentId}:`, categoriesResult.map((c) => c.name).slice(0, 3));
      }
      return categoriesResult;
    } catch (error) {
      console.error("Error fetching categories by department:", error);
      return [];
    }
  }
  async getAllStatusConfig() {
    try {
      const result = await db.select().from(statusConfig);
      console.log("\u{1F4CA} Status configs from DB:", result.length);
      return result;
    } catch (error) {
      console.error("Error fetching status config:", error);
      throw error;
    }
  }
  async getAllPriorityConfig() {
    try {
      const result = await db.select().from(priorityConfig);
      if (result && result.length > 0) {
        return result;
      }
    } catch (error) {
      console.error("Error fetching priority config:", error);
    }
    return [
      { id: "low", name: "Baixa", value: "low", color: "#10b981", order: 1, isActive: true, isDefault: true },
      { id: "medium", name: "M\xE9dia", value: "medium", color: "#f59e0b", order: 2, isActive: true, isDefault: false },
      { id: "high", name: "Alta", value: "high", color: "#ef4444", order: 3, isActive: true, isDefault: false },
      { id: "critical", name: "Cr\xEDtica", value: "critical", color: "#dc2626", order: 4, isActive: true, isDefault: false }
    ];
  }
  async getSLARules() {
    try {
      console.log("\u{1F4CA} Buscando regras SLA...");
      const slaRulesResult = await db.select().from(slaRules);
      console.log("\u{1F4CA} SLA rules encontrados:", slaRulesResult.length);
      if (slaRulesResult.length === 0) {
        console.log("\u{1F4CA} Inserindo configura\xE7\xF5es SLA padr\xE3o...");
        const defaultRules = [
          {
            id: "sla-critical",
            name: "SLA Cr\xEDtico",
            priority: "critical",
            resolutionTime: 4,
            escalationRules: JSON.stringify([
              { level: 1, hoursAfter: 1, notifyRoles: ["supervisor"] },
              { level: 2, hoursAfter: 2, notifyRoles: ["administrador"] }
            ]),
            isActive: true,
            isDefault: false,
            createdAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date()
          },
          {
            id: "sla-high",
            name: "SLA Alto",
            priority: "high",
            resolutionTime: 8,
            escalationRules: JSON.stringify([
              { level: 1, hoursAfter: 4, notifyRoles: ["supervisor"] }
            ]),
            isActive: true,
            isDefault: false,
            createdAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date()
          },
          {
            id: "sla-medium",
            name: "SLA M\xE9dio",
            priority: "medium",
            resolutionTime: 24,
            escalationRules: JSON.stringify([]),
            isActive: true,
            isDefault: true,
            // Marcar como padrão
            createdAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date()
          },
          {
            id: "sla-low",
            name: "SLA Baixo",
            priority: "low",
            resolutionTime: 72,
            escalationRules: JSON.stringify([]),
            isActive: true,
            isDefault: false,
            createdAt: /* @__PURE__ */ new Date(),
            updatedAt: /* @__PURE__ */ new Date()
          }
        ];
        await db.insert(slaRules).values(defaultRules);
        console.log("\u2705 Configura\xE7\xF5es SLA padr\xE3o inseridas!");
        return defaultRules;
      }
      return slaRulesResult;
    } catch (error) {
      console.error("\u274C Error fetching SLA rules:", error);
      return [];
    }
  }
  async getAllSlaConfig() {
    try {
      const slaConfigResult = await db.select().from(slaConfig);
      return slaConfigResult;
    } catch (error) {
      console.error("Error fetching SLA config:", error);
      return [
        {
          id: "1",
          categoryId: null,
          priority: "critical",
          responseTimeHours: 1,
          resolutionTimeHours: 4,
          escalationRules: JSON.stringify([
            { level: 1, hoursAfter: 2, notifyRoles: ["supervisor"] },
            { level: 2, hoursAfter: 4, notifyRoles: ["administrador"] }
          ]),
          isActive: true
        },
        {
          id: "2",
          categoryId: null,
          priority: "high",
          responseTimeHours: 2,
          resolutionTimeHours: 8,
          escalationRules: JSON.stringify([
            { level: 1, hoursAfter: 4, notifyRoles: ["supervisor"] }
          ]),
          isActive: true
        },
        {
          id: "3",
          categoryId: null,
          priority: "medium",
          responseTimeHours: 4,
          resolutionTimeHours: 24,
          escalationRules: JSON.stringify([]),
          isActive: true
        },
        {
          id: "4",
          categoryId: null,
          priority: "low",
          responseTimeHours: 8,
          resolutionTimeHours: 72,
          escalationRules: JSON.stringify([]),
          isActive: true
        }
      ];
    }
  }
  async getCustomFieldsByForm(formType) {
    try {
      const customFieldsResult = await db.select().from(customFields);
      return customFieldsResult;
    } catch (error) {
      console.error("Error fetching custom fields:", error);
      return [];
    }
  }
  async createCategory(categoryData) {
    try {
      const [category] = await db.insert(categories).values(categoryData).returning();
      return category;
    } catch (error) {
      console.error("Error creating category:", error);
      throw error;
    }
  }
  async updateCategory(id, categoryData) {
    try {
      const [category] = await db.update(categories).set({ ...categoryData, updatedAt: /* @__PURE__ */ new Date() }).where(eq(categories.id, id)).returning();
      return category;
    } catch (error) {
      console.error("Error updating category:", error);
      throw error;
    }
  }
  async deleteCategory(id) {
    try {
      await db.delete(categories).where(eq(categories.id, id));
      return true;
    } catch (error) {
      console.error("Error deleting category:", error);
      return false;
    }
  }
  async getCustomFields() {
    try {
      const fields = await db.select().from(customFields);
      console.log("\u2705 Custom fields fetched successfully:", fields.length);
      return fields;
    } catch (error) {
      console.error("\u274C Error fetching custom fields:", error);
      return [];
    }
  }
  async getTicketCustomFieldValues(ticketId) {
    try {
      console.log("\u{1F4CB} Buscando valores de campos customizados para ticket:", ticketId);
      const result = await db.select({
        id: customFieldValues.id,
        value: customFieldValues.value,
        customField: {
          id: customFields.id,
          name: customFields.name,
          type: customFields.type,
          required: customFields.required,
          order: customFields.order
        }
      }).from(customFieldValues).innerJoin(customFields, eq(customFieldValues.customFieldId, customFields.id)).where(eq(customFieldValues.ticketId, ticketId)).orderBy(asc(customFields.order));
      console.log("\u2705 Valores encontrados:", result.length);
      return result;
    } catch (error) {
      console.error("\u274C Erro ao buscar valores de campos customizados:", error);
      return [];
    }
  }
  async getCustomFieldsBySubcategory(subcategoryId) {
    try {
      console.log("\u{1F50D} Buscando campos customizados para subcategoria:", subcategoryId);
      const fields = await db.select().from(customFields).where(and(
        eq(customFields.subcategoryId, subcategoryId),
        eq(customFields.isActive, true)
      )).orderBy(customFields.order);
      console.log("\u2705 Campos encontrados para subcategoria:", fields.length);
      return fields;
    } catch (error) {
      console.error("\u274C Erro ao buscar campos da subcategoria:", error);
      return [];
    }
  }
  async getCustomFieldsByForm(formId) {
    try {
      const fields = await db.select().from(customFields);
      return fields;
    } catch (error) {
      console.error("Error fetching custom fields:", error);
      return [];
    }
  }
  async getCustomFieldsByCategoryAndDepartment(categoryId, departmentId) {
    try {
      console.log(`\u{1F4CA} Buscando campos para categoria ${categoryId} e departamento ${departmentId}`);
      const subcategoriesForCategory = await db.select({ id: subcategories.id }).from(subcategories).where(eq(subcategories.categoryId, categoryId));
      if (subcategoriesForCategory.length === 0) {
        console.log("\u274C Nenhuma subcategoria encontrada para a categoria");
        return [];
      }
      const subcategoryIds = subcategoriesForCategory.map((sub) => sub.id);
      const fields = await db.select().from(customFields).where(
        and(
          inArray(customFields.subcategoryId, subcategoryIds),
          eq(customFields.isActive, true)
        )
      ).orderBy(customFields.order);
      console.log(`\u2705 Campos encontrados: ${fields.length}`);
      return fields;
    } catch (error) {
      console.error("\u274C Error fetching custom fields by category and department:", error);
      return [];
    }
  }
  async getCustomFieldValuesByTicket(ticketId) {
    try {
      const values = await db.select({
        id: customFieldValues.id,
        ticketId: customFieldValues.ticketId,
        customFieldId: customFieldValues.customFieldId,
        value: customFieldValues.value,
        createdAt: customFieldValues.createdAt,
        customField: {
          id: customFields.id,
          name: customFields.name,
          type: customFields.type,
          required: customFields.required,
          placeholder: customFields.placeholder,
          options: customFields.options
        }
      }).from(customFieldValues).innerJoin(customFields, eq(customFieldValues.customFieldId, customFields.id)).where(eq(customFieldValues.ticketId, ticketId));
      console.log("\u{1F50D} Custom field values with metadata:", values);
      return values;
    } catch (error) {
      console.error("Error fetching custom field values:", error);
      return [];
    }
  }
  async createCustomField(fieldData) {
    try {
      const [field] = await db.insert(customFields).values(fieldData).returning();
      return field;
    } catch (error) {
      console.error("Error creating custom field:", error);
      throw error;
    }
  }
  async updateCustomField(id, fieldData) {
    try {
      const [field] = await db.update(customFields).set({ ...fieldData, updatedAt: /* @__PURE__ */ new Date() }).where(eq(customFields.id, id)).returning();
      return field;
    } catch (error) {
      console.error("Error updating custom field:", error);
      throw error;
    }
  }
  async deleteCustomField(id) {
    try {
      console.log(`\u{1F5D1}\uFE0F Tentando deletar campo customizado: ${id}`);
      const allFields = await db.select({ id: customFields.id, name: customFields.name }).from(customFields);
      console.log(`\u{1F50D} Campos existentes no banco:`, allFields);
      const existingField = await db.select().from(customFields).where(eq(customFields.id, id)).limit(1);
      if (existingField.length === 0) {
        console.log(`\u274C Campo customizado n\xE3o encontrado: ${id}`);
        console.log(`\u{1F50D} Campos dispon\xEDveis:`, allFields.map((f) => f.id));
        throw new Error(`Campo n\xE3o encontrado com ID: ${id}`);
      }
      console.log(`\u2705 Campo encontrado:`, existingField[0]);
      const deletedValues = await db.delete(customFieldValues).where(eq(customFieldValues.customFieldId, id));
      console.log(`\u{1F5D1}\uFE0F Valores do campo deletados:`, deletedValues);
      const deletedField = await db.delete(customFields).where(eq(customFields.id, id));
      console.log(`\u2705 Campo customizado deletado:`, deletedField);
      return true;
    } catch (error) {
      console.error(`\u274C Erro ao deletar campo customizado ${id}:`, error);
      throw error;
    }
  }
  async createSLARule(ruleData) {
    try {
      console.log("\u{1F4CA} Criando regra SLA:", ruleData);
      const [rule] = await db.insert(slaRules).values(ruleData).returning();
      return rule;
    } catch (error) {
      console.error("\u274C Error creating SLA rule:", error);
      throw error;
    }
  }
  async updateSLARule(id, ruleData) {
    try {
      console.log("\u{1F4CA} Atualizando regra SLA:", id, ruleData);
      const [rule] = await db.update(slaRules).set({ ...ruleData, updatedAt: /* @__PURE__ */ new Date() }).where(eq(slaRules.id, id)).returning();
      return rule;
    } catch (error) {
      console.error("\u274C Error updating SLA rule:", error);
      throw error;
    }
  }
  async deleteSLARule(id) {
    try {
      console.log("\u{1F4CA} Deletando regra SLA:", id);
      await db.delete(slaRules).where(eq(slaRules.id, id));
      console.log("\u2705 Regra SLA deletada:", id);
    } catch (error) {
      console.error("\u274C Error deleting SLA rule:", error);
      throw error;
    }
  }
  async getRolePermissions(roleId) {
    try {
      console.log(`Buscando permiss\xF5es para fun\xE7\xE3o: ${roleId}`);
      const permissionsResult = await db.select({
        permissionId: rolePermissions.permissionId,
        permissionCode: systemPermissions.code,
        code: systemPermissions.code,
        name: systemPermissions.name,
        description: systemPermissions.description,
        category: systemPermissions.category
      }).from(rolePermissions).innerJoin(systemPermissions, eq(rolePermissions.permissionId, systemPermissions.id)).where(eq(rolePermissions.roleId, roleId));
      console.log(`Permiss\xF5es encontradas para fun\xE7\xE3o ${roleId}:`, permissionsResult.length);
      return permissionsResult;
    } catch (error) {
      console.error("Erro ao buscar permiss\xF5es da fun\xE7\xE3o:", error);
      return [];
    }
  }
  async createCustomFieldValue(valueData) {
    try {
      console.log("\u{1F50D} Creating custom field value:", valueData);
      const [value] = await db.insert(customFieldValues).values(valueData).returning();
      return value;
    } catch (error) {
      console.error("Error creating custom field value:", error);
      throw error;
    }
  }
  async updateCustomFieldValue(ticketId, customFieldId, value) {
    try {
      const [updatedValue] = await db.update(customFieldValues).set({ value }).where(
        and(
          eq(customFieldValues.ticketId, ticketId),
          eq(customFieldValues.customFieldId, customFieldId)
        )
      ).returning();
      return updatedValue;
    } catch (error) {
      console.error("Error updating custom field value:", error);
      throw error;
    }
  }
  async deleteCustomFieldValue(ticketId, customFieldId) {
    try {
      await db.delete(customFieldValues).where(
        and(
          eq(customFieldValues.ticketId, ticketId),
          eq(customFieldValues.customFieldId, customFieldId)
        )
      );
      return true;
    } catch (error) {
      console.error("Error deleting custom field value:", error);
      return false;
    }
  }
  // Subcategory operations implementation
  async getAllSubcategories() {
    try {
      const allSubcategories = await db.select().from(subcategories).orderBy(subcategories.name);
      console.log(`\u{1F4CA} Subcategories loaded: ${allSubcategories.length}`);
      return allSubcategories;
    } catch (error) {
      console.error("Error fetching subcategories:", error);
      return [];
    }
  }
  async getSubcategoriesByCategory(categoryId) {
    try {
      console.log(`\u{1F4CA} Buscando subcategorias para categoria: ${categoryId}`);
      const result = await db.select().from(subcategories).where(eq(subcategories.categoryId, categoryId)).orderBy(subcategories.name);
      console.log(`\u2705 Subcategorias encontradas: ${result.length}`);
      return result;
    } catch (error) {
      console.error("Error fetching subcategories by category:", error);
      return [];
    }
  }
  async createSubcategory(subcategoryData) {
    try {
      const [subcategory] = await db.insert(subcategories).values(subcategoryData).returning();
      console.log("\u2705 Subcategory created:", subcategory.name);
      return subcategory;
    } catch (error) {
      console.error("Error creating subcategory:", error);
      throw error;
    }
  }
  async updateSubcategory(id, updates) {
    try {
      const [subcategory] = await db.update(subcategories).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(subcategories.id, id)).returning();
      if (!subcategory) {
        throw new Error(`Subcategory with id ${id} not found`);
      }
      console.log("\u2705 Subcategory updated:", subcategory.name);
      return subcategory;
    } catch (error) {
      console.error("Error updating subcategory:", error);
      throw error;
    }
  }
  async deleteSubcategory(id) {
    try {
      console.log("\u{1F5D1}\uFE0F Deleting subcategory:", id);
      const ticketsToUpdate = await db.select({ id: tickets.id }).from(tickets).where(eq(tickets.subcategoryId, id));
      if (ticketsToUpdate.length > 0) {
        console.log(`\u{1F4DD} Updating ${ticketsToUpdate.length} tickets to remove subcategory reference`);
        await db.update(tickets).set({ subcategoryId: null }).where(eq(tickets.subcategoryId, id));
      }
      const slaRulesToUpdate = await db.select({ id: slaRules.id }).from(slaRules).where(eq(slaRules.subcategoryId, id));
      if (slaRulesToUpdate.length > 0) {
        console.log(`\u23F0 Updating ${slaRulesToUpdate.length} SLA rules to remove subcategory reference`);
        await db.update(slaRules).set({ subcategoryId: null }).where(eq(slaRules.subcategoryId, id));
      }
      const customFieldsToDelete = await db.select({ id: customFields.id }).from(customFields).where(eq(customFields.subcategoryId, id));
      if (customFieldsToDelete.length > 0) {
        console.log(`\u{1F527} Deleting ${customFieldsToDelete.length} custom fields`);
        await db.delete(customFields).where(eq(customFields.subcategoryId, id));
      }
      await db.delete(subcategories).where(eq(subcategories.id, id));
      console.log("\u2705 Subcategory deleted:", id);
      return true;
    } catch (error) {
      console.error("Error deleting subcategory:", error);
      throw error;
    }
  }
  async getTeamPerformance() {
    try {
      const teamData = await db.select({
        userId: users.id,
        userName: users.name,
        departmentName: departments.name,
        totalTickets: sql`COUNT(${tickets.id})::int`,
        resolvedTickets: sql`COUNT(CASE WHEN ${tickets.status} = 'resolved' THEN 1 END)::int`,
        pendingTickets: sql`COUNT(CASE WHEN ${tickets.status} != 'resolved' THEN 1 END)::int`
      }).from(users).leftJoin(departments, eq(users.departmentId, departments.id)).leftJoin(tickets, eq(tickets.assignedTo, users.id)).where(inArray(users.role, ["atendente", "supervisor", "administrador"])).groupBy(users.id, users.name, departments.name).orderBy(sql`COUNT(${tickets.id}) DESC`);
      return teamData.map((item) => ({
        userId: item.userId,
        name: item.userName,
        department: item.departmentName || "Sem Departamento",
        resolved: item.resolvedTickets,
        pending: item.pendingTickets,
        total: item.totalTickets,
        efficiency: item.totalTickets > 0 ? Math.round(item.resolvedTickets / item.totalTickets * 100) : 0
      }));
    } catch (error) {
      console.error("Error fetching team performance:", error);
      return [];
    }
  }
  // Configuration Management
  async createStatusConfig(config) {
    try {
      const [result] = await db.insert(statusConfig).values({
        ...config,
        createdAt: /* @__PURE__ */ new Date(),
        updatedAt: /* @__PURE__ */ new Date()
      }).returning();
      return result;
    } catch (error) {
      console.error("Error creating status config:", error);
      throw error;
    }
  }
  async updateStatusConfig(id, updates) {
    try {
      const { createdAt, updatedAt, ...cleanUpdates } = updates;
      const [result] = await db.update(statusConfig).set({ ...cleanUpdates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(statusConfig.id, id)).returning();
      return result;
    } catch (error) {
      console.error("Error updating status config:", error);
      throw error;
    }
  }
  async deleteStatusConfig(id) {
    try {
      console.log("\u{1F5D1}\uFE0F Deletando status config:", id);
      const result = await db.delete(statusConfig).where(eq(statusConfig.id, id));
      console.log("\u2705 Status config deletado:", result);
    } catch (error) {
      console.error("Error deleting status config:", error);
      throw error;
    }
  }
  async createPriorityConfig(config) {
    try {
      const [result] = await db.insert(priorityConfig).values({
        ...config,
        createdAt: /* @__PURE__ */ new Date(),
        updatedAt: /* @__PURE__ */ new Date()
      }).returning();
      return result;
    } catch (error) {
      console.error("Error creating priority config:", error);
      throw error;
    }
  }
  async updatePriorityConfig(id, updates) {
    try {
      const { createdAt, updatedAt, ...cleanUpdates } = updates;
      const [result] = await db.update(priorityConfig).set({ ...cleanUpdates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(priorityConfig.id, id)).returning();
      return result;
    } catch (error) {
      console.error("Error updating priority config:", error);
      throw error;
    }
  }
  async deletePriorityConfig(id) {
    try {
      await db.delete(priorityConfig).where(eq(priorityConfig.id, id));
    } catch (error) {
      console.error("Error deleting priority config:", error);
      throw error;
    }
  }
  // ================================
  // AUTOMATION SYSTEM METHODS
  // ================================
  async getAutomationRules() {
    try {
      console.log("\u{1F916} Buscando regras de automa\xE7\xE3o...");
      const rules = await db.select().from(automationRules).orderBy(automationRules.priority);
      console.log(`\u{1F916} ${rules.length} regras encontradas`);
      if (rules.length === 0) {
        console.log("\u{1F916} Criando regra de aprova\xE7\xE3o para tickets cr\xEDticos...");
        const exampleRule = {
          id: "auto-rule-critical-approval",
          name: "Aprova\xE7\xE3o para Tickets Cr\xEDticos",
          description: "Tickets com prioridade cr\xEDtica requerem aprova\xE7\xE3o gerencial",
          conditions: JSON.stringify([
            { field: "priority", operator: "equals", value: "critical" }
          ]),
          actions: JSON.stringify([
            { type: "require_approval", value: "supervisor" }
          ]),
          isActive: true,
          priority: 1,
          createdAt: /* @__PURE__ */ new Date(),
          updatedAt: /* @__PURE__ */ new Date()
        };
        try {
          await db.insert(automationRules).values([exampleRule]);
          console.log("\u2705 Regra de aprova\xE7\xE3o criada");
        } catch (insertError) {
          console.log("\u26A0\uFE0F Regra j\xE1 existe ou erro ao criar");
        }
        const highPriorityRule = {
          id: "auto-rule-high-approval",
          name: "Aprova\xE7\xE3o para Tickets de Alta Prioridade",
          description: "Tickets com prioridade alta requerem aprova\xE7\xE3o de supervisor",
          conditions: JSON.stringify([
            { field: "priority", operator: "equals", value: "high" }
          ]),
          actions: JSON.stringify([
            { type: "require_approval", value: "supervisor" }
          ]),
          isActive: true,
          priority: 2,
          createdAt: /* @__PURE__ */ new Date(),
          updatedAt: /* @__PURE__ */ new Date()
        };
        try {
          await db.insert(automationRules).values([highPriorityRule]);
          console.log("\u2705 Regra de aprova\xE7\xE3o para alta prioridade criada");
        } catch (insertError) {
          console.log("\u26A0\uFE0F Regra j\xE1 existe ou erro ao criar");
        }
        const updatedRules = await db.select().from(automationRules).orderBy(automationRules.priority);
        console.log(`\u{1F916} ${updatedRules.length} regras encontradas ap\xF3s cria\xE7\xE3o`);
        return updatedRules;
      }
      return rules;
    } catch (error) {
      console.error("Error fetching automation rules:", error);
      return [];
    }
  }
  async createAutomationRule(ruleData) {
    try {
      const [rule] = await db.insert(automationRules).values({
        ...ruleData,
        createdAt: /* @__PURE__ */ new Date(),
        updatedAt: /* @__PURE__ */ new Date()
      }).returning();
      console.log("\u{1F916} Regra de automa\xE7\xE3o criada:", rule.name);
      return rule;
    } catch (error) {
      console.error("Error creating automation rule:", error);
      throw error;
    }
  }
  async updateAutomationRule(id, updates) {
    try {
      const { createdAt, updatedAt, ...cleanUpdates } = updates;
      const [rule] = await db.update(automationRules).set({ ...cleanUpdates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(automationRules.id, id)).returning();
      console.log("\u{1F916} Regra de automa\xE7\xE3o atualizada:", rule.name);
      return rule;
    } catch (error) {
      console.error("Error updating automation rule:", error);
      throw error;
    }
  }
  async deleteAutomationRule(id) {
    try {
      await db.delete(automationRules).where(eq(automationRules.id, id));
      console.log("\u{1F916} Regra de automa\xE7\xE3o deletada:", id);
      return true;
    } catch (error) {
      console.error("Error deleting automation rule:", error);
      throw error;
    }
  }
  async toggleAutomationRule(id, isActive) {
    try {
      const [rule] = await db.update(automationRules).set({ isActive, updatedAt: /* @__PURE__ */ new Date() }).where(eq(automationRules.id, id)).returning();
      console.log(`\u{1F916} Regra de automa\xE7\xE3o ${isActive ? "ativada" : "desativada"}:`, rule.name);
      return rule;
    } catch (error) {
      console.error("Error toggling automation rule:", error);
      throw error;
    }
  }
  // Sistema simplificado sem logs
  // Método para executar automações baseadas em eventos
  async executeAutomations(triggerEvent, ticketData) {
    try {
      console.log(`\u{1F916} INICIANDO VERIFICA\xC7\xC3O DE AUTOMA\xC7\xD5ES para evento: ${triggerEvent}`);
      console.log(`\u{1F916} Dados do ticket recebido:`, {
        id: ticketData.id,
        ticketNumber: ticketData.ticketNumber,
        priority: ticketData.priority,
        subcategoryId: ticketData.subcategoryId,
        categoryId: ticketData.categoryId,
        status: ticketData.status
      });
      const rules = await db.select().from(automationRules).where(
        and(
          eq(automationRules.isActive, true),
          eq(automationRules.triggerEvent, triggerEvent)
        )
      ).orderBy(automationRules.priority);
      console.log(`\u{1F916} ${rules.length} regras encontradas para evento ${triggerEvent}`);
      if (rules.length === 0) {
        console.log(`\u{1F916} NENHUMA REGRA ATIVA encontrada para o evento ${triggerEvent}`);
        return;
      }
      for (const rule of rules) {
        try {
          console.log(`\u{1F916} EXECUTANDO REGRA: ${rule.name}`);
          await this.executeAutomationRule(rule, ticketData);
        } catch (error) {
          console.error(`\u{1F916} ERRO executando regra ${rule.name}:`, error);
        }
      }
    } catch (error) {
      console.error("\u{1F916} ERRO CR\xCDTICO nas automa\xE7\xF5es:", error);
    }
  }
  async executeAutomationRule(rule, ticketData) {
    console.log(`\u{1F916} Executando regra: ${rule.name}`);
    let conditions, actions;
    try {
      conditions = JSON.parse(rule.conditions);
      actions = JSON.parse(rule.actions);
    } catch (error) {
      throw new Error(`Erro ao parsear JSON da regra ${rule.name}`);
    }
    const conditionsResult = this.evaluateConditions(conditions, ticketData);
    let executionStatus = "success";
    let actionsExecuted = [];
    let errorMessage = null;
    if (conditionsResult.passed) {
      console.log(`\u{1F916} Condi\xE7\xF5es atendidas para regra: ${rule.name}`);
      for (const action of actions) {
        try {
          const result = await this.executeAction(action, ticketData);
          actionsExecuted.push({
            action: action.type,
            parameters: action.parameters,
            result,
            success: true
          });
        } catch (error) {
          console.error(`\u{1F916} Erro executando a\xE7\xE3o ${action.type}:`, error);
          actionsExecuted.push({
            action: action.type,
            parameters: action.parameters,
            error: error.message,
            success: false
          });
          executionStatus = "partial";
        }
      }
    } else {
      console.log(`\u{1F916} Condi\xE7\xF5es n\xE3o atendidas para regra: ${rule.name}`);
      executionStatus = "skipped";
    }
    console.log(`\u{1F916} Regra ${rule.name} executada: ${actionsExecuted.length} a\xE7\xF5es realizadas`);
  }
  evaluateConditions(conditions, ticketData) {
    const results = [];
    let overallResult = true;
    let currentLogicalOperator = "AND";
    for (let i = 0; i < conditions.length; i++) {
      const condition = conditions[i];
      const conditionResult = this.evaluateCondition(condition, ticketData);
      results.push({
        condition,
        result: conditionResult,
        operator: condition.logicalOperator || (i === 0 ? null : currentLogicalOperator)
      });
      if (i === 0) {
        overallResult = conditionResult;
      } else {
        if (currentLogicalOperator === "AND") {
          overallResult = overallResult && conditionResult;
        } else if (currentLogicalOperator === "OR") {
          overallResult = overallResult || conditionResult;
        }
      }
      currentLogicalOperator = condition.logicalOperator || "AND";
    }
    return { passed: overallResult, details: results };
  }
  evaluateCondition(condition, ticketData) {
    const { field, operator, value } = condition;
    let fieldValue;
    console.log(`\u{1F50D} Avaliando condi\xE7\xE3o - Campo: ${field}, Operador: ${operator}, Valor esperado: ${value}`);
    console.log(`\u{1F50D} Dados do ticket dispon\xEDveis:`, Object.keys(ticketData));
    console.log(`\u{1F50D} categoryId:`, ticketData.categoryId);
    console.log(`\u{1F50D} subcategoryId:`, ticketData.subcategoryId);
    switch (field) {
      case "category":
        fieldValue = ticketData.categoryId;
        break;
      case "subcategory":
        fieldValue = ticketData.subcategoryId;
        break;
      case "department":
        fieldValue = ticketData.responsibleDepartmentId;
        break;
      case "priority":
        fieldValue = ticketData.priority;
        break;
      case "status":
        fieldValue = ticketData.status;
        break;
      case "requester_email":
        fieldValue = ticketData.requesterEmail;
        break;
      case "requester_department":
        fieldValue = ticketData.requesterDepartmentId;
        break;
      case "assigned_to":
        fieldValue = ticketData.assignedTo;
        break;
      case "subject":
        fieldValue = ticketData.subject;
        break;
      case "description":
        fieldValue = ticketData.description;
        break;
      default:
        fieldValue = null;
    }
    switch (operator) {
      case "equals":
        return fieldValue === value;
      case "not_equals":
        return fieldValue !== value;
      case "contains":
        return fieldValue && fieldValue.toLowerCase().includes(value.toLowerCase());
      case "not_contains":
        return !fieldValue || !fieldValue.toLowerCase().includes(value.toLowerCase());
      case "starts_with":
        return fieldValue && fieldValue.toLowerCase().startsWith(value.toLowerCase());
      case "ends_with":
        return fieldValue && fieldValue.toLowerCase().endsWith(value.toLowerCase());
      case "in":
        return value.split(",").map((v) => v.trim()).includes(fieldValue);
      case "not_in":
        return !value.split(",").map((v) => v.trim()).includes(fieldValue);
      default:
        return false;
    }
  }
  // Attachment operations
  async getTicketAttachments(ticketId) {
    try {
      const ticketAttachments = await db.select().from(attachments).where(eq(attachments.ticketId, ticketId)).orderBy(desc(attachments.createdAt));
      console.log(`\u{1F4CE} Found ${ticketAttachments.length} attachments for ticket ${ticketId}`);
      return ticketAttachments;
    } catch (error) {
      console.error("\u274C Error fetching ticket attachments:", error);
      return [];
    }
  }
  async getAttachment(attachmentId) {
    try {
      const attachment = await db.select().from(attachments).where(eq(attachments.id, attachmentId)).limit(1);
      if (attachment.length === 0) {
        return null;
      }
      console.log(`\u{1F4CE} Found attachment: ${attachment[0].fileName}`);
      return attachment[0];
    } catch (error) {
      console.error("\u274C Error fetching attachment:", error);
      return null;
    }
  }
  async createAttachment(attachmentData) {
    try {
      const newAttachment = {
        id: nanoid(),
        ticketId: attachmentData.ticketId,
        fileName: attachmentData.fileName,
        fileSize: attachmentData.fileSize,
        fileType: attachmentData.fileType,
        filePath: attachmentData.filePath,
        uploadedBy: attachmentData.uploadedBy,
        createdAt: /* @__PURE__ */ new Date()
      };
      const [attachment] = await db.insert(attachments).values(newAttachment).returning();
      console.log(`\u{1F4CE} Created attachment record: ${attachment.fileName}`);
      return attachment;
    } catch (error) {
      console.error("\u274C Error creating attachment:", error);
      throw error;
    }
  }
  async executeAction(action, ticketData) {
    const { type, value, parameters } = action;
    console.log(`\u{1F916} Executando a\xE7\xE3o: ${type}, valor: ${value || JSON.stringify(parameters)}`);
    switch (type) {
      case "assign_user":
        const assignUserId = value || parameters?.userId;
        console.log(`\u{1F916} Atribuindo ticket para usu\xE1rio: ${assignUserId}`);
        return await this.updateTicket(ticketData.id, { assignedTo: assignUserId });
      case "change_status":
        const newStatus = value || parameters?.status;
        console.log(`\u{1F916} Alterando status para: ${newStatus}`);
        return await this.updateTicket(ticketData.id, { status: newStatus });
      case "change_priority":
        const newPriority = value || parameters?.priority;
        console.log(`\u{1F916} Alterando prioridade para: ${newPriority}`);
        return await this.updateTicket(ticketData.id, { priority: newPriority });
      case "add_comment":
        const commentText = value || parameters?.content;
        console.log(`\u{1F916} Adicionando coment\xE1rio: ${commentText}`);
        return await this.createComment({
          ticketId: ticketData.id,
          userId: "system",
          content: commentText
        });
      case "send_for_approval":
        const approverId = value || parameters?.approverId;
        console.log(`\u{1F916} Enviando ticket ${ticketData.ticketNumber} para aprova\xE7\xE3o do usu\xE1rio: ${approverId}`);
        await db.update(tickets).set({
          approvalStatus: "pending",
          approvalRequiredBy: approverId,
          approvalRequestedAt: /* @__PURE__ */ new Date(),
          updatedAt: /* @__PURE__ */ new Date()
        }).where(eq(tickets.id, ticketData.id));
        console.log(`\u2705 Ticket ${ticketData.ticketNumber} enviado para aprova\xE7\xE3o`);
        console.log(`\u{1F4CB} Aprova\xE7\xE3o requerida por: ${approverId}`);
        return {
          message: `Ticket enviado para aprova\xE7\xE3o - ID do aprovador: ${approverId}`,
          ticketId: ticketData.id
        };
      default:
        throw new Error(`Tipo de a\xE7\xE3o n\xE3o suportado: ${type}`);
    }
  }
  async changeUserPassword(id, newPassword) {
    try {
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      const result = await db.update(users).set({
        password: hashedPassword,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq(users.id, id));
      return result.rowCount > 0;
    } catch (error) {
      console.error("Error changing user password:", error);
      return false;
    }
  }
  async blockUser(id, blocked) {
    try {
      const result = await db.update(users).set({
        isBlocked: blocked,
        isActive: !blocked,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq(users.id, id));
      return result.rowCount > 0;
    } catch (error) {
      console.error("Error blocking/unblocking user:", error);
      return false;
    }
  }
  async deleteUser(id) {
    try {
      const existingUser = await this.getUser(id);
      if (!existingUser) {
        console.log("User not found for deletion:", id);
        return false;
      }
      const result = await db.delete(users).where(eq(users.id, id));
      console.log("Delete result:", result);
      return result.rowCount > 0;
    } catch (error) {
      console.error("Error deleting user:", error);
      return false;
    }
  }
  async bulkCreateUsers(usersData) {
    let success = 0;
    const errors = [];
    for (let i = 0; i < usersData.length; i++) {
      try {
        const userData = usersData[i];
        const existingUser = await db.select().from(users).where(eq(users.email, userData.email));
        if (existingUser.length > 0) {
          errors.push({ row: i + 2, error: `Email ${userData.email} j\xE1 existe` });
          continue;
        }
        const defaultPassword = await bcrypt.hash("123456", 10);
        const newUser = {
          id: nanoid(),
          name: userData.name,
          email: userData.email,
          username: userData.email,
          password: defaultPassword,
          role: userData.role,
          departmentId: userData.departmentId || null,
          isBlocked: false,
          isActive: true,
          createdAt: /* @__PURE__ */ new Date(),
          updatedAt: /* @__PURE__ */ new Date(),
          lastLoginAt: null
        };
        await db.insert(users).values(newUser);
        success++;
      } catch (error) {
        errors.push({ row: i + 2, error: error.message });
      }
    }
    return { success, errors };
  }
  // Ticket Rating Methods
  async getResolvedTicketsForRating(userId) {
    try {
      const resolvedTickets = await db.select({
        id: tickets.id,
        ticketNumber: tickets.ticketNumber,
        subject: tickets.subject,
        description: tickets.description,
        status: tickets.status,
        priority: tickets.priority,
        createdAt: tickets.createdAt,
        resolvedAt: tickets.resolvedAt,
        assignedTo: tickets.assignedTo,
        assignedToName: users.name
      }).from(tickets).leftJoin(users, eq(tickets.assignedTo, users.id)).leftJoin(ticketRatings, eq(tickets.id, ticketRatings.ticketId)).where(
        and(
          eq(tickets.createdBy, userId),
          eq(tickets.status, "resolved"),
          isNull(ticketRatings.id)
          // Apenas tickets sem avaliação
        )
      ).orderBy(desc(tickets.resolvedAt));
      return resolvedTickets;
    } catch (error) {
      console.error("Erro ao buscar tickets para avalia\xE7\xE3o:", error);
      return [];
    }
  }
  async createTicketRating(ratingData) {
    try {
      const newRating = {
        id: nanoid(),
        ticketId: ratingData.ticketId,
        rating: ratingData.rating,
        feedback: ratingData.feedback || null,
        ratedBy: ratingData.userId,
        ratedAt: /* @__PURE__ */ new Date()
      };
      await db.insert(ticketRatings).values(newRating);
      return newRating;
    } catch (error) {
      console.error("Erro ao criar avalia\xE7\xE3o de ticket:", error);
      throw error;
    }
  }
  async getAverageSatisfactionRate() {
    try {
      const ratings = await db.select({ rating: ticketRatings.rating }).from(ticketRatings);
      if (ratings.length === 0) return "N/A";
      const average = ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length;
      return `${average.toFixed(1)}/5`;
    } catch (error) {
      console.error("Erro ao calcular taxa de satisfa\xE7\xE3o:", error);
      return "N/A";
    }
  }
  // REPORTS METHODS - Advanced Reports with Real Database Data
  async getReportData(reportType, filters = {}) {
    const { startDate, endDate, departmentId, priority, status } = filters;
    switch (reportType) {
      case "sla-analysis":
        return this.getSlaAnalysisReport(filters);
      case "department-performance":
        return this.getDepartmentPerformanceReport(filters);
      case "user-performance":
        return this.getUserPerformanceReport(filters);
      case "resolution-time-analysis":
        return this.getResolutionTimeAnalysisReport(filters);
      case "ticket-volume-trends":
        return this.getTicketVolumeTrendsReport(filters);
      case "satisfaction-analysis":
        return this.getSatisfactionAnalysisReport(filters);
      case "aging-analysis":
        return this.getAgingAnalysisReport(filters);
      case "priority-distribution":
        return this.getPriorityDistributionReport(filters);
      default:
        throw new Error(`Report type ${reportType} not supported`);
    }
  }
  async getSlaAnalysisReport(filters = {}) {
    try {
      const ticketsWithSla = await db.select({
        id: tickets.id,
        ticketNumber: tickets.ticketNumber,
        description: tickets.description,
        priority: tickets.priority,
        status: tickets.status,
        createdAt: tickets.createdAt,
        resolvedAt: tickets.resolvedAt,
        departmentId: tickets.responsibleDepartmentId
      }).from(tickets).where(filters.departmentId ? eq(tickets.responsibleDepartmentId, filters.departmentId) : sql`TRUE`);
      let criticalCompliant = 0, criticalTotal = 0;
      let highCompliant = 0, highTotal = 0;
      let mediumCompliant = 0, mediumTotal = 0;
      let lowCompliant = 0, lowTotal = 0;
      let totalCompliant = 0, totalTickets = ticketsWithSla.length;
      const ticketsAtRisk = [];
      for (const ticket of ticketsWithSla) {
        const priority = ticket.priority?.toLowerCase() || "medium";
        let slaHours = 24;
        switch (priority) {
          case "critical":
          case "cr\xEDtica":
            slaHours = 4;
            criticalTotal++;
            break;
          case "high":
          case "alta":
            slaHours = 8;
            highTotal++;
            break;
          case "medium":
          case "m\xE9dia":
            slaHours = 24;
            mediumTotal++;
            break;
          case "low":
          case "baixa":
            slaHours = 72;
            lowTotal++;
            break;
        }
        const createdAt = new Date(ticket.createdAt);
        const now = /* @__PURE__ */ new Date();
        const elapsedHours = (now.getTime() - createdAt.getTime()) / (1e3 * 60 * 60);
        const isCompliant = ticket.status === "resolved" || ticket.status === "closed" ? ticket.resolvedAt ? (new Date(ticket.resolvedAt).getTime() - createdAt.getTime()) / (1e3 * 60 * 60) <= slaHours : false : elapsedHours <= slaHours;
        if (isCompliant) {
          totalCompliant++;
          switch (priority) {
            case "critical":
            case "cr\xEDtica":
              criticalCompliant++;
              break;
            case "high":
            case "alta":
              highCompliant++;
              break;
            case "medium":
            case "m\xE9dia":
              mediumCompliant++;
              break;
            case "low":
            case "baixa":
              lowCompliant++;
              break;
          }
        }
        const isAtRisk = !isCompliant && (ticket.status === "open" || ticket.status === "in_progress") && elapsedHours > slaHours * 0.8;
        if (isAtRisk) {
          const remainingHours = Math.max(0, slaHours - elapsedHours);
          ticketsAtRisk.push({
            ticketNumber: ticket.ticketNumber,
            title: ticket.title,
            priority: ticket.priority,
            remainingHours: Math.round(remainingHours * 10) / 10,
            status: ticket.status
          });
        }
      }
      return {
        overallCompliance: totalTickets > 0 ? Math.round(totalCompliant / totalTickets * 100) : 0,
        totalTickets,
        compliantTickets: totalCompliant,
        priorityBreakdown: {
          critical: { compliance: criticalTotal > 0 ? Math.round(criticalCompliant / criticalTotal * 100) : 0, total: criticalTotal },
          high: { compliance: highTotal > 0 ? Math.round(highCompliant / highTotal * 100) : 0, total: highTotal },
          medium: { compliance: mediumTotal > 0 ? Math.round(mediumCompliant / mediumTotal * 100) : 0, total: mediumTotal },
          low: { compliance: lowTotal > 0 ? Math.round(lowCompliant / lowTotal * 100) : 0, total: lowTotal }
        },
        ticketsAtRisk: ticketsAtRisk.sort((a, b) => a.remainingHours - b.remainingHours)
      };
    } catch (error) {
      console.error("Error getting SLA analysis report:", error);
      return {
        overallCompliance: 0,
        totalTickets: 0,
        compliantTickets: 0,
        priorityBreakdown: {
          critical: { compliance: 0, total: 0 },
          high: { compliance: 0, total: 0 },
          medium: { compliance: 0, total: 0 },
          low: { compliance: 0, total: 0 }
        },
        ticketsAtRisk: []
      };
    }
  }
  async getDepartmentPerformanceReport(filters = {}) {
    try {
      const departmentsList = await db.select().from(departments);
      const departmentPerformance = [];
      for (const dept of departmentsList) {
        const ticketsInDept = await db.select({ count: count() }).from(tickets).where(eq(tickets.responsibleDepartmentId, dept.id));
        const resolvedInDept = await db.select({ count: count() }).from(tickets).where(and(
          eq(tickets.responsibleDepartmentId, dept.id),
          or(eq(tickets.status, "resolved"), eq(tickets.status, "closed"))
        ));
        const avgResolutionTime = await db.select({
          avgMinutes: sql`AVG(EXTRACT(EPOCH FROM (${tickets.resolvedAt} - ${tickets.createdAt})) / 60)`
        }).from(tickets).where(and(
          eq(tickets.responsibleDepartmentId, dept.id),
          eq(tickets.status, "resolved"),
          isNotNull(tickets.resolvedAt)
        ));
        const totalTickets = ticketsInDept[0]?.count || 0;
        const resolvedTickets = resolvedInDept[0]?.count || 0;
        const avgMinutes = avgResolutionTime[0]?.avgMinutes || 0;
        let slaCompliance = 0;
        if (totalTickets > 0) {
          const slaCompliantCount = await db.select({ count: count() }).from(tickets).where(and(
            eq(tickets.responsibleDepartmentId, dept.id),
            isNotNull(tickets.resolvedAt),
            sql`EXTRACT(EPOCH FROM (${tickets.resolvedAt} - ${tickets.createdAt}))/3600 <= CASE 
                WHEN LOWER(${tickets.priority}) = 'crítica' OR LOWER(${tickets.priority}) = 'critical' THEN 4
                WHEN LOWER(${tickets.priority}) = 'alta' OR LOWER(${tickets.priority}) = 'high' THEN 8 
                WHEN LOWER(${tickets.priority}) = 'média' OR LOWER(${tickets.priority}) = 'medium' THEN 24
                ELSE 48 END`
          ));
          slaCompliance = Math.round((slaCompliantCount[0]?.count || 0) / totalTickets * 100);
        }
        departmentPerformance.push({
          name: dept.name,
          totalTickets,
          resolvedTickets,
          resolutionRate: totalTickets > 0 ? Math.round(resolvedTickets / totalTickets * 100) : 0,
          avgResolutionTime: Math.round(avgMinutes / 60 * 10) / 10,
          // Convert to hours
          slaCompliance
        });
      }
      return departmentPerformance;
    } catch (error) {
      console.error("Error getting department performance report:", error);
      return [];
    }
  }
  async getUserPerformanceReport(filters = {}) {
    try {
      const activeUsers = await db.select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        departmentId: users.departmentId
      }).from(users).where(and(
        eq(users.isActive, true),
        eq(users.isBlocked, false),
        filters.departmentId && filters.departmentId !== "all" ? eq(users.departmentId, filters.departmentId) : sql`TRUE`
      ));
      const userPerformance = [];
      for (const user of activeUsers) {
        const assignedTickets = await db.select({ count: count() }).from(tickets).where(eq(tickets.assignedTo, user.id));
        const resolvedTickets = await db.select({ count: count() }).from(tickets).where(and(
          eq(tickets.assignedTo, user.id),
          or(eq(tickets.status, "resolved"), eq(tickets.status, "closed"))
        ));
        const avgResolutionTime = await db.select({
          avgMinutes: sql`ROUND(AVG(EXTRACT(EPOCH FROM (${tickets.resolvedAt} - ${tickets.createdAt}))/60), 2)`
        }).from(tickets).where(and(
          eq(tickets.assignedTo, user.id),
          isNotNull(tickets.resolvedAt),
          or(eq(tickets.status, "resolved"), eq(tickets.status, "closed"))
        ));
        let departmentName = "N/A";
        if (user.departmentId) {
          const dept = await db.select({ name: departments.name }).from(departments).where(eq(departments.id, user.departmentId)).limit(1);
          departmentName = dept[0]?.name || "N/A";
        }
        const totalAssigned = assignedTickets[0]?.count || 0;
        const totalResolved = resolvedTickets[0]?.count || 0;
        const avgMinutes = avgResolutionTime[0]?.avgMinutes || 0;
        userPerformance.push({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: departmentName,
          totalTickets: totalAssigned,
          resolvedTickets: totalResolved,
          tickets: totalAssigned,
          resolved: totalResolved,
          efficiency: totalAssigned > 0 ? Math.round(totalResolved / totalAssigned * 100) : 0,
          avgResolutionTime: avgMinutes > 0 ? Math.round(avgMinutes / 60 * 10) / 10 : null
          // Converter para horas
        });
      }
      return userPerformance.sort((a, b) => b.efficiency - a.efficiency);
    } catch (error) {
      console.error("Error getting user performance report:", error);
      return [];
    }
  }
  async getTicketVolumeTrendsReport(filters = {}) {
    try {
      const last7Days = [];
      const now = /* @__PURE__ */ new Date();
      for (let i = 6; i >= 0; i--) {
        const date = /* @__PURE__ */ new Date();
        date.setDate(now.getDate() - i);
        date.setHours(0, 0, 0, 0);
        const nextDay = new Date(date);
        nextDay.setDate(date.getDate() + 1);
        const createdCount = await db.select({ count: count() }).from(tickets).where(and(
          gte(tickets.createdAt, date),
          lt(tickets.createdAt, nextDay)
        ));
        const resolvedCount = await db.select({ count: count() }).from(tickets).where(and(
          gte(tickets.resolvedAt, date),
          lt(tickets.resolvedAt, nextDay),
          isNotNull(tickets.resolvedAt)
        ));
        last7Days.push({
          date: date.toISOString().split("T")[0],
          created: createdCount[0]?.count || 0,
          resolved: resolvedCount[0]?.count || 0
        });
      }
      const totalWeek = last7Days.reduce((sum, day) => sum + day.created, 0);
      const totalResolved = last7Days.reduce((sum, day) => sum + day.resolved, 0);
      const dailyAverage = Math.round(totalWeek / 7 * 10) / 10;
      return {
        dailyData: last7Days,
        summary: {
          totalWeek,
          totalResolved,
          dailyAverage
        }
      };
    } catch (error) {
      console.error("Error getting ticket volume trends report:", error);
      return {
        dailyData: [],
        summary: { totalWeek: 0, totalResolved: 0, dailyAverage: 0 }
      };
    }
  }
  async getTicketVolumeMonthlyReport(filters = {}) {
    try {
      const last6Months = [];
      const now = /* @__PURE__ */ new Date();
      for (let i = 5; i >= 0; i--) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const nextMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1);
        const createdCount = await db.select({ count: count() }).from(tickets).where(and(
          gte(tickets.createdAt, monthDate),
          lt(tickets.createdAt, nextMonth)
        ));
        const resolvedCount = await db.select({ count: count() }).from(tickets).where(and(
          gte(tickets.resolvedAt, monthDate),
          lt(tickets.resolvedAt, nextMonth),
          isNotNull(tickets.resolvedAt)
        ));
        const monthName = monthDate.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });
        last6Months.push({
          month: monthName,
          created: createdCount[0]?.count || 0,
          resolved: resolvedCount[0]?.count || 0
        });
      }
      const totalMonths = last6Months.reduce((sum, month) => sum + month.created, 0);
      const totalResolved = last6Months.reduce((sum, month) => sum + month.resolved, 0);
      const monthlyAverage = Math.round(totalMonths / 6 * 10) / 10;
      return {
        monthlyData: last6Months,
        summary: {
          totalSemester: totalMonths,
          totalResolved,
          monthlyAverage
        }
      };
    } catch (error) {
      console.error("Error getting ticket volume monthly report:", error);
      return {
        monthlyData: [],
        summary: { totalSemester: 0, totalResolved: 0, monthlyAverage: 0 }
      };
    }
  }
  async getSatisfactionAnalysisReport(filters = {}) {
    try {
      const avgRating = await db.select({
        avgRating: sql`ROUND(AVG(${ticketRatings.rating}), 1)`,
        totalRatings: count()
      }).from(ticketRatings);
      const distributionQuery = await db.select({
        rating: ticketRatings.rating,
        count: count()
      }).from(ticketRatings).groupBy(ticketRatings.rating);
      const totalRatings = avgRating[0]?.totalRatings || 0;
      const averageRating = avgRating[0]?.avgRating || 0;
      const distribution = [1, 2, 3, 4, 5].map((rating) => {
        const found = distributionQuery.find((d) => d.rating === rating);
        const count2 = found?.count || 0;
        return {
          stars: rating,
          count: count2,
          percentage: totalRatings > 0 ? Math.round(count2 / totalRatings * 100) : 0
        };
      });
      const recentFeedback = await db.select({
        rating: ticketRatings.rating,
        feedback: ticketRatings.feedback,
        ticketId: ticketRatings.ticketId
      }).from(ticketRatings).where(isNotNull(ticketRatings.feedback)).orderBy(desc(ticketRatings.createdAt)).limit(5);
      return {
        averageRating,
        totalRatings,
        distribution,
        recentFeedback: recentFeedback.map((item, index) => ({
          id: index,
          customerName: `Cliente ${index + 1}`,
          rating: item.rating,
          comment: item.feedback || "Sem coment\xE1rio"
        }))
      };
    } catch (error) {
      console.error("Error getting satisfaction analysis report:", error);
      return {
        averageRating: 0,
        totalRatings: 0,
        distribution: [1, 2, 3, 4, 5].map((rating) => ({ stars: rating, count: 0, percentage: 0 })),
        recentFeedback: []
      };
    }
  }
  async getAgingAnalysisReport(filters = {}) {
    try {
      const openTickets = await db.select({
        id: tickets.id,
        createdAt: tickets.createdAt
      }).from(tickets).where(or(
        eq(tickets.status, "open"),
        eq(tickets.status, "in_progress"),
        eq(tickets.status, "on_hold")
      ));
      const now = /* @__PURE__ */ new Date();
      let age0to24 = 0, age1to3 = 0, age3to7 = 0, age7plus = 0;
      for (const ticket of openTickets) {
        const ageHours = (now.getTime() - new Date(ticket.createdAt).getTime()) / (1e3 * 60 * 60);
        if (ageHours <= 24) age0to24++;
        else if (ageHours <= 72) age1to3++;
        else if (ageHours <= 168) age3to7++;
        else age7plus++;
      }
      const total = openTickets.length;
      return [
        {
          name: "0-24h",
          value: total > 0 ? Math.round(age0to24 / total * 100) : 0,
          count: age0to24,
          color: "#22c55e"
        },
        {
          name: "1-3 dias",
          value: total > 0 ? Math.round(age1to3 / total * 100) : 0,
          count: age1to3,
          color: "#eab308"
        },
        {
          name: "3-7 dias",
          value: total > 0 ? Math.round(age3to7 / total * 100) : 0,
          count: age3to7,
          color: "#f97316"
        },
        {
          name: "7+ dias",
          value: total > 0 ? Math.round(age7plus / total * 100) : 0,
          count: age7plus,
          color: "#ef4444"
        }
      ];
    } catch (error) {
      console.error("Error getting aging analysis report:", error);
      return [
        { name: "0-24h", value: 0, count: 0, color: "#22c55e" },
        { name: "1-3 dias", value: 0, count: 0, color: "#eab308" },
        { name: "3-7 dias", value: 0, count: 0, color: "#f97316" },
        { name: "7+ dias", value: 0, count: 0, color: "#ef4444" }
      ];
    }
  }
  async getResolutionTimeAnalysisReport(filters = {}) {
    try {
      const resolvedTickets = await db.select({
        createdAt: tickets.createdAt,
        resolvedAt: tickets.resolvedAt,
        priority: tickets.priority
      }).from(tickets).where(and(
        eq(tickets.status, "resolved"),
        isNotNull(tickets.resolvedAt)
      )).limit(100);
      const resolutionTimes = resolvedTickets.map((ticket) => {
        const created = new Date(ticket.createdAt);
        const resolved = new Date(ticket.resolvedAt);
        const hoursToResolve = (resolved.getTime() - created.getTime()) / (1e3 * 60 * 60);
        return {
          hours: Math.round(hoursToResolve * 10) / 10,
          priority: ticket.priority
        };
      });
      const avgResolutionTime = resolutionTimes.reduce((sum, rt) => sum + rt.hours, 0) / resolutionTimes.length || 0;
      const priorityBreakdown = {
        critical: resolutionTimes.filter((rt) => rt.priority?.toLowerCase() === "critical" || rt.priority === "Cr\xEDtica").map((rt) => rt.hours),
        high: resolutionTimes.filter((rt) => rt.priority?.toLowerCase() === "high" || rt.priority === "Alta").map((rt) => rt.hours),
        medium: resolutionTimes.filter((rt) => rt.priority?.toLowerCase() === "medium" || rt.priority === "M\xE9dia").map((rt) => rt.hours),
        low: resolutionTimes.filter((rt) => rt.priority?.toLowerCase() === "low" || rt.priority === "Baixa").map((rt) => rt.hours)
      };
      return {
        averageResolutionTime: Math.round(avgResolutionTime * 10) / 10,
        totalResolvedTickets: resolutionTimes.length,
        priorityAverages: {
          critical: priorityBreakdown.critical.length > 0 ? Math.round(priorityBreakdown.critical.reduce((a, b) => a + b, 0) / priorityBreakdown.critical.length * 10) / 10 : 0,
          high: priorityBreakdown.high.length > 0 ? Math.round(priorityBreakdown.high.reduce((a, b) => a + b, 0) / priorityBreakdown.high.length * 10) / 10 : 0,
          medium: priorityBreakdown.medium.length > 0 ? Math.round(priorityBreakdown.medium.reduce((a, b) => a + b, 0) / priorityBreakdown.medium.length * 10) / 10 : 0,
          low: priorityBreakdown.low.length > 0 ? Math.round(priorityBreakdown.low.reduce((a, b) => a + b, 0) / priorityBreakdown.low.length * 10) / 10 : 0
        }
      };
    } catch (error) {
      console.error("Error getting resolution time analysis report:", error);
      return {
        averageResolutionTime: 0,
        totalResolvedTickets: 0,
        priorityAverages: { critical: 0, high: 0, medium: 0, low: 0 }
      };
    }
  }
  async getPriorityDistributionReport(filters = {}) {
    try {
      const priorityStats = await db.select({
        priority: tickets.priority,
        count: count()
      }).from(tickets).groupBy(tickets.priority);
      const total = priorityStats.reduce((sum, stat) => sum + (stat.count || 0), 0);
      return priorityStats.map((stat) => ({
        name: this.translatePriority(stat.priority || "unknown"),
        value: stat.count || 0,
        percentage: total > 0 ? Math.round((stat.count || 0) / total * 100) : 0,
        color: this.getPriorityColor(stat.priority || "unknown")
      }));
    } catch (error) {
      console.error("Error getting priority distribution report:", error);
      return [];
    }
  }
  async getStatusDistributionReport(filters = {}) {
    try {
      const statusStats = await db.select({
        status: tickets.status,
        count: count()
      }).from(tickets).groupBy(tickets.status);
      const statusDistribution = statusStats.map((stat) => ({
        name: this.translateStatus(stat.status),
        value: stat.count,
        color: this.getStatusColor(stat.status)
      }));
      return statusDistribution;
    } catch (error) {
      console.error("Error getting status distribution report:", error);
      return [
        { name: "Abertos", value: 0, color: "#dc2626" },
        { name: "Em Progresso", value: 0, color: "#3b82f6" },
        { name: "Pausados", value: 0, color: "#f59e0b" },
        { name: "Resolvidos", value: 0, color: "#059669" }
      ];
    }
  }
  translateStatus(status) {
    const statusMap = {
      "open": "Abertos",
      "in_progress": "Em Progresso",
      "on_hold": "Pausados",
      "resolved": "Resolvidos"
    };
    return statusMap[status] || status;
  }
  translatePriority(priority) {
    const priorityMap = {
      "critical": "Cr\xEDtica",
      "high": "Alta",
      "medium": "M\xE9dia",
      "low": "Baixa"
    };
    return priorityMap[priority] || priority;
  }
  getPriorityColor(priority) {
    const colorMap = {
      "critical": "#dc2626",
      // Vermelho
      "high": "#f59e0b",
      // Laranja/Amarelo
      "medium": "#3b82f6",
      // Azul
      "low": "#10b981"
      // Verde
    };
    return colorMap[priority] || "#6b7280";
  }
  getStatusColor(status) {
    const colorMap = {
      "open": "#dc2626",
      // Vermelho
      "in_progress": "#3b82f6",
      // Azul
      "on_hold": "#f59e0b",
      // Amarelo
      "resolved": "#059669",
      // Verde
      "rejected": "#ef4444",
      // Vermelho escuro
      "test": "#8b5cf6",
      // Roxo
      "pending": "#f97316"
      // Laranja
    };
    return colorMap[status] || "#6b7280";
  }
  // ================================
  // SERVICE ORDER OPERATIONS
  // ================================
  async createServiceOrder(orderData) {
    try {
      const [order] = await db.insert(serviceOrders).values(orderData).returning();
      return order;
    } catch (error) {
      console.error("Error creating service order:", error);
      throw error;
    }
  }
  async getServiceOrder(id) {
    try {
      const [order] = await db.select().from(serviceOrders).where(eq(serviceOrders.id, id));
      return order;
    } catch (error) {
      console.error("Error getting service order:", error);
      throw error;
    }
  }
  async getServiceOrderByTicket(ticketId) {
    try {
      const [order] = await db.select().from(serviceOrders).where(eq(serviceOrders.ticketId, ticketId));
      return order;
    } catch (error) {
      console.error("Error getting service order by ticket:", error);
      throw error;
    }
  }
  async updateServiceOrder(id, updates) {
    try {
      const [order] = await db.update(serviceOrders).set(updates).where(eq(serviceOrders.id, id)).returning();
      return order;
    } catch (error) {
      console.error("Error updating service order:", error);
      throw error;
    }
  }
  async getAllServiceOrders() {
    try {
      return await db.select().from(serviceOrders).orderBy(desc(serviceOrders.createdAt));
    } catch (error) {
      console.error("Error getting all service orders:", error);
      throw error;
    }
  }
  // ================================
  // EMAIL CONFIGURATION OPERATIONS
  // ================================
  async getEmailConfig() {
    try {
      const [config] = await db.select().from(emailConfig).orderBy(desc(emailConfig.createdAt)).limit(1);
      return config;
    } catch (error) {
      console.error("Error getting email config:", error);
      throw error;
    }
  }
  async createEmailConfig(configData) {
    try {
      const [config] = await db.insert(emailConfig).values(configData).returning();
      return config;
    } catch (error) {
      console.error("Error creating email config:", error);
      throw error;
    }
  }
  async updateEmailConfig(id, updates) {
    try {
      const [config] = await db.update(emailConfig).set(updates).where(eq(emailConfig.id, id)).returning();
      return config;
    } catch (error) {
      console.error("Error updating email config:", error);
      throw error;
    }
  }
  async getActiveEmailConfig() {
    try {
      const [config] = await db.select().from(emailConfig).where(eq(emailConfig.isActive, true)).orderBy(desc(emailConfig.createdAt)).limit(1);
      return config;
    } catch (error) {
      console.error("Error getting active email config:", error);
      throw error;
    }
  }
  // ================================
  // ALLOWED DOMAINS MANAGEMENT
  // ================================
  async getAllowedDomains() {
    try {
      return await db.select().from(allowedDomains).orderBy(desc(allowedDomains.createdAt));
    } catch (error) {
      console.error("Error getting allowed domains:", error);
      throw error;
    }
  }
  async getAllowedDomain(id) {
    try {
      const [domain] = await db.select().from(allowedDomains).where(eq(allowedDomains.id, id));
      return domain;
    } catch (error) {
      console.error("Error getting allowed domain:", error);
      throw error;
    }
  }
  async createAllowedDomain(domainData) {
    try {
      const [domain] = await db.insert(allowedDomains).values(domainData).returning();
      return domain;
    } catch (error) {
      console.error("Error creating allowed domain:", error);
      throw error;
    }
  }
  async updateAllowedDomain(id, updates) {
    try {
      const [domain] = await db.update(allowedDomains).set({ ...updates, updatedAt: /* @__PURE__ */ new Date() }).where(eq(allowedDomains.id, id)).returning();
      return domain;
    } catch (error) {
      console.error("Error updating allowed domain:", error);
      throw error;
    }
  }
  async deleteAllowedDomain(id) {
    try {
      await db.delete(allowedDomains).where(eq(allowedDomains.id, id));
      return true;
    } catch (error) {
      console.error("Error deleting allowed domain:", error);
      return false;
    }
  }
  async isDomainAllowed(domain) {
    try {
      const normalizedDomain = domain.toLowerCase().trim();
      const [result] = await db.select().from(allowedDomains).where(and(
        eq(sql`LOWER(${allowedDomains.domain})`, normalizedDomain),
        eq(allowedDomains.isActive, true)
      )).limit(1);
      return !!result;
    } catch (error) {
      console.error("Error checking if domain is allowed:", error);
      return false;
    }
  }
  // ====================================================================
  // MODULAR PERMISSIONS OPERATIONS
  // ====================================================================
  async getSystemModules() {
    try {
      const modules = await db.select().from(systemModules).where(eq(systemModules.isActive, true)).orderBy(asc(systemModules.order));
      return modules;
    } catch (error) {
      console.error("Error getting system modules:", error);
      throw error;
    }
  }
  async getModulePermissionsByRole(roleId) {
    try {
      const permissions = await db.select({
        id: moduleRolePermissions.id,
        roleId: moduleRolePermissions.roleId,
        moduleId: moduleRolePermissions.moduleId,
        canView: moduleRolePermissions.canView,
        canCreate: moduleRolePermissions.canCreate,
        canEdit: moduleRolePermissions.canEdit,
        canDelete: moduleRolePermissions.canDelete,
        canManage: moduleRolePermissions.canManage,
        moduleKey: systemModules.key,
        moduleName: systemModules.name,
        moduleIcon: systemModules.icon,
        moduleRoute: systemModules.route,
        moduleOrder: systemModules.order
      }).from(moduleRolePermissions).leftJoin(systemModules, eq(moduleRolePermissions.moduleId, systemModules.id)).where(eq(moduleRolePermissions.roleId, roleId)).orderBy(asc(systemModules.order));
      return permissions;
    } catch (error) {
      console.error("Error getting module permissions by role:", error);
      throw error;
    }
  }
  async updateModulePermission(roleId, moduleId, permissions) {
    try {
      const [existing] = await db.select().from(moduleRolePermissions).where(and(
        eq(moduleRolePermissions.roleId, roleId),
        eq(moduleRolePermissions.moduleId, moduleId)
      )).limit(1);
      if (existing) {
        const [updated] = await db.update(moduleRolePermissions).set({ ...permissions, updatedAt: /* @__PURE__ */ new Date() }).where(and(
          eq(moduleRolePermissions.roleId, roleId),
          eq(moduleRolePermissions.moduleId, moduleId)
        )).returning();
        return updated;
      } else {
        const [created] = await db.insert(moduleRolePermissions).values({
          roleId,
          moduleId,
          canView: permissions.canView ?? false,
          canCreate: permissions.canCreate ?? false,
          canEdit: permissions.canEdit ?? false,
          canDelete: permissions.canDelete ?? false,
          canManage: permissions.canManage ?? false
        }).returning();
        return created;
      }
    } catch (error) {
      console.error("Error updating module permission:", error);
      throw error;
    }
  }
  async getUserModulePermissions(userId) {
    try {
      const user = await this.getUser(userId);
      if (!user) {
        return { modules: [], role: null };
      }
      const permissions = await this.getModulePermissionsByRole(user.role);
      const modulesMap = {};
      permissions.forEach((perm) => {
        if (perm.moduleKey) {
          modulesMap[perm.moduleKey] = {
            canView: perm.canView,
            canCreate: perm.canCreate,
            canEdit: perm.canEdit,
            canDelete: perm.canDelete,
            canManage: perm.canManage,
            name: perm.moduleName,
            icon: perm.moduleIcon,
            route: perm.moduleRoute
          };
        }
      });
      return {
        modules: modulesMap,
        role: user.role,
        roleId: user.role
      };
    } catch (error) {
      console.error("Error getting user module permissions:", error);
      throw error;
    }
  }
};
var storage = new DatabaseStorage();

export {
  DatabaseStorage,
  storage
};
