import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Plus, Trash2, Edit, Zap, Search, Settings } from 'lucide-react';
import { AutomationRuleModal } from '@/components/AutomationRuleModal';

interface AutomationRule {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  triggerEvent: string;
  conditions: string;
  actions: string;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export default function AutomationPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AutomationRule | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Buscar regras de automação
  const { data: automationRules = [], isLoading } = useQuery({
    queryKey: ['/api/automation/rules'],
    queryFn: async () => {
      const response = await fetch('/api/automation/rules', {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Erro ao buscar regras');
      }
      return response.json();
    }
  });

  // Criar nova regra
  const createRuleMutation = useMutation({
    mutationFn: async (ruleData: any) => {
      const response = await fetch('/api/automation/rules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(ruleData)
      });
      if (!response.ok) throw new Error('Erro ao criar regra');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/automation/rules'] });
      toast({ title: 'Sucesso', description: 'Regra criada com sucesso!' });
      setModalOpen(false);
    },
    onError: () => {
      toast({ title: 'Erro', description: 'Erro ao criar regra', variant: 'destructive' });
    }
  });

  // Atualizar regra
  const updateRuleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await fetch(`/api/automation/rules/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error('Erro ao atualizar regra');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/automation/rules'] });
      toast({ title: 'Sucesso', description: 'Regra atualizada com sucesso!' });
      setModalOpen(false);
      setEditingRule(null);
    },
    onError: () => {
      toast({ title: 'Erro', description: 'Erro ao atualizar regra', variant: 'destructive' });
    }
  });

  // Deletar regra
  const deleteRuleMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/automation/rules/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Erro ao deletar regra');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/automation/rules'] });
      toast({ title: 'Sucesso', description: 'Regra deletada com sucesso!' });
    },
    onError: () => {
      toast({ title: 'Erro', description: 'Erro ao deletar regra', variant: 'destructive' });
    }
  });

  // Alternar status da regra
  const toggleRuleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const response = await fetch(`/api/automation/rules/${id}/toggle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isActive: !isActive })
      });
      if (!response.ok) throw new Error('Erro ao alterar status');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/automation/rules'] });
      toast({ title: 'Sucesso', description: 'Status da regra alterado!' });
    },
    onError: () => {
      toast({ title: 'Erro', description: 'Erro ao alterar status', variant: 'destructive' });
    }
  });

  const handleSaveRule = (ruleData: any) => {
    if (editingRule) {
      updateRuleMutation.mutate({ id: editingRule.id, data: ruleData });
    } else {
      createRuleMutation.mutate(ruleData);
    }
  };

  const handleEditRule = (rule: AutomationRule) => {
    setEditingRule(rule);
    setModalOpen(true);
  };

  const handleDeleteRule = (id: string) => {
    if (confirm('Tem certeza que deseja deletar esta regra?')) {
      deleteRuleMutation.mutate(id);
    }
  };

  const handleToggleRule = (id: string, isActive: boolean) => {
    toggleRuleMutation.mutate({ id, isActive });
  };

  const filteredRules = automationRules.filter((rule: AutomationRule) =>
    rule.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    rule.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getTriggerLabel = (trigger: string) => {
    const triggers: Record<string, string> = {
      'ticket_created': 'Ticket Criado',
      'ticket_updated': 'Ticket Atualizado',
      'status_changed': 'Status Alterado',
      'ticket_assigned': 'Ticket Atribuído'
    };
    return triggers[trigger] || trigger;
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-48 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3 text-[#2c4257]">
            <div className="p-2 bg-gradient-to-br from-[#2c4257] to-[#4a6b85] rounded-xl text-white shadow-lg">
              <Zap className="w-8 h-8" />
            </div>
            Automação
          </h1>
          <p className="text-[#4a6b85] mt-2">
            Configure regras para automatizar ações em tickets
          </p>
        </div>
        <Button 
          onClick={() => {
            setEditingRule(null);
            setModalOpen(true);
          }}
          className="bg-gradient-to-r from-[#2c4257] to-[#4a6b85] hover:from-[#4a6b85] hover:to-[#6b8fb0] text-white"
        >
          <Plus className="w-4 h-4 mr-2" />
          Nova Regra
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-[#2c4257] bg-gradient-to-r from-white to-slate-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#2c4257]" />
              <div>
                <p className="text-sm text-[#4a6b85]">Total de Regras</p>
                <p className="text-2xl font-bold text-[#2c4257]">{automationRules.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-[#4a6b85] bg-gradient-to-r from-white to-slate-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-[#4a6b85]" />
              <div>
                <p className="text-sm text-[#4a6b85]">Regras Ativas</p>
                <p className="text-2xl font-bold text-[#2c4257]">
                  {automationRules.filter((r: AutomationRule) => r.isActive).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-[#dc6020] bg-gradient-to-r from-white to-slate-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Search className="w-5 h-5 text-[#dc6020]" />
              <div>
                <p className="text-sm text-[#4a6b85]">Regras Inativas</p>
                <p className="text-2xl font-bold text-[#2c4257]">
                  {automationRules.filter((r: AutomationRule) => !r.isActive).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          placeholder="Buscar regras..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Rules List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredRules.map((rule: AutomationRule) => (
          <Card key={rule.id} className="hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <CardTitle className="text-lg font-semibold">{rule.name}</CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    {rule.description || 'Sem descrição'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={rule.isActive}
                    onCheckedChange={() => handleToggleRule(rule.id, rule.isActive)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {getTriggerLabel(rule.triggerEvent)}
                </Badge>
                <Badge variant={rule.isActive ? "default" : "secondary"} className="text-xs">
                  {rule.isActive ? 'Ativa' : 'Inativa'}
                </Badge>
              </div>

              <div className="text-sm text-muted-foreground">
                <p>Prioridade: {rule.priority}</p>
                <p>Criada em: {new Date(rule.createdAt).toLocaleDateString('pt-BR')}</p>
              </div>

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEditRule(rule)}
                  className="flex-1 border-[#4a6b85] text-[#4a6b85] hover:bg-[#4a6b85] hover:text-white"
                >
                  <Edit className="w-3 h-3 mr-1" />
                  Editar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteRule(rule.id)}
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredRules.length === 0 && (
        <div className="text-center py-12">
          <div className="mx-auto w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
            <Zap className="w-12 h-12 text-gray-400" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Nenhuma regra encontrada</h3>
          <p className="text-muted-foreground mb-4">
            {searchTerm ? 'Nenhuma regra corresponde à sua busca.' : 'Comece criando sua primeira regra de automação.'}
          </p>
          {!searchTerm && (
            <Button 
              onClick={() => {
                setEditingRule(null);
                setModalOpen(true);
              }}
              className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
            >
              <Plus className="w-4 h-4 mr-2" />
              Criar Primeira Regra
            </Button>
          )}
        </div>
      )}

      {/* Modal */}
      <AutomationRuleModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingRule(null);
        }}
        onSave={handleSaveRule}
        rule={editingRule}
      />
    </div>
  );
}