import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { User, Edit3, X, BarChart3, TrendingUp, Clock, CheckCircle, AlertCircle } from "lucide-react";
import { LineChart, Line, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

interface SimpleUserModalProps {
  user: any;
  isOpen: boolean;
  onClose: () => void;
  onUserUpdate: (user: any) => void;
}

export default function SimpleUserModal({ user, isOpen, onClose, onUserUpdate }: SimpleUserModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: '',
    departmentId: '',
    isBlocked: false,
    isActive: true
  });

  console.log('🔍 SimpleUserModal render:', { userId: user?.id, isOpen });

  const { data: departments = [] } = useQuery({
    queryKey: ['/api/departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments');
      if (!response.ok) return [];
      return await response.json();
    }
  });

  const { data: roles = [] } = useQuery({
    queryKey: ['/api/roles'],
    queryFn: async () => {
      const response = await fetch('/api/roles');
      if (!response.ok) return [];
      return await response.json();
    }
  });

  const { data: performanceData } = useQuery({
    queryKey: ['/api/users', user?.id, 'performance'],
    queryFn: async () => {
      if (!user?.id) return null;
      const response = await fetch(`/api/users/${user.id}/performance`);
      if (!response.ok) return null;
      return await response.json();
    },
    enabled: !!user?.id && isOpen
  });

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        role: user.role || '',
        departmentId: user.departmentId || '',
        isBlocked: user.isBlocked || false,
        isActive: user.isActive !== false
      });
    }
  }, [user]);

  const updateUserMutation = useMutation({
    mutationFn: async (userData: any) => {
      const response = await fetch(`/api/users/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
      if (!response.ok) throw new Error('Erro ao atualizar usuário');
      return await response.json();
    },
    onSuccess: (updatedUser) => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      onUserUpdate(updatedUser);
      setIsEditing(false);
      toast({
        title: "Usuário atualizado",
        description: "As informações foram salvas com sucesso.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar usuário",
        variant: "destructive",
      });
    }
  });

  const handleSave = () => {
    updateUserMutation.mutate(formData);
  };

  const getUserInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getRoleName = (roleId: string) => {
    const role = Array.isArray(roles) ? roles.find((r: any) => r.id === roleId) : null;
    return role?.name || roleId || 'Não definido';
  };

  const getDepartmentName = (deptId: string) => {
    const dept = Array.isArray(departments) ? departments.find((d: any) => d.id === deptId) : null;
    return dept?.name || 'Tecnologia da Informação';
  };

  if (!isOpen || !user) {
    console.log('❌ SimpleUserModal not showing - isOpen:', isOpen, 'user:', !!user);
    return null;
  }

  console.log('✅ SimpleUserModal rendering modal for user:', user.name);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto m-4">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center gap-4">
            <div 
              className="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-bold"
              style={{ backgroundColor: '#2c4257' }}
            >
              {getUserInitials(user.name)}
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                {user.name}
              </h2>
              <div className="flex items-center gap-3 mt-1">
                <Badge variant="outline" className="text-xs">
                  {getRoleName(user.role)}
                </Badge>
                <Badge 
                  variant={user.isActive ? "default" : "secondary"}
                  className="text-xs"
                  style={{ 
                    backgroundColor: user.isActive ? '#16a34a' : '#6b7280', 
                    color: 'white' 
                  }}
                >
                  {user.isActive ? 'Ativo' : 'Inativo'}
                </Badge>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(!isEditing)}
              disabled={updateUserMutation.isPending}
            >
              <Edit3 className="w-4 h-4 mr-2" />
              {isEditing ? 'Cancelar' : 'Editar'}
            </Button>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          <div className="bg-gray-50 p-6 rounded-lg">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Dados Pessoais</h3>
            
            <div className="grid grid-cols-2 gap-6">
              <div>
                <Label className="text-sm font-medium text-gray-600 mb-2 block">Nome Completo</Label>
                {isEditing ? (
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    placeholder="Nome completo"
                  />
                ) : (
                  <div className="text-gray-900 font-medium">{user.name}</div>
                )}
              </div>
              
              <div>
                <Label className="text-sm font-medium text-gray-600 mb-2 block">E-mail</Label>
                {isEditing ? (
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    placeholder="E-mail do usuário"
                  />
                ) : (
                  <div className="text-gray-900 font-medium">{user.email}</div>
                )}
              </div>

              <div>
                <Label className="text-sm font-medium text-gray-600 mb-2 block">
                  Função <span className="text-red-500">*</span>
                </Label>
                {isEditing ? (
                  <Select value={formData.role} onValueChange={(value) => setFormData({...formData, role: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione a função" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.isArray(roles) && roles.map((role: any) => (
                        <SelectItem key={role.id} value={role.id}>
                          {role.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="text-gray-900 font-medium">{getRoleName(user.role)}</div>
                )}
              </div>
              
              <div>
                <Label className="text-sm font-medium text-gray-600 mb-2 block">
                  Departamento <span className="text-red-500">*</span>
                </Label>
                {isEditing ? (
                  <Select value={formData.departmentId} onValueChange={(value) => setFormData({...formData, departmentId: value})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o departamento" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.isArray(departments) && departments.map((dept: any) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="text-gray-900 font-medium">{getDepartmentName(user.departmentId)}</div>
                )}
              </div>
            </div>

            {isEditing && (
              <div className="mt-6 pt-6 border-t space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium text-gray-600">Usuário Ativo</Label>
                  <Switch
                    checked={formData.isActive}
                    onCheckedChange={(checked) => setFormData({...formData, isActive: checked})}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium text-gray-600">Usuário Bloqueado</Label>
                  <Switch
                    checked={formData.isBlocked}
                    onCheckedChange={(checked) => setFormData({...formData, isBlocked: checked})}
                  />
                </div>
                
                <div className="flex justify-end gap-3 pt-4">
                  <Button variant="outline" onClick={() => setIsEditing(false)}>
                    Cancelar
                  </Button>
                  <Button 
                    onClick={handleSave}
                    disabled={updateUserMutation.isPending}
                    style={{ backgroundColor: '#2c4257', color: 'white' }}
                    className="hover:opacity-90"
                  >
                    {updateUserMutation.isPending ? 'Salvando...' : 'Salvar Alterações'}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Performance Section */}
          <div className="space-y-6">
            <div className="bg-gray-50 p-6 rounded-lg">
              <div className="flex items-center gap-2 mb-6">
                <BarChart3 className="w-6 h-6" style={{ color: '#2c4257' }} />
                <h3 className="text-xl font-bold text-gray-900">Performance e Métricas</h3>
              </div>
              
              {/* KPI Cards */}
              <div className="grid grid-cols-4 gap-4 mb-6">
                <div className="bg-white p-4 rounded-lg border text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <CheckCircle className="w-5 h-5 text-blue-600" />
                    <h4 className="text-sm font-medium text-gray-600">Tickets Atribuídos</h4>
                  </div>
                  <p className="text-3xl font-bold text-blue-600">
                    {performanceData?.assignedTickets || 0}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Total no sistema</p>
                </div>
                
                <div className="bg-white p-4 rounded-lg border text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    <h4 className="text-sm font-medium text-gray-600">Tickets Resolvidos</h4>
                  </div>
                  <p className="text-3xl font-bold text-green-600">
                    {performanceData?.resolvedTickets || 0}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Concluídos com sucesso</p>
                </div>
                
                <div className="bg-white p-4 rounded-lg border text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <TrendingUp className="w-5 h-5 text-orange-600" />
                    <h4 className="text-sm font-medium text-gray-600">Taxa de Resolução</h4>
                  </div>
                  <p className="text-3xl font-bold text-orange-600">
                    {performanceData?.resolutionRate || 0}%
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Eficiência geral</p>
                </div>
                
                <div className="bg-white p-4 rounded-lg border text-center">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <Clock className="w-5 h-5 text-purple-600" />
                    <h4 className="text-sm font-medium text-gray-600">Tempo Médio</h4>
                  </div>
                  <p className="text-3xl font-bold text-purple-600">
                    {performanceData?.avgResponseTime || '0.0'}h
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Resposta média</p>
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-2 gap-6">
                {/* Monthly Performance Chart */}
                <div className="bg-white p-6 rounded-lg border">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4">Tendência Mensal</h4>
                  <div className="h-64">
                    {performanceData?.monthlyData ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={performanceData.monthlyData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="month" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Line 
                            type="monotone" 
                            dataKey="tickets" 
                            stroke="#2563EB" 
                            strokeWidth={3}
                            name="Total Tickets"
                          />
                          <Line 
                            type="monotone" 
                            dataKey="resolved" 
                            stroke="#16A34A" 
                            strokeWidth={3}
                            name="Resolvidos"
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-500">
                        <div className="text-center">
                          <TrendingUp className="w-12 h-12 mx-auto mb-2 opacity-50" />
                          <p>Carregando dados...</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Priority Distribution Chart */}
                <div className="bg-white p-6 rounded-lg border">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4">Distribuição por Prioridade</h4>
                  <div className="h-64">
                    {performanceData?.priorityData && performanceData.priorityData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={performanceData.priorityData}
                            cx="50%"
                            cy="50%"
                            outerRadius={80}
                            fill="#8884d8"
                            dataKey="value"
                            label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          >
                            {performanceData.priorityData.map((entry: any, index: number) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-500">
                        <div className="text-center">
                          <AlertCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
                          <p>Nenhum dado disponível</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Weekly Activity Chart */}
                <div className="bg-white p-6 rounded-lg border">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4">Atividade Semanal</h4>
                  <div className="h-64">
                    {performanceData?.weeklyData ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={performanceData.weeklyData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="day" />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="created" fill="#2563EB" name="Criados" />
                          <Bar dataKey="resolved" fill="#16A34A" name="Resolvidos" />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-500">
                        <div className="text-center">
                          <BarChart3 className="w-12 h-12 mx-auto mb-2 opacity-50" />
                          <p>Carregando dados...</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Status Distribution Chart */}
                <div className="bg-white p-6 rounded-lg border">
                  <h4 className="text-lg font-semibold text-gray-900 mb-4">Distribuição por Status</h4>
                  <div className="h-64">
                    {performanceData?.statusData && performanceData.statusData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={performanceData.statusData}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" />
                          <YAxis />
                          <Tooltip />
                          <Area 
                            type="monotone" 
                            dataKey="value" 
                            stroke="#2c4257" 
                            fill="#4a6b85" 
                            fillOpacity={0.6}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex items-center justify-center h-full text-gray-500">
                        <div className="text-center">
                          <BarChart3 className="w-12 h-12 mx-auto mb-2 opacity-50" />
                          <p>Nenhum dado disponível</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}