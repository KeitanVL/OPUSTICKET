import React, { createContext, useContext, useState, useEffect } from 'react';
import { SYSTEM_PERMISSIONS, DEFAULT_ROLES } from '../../../shared/permissions';

interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  departmentId?: string;
}

interface Permission {
  id: string;
  code: string;
  name: string;
  description: string;
  category: string;
}

interface PermissionContextType {
  permissions: string[];
  hasPermission: (permissionId: string) => boolean;
  hasAnyPermission: (permissionIds: string[]) => boolean;
  hasAllPermissions: (permissionIds: string[]) => boolean;
  isLoading: boolean;
  user: User | null;
}

const PermissionContext = createContext<PermissionContextType>({
  permissions: [],
  hasPermission: () => false,
  hasAnyPermission: () => false,
  hasAllPermissions: () => false,
  isLoading: true,
  user: null
});

export const usePermissions = () => {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermissions deve ser usado dentro de um PermissionProvider');
  }
  return context;
};

export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  const getCurrentUser = (): User | null => {
    try {
      const userData = localStorage.getItem('currentUser');
      if (userData) {
        const parsedUser = JSON.parse(userData);
        return parsedUser;
      }
    } catch (error) {
      console.error('Erro ao obter usuário atual:', error);
    }
    return null;
  };

  useEffect(() => {
    const loadUserPermissions = async () => {
      try {
        const currentUser = getCurrentUser();
        if (!currentUser) {
          setIsLoading(false);
          return;
        }

        setUser(currentUser);

        // Admin users always have all permissions
        if (currentUser.role === 'role-admin' || currentUser.role === 'admin' || currentUser.role === 'administrador') {
          const allPermissionIds = SYSTEM_PERMISSIONS.map(p => p.id);
          setPermissions(allPermissionIds);
          setIsLoading(false);
          return;
        }

        // Try to fetch user permissions from API
        try {
          console.log(`📡 Carregando permissões para usuário ${currentUser.id} (${currentUser.role})`);
          const response = await fetch(`/api/users/${currentUser.id}/permissions`);
          if (response.ok) {
            const userPermissions = await response.json();
            const permissionIds = userPermissions.map((p: any) => p.permissionId || p.id);
            console.log(`🔑 Permissões carregadas:`, permissionIds);
            setPermissions(permissionIds);
          } else {
            console.warn('❌ Não foi possível carregar permissões do usuário');
            // For non-admin users, no permissions by default (real security)
            setPermissions([]);
          }
        } catch (error) {
          console.error('❌ Erro ao carregar permissões do usuário:', error);
          // For non-admin users, no permissions by default (real security)
          setPermissions([]);
        }
      } catch (error) {
        console.error('Erro ao carregar contexto de permissões:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadUserPermissions();
  }, []);

  const hasPermission = (permissionId: string): boolean => {
    if (!user) return false;
    
    // Admin users always have all permissions
    if (user.role === 'role-admin' || user.role === 'admin' || user.role === 'administrador') {
      return true;
    }
    
    return permissions.includes(permissionId);
  };

  const hasAnyPermission = (permissionIds: string[]): boolean => {
    if (!user) return false;
    
    // Admin users always have all permissions
    if (user.role === 'role-admin' || user.role === 'admin' || user.role === 'administrador') {
      return true;
    }
    
    return permissionIds.some(id => permissions.includes(id));
  };

  const hasAllPermissions = (permissionIds: string[]): boolean => {
    if (!user) return false;
    
    // Admin users always have all permissions
    if (user.role === 'role-admin' || user.role === 'admin' || user.role === 'administrador') {
      return true;
    }
    
    return permissionIds.every(id => permissions.includes(id));
  };

  return (
    <PermissionContext.Provider value={{
      permissions,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      isLoading,
      user
    }}>
      {children}
    </PermissionContext.Provider>
  );
};