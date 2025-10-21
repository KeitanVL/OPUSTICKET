import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Definir hierarquia de roles - ordem importa para prioridade
export const roleEnum = pgEnum('user_role', ['solicitante', 'atendente', 'supervisor', 'administrador']);

// Departments/Workgroups table
export const departments = pgTable("departments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  description: text("description"),
  isRequester: boolean("is_requester").default(true).notNull(), // Pode solicitar tickets
  isResponsible: boolean("is_responsible").default(true).notNull(), // Pode atender tickets
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role").notNull().default("solicitante"), // admin, supervisor, atendente, solicitante
  departmentId: varchar("department_id").references(() => departments.id),
  isActive: boolean("is_active").default(true).notNull(), // Para bloquear/desbloquear usuários
  isBlocked: boolean("is_blocked").default(false).notNull(), // Status de bloqueio
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const tickets = pgTable("tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketNumber: text("ticket_number").notNull().unique(),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  status: text("status").notNull().default("open"), // open, in_progress, resolved, closed
  priority: text("priority").notNull().default("medium"), // low, medium, high, critical
  categoryId: varchar("category_id").references(() => categories.id), // ID da categoria
  subcategoryId: varchar("subcategory_id").references(() => subcategories.id), // ID da subcategoria
  tags: text("tags").array(), // Array de tags para categorização adicional
  // Sistema de aprovação
  approvalStatus: text("approval_status").default("none"), // none, pending, approved, rejected
  approvalRequiredBy: varchar("approval_required_by").references(() => users.id), // Quem deve aprovar
  approvalRequestedAt: timestamp("approval_requested_at"), // Quando foi solicitada a aprovação
  approvedBy: varchar("approved_by").references(() => users.id), // Quem aprovou
  approvedAt: timestamp("approved_at"), // Quando foi aprovado
  approvalComments: text("approval_comments"), // Comentários da aprovação/rejeição
  // Informações detalhadas do solicitante
  requesterName: text("requester_name"), // Nome completo do solicitante
  requesterEmail: text("requester_email"), // E-mail do solicitante
  requesterPhone: text("requester_phone"), // Telefone do solicitante
  // Dados completos do formulário original como JSON
  formData: text("form_data"), // JSON com todas as respostas do formulário original
  requesterDepartmentId: varchar("requester_department_id").references(() => departments.id), // Departamento do solicitante (informativo)
  responsibleDepartmentId: varchar("responsible_department_id").references(() => departments.id), // Departamento responsível (determina categorização)
  createdBy: varchar("created_by").references(() => users.id).notNull(),
  assignedTo: varchar("assigned_to").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at"),
  pauseReason: text("pause_reason"), // Motivo da pausa quando status = on_hold
  pausedAt: timestamp("paused_at"), // Data/hora quando foi pausado
  totalPausedMinutes: integer("total_paused_minutes").default(0).notNull(), // Tempo total pausado acumulado em minutos
  slaProgressPercent: integer("sla_progress_percent").default(0), // Progresso SLA quando pausado/resolvido
});

export const comments = pgTable("comments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => tickets.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  content: text("content").notNull(),
  isSystem: boolean("is_system").default(false).notNull(), // Para comentários automáticos do sistema
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const attachments = pgTable("attachments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => tickets.id).notNull(),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size").notNull(),
  fileType: text("file_type").notNull(),
  filePath: text("file_path").notNull(),
  uploadedBy: varchar("uploaded_by").references(() => users.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Categories table linked to departments
export const categories = pgTable("categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  description: text("description"),
  departmentId: varchar("department_id").references(() => departments.id),
  slaHours: integer("sla_hours").default(24), // SLA deadline in hours
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Subcategories table - nova estrutura hierárquica
export const subcategories = pgTable("subcategories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  description: text("description"),
  categoryId: varchar("category_id").references(() => categories.id, { onDelete: 'cascade' }).notNull(),
  departmentId: varchar("department_id").references(() => departments.id),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Status Configuration table
export const statusConfig = pgTable("status_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(), // Nome do status (ex: "Aberto", "Em Andamento", "Resolvido")
  value: text("value").notNull().unique(), // Valor técnico (ex: "open", "in_progress", "resolved")
  color: text("color").notNull().default("#6b7280"), // Cor hexadecimal para exibição
  order: integer("order").notNull().default(0), // Ordem de exibição
  isActive: boolean("is_active").default(true),
  isDefault: boolean("is_default").default(false), // Status padrão para novos tickets
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Priority Configuration table
export const priorityConfig = pgTable("priority_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(), // Nome da prioridade (ex: "Crítica", "Alta", "Média", "Baixa")
  value: text("value").notNull().unique(), // Valor técnico (ex: "critical", "high", "medium", "low")
  color: text("color").notNull().default("#6b7280"), // Cor hexadecimal para exibição
  slaHours: integer("sla_hours").notNull().default(24), // SLA em horas para esta prioridade
  order: integer("order").notNull().default(0), // Ordem de exibição
  isActive: boolean("is_active").default(true),
  isDefault: boolean("is_default").default(false), // Prioridade padrão para novos tickets
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// SLA Rules table
export const slaRules = pgTable("sla_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  departmentId: varchar("department_id").references(() => departments.id), // Nullable - applies to all departments if null
  subcategoryId: varchar("subcategory_id").references(() => subcategories.id), // Nullable - for subcategory-based SLAs
  category: text("category"), // Nullable - applies to all categories if null
  priority: text("priority"), // low, medium, high, critical - nullable for non-priority based SLAs
  resolutionTime: integer("resolution_time").notNull().default(48), // Resolution time in hours (only field needed)
  escalationRules: text("escalation_rules"), // JSON string with escalation configuration
  isActive: boolean("is_active").default(true),
  isDefault: boolean("is_default").default(false), // Mark as default SLA rule
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// SLA Configuration table
export const slaConfig = pgTable("sla_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  categoryId: varchar("category_id").references(() => categories.id),
  priority: text("priority"), // critical, high, medium, low
  responseTimeHours: integer("response_time_hours").notNull().default(4),
  resolutionTimeHours: integer("resolution_time_hours").notNull().default(24),
  escalationRules: text("escalation_rules"), // JSON string with escalation rules
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Custom Fields table - agora vinculados à subcategoria
export const customFields = pgTable("custom_fields", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  subcategoryId: varchar("subcategory_id").references(() => subcategories.id, { onDelete: 'cascade' }).notNull(),
  departmentId: varchar("department_id").references(() => departments.id).notNull(), // Departamento que atende
  name: text("name").notNull(), // Nome do campo (ex: "Número do Patrimônio", "Setor do Equipamento")
  type: text("type").notNull().default("text"), // text, select, number, email, phone, date, checkbox
  required: boolean("required").default(false),
  placeholder: text("placeholder"),
  options: text("options").array(), // Para campos tipo select
  order: integer("order").notNull().default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Custom Field Values table - stores the actual values for each ticket
export const customFieldValues = pgTable("custom_field_values", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => tickets.id).notNull(),
  customFieldId: varchar("custom_field_id").references(() => customFields.id).notNull(),
  value: text("value").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Insert schemas
export const insertDepartmentSchema = createInsertSchema(departments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTicketSchema = createInsertSchema(tickets).omit({
  id: true,
  ticketNumber: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
  pausedAt: true, // Omitir pausedAt pois será setado automaticamente
}).extend({
  // Allow categoryId and subcategoryId to be optional strings
  categoryId: z.string().optional().nullable(),
  subcategoryId: z.string().optional().nullable(),
});

export const insertCustomFieldSchema = createInsertSchema(customFields).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCustomFieldValueSchema = createInsertSchema(customFieldValues).omit({
  id: true,
  createdAt: true,
});

// Schema para subcategorias
export const insertSubcategorySchema = createInsertSchema(subcategories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
  createdAt: true,
});

export const insertAttachmentSchema = createInsertSchema(attachments).omit({
  id: true,
  createdAt: true,
});

export const insertCategorySchema = createInsertSchema(categories).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertStatusConfigSchema = createInsertSchema(statusConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPriorityConfigSchema = createInsertSchema(priorityConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSlaRuleSchema = createInsertSchema(slaRules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Custom types that are not inferred from tables

export interface TicketWithDetails extends Ticket {
  createdByUser?: User;
  assignedToUser?: User | null;
  department?: Department;
  requesterDepartment?: Department;
  responsibleDepartment?: Department;
  comments?: Array<Comment & { user: User }>;
  attachments?: Attachment[];
  slaStatus?: 'met' | 'at_risk' | 'violated';
  slaHoursRemaining?: number;
  slaHoursTotal?: number;
  slaSource?: string;
}

// Export types
export type Department = typeof departments.$inferSelect;
export type User = typeof users.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type Attachment = typeof attachments.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Subcategory = typeof subcategories.$inferSelect;
export type StatusConfig = typeof statusConfig.$inferSelect;
export type PriorityConfig = typeof priorityConfig.$inferSelect;
export type SlaRule = typeof slaRules.$inferSelect;
export type CustomField = typeof customFields.$inferSelect;
export type CustomFieldValue = typeof customFieldValues.$inferSelect;
export type SystemRole = typeof systemRoles.$inferSelect;
export type SystemPermission = typeof systemPermissions.$inferSelect;
export type RolePermission = typeof rolePermissions.$inferSelect;
export type InsertSystemRole = typeof systemRoles.$inferInsert;
export type InsertSystemPermission = typeof systemPermissions.$inferInsert;
export type InsertRolePermission = typeof rolePermissions.$inferInsert;

export type InsertDepartment = z.infer<typeof insertDepartmentSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type InsertComment = z.infer<typeof insertCommentSchema>;
export type InsertAttachment = z.infer<typeof insertAttachmentSchema>;
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type InsertSubcategory = z.infer<typeof insertSubcategorySchema>;
export type InsertStatusConfig = z.infer<typeof insertStatusConfigSchema>;
export type InsertPriorityConfig = z.infer<typeof insertPriorityConfigSchema>;
export type InsertSlaRule = z.infer<typeof insertSlaRuleSchema>;
export type InsertCustomField = z.infer<typeof insertCustomFieldSchema>;
export type InsertCustomFieldValue = z.infer<typeof insertCustomFieldValueSchema>;

// ====================================================================
// NEW: MODULAR PERMISSIONS SYSTEM
// ====================================================================

// System Modules Table - Defines all modules in the system
export const systemModules = pgTable("system_modules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(), // dashboard, tickets, reports, etc
  name: text("name").notNull(), // Dashboard, Tickets, Relatórios
  description: text("description"),
  icon: text("icon"), // lucide icon name
  route: text("route"), // URL route (can be null for module groups)
  order: integer("order").notNull().default(0),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Module Role Permissions - Controls what each role can do in each module
export const moduleRolePermissions = pgTable("module_role_permissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roleId: varchar("role_id").references(() => systemRoles.id).notNull(),
  moduleId: varchar("module_id").references(() => systemModules.id).notNull(),
  canView: boolean("can_view").default(false).notNull(), // Can see the module
  canCreate: boolean("can_create").default(false).notNull(), // Can create items
  canEdit: boolean("can_edit").default(false).notNull(), // Can edit items
  canDelete: boolean("can_delete").default(false).notNull(), // Can delete items
  canManage: boolean("can_manage").default(false).notNull(), // Full control
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// System roles table for managing custom roles
export const systemRoles = pgTable("system_roles", {
  id: varchar("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("bg-gray-100 text-gray-800"),
  isSystem: boolean("is_system").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// System permissions table
export const systemPermissions = pgTable("system_permissions", {
  id: varchar("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  subcategory: text("subcategory"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Role permissions junction table
export const rolePermissions = pgTable("role_permissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roleId: varchar("role_id").references(() => systemRoles.id).notNull(),
  permissionId: varchar("permission_id").references(() => systemPermissions.id).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Pause reasons table
export const pauseReasons = pgTable("pause_reasons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => tickets.id),
  reason: text("reason").notNull(),
  pausedAt: timestamp("paused_at").defaultNow(),
  pausedBy: varchar("paused_by").references(() => users.id),
  expectedReturnAt: timestamp("expected_return_at"),
  resumedAt: timestamp("resumed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// SLA tracking table for detailed SLA calculations
export const slaTracking = pgTable("sla_tracking", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => tickets.id),
  slaRuleId: varchar("sla_rule_id").references(() => slaRules.id),
  startedAt: timestamp("started_at").defaultNow(),
  pausedAt: timestamp("paused_at"),
  resumedAt: timestamp("resumed_at"),
  completedAt: timestamp("completed_at"),
  totalPausedMinutes: integer("total_paused_minutes").default(0),
  effectiveMinutes: integer("effective_minutes").default(0),
  status: varchar("status").notNull().default("active"), // active, paused, completed, breached
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type PauseReason = typeof pauseReasons.$inferSelect;
export type InsertPauseReason = typeof pauseReasons.$inferInsert;
export type SlaTracking = typeof slaTracking.$inferSelect;
export type InsertSlaTracking = typeof slaTracking.$inferInsert;

// Ticket ratings table for feedback system
export const ticketRatings = pgTable("ticket_ratings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => tickets.id).notNull(),
  rating: integer("rating").notNull(), // 1-5 stars
  feedback: text("feedback"), // Optional text feedback
  ratedBy: varchar("rated_by").references(() => users.id).notNull(),
  ratedAt: timestamp("rated_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type TicketRating = typeof ticketRatings.$inferSelect;
export type InsertTicketRating = typeof ticketRatings.$inferInsert;

export const insertTicketRatingSchema = createInsertSchema(ticketRatings, {
  rating: z.number().min(1).max(5),
  feedback: z.string().optional(),
});

export type InsertTicketRatingInput = z.infer<typeof insertTicketRatingSchema>;

// Update Ticket Schema with pause fields
export const updateTicketSchema = insertTicketSchema.partial().extend({
  pauseReason: z.string().optional(),
  pausedAt: z.string().datetime().optional().nullable(), // Accept ISO datetime string or null
  resolvedAt: z.string().datetime().optional().nullable(), // Accept ISO datetime string or null  
});

export type UpdateTicket = z.infer<typeof updateTicketSchema>;

export type DashboardStats = {
  totalTickets: number;
  openTickets: number;
  resolvedTickets: number;
  resolvedToday: number;
  criticalTickets: number;
  averageResolutionTime: number;
  avgResponseTime: string;
  avgResolutionTime: string;
  totalTicketsChange: string;
  openTicketsChange: string;
  resolvedTodayChange: string;
  avgResponseTimeChange: string;
  satisfactionRate: string;
  slaAtRisk: number;
  closedTickets: number;
};

export type PriorityStats = {
  critical: { count: number; percentage: number };
  high: { count: number; percentage: number };
  medium: { count: number; percentage: number };
  low: { count: number; percentage: number };
};

export type TrendData = {
  date: string;
  created: number;
  resolved: number;
};

// ================================
// AUTOMATION SYSTEM TABLES
// ================================

// Automation Rules table - Sistema simplificado e funcional
export const automationRules = pgTable("automation_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  triggerEvent: text("trigger_event").notNull(), // 'ticket_created', 'ticket_updated', etc.
  conditions: text("conditions").default('[]').notNull(), // JSON string with conditions
  actions: text("actions").default('[]').notNull(), // JSON string with actions
  priority: integer("priority").default(1).notNull(),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Insert schemas for automation
export const insertAutomationRuleSchema = createInsertSchema(automationRules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type AutomationRule = typeof automationRules.$inferSelect;
export type InsertAutomationRule = z.infer<typeof insertAutomationRuleSchema>;

// ================================
// SERVICE ORDER SYSTEM TABLES
// ================================

// Service Orders table - Sistema de Ordem de Serviço
export const serviceOrders = pgTable("service_orders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => tickets.id).notNull(),
  orderNumber: text("order_number").notNull().unique(), // OS-001, OS-002, etc.
  status: text("status").notNull().default("generated"), // generated, sent, delivered
  
  // Dados do ticket copiados para preservar histórico
  ticketNumber: text("ticket_number").notNull(),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  priority: text("priority").notNull(),
  
  // Dados do solicitante
  requesterName: text("requester_name").notNull(),
  requesterEmail: text("requester_email").notNull(),
  requesterDepartment: text("requester_department"),
  
  // Dados do responsável
  assignedToName: text("assigned_to_name"),
  assignedToEmail: text("assigned_to_email"),
  responsibleDepartment: text("responsible_department"),
  
  // Dados da finalização
  resolutionComment: text("resolution_comment"),
  hoursSpent: text("hours_spent"),
  equipmentRemoved: text("equipment_removed"),
  materialsUsed: text("materials_used"),
  
  // SLA e performance
  slaHours: integer("sla_hours"),
  slaStatus: text("sla_status"), // met, at_risk, violated
  
  // Comentários do histórico
  commentsHistory: text("comments_history"), // JSON com histórico de comentários
  
  // Controle de envio por email
  sentToRequester: boolean("sent_to_requester").default(false),
  sentToAssigned: boolean("sent_to_assigned").default(false),
  requesterEmailSentAt: timestamp("requester_email_sent_at"),
  assignedEmailSentAt: timestamp("assigned_email_sent_at"),
  
  // Arquivo PDF
  pdfPath: text("pdf_path"), // Caminho para o arquivo PDF gerado
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Insert schemas for service orders
export const insertServiceOrderSchema = createInsertSchema(serviceOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type ServiceOrder = typeof serviceOrders.$inferSelect;
export type InsertServiceOrder = z.infer<typeof insertServiceOrderSchema>;

// ================================
// EMAIL CONFIGURATION TABLE
// ================================

// Email Configuration table - Configurações de email do sistema
export const emailConfig = pgTable("email_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: text("provider").notNull().default("microsoft"), // 'microsoft' ou 'sendgrid'
  isActive: boolean("is_active").default(true).notNull(),
  
  // Configurações Microsoft Graph
  microsoftClientId: text("microsoft_client_id"),
  microsoftClientSecret: text("microsoft_client_secret"),
  microsoftTenantId: text("microsoft_tenant_id"),
  
  // Configurações SendGrid
  sendgridApiKey: text("sendgrid_api_key"),
  
  // Configurações gerais de email
  senderEmail: text("sender_email").notNull(),
  senderName: text("sender_name").default("TicketFlow"),
  
  // Configurações avançadas
  enableServiceOrderEmails: boolean("enable_service_order_emails").default(true),
  enableNotifications: boolean("enable_notifications").default(true),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Insert schemas for email config
export const insertEmailConfigSchema = createInsertSchema(emailConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type EmailConfig = typeof emailConfig.$inferSelect;
export type InsertEmailConfig = z.infer<typeof insertEmailConfigSchema>;

// ================================
// ALLOWED DOMAINS TABLE
// ================================

// Allowed Domains table - Domínios permitidos para login Microsoft
export const allowedDomains = pgTable("allowed_domains", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  domain: text("domain").notNull().unique(), // ex: "grupoopus.com"
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Insert schemas for allowed domains
export const insertAllowedDomainSchema = createInsertSchema(allowedDomains).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type AllowedDomain = typeof allowedDomains.$inferSelect;
export type InsertAllowedDomain = z.infer<typeof insertAllowedDomainSchema>;

// ====================================================================
// MODULAR PERMISSIONS SYSTEM - Types and Schemas
// ====================================================================

export const insertSystemModuleSchema = createInsertSchema(systemModules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertModuleRolePermissionSchema = createInsertSchema(moduleRolePermissions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type SystemModule = typeof systemModules.$inferSelect;
export type ModuleRolePermission = typeof moduleRolePermissions.$inferSelect;
export type InsertSystemModule = z.infer<typeof insertSystemModuleSchema>;
export type InsertModuleRolePermission = z.infer<typeof insertModuleRolePermissionSchema>;

// Export convenient aliases for existing tables
export const roles = systemRoles;
export const permissions = systemPermissions;
