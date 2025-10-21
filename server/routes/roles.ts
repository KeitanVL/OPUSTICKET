import express from 'express';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { requirePermission, requireAuth } from '../middleware/permissionMiddleware';
import { db } from '../db';
import { systemRoles, systemPermissions, rolePermissions } from '../../shared/schema';
import { eq, and } from 'drizzle-orm';
import { SYSTEM_PERMISSIONS, DEFAULT_ROLES } from '../../shared/permissions';

const router = express.Router();

// Schema for role validation
const createRoleSchema = z.object({
  name: z.string().min(1, 'Nome é obrigatório'),
  description: z.string().optional(),
  permissions: z.array(z.string()).default([])
});

const updateRoleSchema = createRoleSchema.partial();

// GET /api/roles - List all roles (requires permission to manage roles)
router.get('/', requireAuth, requirePermission('perm_manage_roles'), async (req, res) => {
  try {
    console.log('🔍 Listando todas as funções...');
    
    const allRoles = await db.select().from(systemRoles);
    console.log('📋 Funções encontradas:', allRoles.length);

    // Get permission counts for each role
    const rolesWithCounts = await Promise.all(allRoles.map(async (role) => {
      try {
        const rolePerms = await db
          .select()
          .from(rolePermissions)
          .where(eq(rolePermissions.roleId, role.id));
        
        console.log(`🔑 Função ${role.name}: ${rolePerms.length} permissões`);
        
        return {
          ...role,
          permissionCount: rolePerms.length,
          permissions: rolePerms.map(rp => rp.permissionId)
        };
      } catch (error) {
        console.error(`❌ Erro ao contar permissões para ${role.name}:`, error);
        return {
          ...role,
          permissionCount: 0,
          permissions: []
        };
      }
    }));

    res.json(rolesWithCounts);
  } catch (error) {
    console.error('❌ Erro ao buscar funções:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/roles/:id - Get specific role
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log('🔍 Buscando função:', roleId);

    const role = await db
      .select()
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);

    if (role.length === 0) {
      return res.status(404).json({ error: 'Função não encontrada' });
    }

    // Get role permissions
    const rolePerms = await db
      .select({
        permissionId: rolePermissions.permissionId
      })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));

    const result = {
      ...role[0],
      permissions: rolePerms.map(rp => rp.permissionId)
    };

    console.log('✅ Função encontrada:', result.name, 'com', result.permissions.length, 'permissões');
    res.json(result);
  } catch (error) {
    console.error('❌ Erro ao buscar função:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/roles/:id/permissions - Get role permissions
router.get('/:id/permissions', requireAuth, async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log('🔍 Buscando permissões da função:', roleId);

    const rolePerms = await db
      .select({
        permissionId: rolePermissions.permissionId
      })
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, roleId));

    const permissionIds = rolePerms.map(rp => rp.permissionId);
    console.log('🔑 Permissões encontradas:', permissionIds.length);

    res.json({ permissions: permissionIds });
  } catch (error) {
    console.error('❌ Erro ao buscar permissões da função:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /api/roles - Create new role
router.post('/', requirePermission('system_manage_roles'), async (req, res) => {
  try {
    console.log('➕ Criando nova função:', req.body);
    
    const validatedData = createRoleSchema.parse(req.body);
    const roleId = `role-${nanoid()}`;

    // Check if role name already exists
    const existingRole = await db
      .select()
      .from(roles)
      .where(eq(roles.name, validatedData.name))
      .limit(1);

    if (existingRole.length > 0) {
      return res.status(400).json({ error: 'Já existe uma função com este nome' });
    }

    // Create role
    await db.insert(roles).values({
      id: roleId,
      name: validatedData.name,
      description: validatedData.description || '',
      createdAt: new Date(),
      updatedAt: new Date()
    });

    // Assign permissions
    if (validatedData.permissions.length > 0) {
      // Validate permissions exist in system
      const validPermissions = validatedData.permissions.filter(permId => 
        SYSTEM_PERMISSIONS.some(p => p.id === permId)
      );

      if (validPermissions.length > 0) {
        const permissionInserts = validPermissions.map(permissionId => ({
          id: nanoid(),
          roleId,
          permissionId
        }));

        await db.insert(rolePermissions).values(permissionInserts);
      }

      console.log('✅ Função criada com', validPermissions.length, 'permissões');
    }

    res.status(201).json({ message: 'Função criada com sucesso', id: roleId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Dados inválidos', details: error.errors });
    }
    console.error('❌ Erro ao criar função:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT /api/roles/:id - Update role
router.put('/:id', requirePermission('system_manage_roles'), async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log('✏️ Atualizando função:', roleId, req.body);

    // Prevent modification of system roles
    if (['role-admin'].includes(roleId) && req.body.permissions) {
      return res.status(400).json({ error: 'Não é possível modificar permissões da função de administrador' });
    }

    const validatedData = updateRoleSchema.parse(req.body);

    // Check if role exists
    const existingRole = await db
      .select()
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);

    if (existingRole.length === 0) {
      return res.status(404).json({ error: 'Função não encontrada' });
    }

    // Check for name conflicts (if name is being changed)
    if (validatedData.name && validatedData.name !== existingRole[0].name) {
      const nameConflict = await db
        .select()
        .from(roles)
        .where(eq(roles.name, validatedData.name))
        .limit(1);

      if (nameConflict.length > 0) {
        return res.status(400).json({ error: 'Já existe uma função com este nome' });
      }
    }

    // Update role basic info
    if (validatedData.name || validatedData.description !== undefined) {
      const updateData: any = { updatedAt: new Date() };
      if (validatedData.name) updateData.name = validatedData.name;
      if (validatedData.description !== undefined) updateData.description = validatedData.description;

      await db.update(roles).set(updateData).where(eq(roles.id, roleId));
    }

    // Update permissions if provided
    if (validatedData.permissions) {
      console.log('🔄 Atualizando permissões:', validatedData.permissions.length, 'permissões');
      
      // Remove existing permissions
      await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

      // Add new permissions
      const validPermissions = validatedData.permissions.filter(permId => 
        SYSTEM_PERMISSIONS.some(p => p.id === permId)
      );

      if (validPermissions.length > 0) {
        const permissionInserts = validPermissions.map(permissionId => ({
          id: nanoid(),
          roleId,
          permissionId
        }));

        await db.insert(rolePermissions).values(permissionInserts);
      }

      console.log('✅ Permissões atualizadas:', validPermissions.length, 'permissões válidas');
    }

    res.json({ message: 'Função atualizada com sucesso' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Dados inválidos', details: error.errors });
    }
    console.error('❌ Erro ao atualizar função:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /api/roles/:id - Delete role
router.delete('/:id', requirePermission('system_manage_roles'), async (req, res) => {
  try {
    const roleId = req.params.id;
    console.log('🗑️ Excluindo função:', roleId);

    // Prevent deletion of system roles
    if (['role-admin', 'role-supervisor', 'role-atendente', 'role-solicitante'].includes(roleId)) {
      return res.status(400).json({ error: 'Não é possível excluir funções do sistema' });
    }

    // Check if role exists
    const existingRole = await db
      .select()
      .from(roles)
      .where(eq(roles.id, roleId))
      .limit(1);

    if (existingRole.length === 0) {
      return res.status(404).json({ error: 'Função não encontrada' });
    }

    // TODO: Check if any users have this role
    // For now, we'll allow deletion but in production you should check

    // Delete role permissions first (cascade should handle this, but being explicit)
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

    // Delete role
    await db.delete(roles).where(eq(roles.id, roleId));

    console.log('✅ Função excluída com sucesso');
    res.json({ message: 'Função excluída com sucesso' });
  } catch (error) {
    console.error('❌ Erro ao excluir função:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/permissions - List all available permissions
router.get('/permissions', requireAuth, async (req, res) => {
  try {
    console.log('🔍 Listando permissões do sistema...');
    res.json(SYSTEM_PERMISSIONS);
  } catch (error) {
    console.error('❌ Erro ao listar permissões:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

export default router;