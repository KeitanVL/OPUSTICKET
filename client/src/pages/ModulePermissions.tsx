import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, Eye, Plus, Edit, Trash2, Shield } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface SystemModule {
  id: string;
  key: string;
  name: string;
  description: string | null;
  icon: string | null;
  route: string | null;
  order: number;
  isActive: boolean;
}

interface ModulePermission {
  id: string;
  roleId: string;
  moduleId: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManage: boolean;
  moduleKey: string;
  moduleName: string;
  moduleIcon: string | null;
  moduleRoute: string | null;
  moduleOrder: number;
}

interface SystemRole {
  id: string;
  name: string;
  description: string | null;
  color: string;
}

export default function ModulePermissions() {
  const { toast } = useToast();
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<Record<string, ModulePermission>>({});
  const [hasChanges, setHasChanges] = useState(false);

  const { data: roles, isLoading: rolesLoading } = useQuery<SystemRole[]>({
    queryKey: ["/api/roles"],
  });

  const { data: modules, isLoading: modulesLoading } = useQuery<SystemModule[]>({
    queryKey: ["/api/modules"],
  });

  const { data: rolePermissions, isLoading: permissionsLoading } = useQuery<ModulePermission[]>({
    queryKey: ["/api/modules/permissions", selectedRoleId],
    enabled: !!selectedRoleId,
  });

  const savePermissionsMutation = useMutation({
    mutationFn: async (data: { roleId: string; moduleId: string; permissions: any }) => {
      const response = await fetch(`/api/modules/permissions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        throw new Error("Failed to save permissions");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/modules/permissions", selectedRoleId] });
      toast({
        title: "Sucesso",
        description: "Permissões atualizadas com sucesso!",
      });
      setHasChanges(false);
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Erro ao atualizar permissões",
        variant: "destructive",
      });
    },
  });

  const handleRoleSelect = (roleId: string) => {
    if (hasChanges) {
      if (!confirm("Você tem alterações não salvas. Deseja continuar?")) {
        return;
      }
    }
    setSelectedRoleId(roleId);
    setPermissions({}); // Clear permissions cache when switching roles
    setHasChanges(false);
  };

  const handlePermissionChange = (
    moduleId: string,
    permissionType: keyof Pick<ModulePermission, "canView" | "canCreate" | "canEdit" | "canDelete" | "canManage">,
    value: boolean
  ) => {
    setPermissions((prev) => ({
      ...prev,
      [moduleId]: {
        ...(prev[moduleId] || {}),
        [permissionType]: value,
      } as ModulePermission,
    }));
    setHasChanges(true);
  };

  const handleSaveAll = async () => {
    if (!selectedRoleId) return;

    const updates = Object.entries(permissions).map(([moduleId, perms]) => ({
      roleId: selectedRoleId,
      moduleId,
      permissions: {
        canView: perms.canView,
        canCreate: perms.canCreate,
        canEdit: perms.canEdit,
        canDelete: perms.canDelete,
        canManage: perms.canManage,
      },
    }));

    for (const update of updates) {
      await savePermissionsMutation.mutateAsync(update);
    }
  };

  const getPermissionValue = (moduleId: string, permissionType: keyof Pick<ModulePermission, "canView" | "canCreate" | "canEdit" | "canDelete" | "canManage">) => {
    if (permissions[moduleId]?.[permissionType] !== undefined) {
      return permissions[moduleId][permissionType];
    }
    const existingPerm = rolePermissions?.find((p) => p.moduleId === moduleId);
    return existingPerm?.[permissionType] || false;
  };

  const getSelectedRole = () => {
    return roles?.find((r) => r.id === selectedRoleId);
  };

  const getTotalPermissions = () => {
    if (!selectedRoleId || !modules) return 0;
    
    let total = 0;
    modules.forEach((module) => {
      if (getPermissionValue(module.id, "canView")) total++;
      if (getPermissionValue(module.id, "canCreate")) total++;
      if (getPermissionValue(module.id, "canEdit")) total++;
      if (getPermissionValue(module.id, "canDelete")) total++;
      if (getPermissionValue(module.id, "canManage")) total++;
    });
    return total;
  };

  if (rolesLoading || modulesLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const selectedRole = getSelectedRole();
  const totalPermissions = getTotalPermissions();
  const maxPossiblePermissions = (modules?.length || 0) * 5;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Gerenciamento de Permissões Modulares
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Configure as permissões de cada função por módulo do sistema
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Roles */}
          <Card className="lg:col-span-1 bg-white dark:bg-gray-800 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg">
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Funções do Sistema
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <div className="space-y-2">
                {roles?.map((role) => (
                  <button
                    key={role.id}
                    data-testid={`button-select-role-${role.id}`}
                    onClick={() => handleRoleSelect(role.id)}
                    className={`w-full text-left p-4 rounded-lg border-2 transition-all ${
                      selectedRoleId === role.id
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-900/20"
                        : "border-gray-200 dark:border-gray-700 hover:border-blue-400"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                          {role.name}
                        </h3>
                        {role.description && (
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {role.description}
                          </p>
                        )}
                      </div>
                      {selectedRoleId === role.id && (
                        <Badge className="bg-blue-600">
                          {rolePermissions?.filter((p) => p.canView).length || 0} módulos
                        </Badge>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Right Panel - Permissions */}
          <Card className="lg:col-span-2 bg-white dark:bg-gray-800 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-t-lg">
              <div className="flex items-center justify-between">
                <CardTitle>
                  {selectedRole ? `Permissões - ${selectedRole.name}` : "Selecione uma Função"}
                </CardTitle>
                {selectedRole && (
                  <Badge variant="secondary" className="text-lg px-4 py-2">
                    {totalPermissions} de {maxPossiblePermissions} permissões
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="p-6">
              {!selectedRoleId ? (
                <div className="text-center py-12">
                  <Shield className="h-16 w-16 mx-auto text-gray-400 mb-4" />
                  <p className="text-gray-600 dark:text-gray-400 text-lg">
                    Selecione uma função para configurar as permissões
                  </p>
                </div>
              ) : permissionsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : (
                <div className="space-y-4">
                  {modules?.map((module) => (
                    <Card key={module.id} className="border-2 border-gray-200 dark:border-gray-700">
                      <CardHeader className="pb-3 bg-gray-50 dark:bg-gray-900/50">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white">
                            <Shield className="h-5 w-5" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-900 dark:text-white">
                              {module.name}
                            </h3>
                            {module.description && (
                              <p className="text-sm text-gray-600 dark:text-gray-400">
                                {module.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`${module.id}-view`}
                              data-testid={`checkbox-view-${module.key}`}
                              checked={getPermissionValue(module.id, "canView")}
                              onCheckedChange={(checked) =>
                                handlePermissionChange(module.id, "canView", checked as boolean)
                              }
                            />
                            <label
                              htmlFor={`${module.id}-view`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex items-center gap-1"
                            >
                              <Eye className="h-4 w-4 text-blue-600" />
                              Ver
                            </label>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`${module.id}-create`}
                              data-testid={`checkbox-create-${module.key}`}
                              checked={getPermissionValue(module.id, "canCreate")}
                              onCheckedChange={(checked) =>
                                handlePermissionChange(module.id, "canCreate", checked as boolean)
                              }
                            />
                            <label
                              htmlFor={`${module.id}-create`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex items-center gap-1"
                            >
                              <Plus className="h-4 w-4 text-green-600" />
                              Criar
                            </label>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`${module.id}-edit`}
                              data-testid={`checkbox-edit-${module.key}`}
                              checked={getPermissionValue(module.id, "canEdit")}
                              onCheckedChange={(checked) =>
                                handlePermissionChange(module.id, "canEdit", checked as boolean)
                              }
                            />
                            <label
                              htmlFor={`${module.id}-edit`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex items-center gap-1"
                            >
                              <Edit className="h-4 w-4 text-yellow-600" />
                              Editar
                            </label>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`${module.id}-delete`}
                              data-testid={`checkbox-delete-${module.key}`}
                              checked={getPermissionValue(module.id, "canDelete")}
                              onCheckedChange={(checked) =>
                                handlePermissionChange(module.id, "canDelete", checked as boolean)
                              }
                            />
                            <label
                              htmlFor={`${module.id}-delete`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex items-center gap-1"
                            >
                              <Trash2 className="h-4 w-4 text-red-600" />
                              Deletar
                            </label>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Checkbox
                              id={`${module.id}-manage`}
                              data-testid={`checkbox-manage-${module.key}`}
                              checked={getPermissionValue(module.id, "canManage")}
                              onCheckedChange={(checked) =>
                                handlePermissionChange(module.id, "canManage", checked as boolean)
                              }
                            />
                            <label
                              htmlFor={`${module.id}-manage`}
                              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer flex items-center gap-1"
                            >
                              <Shield className="h-4 w-4 text-purple-600" />
                              Gerenciar
                            </label>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}

                  {hasChanges && (
                    <div className="sticky bottom-4 mt-6">
                      <Button
                        onClick={handleSaveAll}
                        disabled={savePermissionsMutation.isPending}
                        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-6 text-lg font-semibold shadow-lg"
                        data-testid="button-save-permissions"
                      >
                        {savePermissionsMutation.isPending ? (
                          <>
                            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                            Salvando...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-5 w-5" />
                            Salvar Permissões
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
