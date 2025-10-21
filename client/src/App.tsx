import { Switch, Route, useLocation, Redirect } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import { queryClient } from "./lib/queryClient";
import { store } from "./store";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import AllTickets from "@/pages/AllTickets";
import KanbanBoard from "@/pages/KanbanBoard";
import Analytics from "@/pages/Analytics";
import Team from "@/pages/Team";
import Settings from "@/pages/Settings";
import Profile from "@/pages/Profile";
import LoginPage from "@/pages/LoginPage";
import UnauthorizedPage from "@/pages/UnauthorizedPage";
import SLA from "@/pages/SLA";
import CreateTicket from "@/pages/CreateTicket";
import UserManagement from "@/pages/UserManagement";
import Categories from "@/pages/Categories";
import CustomFields from "@/pages/CustomFields";
import RolePermissionManager from "@/pages/RolePermissionManager";
import FunctionConfig from "@/pages/FunctionConfig";
import CustomFieldsManager from "@/pages/CustomFieldsManager";
import DepartmentManager from "@/pages/DepartmentManager";
import WorkflowApprovals from "@/pages/WorkflowApprovals";
import Approvals from "@/pages/Approvals";
import ApprovalsPage from "@/pages/ApprovalsPage";
import ReportsNew from "@/pages/ReportsNew";
import Departments from "@/pages/Departments";
import NotFound from "@/pages/NotFound";
import UserProfiles from "@/pages/UserProfiles";
import SLAConfiguration from "@/pages/SLAConfiguration";
import ConfigurationPage from "@/pages/ConfigurationPage";
import HierarchyManagement from "@/pages/HierarchyManagement";
import Subcategories from "@/pages/Subcategories";
import AutomationPage from "@/pages/AutomationPage";
import TicketRatingPage from "@/pages/TicketRatingPage";
import TVDashboard from "@/pages/TVDashboard";
import EmailConfiguration from "@/pages/EmailConfiguration";
import HelpSupport from "@/pages/HelpSupport";
import AllowedDomainsPage from "@/pages/AllowedDomainsPage";
import ModulePermissions from "@/pages/ModulePermissions";

import HierarchyDemo from "@/components/HierarchyDemo";
import { PermissionProvider } from "@/contexts/PermissionContext";
import PermissionGate, { AdminOnly } from "@/components/PermissionGate";
import { useEffect, useState, createContext, useContext } from "react";
import { useWebSocket } from "./hooks/useWebSocket";

// Auth Context
const AuthContext = createContext<{
  isAuthenticated: boolean;
  isLoading: boolean;
  user: any;
  checkPermission: (requiredRole?: string) => boolean;
}>({
  isAuthenticated: false,
  isLoading: true,
  user: null,
  checkPermission: () => false,
});

// Auth Provider Component
const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [, setLocation] = useLocation();

  useEffect(() => {
    const validateSession = async () => {
      const token = localStorage.getItem('authToken');
      const userData = localStorage.getItem('currentUser');
      
      if (token && userData) {
        try {
          const parsedUser = JSON.parse(userData);
          
          // Verificar se a sessão ainda é válida no servidor
          const response = await fetch('/api/auth/validate-session', {
            method: 'GET',
            credentials: 'include',
          });
          
          if (response.ok) {
            // Sessão válida
            setUser(parsedUser);
            setIsAuthenticated(true);
          } else {
            // Sessão inválida - limpar localStorage
            console.log('Sessão expirada - fazendo logout automático');
            localStorage.removeItem('authToken');
            localStorage.removeItem('currentUser');
            setIsAuthenticated(false);
            setUser(null);
          }
        } catch (error) {
          console.error('Erro ao validar sessão:', error);
          localStorage.removeItem('authToken');
          localStorage.removeItem('currentUser');
          setIsAuthenticated(false);
          setUser(null);
        }
      } else {
        setIsAuthenticated(false);
        setUser(null);
      }
      setIsLoading(false);
    };
    
    validateSession();
  }, []);

  const checkPermission = (requiredRole?: string) => {
    if (!user) return false;
    if (!requiredRole) return true;
    
    const userRole = user.role || user.hierarchy || 'colaborador';
    console.log('Verificando permissão:', { userRole, requiredRole, user });
    
    // Para usuários com role 'admin' ou 'role-admin', tratar como 'administrador'
    const normalizedRole = (userRole === 'admin' || userRole === 'role-admin') ? 'administrador' : userRole;
    
    if (requiredRole === 'administrador') {
      const hasPermission = normalizedRole === 'administrador';
      console.log('Admin check:', { normalizedRole, hasPermission });
      return hasPermission;
    }
    if (requiredRole === 'supervisor') {
      const hasPermission = ['supervisor', 'administrador'].includes(normalizedRole);
      console.log('Supervisor check:', { normalizedRole, hasPermission });
      return hasPermission;
    }
    return true;
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, user, checkPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook to use auth context
const useAuth = () => {
  return useContext(AuthContext);
};

// Protected Route Component  
const ProtectedRoute = ({ children, requiredRole }: { children: React.ReactNode, requiredRole?: string }) => {
  const { isAuthenticated, isLoading, checkPermission } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  if (requiredRole && !checkPermission(requiredRole)) {
    return <Redirect to="/unauthorized" />;
  }

  return <>{children}</>;
};

function AppRouter() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/unauthorized" component={UnauthorizedPage} />
      
      {/* TV Dashboard - fora do Layout para modo fullscreen */}
      <Route path="/tv">
        <ProtectedRoute>
          <TVDashboard />
        </ProtectedRoute>
      </Route>
      
      <Route>
        <ProtectedRoute>
          <Layout>
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/tickets" component={KanbanBoard} />
              <Route path="/create-ticket" component={CreateTicket} />
              <Route path="/rate-tickets" component={TicketRatingPage} />
              
              <Route path="/analytics">
                <ProtectedRoute requiredRole="supervisor">
                  <Analytics />
                </ProtectedRoute>
              </Route>
              
              <Route path="/sla" component={SLA} />
              
              <Route path="/users">
                <ProtectedRoute requiredRole="supervisor">
                  <UserManagement />
                </ProtectedRoute>
              </Route>
              
              <Route path="/team">
                <ProtectedRoute requiredRole="supervisor">
                  <Team />
                </ProtectedRoute>
              </Route>
              
              <Route path="/departments">
                <ProtectedRoute requiredRole="administrador">
                  <DepartmentManager />
                </ProtectedRoute>
              </Route>
              
              <Route path="/roles">
                <ProtectedRoute requiredRole="administrador">
                  <RolePermissionManager />
                </ProtectedRoute>
              </Route>
              
              <Route path="/hierarchy-demo" component={() => <HierarchyDemo />} />
              
              <Route path="/categories">
                <ProtectedRoute requiredRole="supervisor">
                  <Categories />
                </ProtectedRoute>
              </Route>

              <Route path="/subcategories">
                <ProtectedRoute requiredRole="supervisor">
                  <Subcategories />
                </ProtectedRoute>
              </Route>

              <Route path="/fields">
                <ProtectedRoute requiredRole="supervisor">
                  <CustomFieldsManager />
                </ProtectedRoute>
              </Route>
              
              <Route path="/approvals">
                <ProtectedRoute requiredRole="supervisor">
                  <ApprovalsPage />
                </ProtectedRoute>
              </Route>
              <Route path="/workflow-approvals" component={WorkflowApprovals} />
              
              <Route path="/approvals-center">
                <ProtectedRoute requiredRole="supervisor">
                  <ApprovalsPage />
                </ProtectedRoute>
              </Route>
              
              <Route path="/reports">
                <ProtectedRoute requiredRole="supervisor">
                  <ReportsNew />
                </ProtectedRoute>
              </Route>
              
              <Route path="/user-profiles" component={UserProfiles} />
              
              <Route path="/automation">
                <ProtectedRoute>
                  <PermissionGate permissions="automation_view" fallback={<Redirect to="/unauthorized" />}>
                    <AutomationPage />
                  </PermissionGate>
                </ProtectedRoute>
              </Route>

              <Route path="/sla-config">
                <ProtectedRoute requiredRole="supervisor">
                  <SLAConfiguration />
                </ProtectedRoute>
              </Route>
              
              <Route path="/config">
                <ProtectedRoute requiredRole="administrador">
                  <ConfigurationPage />
                </ProtectedRoute>
              </Route>
              
              <Route path="/email-config">
                <ProtectedRoute requiredRole="administrador">
                  <EmailConfiguration />
                </ProtectedRoute>
              </Route>
              
              <Route path="/allowed-domains">
                <ProtectedRoute requiredRole="administrador">
                  <AllowedDomainsPage />
                </ProtectedRoute>
              </Route>
              
              <Route path="/permissions">
                <ProtectedRoute requiredRole="administrador">
                  <ModulePermissions />
                </ProtectedRoute>
              </Route>
              
              <Route path="/settings" component={Settings} />
              <Route path="/profile" component={Profile} />
              <Route path="/help" component={HelpSupport} />

              <Route component={NotFound} />
            </Switch>
          </Layout>
        </ProtectedRoute>
      </Route>
    </Switch>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <ThemeProvider>
          <TooltipProvider>
            <PermissionProvider>
              <AuthProvider>
                <AppRouter />
                <Toaster />
              </AuthProvider>
            </PermissionProvider>
          </TooltipProvider>
        </ThemeProvider>
      </Provider>
    </QueryClientProvider>
  );
}