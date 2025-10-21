import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, X, Zap, Settings, Target } from 'lucide-react';

interface Condition {
  id: number;
  field: string;
  operator: string;
  value: string;
}

interface Action {
  id: number;
  type: string;
  value: string;
}

interface FormData {
  name: string;
  description: string;
  isActive: boolean;
  triggerEvent: string;
  priority: number;
  conditions: Condition[];
  actions: Action[];
}

interface AutomationRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (rule: FormData) => void;
  rule: any | null;
}

export function AutomationRuleModal({
  isOpen,
  onClose,
  onSave,
  rule
}: AutomationRuleModalProps) {
  const [formData, setFormData] = useState<FormData>({
    name: '',
    description: '',
    isActive: true,
    triggerEvent: '',
    priority: 1,
    conditions: [],
    actions: []
  });

  const [currentCondition, setCurrentCondition] = useState({
    field: '',
    operator: '',
    value: ''
  });

  const [currentAction, setCurrentAction] = useState({
    type: '',
    value: ''
  });

  // Buscar dados necessários
  const { data: categories = [] } = useQuery({
    queryKey: ['/api/categories'],
    queryFn: async () => {
      const response = await fetch('/api/categories', { credentials: 'include' });
      return response.ok ? response.json() : [];
    }
  });

  const { data: subcategories = [] } = useQuery({
    queryKey: ['/api/subcategories'],
    queryFn: async () => {
      const response = await fetch('/api/subcategories', { credentials: 'include' });
      return response.ok ? response.json() : [];
    }
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['/api/departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments', { credentials: 'include' });
      return response.ok ? response.json() : [];
    }
  });

  const { data: users = [] } = useQuery({
    queryKey: ['/api/users'],
    queryFn: async () => {
      const response = await fetch('/api/users', { credentials: 'include' });
      return response.ok ? response.json() : [];
    }
  });

  // Reset form when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      if (rule) {
        const conditions = typeof rule.conditions === 'string' ? 
          JSON.parse(rule.conditions || '[]') : rule.conditions || [];
        const actions = typeof rule.actions === 'string' ? 
          JSON.parse(rule.actions || '[]') : rule.actions || [];
        
        setFormData({
          name: rule.name,
          description: rule.description || '',
          isActive: rule.isActive,
          triggerEvent: rule.triggerEvent,
          priority: rule.priority,
          conditions: conditions.map((c: any, i: number) => ({ ...c, id: i })),
          actions: actions.map((a: any, i: number) => ({ ...a, id: i }))
        });
      } else {
        setFormData({
          name: '',
          description: '',
          isActive: true,
          triggerEvent: '',
          priority: 1,
          conditions: [],
          actions: []
        });
      }
    }
  }, [isOpen, rule]);

  const triggerOptions = [
    { value: 'ticket_created', label: 'Ticket Criado' },
    { value: 'ticket_updated', label: 'Ticket Atualizado' },
    { value: 'status_changed', label: 'Status Alterado' },
    { value: 'ticket_assigned', label: 'Ticket Atribuído' }
  ];

  const conditionFields = [
    { value: 'priority', label: 'Prioridade' },
    { value: 'status', label: 'Status' },
    { value: 'category', label: 'Categoria' },
    { value: 'subcategory', label: 'Subcategoria' },
    { value: 'department', label: 'Departamento' }
  ];

  const operators = [
    { value: 'equals', label: 'Igual a' },
    { value: 'not_equals', label: 'Diferente de' },
    { value: 'contains', label: 'Contém' }
  ];

  const actionTypes = [
    { value: 'add_comment', label: 'Adicionar Comentário' },
    { value: 'change_status', label: 'Alterar Status' },
    { value: 'change_priority', label: 'Alterar Prioridade' },
    { value: 'assign_user', label: 'Atribuir Usuário' },
    { value: 'send_for_approval', label: 'Enviar para Aprovação' }
  ];

  const addCondition = () => {
    if (currentCondition.field && currentCondition.operator) {
      const newCondition: Condition = {
        ...currentCondition,
        id: Date.now()
      };
      setFormData({
        ...formData,
        conditions: [...formData.conditions, newCondition]
      });
      setCurrentCondition({ field: '', operator: '', value: '' });
    }
  };

  const removeCondition = (id: number) => {
    setFormData({
      ...formData,
      conditions: formData.conditions.filter(c => c.id !== id)
    });
  };

  const addAction = () => {
    if (currentAction.type) {
      const newAction: Action = {
        ...currentAction,
        id: Date.now()
      };
      setFormData({
        ...formData,
        actions: [...formData.actions, newAction]
      });
      setCurrentAction({ type: '', value: '' });
    }
  };

  const removeAction = (id: number) => {
    setFormData({
      ...formData,
      actions: formData.actions.filter(a => a.id !== id)
    });
  };

  const handleSave = () => {
    if (formData.name && formData.triggerEvent) {
      onSave({
        ...formData,
        conditions: formData.conditions,
        actions: formData.actions
      });
    }
  };

  const getFieldOptions = (field: string) => {
    switch (field) {
      case 'priority':
        return [
          { value: 'low', label: 'Baixa' },
          { value: 'medium', label: 'Média' },
          { value: 'high', label: 'Alta' },
          { value: 'critical', label: 'Crítica' }
        ];
      case 'status':
        return [
          { value: 'open', label: 'Aberto' },
          { value: 'in_progress', label: 'Em Andamento' },
          { value: 'pending', label: 'Pendente' },
          { value: 'resolved', label: 'Resolvido' },
          { value: 'closed', label: 'Fechado' }
        ];
      case 'category':
        return categories.map((cat: any) => ({ value: cat.id, label: cat.name }));
      case 'subcategory':
        return subcategories.map((sub: any) => ({ value: sub.id, label: sub.name }));
      case 'department':
        return departments.map((dept: any) => ({ value: dept.id, label: dept.name }));
      default:
        return [];
    }
  };

  const getActionOptions = (actionType: string) => {
    switch (actionType) {
      case 'change_status':
        return [
          { value: 'open', label: 'Aberto' },
          { value: 'in_progress', label: 'Em Andamento' },
          { value: 'pending', label: 'Pendente' },
          { value: 'resolved', label: 'Resolvido' },
          { value: 'closed', label: 'Fechado' }
        ];
      case 'change_priority':
        return [
          { value: 'low', label: 'Baixa' },
          { value: 'medium', label: 'Média' },
          { value: 'high', label: 'Alta' },
          { value: 'critical', label: 'Crítica' }
        ];
      case 'assign_user':
        return users.filter((user: any) => user.isActive && !user.isBlocked)
          .map((user: any) => ({ value: user.id, label: user.name }));
      case 'send_for_approval':
        return users.filter((user: any) => user.isActive && !user.isBlocked && 
          (user.role === 'role-supervisor' || user.role === 'role-admin'))
          .map((user: any) => ({ value: user.id, label: user.name }));
      default:
        return [];
    }
  };

  const isActionValueRequired = (actionType: string) => {
    return ['change_status', 'change_priority', 'assign_user', 'send_for_approval'].includes(actionType);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-2xl">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl text-white shadow-lg">
              <Zap className="w-6 h-6" />
            </div>
            {rule ? 'Editar Regra de Automação' : 'Nova Regra de Automação'}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Informações Básicas */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Informações Básicas
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Nome da Regra *</Label>
                  <Input
                    id="name"
                    placeholder="Nome da regra"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="priority">Prioridade</Label>
                  <Input
                    id="priority"
                    type="number"
                    min="1"
                    max="99"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 1 })}
                  />
                </div>
              </div>
              
              <div>
                <Label htmlFor="description">Descrição</Label>
                <Textarea
                  id="description"
                  placeholder="Descrição da regra"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div>
                <Label htmlFor="trigger">Evento Gatilho *</Label>
                <Select 
                  value={formData.triggerEvent} 
                  onValueChange={(value) => setFormData({ ...formData, triggerEvent: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o evento" />
                  </SelectTrigger>
                  <SelectContent>
                    {triggerOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                />
                <Label>Regra ativa</Label>
              </div>
            </CardContent>
          </Card>

          {/* Condições */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="w-5 h-5" />
                Condições
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Condições existentes */}
              {formData.conditions.length > 0 && (
                <div className="space-y-2">
                  {formData.conditions.map((condition, index) => (
                    <div key={condition.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                      <span className="text-sm">
                        {conditionFields.find(f => f.value === condition.field)?.label} {' '}
                        {operators.find(o => o.value === condition.operator)?.label} {' '}
                        "{condition.value}"
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeCondition(condition.id)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* Nova condição */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 p-4 border-2 border-dashed border-gray-300 rounded">
                <Select 
                  value={currentCondition.field} 
                  onValueChange={(value) => setCurrentCondition({ ...currentCondition, field: value, value: '' })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Campo" />
                  </SelectTrigger>
                  <SelectContent>
                    {conditionFields.map((field) => (
                      <SelectItem key={field.value} value={field.value}>
                        {field.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select 
                  value={currentCondition.operator} 
                  onValueChange={(value) => setCurrentCondition({ ...currentCondition, operator: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Operador" />
                  </SelectTrigger>
                  <SelectContent>
                    {operators.map((operator) => (
                      <SelectItem key={operator.value} value={operator.value}>
                        {operator.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {currentCondition.field && (getFieldOptions(currentCondition.field).length > 0) ? (
                  <Select 
                    value={currentCondition.value} 
                    onValueChange={(value) => setCurrentCondition({ ...currentCondition, value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Valor" />
                    </SelectTrigger>
                    <SelectContent>
                      {getFieldOptions(currentCondition.field).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    placeholder="Valor"
                    value={currentCondition.value}
                    onChange={(e) => setCurrentCondition({ ...currentCondition, value: e.target.value })}
                  />
                )}

                <Button 
                  onClick={addCondition} 
                  disabled={!currentCondition.field || !currentCondition.operator}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Ações */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="w-5 h-5" />
                Ações
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Ações existentes */}
              {formData.actions.length > 0 && (
                <div className="space-y-2">
                  {formData.actions.map((action) => (
                    <div key={action.id} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                      <span className="text-sm">
                        {actionTypes.find(t => t.value === action.type)?.label}
                        {action.value && (
                          action.type === 'send_for_approval' || action.type === 'assign_user' ? 
                            `: ${users.find((u: any) => u.id === action.value)?.name || action.value}` :
                          action.type === 'change_status' ? 
                            `: ${getActionOptions(action.type).find(o => o.value === action.value)?.label || action.value}` :
                          action.type === 'change_priority' ? 
                            `: ${getActionOptions(action.type).find(o => o.value === action.value)?.label || action.value}` :
                            `: "${action.value}"`
                        )}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeAction(action.id)}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {/* Nova ação */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 p-4 border-2 border-dashed border-gray-300 rounded">
                <Select 
                  value={currentAction.type} 
                  onValueChange={(value) => setCurrentAction({ ...currentAction, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Tipo de ação" />
                  </SelectTrigger>
                  <SelectContent>
                    {actionTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {currentAction.type && getActionOptions(currentAction.type).length > 0 ? (
                  <Select 
                    value={currentAction.value} 
                    onValueChange={(value) => setCurrentAction({ ...currentAction, value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={
                        currentAction.type === 'send_for_approval' ? 'Selecione o aprovador *' :
                        currentAction.type === 'assign_user' ? 'Selecione o usuário *' :
                        currentAction.type === 'change_status' ? 'Selecione o status *' :
                        currentAction.type === 'change_priority' ? 'Selecione a prioridade *' :
                        'Selecione uma opção *'
                      } />
                    </SelectTrigger>
                    <SelectContent>
                      {getActionOptions(currentAction.type).map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    placeholder={currentAction.type === 'add_comment' ? 'Texto do comentário *' : 'Valor (opcional)'}
                    value={currentAction.value}
                    onChange={(e) => setCurrentAction({ ...currentAction, value: e.target.value })}
                  />
                )}

                <Button 
                  onClick={addAction} 
                  disabled={!currentAction.type || (isActionValueRequired(currentAction.type) && !currentAction.value)}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Footer */}
          <div className="flex justify-end space-x-3 pt-4 border-t">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button 
              onClick={handleSave}
              disabled={!formData.name || !formData.triggerEvent}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
            >
              <Zap className="w-4 h-4 mr-2" />
              {rule ? 'Atualizar Regra' : 'Salvar Regra'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}