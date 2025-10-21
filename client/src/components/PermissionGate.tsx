import React from 'react';
import { usePermissions } from '../contexts/PermissionContext';

interface PermissionGateProps {
  children: React.ReactNode;
  permissions?: string | string[];
  requireAll?: boolean;
  fallback?: React.ReactNode;
  role?: string;
}

const PermissionGate: React.FC<PermissionGateProps> = ({
  children,
  permissions,
  requireAll = false,
  fallback = null,
  role
}) => {
  const { hasPermission, hasAnyPermission, hasAllPermissions, user, isLoading } = usePermissions();

  if (isLoading) {
    return <div className="text-center p-4">Carregando...</div>;
  }

  if (!user) {
    return fallback;
  }

  // Check role-based access if role is specified
  if (role) {
    const hasRole = user.role === role || 
                   user.role === 'admin' || 
                   user.role === 'role-admin' || 
                   user.role === 'administrador';
    
    if (!hasRole) {
      return fallback;
    }
  }

  // Check permission-based access
  if (permissions) {
    const permissionList = Array.isArray(permissions) ? permissions : [permissions];
    
    let hasAccess = false;
    
    if (requireAll) {
      hasAccess = hasAllPermissions(permissionList);
    } else {
      hasAccess = hasAnyPermission(permissionList);
    }
    
    if (!hasAccess) {
      return fallback;
    }
  }

  return <>{children}</>;
};

// Convenient component for admin-only content
export const AdminOnly: React.FC<{ children: React.ReactNode; fallback?: React.ReactNode }> = ({ 
  children, 
  fallback = null 
}) => (
  <PermissionGate role="administrador" fallback={fallback}>
    {children}
  </PermissionGate>
);

export default PermissionGate;