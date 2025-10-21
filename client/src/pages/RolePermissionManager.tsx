import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { SYSTEM_PERMISSIONS } from '../../../shared/permissions';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Separator } from '@/components/ui/separator';
import { Users, Shield, CheckCircle, AlertCircle, Plus, Save } from 'lucide-react';

interface Role {
  id: string;
  name: string;
  description: string;
  permissionCount?: number;
  permissions?: string[];
}

const RolePermissionManager: React.FC = () => {
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDescription, setNewRoleDescription] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const queryClient = useQueryClient();

  // Fetch roles
  const { data: rolesData, isLoading: rolesLoading } = useQuery({
    queryKey: ['/api/roles'],
    queryFn: () => fetch('/api/roles').then(res => res.json())
  });
  
  // Ensure roles is always an array
  const roles = Array.isArray(rolesData) ? rolesData as Role[] : [];

  // Create role mutation
  const createRoleMutation = useMutation({
    mutationFn: (newRole: { name: string; description: string; permissions: string[] }) =>
      apiRequest('/api/roles', 'POST', newRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      setNewRoleName('');
      setNewRoleDescription('');
      setSelectedPermissions([]);
      toast({ title: 'Função criada com sucesso!' });
    },
    onError: (error: any) => {
      toast({ title: 'Erro ao criar função: ' + error.message, variant: 'destructive' });
    }
  });

  // Update permissions mutation
  const updatePermissionsMutation = useMutation({
    mutationFn: async ({ roleId, permissions }: { roleId: string; permissions: string[] }) => {

      
      // Convert frontend IDs to backend IDs (map from frontend format to backend format)
      const backendPermissionIds = permissions.map(id => {
        // Convert from frontend format to backend format - only map existing ones
        const mappings: Record<string, string> = {
          // Users - EXISTING PERMISSIONS ONLY
          'users_read': 'perm-users_read',
          'users_create': 'perm-users_create',
          'users_update': 'perm-users_update', 
          'users_delete': 'perm-users_delete',
          // Tickets - EXISTING PERMISSIONS ONLY
          'tickets_create': 'perm-tickets_create',
          'tickets_read_own': 'perm-tickets_read_own',
          'tickets_read_department': 'perm-tickets_read_department',
          'tickets_read_all': 'perm-tickets_read_all',
          'tickets_update_own': 'perm-tickets_update_own',
          'tickets_update_all': 'perm-tickets_update_all', 
          'tickets_delete': 'perm-tickets_delete',
          // Reports - EXISTING PERMISSIONS ONLY
          'reports_read_basic': 'perm-reports_read_basic',
          'reports_read_advanced': 'perm-reports_read_advanced',
          'reports_export': 'perm-reports_export',
          // Departments
          'departments_read': 'perm-departments_read',
          'departments_create': 'perm-departments_create', 
          'departments_update': 'perm-departments_update',
          'departments_delete': 'perm-departments_delete',
          // Categories
          'categories_read': 'perm-categories_read',
          'categories_create': 'perm-categories_create',
          'categories_update': 'perm-categories_update', 
          'categories_delete': 'perm-categories_delete',
          // Subcategories
          'subcategories_read': 'perm-subcategories_read',
          'subcategories_create': 'perm-subcategories_create',
          'subcategories_update': 'perm-subcategories_update',
          'subcategories_delete': 'perm-subcategories_delete',
          // Custom Fields
          'custom_fields_read': 'perm-custom_fields_read',
          'custom_fields_create': 'perm-custom_fields_create',
          'custom_fields_update': 'perm-custom_fields_update',
          'custom_fields_delete': 'perm-custom_fields_delete',
          // SLA
          'sla_read': 'perm-sla_read',
          'sla_create': 'perm-sla_create',
          'sla_update': 'perm-sla_update',
          'sla_delete': 'perm-sla_delete',
          // Tickets Advanced
          'tickets_assign': 'perm-tickets_assign',
          'tickets_change_status': 'perm-tickets_change_status',
          'tickets_change_priority': 'perm-tickets_change_priority',
          'tickets_add_comments': 'perm-tickets_add_comments',
          'tickets_pause': 'perm-tickets_pause',
          // System - EXISTING PERMISSIONS ONLY  
          'system_manage_roles': 'perm-system_manage_roles',
          'system_manage_permissions': 'perm-system_manage_permissions',
          'system_admin': 'perm-system_admin',
          'system_view_logs': 'perm-system_view_logs',
          'system_backup_restore': 'perm-system_backup_restore',
          
          // Dashboard & Analytics  
          'dashboard_view_basic': 'perm-dashboard_view_basic',
          'analytics_view': 'perm-analytics_view',
          
          // Automation (existe no sistema)
          'automation_view': 'perm-automation_view',
          'automation_create': 'perm-automation_create',
          'automation_edit': 'perm-automation_edit',
          'automation_delete': 'perm-automation_delete'
        };
        
        // Se não tem mapeamento específico, assume que o ID já está correto
        // Isso permite que todas as permissões do SYSTEM_PERMISSIONS sejam incluídas
        return mappings[id] || `perm-${id}`;
      });

      
      const response = await apiRequest(`/api/permissions/roles/${roleId}/permissions`, 'POST', { 
        permissions: backendPermissionIds 
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/roles'] });
      toast({ title: 'Permissões atualizadas com sucesso!' });
    },
    onError: (error: any) => {

      toast({ title: 'Erro ao atualizar permissões: ' + error.message, variant: 'destructive' });
    }
  });

  const handleRoleSelect = async (role: Role) => {
    setSelectedRole(role);
    setIsLoading(true);
    
    // Load permissions for this role from database
    try {
      const response = await fetch(`/api/permissions/roles/${role.id}/permissions`);
      
      if (response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const rawPermissionIds = await response.json();
          
          // Convert backend IDs to frontend IDs (map from backend format to frontend format)
          const cleanPermissionIds = rawPermissionIds.map((id: string) => {
            let cleanId = id.startsWith('perm-') ? id.substring(5) : id;
            
            // Convert from backend format to frontend format - EXISTING ONLY
            const mappings: Record<string, string> = {
              'perm_view_users': 'users_read',
              'perm_create_users': 'users_create', 
              'perm_edit_users': 'users_update',
              'perm_delete_users': 'users_delete',
              'perm_manage_user_roles': 'system_manage_roles',
              'perm_manage_user_departments': 'system_manage_permissions',
              'perm_create_tickets': 'tickets_create',
              'perm_view_own_tickets': 'tickets_read_own',
              'perm_view_department_tickets': 'tickets_read_department',
              'perm_view_all_tickets': 'tickets_read_all',
              'perm_edit_own_tickets': 'tickets_update_own',
              'perm_edit_all_tickets': 'tickets_update_all',
              'perm_delete_tickets': 'tickets_delete',
              'perm_view_basic_reports': 'reports_read_basic',
              'perm_view_all_reports': 'reports_read_advanced',
              'perm_export_reports': 'reports_export',
              // Departments
              'departments_read': 'departments_read',
              'departments_create': 'departments_create',
              'departments_update': 'departments_update',
              'departments_delete': 'departments_delete',
              // Categories  
              'categories_read': 'categories_read',
              'categories_create': 'categories_create',
              'categories_update': 'categories_update',
              'categories_delete': 'categories_delete',
              // Subcategories
              'subcategories_read': 'subcategories_read',
              'subcategories_create': 'subcategories_create',
              'subcategories_update': 'subcategories_update',
              'subcategories_delete': 'subcategories_delete',
              // Custom Fields
              'custom_fields_read': 'custom_fields_read',
              'custom_fields_create': 'custom_fields_create',
              'custom_fields_update': 'custom_fields_update',
              'custom_fields_delete': 'custom_fields_delete',
              // SLA
              'sla_read': 'sla_read',
              'sla_create': 'sla_create',
              'sla_update': 'sla_update',
              'sla_delete': 'sla_delete',
              // Tickets Advanced
              'perm_assign_tickets': 'tickets_assign',
              'perm_change_ticket_status': 'tickets_change_status',
              'perm_change_ticket_priority': 'tickets_change_priority',
              'tickets_pause': 'tickets_pause',
              'perm_add_ticket_comments': 'tickets_add_comments',
              // System
              'perm_system_admin': 'system_admin',
              'perm_view_system_logs': 'system_view_logs',
              'perm_backup_restore': 'system_backup_restore',
              
              // Adicionar novos mapeamentos - APENAS FUNCIONALIDADES QUE EXISTEM
              'dashboard_view_basic': 'dashboard_view_basic',
              'analytics_view': 'analytics_view',
              'automation_view': 'automation_view',
              'automation_create': 'automation_create',
              'automation_edit': 'automation_edit',
              'automation_delete': 'automation_delete'
            };
            
            // Se não tem mapeamento, retorna o cleanId original
            return mappings[cleanId] || cleanId;
          });

          
          setSelectedPermissions(cleanPermissionIds);
        } else {
          setSelectedPermissions([]);
        }
      } else {
        setSelectedPermissions([]);
      }
    } catch (error) {
      setSelectedPermissions([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePermissionToggle = (permissionId: string) => {
    setSelectedPermissions(prev =>
      prev.includes(permissionId)
        ? prev.filter(id => id !== permissionId)
        : [...prev, permissionId]
    );
  };

  const handleCreateRole = () => {
    if (!newRoleName) {
      toast({ title: 'Nome da função é obrigatório', variant: 'destructive' });
      return;
    }

    createRoleMutation.mutate({
      name: newRoleName,
      description: newRoleDescription,
      permissions: selectedPermissions
    });
  };

  const handleSavePermissions = () => {
    if (!selectedRole) return;

    updatePermissionsMutation.mutate({
      roleId: selectedRole.id,
      permissions: selectedPermissions
    });
  };

  // Group permissions by category
  const groupedPermissions = SYSTEM_PERMISSIONS.reduce((acc, permission) => {
    const category = (permission as any).category || 'Outras';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(permission);
    return acc;
  }, {} as Record<string, typeof SYSTEM_PERMISSIONS>);



  const getCategoryIcon = (category: string) => {
    const icons: Record<string, string> = {
      'Usuários': '👥',
      'Tickets': '🎫', 
      'Departamentos': '🏢',
      'Relatórios': '📊',
      'Sistema': '⚙️',
      'Outras': '📝'
    };
    return icons[category] || '📝';
  };

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      'Usuários': 'from-blue-500 to-blue-600',
      'Tickets': 'from-green-500 to-green-600', 
      'Departamentos': 'from-purple-500 to-purple-600',
      'Relatórios': 'from-orange-500 to-orange-600',
      'Sistema': 'from-red-500 to-red-600',
      'Outras': 'from-gray-500 to-gray-600'
    };
    return colors[category] || 'from-gray-500 to-gray-600';
  };

  if (rolesLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 50%, #f1f5f9 100%)' }}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4" style={{ borderColor: '#4a6b85' }}></div>
          <p className="text-gray-600">Carregando funções...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 50%, #f1f5f9 100%)' }}>
      <div className="container mx-auto p-6 space-y-8">
        {/* Header com cores OPUS */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <div className="flex items-center justify-center gap-4 mb-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg" style={{ background: 'linear-gradient(135deg, #2c4257 0%, #4a6b85 100%)' }}>
              <Shield className="w-6 h-6 text-white" />
            </div>
          </div>
          <h1 className="text-3xl font-bold text-center" style={{ background: 'linear-gradient(135deg, #2c4257 0%, #4a6b85 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Gerenciamento de Funções e Permissões
          </h1>
          <p className="text-center text-gray-600 mt-2">
            Configure funções e suas permissões no sistema de forma segura
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Panel - Roles Management */}
          <Card className="shadow-xl border-0 bg-white">
            <CardHeader className="rounded-t-lg text-white" style={{ background: 'linear-gradient(135deg, #2c4257 0%, #4a6b85 100%)' }}>
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <Users className="w-5 h-5" />
                Funções do Sistema
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              {/* Create New Role Section */}
              <div className="p-5 rounded-xl border-l-4" style={{ 
                background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)', 
                borderLeftColor: '#6b8fb0' 
              }}>
                <h3 className="font-semibold mb-4 flex items-center gap-2" style={{ color: '#2c4257' }}>
                  <Plus className="w-4 h-4" />
                  Criar Nova Função
                </h3>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="roleName" className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                      Nome da Função
                    </Label>
                    <Input
                      id="roleName"
                      placeholder="Ex: Analista de Suporte"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      className="mt-1 border-emerald-300 focus:border-emerald-500 dark:border-emerald-600"
                    />
                  </div>
                  <div>
                    <Label htmlFor="roleDesc" className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                      Descrição (opcional)
                    </Label>
                    <Input
                      id="roleDesc"
                      placeholder="Descrição das responsabilidades"
                      value={newRoleDescription}
                      onChange={(e) => setNewRoleDescription(e.target.value)}
                      className="mt-1 border-emerald-300 focus:border-emerald-500 dark:border-emerald-600"
                    />
                  </div>
                  <Button 
                    onClick={handleCreateRole}
                    disabled={createRoleMutation.isPending || !newRoleName}
                    className="w-full text-white font-medium shadow-lg hover:opacity-90"
                    style={{ background: 'linear-gradient(135deg, #4a6b85 0%, #6b8fb0 100%)' }}
                  >
                    {createRoleMutation.isPending ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Criando...
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 mr-2" />
                        Criar Função
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Existing Roles */}
              <div className="space-y-4">
                <h3 className="font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Funções Existentes ({roles.length})
                </h3>
                <div className="grid gap-3 max-h-96 overflow-y-auto">
                  {roles.map((role) => (
                    <div
                      key={role.id}
                      className={`group p-4 border-2 rounded-xl cursor-pointer transition-all duration-300 ${
                        selectedRole?.id === role.id 
                          ? 'shadow-lg' 
                          : 'border-gray-200 hover:shadow-md'
                      }`}
                      style={selectedRole?.id === role.id 
                        ? { 
                            background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', 
                            borderColor: '#4a6b85' 
                          }
                        : { 
                            borderColor: '#e5e7eb'
                          }
                      }
                      onClick={() => handleRoleSelect(role)}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-semibold transition-colors" style={{ 
                            color: selectedRole?.id === role.id ? '#2c4257' : '#374151' 
                          }}>
                            {role.name}
                          </h4>
                          {role.description && (
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                              {role.description}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <div className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ 
                            backgroundColor: selectedRole?.id === role.id ? '#4a6b85' : '#6b7280' 
                          }}>
                            {role.permissionCount || 0} permissões
                          </div>
                          {selectedRole?.id === role.id && (
                            <span className="text-xs font-medium flex items-center gap-1" style={{ color: '#4a6b85' }}>
                              <CheckCircle className="w-3 h-3" />
                              Selecionada
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Right Panel - Permissions */}
          <Card className="shadow-xl border-0 bg-white">
            <CardHeader className="rounded-t-lg text-white" style={{ background: 'linear-gradient(135deg, #6b8fb0 0%, #9db4c7 100%)' }}>
              <CardTitle className="text-xl font-semibold flex items-center gap-2">
                <Shield className="w-5 h-5" />
                {selectedRole ? `Permissões - ${selectedRole.name}` : 'Selecione uma função'}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              {selectedRole ? (
                <div className="space-y-6">
                  {/* Save Button & Stats */}
                  <div className="flex justify-between items-center p-4 bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-800 dark:to-slate-800 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {selectedPermissions.length}
                        </span> de {SYSTEM_PERMISSIONS.length} permissões selecionadas
                      </div>
                    </div>
                    <Button 
                      onClick={handleSavePermissions}
                      disabled={updatePermissionsMutation.isPending || isLoading}
                      className="text-white font-medium shadow-lg hover:opacity-90"
                      style={{ background: 'linear-gradient(135deg, #2c4257 0%, #4a6b85 100%)' }}
                    >
                      {updatePermissionsMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                          Salvando...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-2" />
                          Salvar Permissões
                        </>
                      )}
                    </Button>
                  </div>

                  {isLoading ? (
                    <div className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                      <p className="text-gray-600 dark:text-gray-300">Carregando permissões...</p>
                    </div>
                  ) : (
                    <div className="space-y-6 max-h-96 overflow-y-auto">
                      {Object.entries(groupedPermissions).map(([category, permissions]) => (
                        <div key={category} className="space-y-3">
                          <div className={`p-3 rounded-lg bg-gradient-to-r ${getCategoryColor(category)} text-white`}>
                            <h4 className="font-semibold flex items-center gap-2">
                              <span className="text-lg">{getCategoryIcon(category)}</span>
                              {category}
                              <Badge variant="secondary" className="ml-auto bg-white/20 text-white border-white/30">
                                {permissions.filter(p => selectedPermissions.includes(p.id)).length}/{permissions.length}
                              </Badge>
                            </h4>
                          </div>
                          <div className="space-y-3 pl-2">
                            {permissions.map((permission) => (
                              <div key={permission.id} className="flex items-start space-x-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                <Checkbox
                                  id={permission.id}
                                  data-testid={`checkbox-${permission.id}`}
                                  checked={selectedPermissions.includes(permission.id)}
                                  onCheckedChange={() => handlePermissionToggle(permission.id)}
                                  className="mt-0.5"
                                />
                                <div className="space-y-1 flex-1">
                                  <Label 
                                    htmlFor={permission.id} 
                                    className="text-sm font-medium cursor-pointer"
                                  >
                                    {permission.name}
                                  </Label>
                                  {permission.description && (
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                      {permission.description}
                                    </p>
                                  )}
                                </div>
                                {selectedPermissions.includes(permission.id) && (
                                  <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-16">
                  <div className="mb-4">
                    <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-600 dark:text-gray-300 mb-2">
                    Nenhuma função selecionada
                  </h3>
                  <p className="text-gray-500 dark:text-gray-400">
                    Selecione uma função na lista à esquerda para ver e editar suas permissões
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default RolePermissionManager;