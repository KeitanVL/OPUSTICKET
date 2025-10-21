// Permission system definitions - APENAS FUNCIONALIDADES REAIS
export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[]; // Permission IDs
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string; // Role ID
  permissions: string[]; // Effective permissions
}

// System Resources - APENAS OS QUE EXISTEM
export const RESOURCES = {
  TICKETS: 'tickets',
  USERS: 'users', 
  REPORTS: 'reports',
  DEPARTMENTS: 'departments',
  CATEGORIES: 'categories',
  SUBCATEGORIES: 'subcategories',
  CUSTOM_FIELDS: 'custom_fields',
  SLA: 'sla',
  AUTOMATION: 'automation',
  APPROVALS: 'approvals',
  DASHBOARD: 'dashboard',
  ANALYTICS: 'analytics',
  SYSTEM: 'system'
} as const;

// System Actions
export const ACTIONS = {
  CREATE: 'create',
  READ: 'read',
  UPDATE: 'update',
  DELETE: 'delete',
  MANAGE: 'manage'
} as const;

// Sistema de permissões SIMPLES por MÓDULO
export const SYSTEM_PERMISSIONS: Permission[] = [
  // TICKETS
  { id: 'tickets_view', name: 'Ver Tickets', resource: 'tickets', action: 'read', description: 'Visualizar tickets' },
  { id: 'tickets_create', name: 'Criar Tickets', resource: 'tickets', action: 'create', description: 'Criar novos tickets' },
  { id: 'tickets_edit', name: 'Editar Tickets', resource: 'tickets', action: 'update', description: 'Editar tickets' },
  { id: 'tickets_delete', name: 'Deletar Tickets', resource: 'tickets', action: 'delete', description: 'Deletar tickets' },

  // USUÁRIOS
  { id: 'users_view', name: 'Ver Usuários', resource: 'users', action: 'read', description: 'Visualizar usuários' },
  { id: 'users_create', name: 'Criar Usuários', resource: 'users', action: 'create', description: 'Criar novos usuários' },
  { id: 'users_edit', name: 'Editar Usuários', resource: 'users', action: 'update', description: 'Editar usuários' },
  { id: 'users_delete', name: 'Deletar Usuários', resource: 'users', action: 'delete', description: 'Deletar usuários' },

  // DEPARTAMENTOS
  { id: 'departments_view', name: 'Ver Departamentos', resource: 'departments', action: 'read', description: 'Visualizar departamentos' },
  { id: 'departments_manage', name: 'Gerenciar Departamentos', resource: 'departments', action: 'manage', description: 'Criar/editar/deletar departamentos' },

  // CATEGORIAS
  { id: 'categories_view', name: 'Ver Categorias', resource: 'categories', action: 'read', description: 'Visualizar categorias' },
  { id: 'categories_manage', name: 'Gerenciar Categorias', resource: 'categories', action: 'manage', description: 'Criar/editar/deletar categorias' },

  // RELATÓRIOS
  { id: 'reports_view', name: 'Ver Relatórios', resource: 'reports', action: 'read', description: 'Acessar relatórios' },
  { id: 'reports_export', name: 'Exportar Relatórios', resource: 'reports', action: 'manage', description: 'Exportar relatórios' },

  // AUTOMAÇÃO
  { id: 'automation_view', name: 'Ver Automação', resource: 'automation', action: 'read', description: 'Acessar automação' },
  { id: 'automation_manage', name: 'Gerenciar Automação', resource: 'automation', action: 'manage', description: 'Criar/editar regras' },

  // APROVAÇÕES
  { id: 'approvals_view', name: 'Ver Aprovações', resource: 'approvals', action: 'read', description: 'Acessar aprovações' },
  { id: 'approvals_process', name: 'Processar Aprovações', resource: 'approvals', action: 'manage', description: 'Aprovar/rejeitar' },

  // SLA
  { id: 'sla_view', name: 'Ver SLA', resource: 'sla', action: 'read', description: 'Visualizar SLA' },
  { id: 'sla_manage', name: 'Gerenciar SLA', resource: 'sla', action: 'manage', description: 'Configurar SLA' },

  // SISTEMA
  { id: 'system_admin', name: 'Administrador do Sistema', resource: 'system', action: 'manage', description: 'Acesso total' },
  { id: 'system_settings', name: 'Configurações', resource: 'system', action: 'manage', description: 'Gerenciar configurações' },
  { id: 'system_roles', name: 'Gerenciar Funções', resource: 'system', action: 'manage', description: 'Criar/editar funções' }
];

// Default roles com as novas permissões por módulo
export const DEFAULT_ROLES: Role[] = [
  {
    id: 'solicitante',
    name: 'Solicitante',
    description: 'Usuário básico - apenas criar tickets',
    permissions: []
  },
  {
    id: 'atendente',
    name: 'Atendente',
    description: 'Atendimento básico de tickets',
    permissions: [
      'tickets_view',
      'tickets_create', 
      'tickets_edit'
    ]
  },
  {
    id: 'supervisor', 
    name: 'Supervisor',
    description: 'Supervisão de departamento',
    permissions: [
      'tickets_view',
      'tickets_create',
      'tickets_edit',
      'users_view',
      'departments_view',
      'categories_view',
      'reports_view',
      'reports_export',
      'approvals_view',
      'approvals_process',
      'sla_view'
    ]
  },
  {
    id: 'administrador',
    name: 'Administrador',
    description: 'Acesso total ao sistema',
    permissions: SYSTEM_PERMISSIONS.map(p => p.id)
  }
];

export type PermissionId = typeof SYSTEM_PERMISSIONS[number]['id'];
export type ResourceType = typeof RESOURCES[keyof typeof RESOURCES];
export type ActionType = typeof ACTIONS[keyof typeof ACTIONS];