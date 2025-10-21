import { db } from '../db.js';
import { departments, users, categories, subcategories, statusConfig, priorityConfig, systemRoles, systemPermissions, rolePermissions } from '../../shared/schema.js';
import bcrypt from 'bcryptjs';

export async function seedInitialData() {
  console.log('🌱 Iniciando população do banco de dados...');

  try {
    // 1. Criar departamentos
    console.log('📁 Criando departamentos...');
    const deptIds = {
      ti: 'dept-ti',
      rh: 'dept-rh',
      financeiro: 'dept-financeiro',
      operacional: 'dept-operacional'
    };

    const departmentsData = [
      { id: deptIds.ti, name: 'Tecnologia da Informação', description: 'Suporte técnico e infraestrutura' },
      { id: deptIds.rh, name: 'Recursos Humanos', description: 'Gestão de pessoas e benefícios' },
      { id: deptIds.financeiro, name: 'Financeiro', description: 'Contas a pagar/receber e orçamento' },
      { id: deptIds.operacional, name: 'Operacional', description: 'Processos e operações gerais' }
    ];

    for (const dept of departmentsData) {
      await db.insert(departments).values(dept).onConflictDoNothing();
    }

    // 2. Criar funções/roles
    console.log('👥 Criando funções do sistema...');
    const roleIds = {
      admin: 'role-admin',
      supervisor: 'role-supervisor',
      atendente: 'role-atendente',
      solicitante: 'role-solicitante'
    };

    const rolesData = [
      { id: roleIds.admin, name: 'Administrador', description: 'Acesso total ao sistema' },
      { id: roleIds.supervisor, name: 'Supervisor', description: 'Supervisão de departamento' },
      { id: roleIds.atendente, name: 'Atendente', description: 'Atendimento de tickets' },
      { id: roleIds.solicitante, name: 'Solicitante', description: 'Abertura de tickets' }
    ];

    for (const role of rolesData) {
      await db.insert(systemRoles).values(role).onConflictDoNothing();
    }

    // 3. Criar permissões do sistema
    console.log('🔐 Criando permissões...');
    const permissions = [
      // Usuários
      { code: 'perm_view_users', name: 'Visualizar Usuários', category: 'users' },
      { code: 'perm_create_users', name: 'Criar Usuários', category: 'users' },
      { code: 'perm_edit_users', name: 'Editar Usuários', category: 'users' },
      { code: 'perm_delete_users', name: 'Deletar Usuários', category: 'users' },
      { code: 'perm_manage_user_roles', name: 'Gerenciar Funções de Usuários', category: 'users' },
      { code: 'perm_manage_user_departments', name: 'Gerenciar Departamentos de Usuários', category: 'users' },

      // Tickets
      { code: 'perm_create_tickets', name: 'Criar Tickets', category: 'tickets' },
      { code: 'perm_view_own_tickets', name: 'Ver Próprios Tickets', category: 'tickets' },
      { code: 'perm_view_department_tickets', name: 'Ver Tickets do Departamento', category: 'tickets' },
      { code: 'perm_view_all_tickets', name: 'Ver Todos os Tickets', category: 'tickets' },
      { code: 'perm_edit_own_tickets', name: 'Editar Próprios Tickets', category: 'tickets' },
      { code: 'perm_edit_department_tickets', name: 'Editar Tickets do Departamento', category: 'tickets' },
      { code: 'perm_edit_all_tickets', name: 'Editar Todos os Tickets', category: 'tickets' },
      { code: 'perm_delete_tickets', name: 'Deletar Tickets', category: 'tickets' },
      { code: 'perm_assign_tickets', name: 'Atribuir Tickets', category: 'tickets' },
      { code: 'perm_be_assigned_tickets', name: 'Ser Responsável por Tickets', category: 'tickets' },
      { code: 'perm_change_ticket_status', name: 'Alterar Status de Tickets', category: 'tickets' },
      { code: 'perm_change_ticket_priority', name: 'Alterar Prioridade de Tickets', category: 'tickets' },
      { code: 'perm_add_ticket_comments', name: 'Adicionar Comentários', category: 'tickets' },

      // Departamentos
      { code: 'perm_view_departments', name: 'Visualizar Departamentos', category: 'departments' },
      { code: 'perm_create_departments', name: 'Criar Departamentos', category: 'departments' },
      { code: 'perm_edit_departments', name: 'Editar Departamentos', category: 'departments' },
      { code: 'perm_delete_departments', name: 'Deletar Departamentos', category: 'departments' },
      { code: 'perm_manage_departments', name: 'Gerenciar Departamentos', category: 'departments' },

      // Relatórios
      { code: 'perm_view_basic_reports', name: 'Ver Relatórios Básicos', category: 'reports' },
      { code: 'perm_view_department_reports', name: 'Ver Relatórios do Departamento', category: 'reports' },
      { code: 'perm_view_all_reports', name: 'Ver Todos os Relatórios', category: 'reports' },
      { code: 'perm_export_reports', name: 'Exportar Relatórios', category: 'reports' },
      { code: 'perm_create_custom_reports', name: 'Criar Relatórios Personalizados', category: 'reports' },

      // Sistema
      { code: 'perm_system_admin', name: 'Administração do Sistema', category: 'system' },
      { code: 'perm_manage_roles', name: 'Gerenciar Funções', category: 'system' },
      { code: 'perm_manage_settings', name: 'Gerenciar Configurações', category: 'system' },
      { code: 'perm_manage_sla', name: 'Gerenciar SLA', category: 'system' },
      { code: 'perm_view_system_logs', name: 'Visualizar Logs do Sistema', category: 'system' },
      { code: 'perm_backup_restore', name: 'Backup e Restauração', category: 'system' }
    ];

    for (const permission of permissions) {
      await db.insert(systemPermissions).values({
        id: `perm-${permission.code}`,
        code: permission.code,
        name: permission.name,
        category: permission.category
      }).onConflictDoNothing();
    }

    // 4. Atribuir todas as permissões ao administrador
    console.log('🔑 Atribuindo permissões ao administrador...');
    for (const permission of permissions) {
      await db.insert(rolePermissions).values({
        id: `${roleIds.admin}-${permission.code}`,
        roleId: roleIds.admin,
        permissionId: `perm-${permission.code}`
      }).onConflictDoNothing();
    }

    // 5. Criar usuário administrador
    console.log('👤 Criando usuário administrador...');
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    await db.insert(users).values({
      id: 'user-admin',
      username: 'admin',
      password: hashedPassword,
      name: 'Administrador do Sistema',
      email: 'admin@empresa.com',
      role: 'administrador',
      departmentId: deptIds.ti,
      isActive: true,
      isBlocked: false
    }).onConflictDoNothing();

    // 6. Criar configurações de status
    console.log('📊 Criando configurações de status...');
    const statusConfigs = [
      { name: 'Aberto', value: 'open', color: '#3b82f6', order: 1, isDefault: true },
      { name: 'Em Andamento', value: 'in_progress', color: '#f59e0b', order: 2 },
      { name: 'Pausado', value: 'on_hold', color: '#6b7280', order: 3 },
      { name: 'Resolvido', value: 'resolved', color: '#10b981', order: 4 },
      { name: 'Fechado', value: 'closed', color: '#374151', order: 5 }
    ];

    for (const status of statusConfigs) {
      await db.insert(statusConfig).values(status).onConflictDoNothing();
    }

    // 7. Criar configurações de prioridade
    console.log('⚡ Criando configurações de prioridade...');
    const priorityConfigs = [
      { name: 'Crítica', value: 'critical', color: '#dc2626', order: 1, slaMultiplier: 0.25 },
      { name: 'Alta', value: 'high', color: '#f59e0b', order: 2, slaMultiplier: 0.5 },
      { name: 'Média', value: 'medium', color: '#3b82f6', order: 3, slaMultiplier: 1.0, isDefault: true },
      { name: 'Baixa', value: 'low', color: '#10b981', order: 4, slaMultiplier: 2.0 }
    ];

    for (const priority of priorityConfigs) {
      await db.insert(priorityConfig).values(priority).onConflictDoNothing();
    }

    // 8. Criar categorias de exemplo
    console.log('📂 Criando categorias...');
    const categoriesData = [
      { 
        id: 'cat-ti-hardware',
        name: 'Hardware', 
        description: 'Problemas com equipamentos físicos', 
        departmentId: deptIds.ti, 
        slaHours: 8 
      },
      { 
        id: 'cat-ti-software',
        name: 'Software', 
        description: 'Problemas com aplicações e sistemas', 
        departmentId: deptIds.ti, 
        slaHours: 4 
      },
      { 
        id: 'cat-rh-beneficios',
        name: 'Benefícios', 
        description: 'Questões sobre planos de saúde, vale, etc', 
        departmentId: deptIds.rh, 
        slaHours: 24 
      },
      { 
        id: 'cat-fin-pagamentos',
        name: 'Pagamentos', 
        description: 'Contas a pagar e receber', 
        departmentId: deptIds.financeiro, 
        slaHours: 12 
      }
    ];

    for (const category of categoriesData) {
      await db.insert(categories).values(category).onConflictDoNothing();
    }

    // 9. Criar subcategorias de exemplo
    console.log('📁 Criando subcategorias...');
    const subcategoriesData = [
      // TI Hardware
      { name: 'Computadores', description: 'Desktop e notebooks', categoryId: 'cat-ti-hardware', departmentId: deptIds.ti },
      { name: 'Impressoras', description: 'Impressoras e scanners', categoryId: 'cat-ti-hardware', departmentId: deptIds.ti },
      { name: 'Rede', description: 'Conexão e equipamentos de rede', categoryId: 'cat-ti-hardware', departmentId: deptIds.ti },
      
      // TI Software
      { name: 'Sistema ERP', description: 'Problemas no sistema principal', categoryId: 'cat-ti-software', departmentId: deptIds.ti },
      { name: 'E-mail', description: 'Problemas com correio eletrônico', categoryId: 'cat-ti-software', departmentId: deptIds.ti },
      { name: 'Office', description: 'Word, Excel, PowerPoint', categoryId: 'cat-ti-software', departmentId: deptIds.ti },
      
      // RH Benefícios
      { name: 'Plano de Saúde', description: 'Questões médicas e odontológicas', categoryId: 'cat-rh-beneficios', departmentId: deptIds.rh },
      { name: 'Vale Refeição', description: 'Cartão e saldo alimentação', categoryId: 'cat-rh-beneficios', departmentId: deptIds.rh },
      
      // Financeiro Pagamentos
      { name: 'Fornecedores', description: 'Pagamento de fornecedores', categoryId: 'cat-fin-pagamentos', departmentId: deptIds.financeiro },
      { name: 'Salários', description: 'Folha de pagamento', categoryId: 'cat-fin-pagamentos', departmentId: deptIds.financeiro }
    ];

    for (const subcategory of subcategoriesData) {
      await db.insert(subcategories).values(subcategory).onConflictDoNothing();
    }

    console.log('✅ Dados iniciais criados com sucesso!');
    console.log('');
    console.log('🔑 Credenciais do administrador:');
    console.log('   Email: admin@empresa.com');
    console.log('   Senha: admin123');
    console.log('');

  } catch (error) {
    console.error('❌ Erro ao criar dados iniciais:', error);
    throw error;
  }
}