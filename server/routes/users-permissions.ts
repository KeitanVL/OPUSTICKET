import express from 'express';
import { requireAuth } from '../middleware/permissionMiddleware';
import { db } from '../db';
import { users, systemRoles as roles, rolePermissions } from '../../shared/schema';
import { eq } from 'drizzle-orm';
import { SYSTEM_PERMISSIONS } from '../../shared/permissions';

const router = express.Router();

// GET /api/users/:id/permissions - Get user effective permissions
router.get('/:userId/permissions', requireAuth, async (req, res) => {
  try {
    const { userId } = req.params;
    console.log('🔍 Buscando permissões do usuário:', userId);

    // Get user
    const user = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (user.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    const userRole = user[0].role;
    console.log('👤 Usuário encontrado com função:', userRole);

    // For admin users, return all permissions
    if (userRole === 'role-admin' || userRole === 'admin' || userRole === 'administrador') {
      const allPermissions = SYSTEM_PERMISSIONS.map(p => ({
        id: p.id,
        permissionId: p.id,
        roleId: userRole
      }));
      console.log('🔑 Usuário admin - retornando todas as', allPermissions.length, 'permissões');
      return res.json(allPermissions);
    }

    // Get role permissions
    const userPermissions = await db
      .select({
        permissionId: rolePermissions.permissionId
      })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, userRole));

    const permissions = userPermissions.map(rp => ({
      id: rp.permissionId,
      permissionId: rp.permissionId,
      roleId: userRole
    }));
    console.log('🔑 Permissões encontradas para', userRole + ':', permissions.length);

    res.json(permissions);
  } catch (error) {
    console.error('❌ Erro ao buscar permissões do usuário:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;