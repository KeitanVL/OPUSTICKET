# Overview

TicketFlow Pro is a comprehensive, full-stack ticket management system developed with React and Node.js. It offers a robust platform for managing support tickets, team members, and performance analytics. Key capabilities include real-time data visualization, efficient ticket workflow, advanced enterprise features like workflow approvals, custom forms, and SLA management. The project aims to provide a professional, branded solution for ticket management, enhancing operational efficiency and customer satisfaction.

# User Preferences

Preferred communication style: Simple, everyday language.
Language: Sistema completo traduzido para português brasileiro (interface, formulários, dados de exemplo).
Design preference: Clean, minimalist interface design - avoid excessive visual elements, colors, and decorative components. Manter o design original do Kanban com cards limpos e organizados, sem alterações visuais drásticas.
Authentication: Real permissions system based on user's actual function/role in database, not simulation/testing mode. System should fetch permissions from database based on authenticated user's role.

# Recent Changes

- **Outubro 17, 2025**: **LOGOS RESTAURADAS E CORREÇÃO CRÍTICA DE LOGIN** - Corrigido erro crítico de login na VM causado por configuração WebSocket do Neon conflitando com PostgreSQL local. server/db.ts agora detecta automaticamente o tipo de banco (Neon vs PostgreSQL) e configura corretamente. Logos do Grupo OPUS restauradas com suporte para modo claro e escuro (123_1760700570368.png para modo escuro, Logo Grupo OPUS - azul claro.branco (2)_1760700575983.png para modo claro). Logos implementadas em Header.tsx, CompanyBranding.tsx, LoginPage.tsx e Login.tsx com detecção automática de tema via useTheme(). WebSocket path corrigido de /ws para /v2 em useDashboardSync.ts. Guia de deploy completo criado em DEPLOY_VM_INSTRUCTIONS.md.
- **Outubro 08, 2025**: **PADRONIZAÇÃO DE STATUS COMPLETA** - Removido status "Fechados/closed" de todo o sistema. Status corretos padronizados: Abertos (open), Em Progresso (in_progress), Pausados (on_hold), Resolvidos (resolved). Todos os gráficos, relatórios e APIs atualizados para usar apenas esses 4 status. Tickets com status inválido corrigidos no banco. Sistema de validação de sessão implementado - nova rota /api/auth/validate-session que verifica automaticamente se a sessão do servidor ainda é válida ao carregar a aplicação, evitando estado inconsistente de "meio logado".
- **Outubro 07, 2025**: **SISTEMA DE PERMISSÕES MODULARES IMPLEMENTADO** - Redesenho completo do sistema de permissões do zero. Nova arquitetura modular baseada em 15 módulos do sistema (dashboard, tv_dashboard, tickets, kanban, reports, team, approvals, config, automation, email_config, departments, users, roles, hierarchy, settings) com 5 tipos de permissão por módulo (canView, canCreate, canEdit, canDelete, canManage). Criadas tabelas `system_modules` e `module_role_permissions` no banco de dados. Implementadas APIs RESTful protegidas com autenticação e autorização de admin. Nova página visual de configuração de permissões (ModulePermissions.tsx) com interface de matriz de permissões. Hook `useModulePermissions` criado para verificação de permissões no frontend. Sidebar atualizado para usar permissões modulares. Sistema totalmente funcional e seguro.
- **Agosto 22, 2025**: CRÍTICO - Corrigido mapeamento de dados no Kanban Board - método getAllTicketsWithSLA() agora inclui joins adequados para trazer dados reais de usuários, departamentos, categorias e subcategorias. Priorizada exibição de nomes de usuários reais (createdByUser) sobre campos de texto livre (requesterName) para garantir dados autênticos. Sistema SLA mantido funcional com cálculos corretos baseados em regras configuradas.
- **Agosto 22, 2025**: Sistema de dashboard corrigido para usar dados reais do banco de dados - estatísticas principais, distribuição por prioridade, tendências dos últimos 7 dias e performance por departamento agora refletem dados verdadeiros em vez de valores simulados. Layout dos comentários melhorado com modal expandado (6xl) e layout em duas colunas.
- **Agosto 21, 2025**: Sistema de comentários automáticos implementado na Central de Aprovações - tickets aprovados/rejeitados agora geram automaticamente comentários detalhados no sistema. Campo `is_system` adicionado à tabela comments para identificar comentários automáticos vs manuais.
- **Agosto 21, 2025**: Central de Aprovações totalmente funcional - tickets movem corretamente entre "Pendentes" e "Processadas" ao serem aprovados/rejeitados. Sistema de automação integrado com gestão de estados de aprovação.

# System Architecture

## Frontend Architecture
- **Frameworks**: React 18 with TypeScript, Vite for build, Redux Toolkit for global state, TanStack Query for server state.
- **Routing**: Wouter for lightweight client-side routing.
- **UI/UX**: Radix UI primitives with shadcn/ui for consistent design, TailwindCSS for styling and responsiveness. Recharts for analytics dashboards. React Hook Form with Zod resolvers for form management.
- **Design Principles**: Mobile-first, responsive design, consistent layout system with sidebar and top bar.
- **Branding**: Integrated Grupo OPUS visual identity with custom color palette (#2c4257, #4a90e2, #6b8fb0) and responsive logos (dark mode: 123_1760700570368.png, light mode: Logo Grupo OPUS - azul claro.branco (2)_1760700575983.png). Automatic theme-based logo switching implemented using next-themes.

## Backend Architecture
- **Runtime**: Node.js with Express.js.
- **Database ORM**: Drizzle ORM with PostgreSQL.
- **API Design**: RESTful endpoints with consistent error handling.
- **Authentication**: Session-based authentication with PostgreSQL session store, modular role-based access control with 15 system modules and 5 permission types per module (canView, canCreate, canEdit, canDelete, canManage), and department-based access control.
- **Real-time Updates**: WebSocket integration for instant notifications and data synchronization.

## Data Layer
- **Database**: PostgreSQL with Drizzle schema definitions.
- **Schema**: Structured tables for users, tickets, comments, attachments with foreign key relationships.
- **Validation**: Zod schemas for runtime type checking.
- **Migrations**: Drizzle Kit for schema migrations.
- **Status System**: 4 standardized ticket statuses: Abertos (open), Em Progresso (in_progress), Pausados (on_hold), Resolvidos (resolved).

## System Design Choices
- **User Hierarchy**: Three-tier system (Colaborador, Supervisor, Administrador) with modular permissions system.
- **Modular Permissions**: System divided into 15 modules (dashboard, tv_dashboard, tickets, kanban, reports, team, approvals, config, automation, email_config, departments, users, roles, hierarchy, settings). Each module has 5 configurable permission types (canView, canCreate, canEdit, canDelete, canManage) per role. Permissions are stored in `module_role_permissions` table and enforced on both backend (API routes) and frontend (UI visibility).
- **Workflow Management**: Sequential approval system with a dedicated Central de Aprovações, dynamic form builder with configurable fields, hierarchical category management with granular SLA configuration (by subcategory, priority, and department), and an expanded automation system.
- **Approval System**: Integrated with real ticket data - approval type defined by ticket subcategory, visual interface with OPUS brand colors, modal-based ticket visualization.
- **Visual Identity**: Full OPUS brand implementation with corporate colors (#2c4257, #4a6b85, #6b8fb0), gradients, and consistent styling across all components.
- **Reporting & Analytics**: Comprehensive reporting system with real-time filters, including SLA monitoring, aging analysis, daily volume, and performance metrics. Dashboard cards are clickable for direct navigation. All charts and reports use standardized ticket status.
- **Professional Service Order**: Generation of professional PDF service orders with branding, SLA calculations, and complete ticket history.
- **Localization**: Full system translation to Brazilian Portuguese.
- **SLA Calculation**: Simplified to count time 24/7 without pauses for business hours.
- **Automation System**: Fully functional CRUD operations for automation rules with proper foreign key constraint handling for deletion and comprehensive condition/action configuration interface (Fixed Aug 21, 2025).
- **Session Validation**: Automatic session validation on app load to prevent inconsistent "logged in without data" state when server session expires.

# External Dependencies

## Frontend Libraries
- **React Ecosystem**: React 18, React DOM, React Hook Form.
- **State Management**: Redux Toolkit, TanStack React Query.
- **UI Framework**: Radix UI components, shadcn/ui, Lucide React icons.
- **Styling**: TailwindCSS, class-variance-authority, clsx.
- **Charts**: Recharts.
- **Animation**: Framer Motion.

## Backend Dependencies
- **Server**: Express.js.
- **Database**: Drizzle ORM, @neondatabase/serverless (for PostgreSQL).
- **Session Store**: connect-pg-simple (for PostgreSQL session management).
- **Utilities**: date-fns, nanoid.

## Development Tools
- **Build**: Vite.
- **Database**: Drizzle Kit.
- **Code Quality**: TypeScript.
- **Runtime**: tsx.
