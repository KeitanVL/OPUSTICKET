import { useQuery } from "@tanstack/react-query";

interface ModulePermission {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManage: boolean;
  name: string;
  icon: string | null;
  route: string | null;
}

interface UserModulePermissions {
  modules: Record<string, ModulePermission>;
  role: string;
  roleId: string;
}

export function useModulePermissions() {
  const { data, isLoading, error } = useQuery<UserModulePermissions>({
    queryKey: ["/api/user/module-permissions"],
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const hasModulePermission = (moduleKey: string, permission: keyof Pick<ModulePermission, "canView" | "canCreate" | "canEdit" | "canDelete" | "canManage">) => {
    if (!data?.modules) return false;
    return data.modules[moduleKey]?.[permission] || false;
  };

  const canViewModule = (moduleKey: string) => {
    return hasModulePermission(moduleKey, "canView");
  };

  const canCreateInModule = (moduleKey: string) => {
    return hasModulePermission(moduleKey, "canCreate");
  };

  const canEditInModule = (moduleKey: string) => {
    return hasModulePermission(moduleKey, "canEdit");
  };

  const canDeleteInModule = (moduleKey: string) => {
    return hasModulePermission(moduleKey, "canDelete");
  };

  const canManageModule = (moduleKey: string) => {
    return hasModulePermission(moduleKey, "canManage");
  };

  return {
    permissions: data?.modules || {},
    role: data?.role || "",
    roleId: data?.roleId || "",
    isLoading,
    error,
    hasModulePermission,
    canViewModule,
    canCreateInModule,
    canEditInModule,
    canDeleteInModule,
    canManageModule,
  };
}
