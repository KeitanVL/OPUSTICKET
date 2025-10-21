import { Request, Response, NextFunction } from 'express';
import { SYSTEM_PERMISSIONS } from '../../shared/permissions';
import { db } from '../db';
import { users, rolePermissions } from '../../shared/schema';
import { eq } from 'drizzle-orm';

// Real permission check middleware that blocks access
export const requirePermission = (permissionId: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      
      if (!user) {
        console.log(`🚫 ACESSO NEGADO: Usuário não autenticado tentando acessar ${permissionId}`);
        return res.status(401).json({ error: 'Não autenticado' });
      }

      // Admin users always have all permissions
      if (user.role === 'role-admin' || user.role === 'admin' || user.role === 'administrador') {
        console.log(`✅ ACESSO LIBERADO: Admin ${user.name} tem permissão ${permissionId}`);
        return next();
      }

      // Check if permission exists in system
      const permission = SYSTEM_PERMISSIONS.find(p => p.id === permissionId);
      if (!permission) {
        console.warn(`⚠️ PERMISSÃO INEXISTENTE: ${permissionId} não encontrada no sistema`);
        return res.status(403).json({ error: 'Permissão não encontrada no sistema' });
      }

      // Get user from database to ensure fresh data
      const dbUser = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
      if (!dbUser.length) {
        console.log(`🚫 ACESSO NEGADO: Usuário ${user.id} não encontrado no banco`);
        return res.status(401).json({ error: 'Usuário não encontrado' });
      }

      const userRole = dbUser[0].role;

      // Check user's role permissions in database
      const userPermissions = await db
        .select()
        .from(rolePermissions)
        .where(eq(rolePermissions.roleId, userRole));

      const hasPermission = userPermissions.some(rp => rp.permissionId === permissionId);

      if (hasPermission) {
        console.log(`✅ ACESSO LIBERADO: Usuário ${user.name} (${userRole}) tem permissão ${permissionId}`);
        return next();
      } else {
        console.log(`🚫 ACESSO NEGADO: Usuário ${user.name} (${userRole}) NÃO tem permissão ${permissionId}`);
        console.log(`   Permissões do usuário: ${userPermissions.map(p => p.permissionId).join(', ')}`);
        return res.status(403).json({ 
          error: `Acesso negado: você não tem permissão para ${permission.name}`,
          requiredPermission: permission.name
        });
      }
    } catch (error) {
      console.error('❌ Erro na verificação de permissão:', error);
      res.status(500).json({ error: 'Erro interno do servidor' });
    }
  };
};

export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user;
    
    if (!user) {
      return res.status(401).json({ error: 'Não autenticado' });
    }

    next();
  } catch (error) {
    console.error('❌ Error in auth middleware:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};