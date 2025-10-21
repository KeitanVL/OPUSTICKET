import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  List, 
  Columns, 
  BarChart3, 
  Users, 
  Settings, 
  Ticket,
  LogOut,
  User,
  Bell,
  Shield,
  Building2,
  Zap,
  CheckCircle,
  Monitor,
  Mail
} from "lucide-react";
import { getCurrentUser } from '@/lib/userService';
import { useModulePermissions } from '@/hooks/useModulePermissions';

interface NavigationItem {
  path: string;
  icon: any;
  label: string;
  moduleKey: string; // Key do módulo para verificar permissões
}

const getAllNavigationItems = (): NavigationItem[] => [
  { path: "/", icon: LayoutDashboard, label: "Painel", moduleKey: "dashboard" },
  { path: "/tv", icon: Monitor, label: "Modo TV", moduleKey: "tv_dashboard" },
  { path: "/tickets", icon: List, label: "Todos os Tickets", moduleKey: "tickets" },
  { path: "/kanban", icon: Columns, label: "Quadro Kanban", moduleKey: "kanban" },
  { path: "/analytics", icon: BarChart3, label: "Análises", moduleKey: "reports" },
  { path: "/team", icon: Users, label: "Equipe", moduleKey: "team" },
  { path: "/approvals", icon: CheckCircle, label: "Central de Aprovações", moduleKey: "approvals" },
  { path: "/config", icon: Settings, label: "Status e Prioridades", moduleKey: "config" },
  { path: "/automation", icon: Zap, label: "Automação", moduleKey: "automation" },
  { path: "/email-config", icon: Mail, label: "Configuração de Email", moduleKey: "email_config" },
  { path: "/departments", icon: Building2, label: "Departamentos", moduleKey: "departments" },
  { path: "/users", icon: Users, label: "Usuários", moduleKey: "users" },
  { path: "/roles", icon: Shield, label: "Funções", moduleKey: "roles" },
  { path: "/permissions", icon: Settings, label: "Permissões", moduleKey: "roles" },
  { path: "/hierarchy", icon: Shield, label: "Hierarquias", moduleKey: "hierarchy" },
  { path: "/settings", icon: Settings, label: "Configurações", moduleKey: "settings" }
];

export default function Sidebar() {
  const [location] = useLocation();
  const currentUser = getCurrentUser();
  const { canViewModule, isLoading } = useModulePermissions();
  
  // Filtrar itens de navegação baseado nas permissões modulares
  const navigationItems = getAllNavigationItems().filter(item => {
    // Se está carregando as permissões, mostrar apenas dashboard
    if (isLoading) {
      return item.moduleKey === "dashboard";
    }
    
    // Verificar se o usuário pode ver o módulo
    return canViewModule(item.moduleKey);
  });

  return (
    <aside className="w-64 bg-white border-r border-border flex-shrink-0 flex flex-col shadow-enterprise">
      {/* Logo and Brand */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-opus-blue-dark rounded flex items-center justify-center">
            <Ticket className="text-white" size={16} />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">TicketFlow Pro</h1>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="p-2 space-y-1 flex-1">
        {navigationItems.map((item) => {
          const isActive = location === item.path;
          const Icon = item.icon;
          
          return (
            <Link key={item.path} href={item.path}>
              <div
                className={`flex items-center space-x-3 px-3 py-2 rounded text-sm font-medium transition-enterprise cursor-pointer ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center space-x-3">
          <div className="relative w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium" 
               style={{ background: 'linear-gradient(135deg, #2c4257 0%, #6b8fb0 100%)' }}>
            <span>JS</span>
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{currentUser.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {currentUser.role === 'administrador' ? 'Administrador' : 
               currentUser.role === 'supervisor' ? 'Supervisor' : 'Colaborador'}
            </p>
          </div>
          <div className="flex space-x-1">
            <button className="p-1 text-muted-foreground hover:text-primary transition-enterprise">
              <Bell size={16} />
            </button>
            <button className="p-1 text-muted-foreground hover:text-destructive transition-enterprise">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
