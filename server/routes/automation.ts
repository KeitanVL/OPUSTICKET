import { Router } from 'express';
import { requirePermission } from '../middleware/permissionMiddleware';
import { storage } from '../storage';

const router = Router();

// GET /api/automation/rules - Listar todas as regras
router.get('/rules', requirePermission('system_admin'), async (req, res) => {
  try {
    console.log("🤖 GET /api/automation/rules - Buscando regras");
    const rules = await storage.getAutomationRules();
    console.log(`🤖 ${rules.length} regras encontradas`);
    res.json(rules);
  } catch (error) {
    console.error("Erro ao buscar regras:", error);
    res.status(500).json({ error: 'Erro ao buscar regras de automação' });
  }
});

// POST /api/automation/rules - Criar nova regra
router.post('/rules', requirePermission('system_admin'), async (req, res) => {
  try {
    console.log("🤖 POST /api/automation/rules - Criando regra");
    console.log("🤖 Dados:", req.body);
    
    const ruleData = {
      ...req.body,
      conditions: typeof req.body.conditions === 'string' ? req.body.conditions : JSON.stringify(req.body.conditions || []),
      actions: typeof req.body.actions === 'string' ? req.body.actions : JSON.stringify(req.body.actions || []),
      createdBy: (req as any).user?.id
    };
    
    const rule = await storage.createAutomationRule(ruleData);
    console.log("🤖 Regra criada:", rule.name);
    res.status(201).json(rule);
  } catch (error) {
    console.error("Erro ao criar regra:", error);
    res.status(500).json({ error: 'Erro ao criar regra de automação' });
  }
});

// PUT /api/automation/rules/:id - Atualizar regra
router.put('/rules/:id', requirePermission('system_admin'), async (req, res) => {
  try {
    console.log(`🤖 PUT /api/automation/rules/${req.params.id} - Atualizando regra`);
    
    const updateData = {
      ...req.body,
      conditions: typeof req.body.conditions === 'string' ? req.body.conditions : JSON.stringify(req.body.conditions || []),
      actions: typeof req.body.actions === 'string' ? req.body.actions : JSON.stringify(req.body.actions || [])
    };
    
    const rule = await storage.updateAutomationRule(req.params.id, updateData);
    console.log("🤖 Regra atualizada:", rule.name);
    res.json(rule);
  } catch (error) {
    console.error("Erro ao atualizar regra:", error);
    res.status(500).json({ error: 'Erro ao atualizar regra de automação' });
  }
});

// DELETE /api/automation/rules/:id - Deletar regra
router.delete('/rules/:id', requirePermission('system_admin'), async (req, res) => {
  try {
    console.log(`🤖 DELETE /api/automation/rules/${req.params.id} - Deletando regra`);
    
    if (!req.params.id) {
      return res.status(400).json({ error: 'ID da regra é obrigatório' });
    }
    
    const result = await storage.deleteAutomationRule(req.params.id);
    if (result) {
      console.log("🤖 Regra deletada com sucesso");
      res.json({ message: 'Regra deletada com sucesso' });
    } else {
      res.status(404).json({ error: 'Regra não encontrada' });
    }
  } catch (error) {
    console.error("Erro ao deletar regra:", error);
    res.status(500).json({ error: 'Erro ao deletar regra de automação' });
  }
});

// PATCH /api/automation/rules/:id/toggle - Ativar/desativar regra
router.patch('/rules/:id/toggle', requirePermission('system_admin'), async (req, res) => {
  try {
    console.log(`🤖 PATCH /api/automation/rules/${req.params.id}/toggle - Alterando status`);
    
    const rule = await storage.toggleAutomationRule(req.params.id, req.body.isActive);
    console.log(`🤖 Regra ${req.body.isActive ? 'ativada' : 'desativada'}`);
    res.json(rule);
  } catch (error) {
    console.error("Erro ao alterar status da regra:", error);
    res.status(500).json({ error: 'Erro ao alterar status da regra' });
  }
});

export { router as automationRouter };