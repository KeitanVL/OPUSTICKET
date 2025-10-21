
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Clock, User, FileText, Calendar, AlertCircle,
  CheckCircle, Building2, Tag, MessageCircle, UserPlus,
  Loader2, Database, Settings
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';

interface TicketDetailModalProps {
  ticketId: string;
  isOpen: boolean;
  onClose: () => void;
}

interface TicketData {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  category: string;
  formData?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  assignedToUser?: any;
  createdByUser?: any;
  department?: any;
  requesterName?: string;
  requesterEmail?: string;
  requesterPhone?: string;
  requesterDepartment?: any;
  slaProgressPercent?: number;
  slaStatus?: string;
  slaHoursTotal?: number;
  slaSource?: string;
}

interface CustomFieldValue {
  id: string;
  value: string;
  customField: {
    id: string;
    name: string;
    type: string;
    required: boolean;
  };
}

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
  };
}

interface DebugInfo {
  ticketLoaded: boolean;
  customFieldsLoaded: boolean;
  commentsLoaded: boolean;
  usersLoaded: boolean;
  configsLoaded: boolean;
  totalRequests: number;
  errors: string[];
}

export default function TicketDetailModal({ ticketId, isOpen, onClose }: TicketDetailModalProps) {
  // Core data states
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [customFields, setCustomFields] = useState<CustomFieldValue[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [assignableUsers, setAssignableUsers] = useState<any[]>([]);
  
  // Configuration states
  const [statusConfigs, setStatusConfigs] = useState<any[]>([]);
  const [priorityConfigs, setPriorityConfigs] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  
  // Loading states
  const [loading, setLoading] = useState(false);
  const [customFieldsLoading, setCustomFieldsLoading] = useState(false);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  
  // UI states
  const [isAssigning, setIsAssigning] = useState(false);
  const [showEscalationUI, setShowEscalationUI] = useState(false);
  const [selectedSupervisor, setSelectedSupervisor] = useState<string>('');
  const [escalationSupervisors, setEscalationSupervisors] = useState<any[]>([]);
  const [isEscalating, setIsEscalating] = useState(false);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const [debugInfo, setDebugInfo] = useState<DebugInfo>({
    ticketLoaded: false,
    customFieldsLoaded: false,
    commentsLoaded: false,
    usersLoaded: false,
    configsLoaded: false,
    totalRequests: 0,
    errors: []
  });
  
  const { toast } = useToast();

  // Service Order Preview handler
  const handlePreviewServiceOrder = async () => {
    setIsGeneratingPreview(true);
    try {
      const response = await fetch('/api/service-orders/preview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          ticketId: ticket?.id,
          finalizationData: {
            comment: 'Preview da ordem de serviço em andamento...',
            hoursSpent: '0:00',
            equipmentRemoved: '',
            materialsUsed: ''
          }
        })
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');
        toast({
          title: "Preview gerado",
          description: "Ordem de serviço visualizada com sucesso!",
        });
      } else {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Erro ao gerar preview da ordem de serviço');
      }
    } catch (error) {
      console.error('Erro ao gerar preview:', error);
      toast({
        title: "Erro",
        description: error instanceof Error ? error.message : "Não foi possível gerar a ordem de serviço.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingPreview(false);
    }
  };

  // Escalation handlers
  const handleOpenEscalation = async () => {
    try {
      setLoading(true);
      console.log('🚀 Loading escalation supervisors for ticket:', ticketId);
      
      const response = await fetchData(`/api/tickets/${ticketId}/escalation-supervisors`, 'Escalation Supervisors');
      if (response) {
        setEscalationSupervisors(response);
        setShowEscalationUI(true);
        console.log('✅ Found escalation supervisors:', response.length);
      }
    } catch (error) {
      console.error('❌ Error loading escalation supervisors:', error);
      toast({
        title: "Erro",
        description: "Falha ao carregar supervisores disponíveis",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEscalation = async () => {
    if (!selectedSupervisor) {
      toast({
        title: "Erro",
        description: "Selecione um supervisor para escalação",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsEscalating(true);
      console.log('🚨 Escalating ticket to supervisor:', selectedSupervisor);

      const response = await fetch(`/api/tickets/${ticketId}/escalate`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          supervisorId: selectedSupervisor
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Erro desconhecido' }));
        throw new Error(errorData.message || 'Falha na escalação');
      }

      const result = await response.json();
      
      toast({
        title: "Escalação realizada com sucesso!",
        description: `Ticket escalado para ${result.escalatedTo}`,
        variant: "default",
      });

      // Reset escalation UI
      setShowEscalationUI(false);
      setSelectedSupervisor('');

      // Reload ticket data to reflect changes
      await loadTicketData();
      
      console.log('✅ Escalation completed successfully');
    } catch (error) {
      console.error('❌ Error escalating ticket:', error);
      toast({
        title: "Erro na escalação",
        description: error instanceof Error ? error.message : "Falha ao escalar ticket",
        variant: "destructive",
      });
    } finally {
      setIsEscalating(false);
    }
  };


  // Helper function to update debug info
  const updateDebug = (updates: Partial<DebugInfo>) => {
    setDebugInfo(prev => ({ ...prev, ...updates }));
  };

  const addDebugError = (error: string) => {
    setDebugInfo(prev => ({ 
      ...prev, 
      errors: [...prev.errors, error],
      totalRequests: prev.totalRequests + 1
    }));
  };

  // Direct fetch function with error handling
  const fetchData = async (url: string, description: string): Promise<any> => {
    try {
      setDebugInfo(prev => ({ ...prev, totalRequests: prev.totalRequests + 1 }));
      console.log(`🔄 Fetching ${description} from:`, url);
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      console.log(`✅ ${description} loaded:`, data);
      return data;
    } catch (error) {
      console.error(`❌ Error fetching ${description}:`, error);
      addDebugError(`${description}: ${error.message}`);
      return null;
    }
  };

  // Load all ticket data when modal opens
  useEffect(() => {
    if (!isOpen || !ticketId) {
      // Reset states when modal closes
      setTicket(null);
      setCustomFields([]);
      setComments([]);
      setAssignableUsers([]);
      setDebugInfo({
        ticketLoaded: false,
        customFieldsLoaded: false,
        commentsLoaded: false,
        usersLoaded: false,
        configsLoaded: false,
        totalRequests: 0,
        errors: []
      });
      return;
    }

    const loadTicketData = async () => {
      setLoading(true);
      console.log('🚀 Loading ticket data for ID:', ticketId);

      // Load ticket details
      const ticketsData = await fetchData('/api/tickets', 'All tickets');
      if (ticketsData) {
        const foundTicket = ticketsData.find((t: any) => t.id === ticketId);
        if (foundTicket) {
          setTicket(foundTicket);
          updateDebug({ ticketLoaded: true });
          console.log('🎯 Ticket found:', foundTicket);
        } else {
          addDebugError('Ticket not found in tickets list');
        }
      }

      // Load custom fields specifically for this ticket
      setCustomFieldsLoading(true);
      const customFieldsData = await fetchData(`/api/tickets/${ticketId}/custom-fields`, 'Custom fields');
      if (customFieldsData) {
        setCustomFields(customFieldsData);
        updateDebug({ customFieldsLoaded: true });
        console.log('🎯 Custom fields loaded:', customFieldsData.length, 'fields');
      } else {
        setCustomFields([]);
        updateDebug({ customFieldsLoaded: true });
      }
      setCustomFieldsLoading(false);

      // Load comments
      const commentsData = await fetchData(`/api/tickets/${ticketId}/comments`, 'Comments');
      if (commentsData) {
        setComments(commentsData);
        updateDebug({ commentsLoaded: true });
      }

      // Load assignable users
      const usersData = await fetchData('/api/users/assignable', 'Assignable users');
      if (usersData) {
        setAssignableUsers(usersData);
        updateDebug({ usersLoaded: true });
      }

      // Load configurations
      const [statusData, priorityData, departmentsData] = await Promise.all([
        fetchData('/api/config/status', 'Status configs'),
        fetchData('/api/config/priority', 'Priority configs'),
        fetchData('/api/departments', 'Departments')
      ]);

      if (statusData) setStatusConfigs(statusData);
      if (priorityData) setPriorityConfigs(priorityData);
      if (departmentsData) setDepartments(departmentsData);
      updateDebug({ configsLoaded: true });

      setLoading(false);
    };

    loadTicketData();
  }, [isOpen, ticketId]);

  // Assignment functionality
  const handleAssignUser = async (userId: string | null) => {
    if (!ticket) return;

    setAssignmentLoading(true);
    try {
      console.log('🔄 Assigning ticket:', ticket.id, 'to user:', userId);
      
      const response = await fetch(`/api/tickets/${ticket.id}/assign`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ assignedTo: userId })
      });

      if (!response.ok) {
        throw new Error(`Failed to assign ticket: ${response.statusText}`);
      }

      const updatedTicket = await response.json();
      setTicket(updatedTicket);
      
      toast({
        title: "Responsável atribuído",
        description: userId ? "Ticket atribuído com sucesso" : "Atribuição removida",
      });
      
      setIsAssigning(false);
    } catch (error) {
      console.error('❌ Assignment failed:', error);
      toast({
        title: "Erro na atribuição",
        description: "Não foi possível atribuir o responsável",
        variant: "destructive",
      });
    } finally {
      setAssignmentLoading(false);
    }
  };

  // Helper functions for display
  const getStatusConfig = (status: string) => {
    return statusConfigs.find(s => s.value === status) || {
      name: status,
      color: '#6B7280',
      textColor: '#FFFFFF'
    };
  };

  const getPriorityConfig = (priority: string) => {
    return priorityConfigs.find(p => p.value === priority) || {
      name: priority,
      color: '#6B7280',
      textColor: '#FFFFFF'
    };
  };

  const getDepartmentName = (departmentId: string) => {
    const dept = departments.find(d => d.id === departmentId);
    return dept?.name || departmentId;
  };

  // Parse form data for additional details
  const parsedFormData = React.useMemo(() => {
    if (!ticket?.formData) return null;
    try {
      return JSON.parse(ticket.formData);
    } catch (error) {
      console.error('Error parsing form data:', error);
      return null;
    }
  }, [ticket?.formData]);

  // Loading state
  if (loading) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-center py-12">
            <div className="text-center space-y-4">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500" />
              <div className="space-y-2">
                <p className="text-lg font-medium">Carregando detalhes do ticket...</p>
                <div className="text-sm text-gray-500 space-y-1">
                  <p>📊 Total de requisições: {debugInfo.totalRequests}</p>
                  <p>🎫 Ticket: {debugInfo.ticketLoaded ? '✅' : '⏳'}</p>
                  <p>🏷️ Campos customizados: {debugInfo.customFieldsLoaded ? '✅' : '⏳'}</p>
                  <p>💬 Comentários: {debugInfo.commentsLoaded ? '✅' : '⏳'}</p>
                  <p>👥 Usuários: {debugInfo.usersLoaded ? '✅' : '⏳'}</p>
                  <p>⚙️ Configurações: {debugInfo.configsLoaded ? '✅' : '⏳'}</p>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Error state
  if (!ticket) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <AlertCircle className="w-5 h-5 mr-2 text-red-500" />
              Erro ao carregar ticket
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p>Não foi possível carregar os detalhes do ticket.</p>
            {debugInfo.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                <p className="text-sm font-medium text-red-800 mb-2">Erros encontrados:</p>
                <ul className="text-sm text-red-700 space-y-1">
                  {debugInfo.errors.map((error, index) => (
                    <li key={index}>• {error}</li>
                  ))}
                </ul>
              </div>
            )}
            <Button onClick={onClose} className="w-full">
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const statusConfig = getStatusConfig(ticket.status);
  const priorityConfig = getPriorityConfig(ticket.priority);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center space-x-3">
              <FileText className="w-6 h-6" />
              <span>Ticket {ticket.ticketNumber}</span>
              <Badge className="ml-2 bg-blue-100 text-blue-800">
                ID: {ticket.id.substring(0, 8)}...
              </Badge>
            </DialogTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePreviewServiceOrder}
              disabled={isGeneratingPreview}
              className="flex items-center space-x-1 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
            >
              {isGeneratingPreview ? (
                <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
              <span>{isGeneratingPreview ? 'Gerando...' : 'Ver OS'}</span>
            </Button>
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Status and Priority Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Badge 
                style={{ 
                  backgroundColor: statusConfig.color, 
                  color: '#FFFFFF' // FORÇAR TEXTO BRANCO SEMPRE
                }}
              >
                {statusConfig.name}
              </Badge>
              <Badge 
                style={{ 
                  backgroundColor: priorityConfig.color, 
                  color: '#FFFFFF' // FORÇAR TEXTO BRANCO SEMPRE
                }}
              >
                {priorityConfig.name}
              </Badge>
            </div>
            <div className="text-sm text-gray-500">
              Criado em {format(new Date(ticket.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
            </div>
          </div>

          {/* PRIORITY SECTION: Custom Fields Information */}
          <Card className="border-2 border-blue-200 bg-blue-50/30">
            <CardHeader className="bg-blue-100/50">
              <CardTitle className="text-lg font-bold flex items-center">
                <Settings className="w-5 h-5 mr-2 text-blue-600" />
                Informações Específicas da Categoria
                <div className="ml-auto flex items-center space-x-2">
                  {customFieldsLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <Badge variant="outline" className="bg-white">
                    {customFields.length} {customFields.length === 1 ? 'campo' : 'campos'}
                  </Badge>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
              {customFieldsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-center space-y-2">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-500" />
                    <p className="text-sm text-gray-600">Carregando campos customizados...</p>
                  </div>
                </div>
              ) : customFields.length === 0 ? (
                <div className="text-center py-8">
                  <Database className="w-12 h-12 mx-auto text-gray-400 mb-3" />
                  <p className="text-gray-600 mb-2">Nenhum campo específico encontrado</p>
                  <p className="text-sm text-gray-500">
                    Este ticket não possui campos customizados da categoria
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {customFields.map((fieldValue) => (
                      <div key={fieldValue.id} className="space-y-2">
                        <label className="text-sm font-semibold text-blue-700 flex items-center">
                          <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                          {fieldValue.customField?.name || 'Campo sem nome'}
                        </label>
                        <div className="bg-white border-2 border-blue-200 rounded-lg p-4 shadow-sm">
                          <p className="text-sm text-gray-800 font-medium">
                            {fieldValue.value || 'Valor não informado'}
                          </p>
                        </div>
                        <div className="text-xs text-gray-500">
                          Tipo: {fieldValue.customField?.type || 'N/A'} • 
                          {fieldValue.customField?.required ? ' Obrigatório' : ' Opcional'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Debug Information */}
              <div className="mt-6 p-4 bg-gray-100 rounded-lg border">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="font-medium">Ticket ID:</span>
                    <p className="font-mono">{ticketId}</p>
                  </div>
                  <div>
                    <span className="font-medium">Status Carregamento:</span>
                    <p className={customFieldsLoading ? 'text-orange-600' : 'text-green-600'}>
                      {customFieldsLoading ? 'Carregando...' : 'Concluído'}
                    </p>
                  </div>
                  <div>
                    <span className="font-medium">Total Campos:</span>
                    <p>{customFields.length}</p>
                  </div>
                  <div>
                    <span className="font-medium">Categoria:</span>
                    <p>{ticket.category || 'Não definida'}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Basic Ticket Information */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center">
                  <User className="w-4 h-4 mr-1" />
                  Solicitante
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Avatar className="w-8 h-8">
                      <AvatarFallback className="text-xs bg-gradient-to-br from-[#2c4257] to-[#6b8fb0] text-white">
                        {(ticket.requesterName || ticket.createdByUser?.name)?.slice(0, 2).toUpperCase() || 'U'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm">{ticket.requesterName || ticket.createdByUser?.name || 'Nome não informado'}</p>
                      <p className="text-xs text-gray-500">Solicitante</p>
                    </div>
                  </div>
                  
                  <div className="space-y-2 border-t pt-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">E-mail:</span>
                      <span className="text-gray-700 font-medium">{ticket.requesterEmail || ticket.createdByUser?.email || 'Não informado'}</span>
                    </div>
                    
                    {ticket.requesterPhone && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-500">Telefone:</span>
                        <span className="text-gray-700 font-medium">{ticket.requesterPhone}</span>
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">Departamento:</span>
                      <span className="text-gray-700 font-medium">
                        {ticket.requesterDepartment?.name || 'Não informado'}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center">
                  <Building2 className="w-4 h-4 mr-1" />
                  Atendimento
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div>
                    <p className="text-xs text-gray-500">Responsável:</p>
                    <p className="text-sm font-medium">{ticket.department?.name || 'Não atribuído'}</p>
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-gray-500">Atendente:</p>
                        <p className="text-sm font-medium">{ticket.assignedToUser?.name || 'Não atribuído'}</p>
                      </div>
                      {!isAssigning && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setIsAssigning(true)}
                          className="ml-2"
                          disabled={assignmentLoading}
                        >
                          {assignmentLoading ? (
                            <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                          ) : (
                            <UserPlus className="w-4 h-4 mr-1" />
                          )}
                          {ticket.assignedToUser ? 'Alterar' : 'Atribuir'}
                        </Button>
                      )}
                    </div>
                    
                    {isAssigning && (
                      <div className="mt-3 space-y-2">
                        <Select 
                          onValueChange={(value) => {
                            const userId = value === 'unassign' ? null : value;
                            handleAssignUser(userId);
                          }}
                          disabled={assignmentLoading}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione um responsável" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unassign">Não atribuído</SelectItem>
                            {assignableUsers.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.name} ({user.role})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setIsAssigning(false)}
                            disabled={assignmentLoading}
                          >
                            Cancelar
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center">
                  <Tag className="w-4 h-4 mr-1" />
                  Categoria
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">{ticket.category || 'Não definido'}</p>
              </CardContent>
            </Card>
          </div>

          {/* Subject and Description */}
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold mb-2">Assunto</h3>
              <p className="text-gray-700">{ticket.subject}</p>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-2">Descrição</h3>
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-gray-700 whitespace-pre-wrap">{ticket.description}</p>
              </div>
            </div>
          </div>

          {/* Form Data from Ticket Creation */}
          {parsedFormData && Object.keys(parsedFormData).length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold flex items-center">
                  <FileText className="w-5 h-5 mr-2" />
                  Dados do Formulário de Abertura
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {/* Basic Requester Info */}
                  {(parsedFormData.fullName || parsedFormData.email || parsedFormData.phone) && (
                    <div className="border-b pb-4">
                      <h4 className="text-sm font-semibold text-gray-800 mb-3">Dados do Solicitante</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                        {parsedFormData.fullName && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Nome Completo:</span>
                            <span className="font-medium">{parsedFormData.fullName}</span>
                          </div>
                        )}
                        {parsedFormData.email && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">E-mail:</span>
                            <span className="font-medium">{parsedFormData.email}</span>
                          </div>
                        )}
                        {parsedFormData.phone && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Telefone:</span>
                            <span className="font-medium">{parsedFormData.phone}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  
                  {/* Custom Fields from Form */}
                  {parsedFormData.customFields && Object.keys(parsedFormData.customFields).length > 0 && (
                    <div className="border-b pb-4">
                      <h4 className="text-sm font-semibold text-gray-800 mb-3">Perguntas Específicas da Categoria (Formulário)</h4>
                      <div className="space-y-3">
                        {Object.entries(parsedFormData.customFields).map(([fieldId, value]) => {
                          const fieldNameMap = {
                            'a9a261ac-57aa-4f03-941e-e2e31219be88': 'Justificativa de Negócio',
                            'e3db291f-5146-404e-9c97-deed94b6062a': 'Módulo do Sistema',
                            '576d5f9a-4e5d-491b-9d9d-f69a5e048775': 'Passos para Reproduzir',
                            '2723bfa7-97ec-4ede-9cd4-66e96333d8e8': 'Versão do Sistema',
                            'b9029d66-e6f8-445a-b162-b9b2e8eb6229': 'Navegador',
                            'e69761b7-4633-469f-ab77-81a31e6e8748': 'Tipo de Equipamento',
                            '7ce8caaa-0e67-4e2f-ac76-d60f80fcaea4': 'Número do Patrimônio',
                            'ae979ad3-afdb-47ab-8996-320e6aea2994': 'CPF do Funcionário',
                            'e808f2c5-809c-4477-82ab-c0f778b2f762': 'Período de Referência'
                          };
                          
                          const displayName = fieldNameMap[fieldId as keyof typeof fieldNameMap] || `Campo ${fieldId.substring(0, 8)}...`;
                          
                          return (
                            <div key={fieldId} className="flex flex-col space-y-2">
                              <span className="text-sm font-semibold text-blue-700">{displayName}:</span>
                              <div className="text-sm text-gray-900 bg-blue-50 p-3 rounded-lg border-l-4 border-blue-400">
                                {typeof value === 'string' && (value as string).includes('\n') ? (
                                  <pre className="whitespace-pre-wrap text-sm">{value}</pre>
                                ) : (
                                  <span className="text-sm font-medium">{(value as string) || 'Não informado'}</span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Comments Section */}
          {comments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <MessageCircle className="w-5 h-5 mr-2" />
                  Comentários ({comments.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div 
                  className="space-y-4" 
                  id="comments-scroll-area"
                  style={{ 
                    height: '280px',
                    overflowY: 'scroll',
                    overflowX: 'hidden',
                    paddingRight: '8px',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    padding: '12px'
                  }}
                >
                  {comments.map((comment) => (
                    <div key={comment.id} className="border-l-2 border-gray-200 pl-4">
                      <div className="flex items-start space-x-3">
                        <Avatar className="w-6 h-6">
                          <AvatarFallback className="text-xs bg-gradient-to-br from-[#2c4257] to-[#6b8fb0] text-white">
                            {comment.user?.name?.slice(0, 2).toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-1">
                            <span className="text-sm font-medium">{comment.user?.name || 'Usuário'}</span>
                            <span className="text-xs text-gray-500">
                              {format(new Date(comment.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                            </span>
                          </div>
                          <p className="text-sm text-gray-700">{comment.content}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Timeline and SLA */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Clock className="w-5 h-5 mr-2" />
                Histórico e SLA
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-start space-x-3">
                  <div className="w-2 h-2 bg-green-500 rounded-full mt-2"></div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">Ticket criado</p>
                    <p className="text-xs text-gray-500">
                      {format(new Date(ticket.createdAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                    </p>
                  </div>
                </div>
                
                {ticket.updatedAt && ticket.updatedAt !== ticket.createdAt && (
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">Ticket atualizado</p>
                      <p className="text-xs text-gray-500">
                        {format(new Date(ticket.updatedAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                )}
                
                {ticket.status === 'resolved' && ticket.resolvedAt && (
                  <div className="flex items-start space-x-3">
                    <div className="w-2 h-2 bg-green-600 rounded-full mt-2"></div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">Ticket resolvido</p>
                      <p className="text-xs text-gray-500">
                        {format(new Date(ticket.resolvedAt), 'dd/MM/yyyy HH:mm', { locale: ptBR })}
                      </p>
                    </div>
                  </div>
                )}
                
                {/* Enhanced SLA Information Section */}
                <div className={`mt-4 p-4 rounded-lg border-2 ${
                  ticket.slaStatus === 'violated' 
                    ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800' 
                    : ticket.slaStatus === 'at_risk' 
                    ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800'
                    : 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-2">
                      <Clock className={`w-5 h-5 ${
                        ticket.slaStatus === 'violated' ? 'text-red-600' :
                        ticket.slaStatus === 'at_risk' ? 'text-orange-600' :
                        'text-green-600'
                      }`} />
                      <span className="font-semibold text-sm">Monitoramento SLA</span>
                    </div>
                    <Badge 
                      className={`${
                        ticket.slaStatus === 'violated' 
                          ? 'bg-red-100 text-red-800 border-red-300 dark:bg-red-900/30 dark:text-red-300' 
                          : ticket.slaStatus === 'at_risk' 
                          ? 'bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900/30 dark:text-orange-300'
                          : 'bg-green-100 text-green-800 border-green-300 dark:bg-green-900/30 dark:text-green-300'
                      }`}
                    >
                      {ticket.slaStatus === 'violated' ? 'SLA VIOLADO' :
                       ticket.slaStatus === 'at_risk' ? 'EM RISCO' : 'DENTRO DO PRAZO'}
                    </Badge>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-3">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">Progresso do Prazo</span>
                      <span className="text-sm font-bold">
                        {ticket.slaProgressPercent !== undefined ? 
                          `${Math.round(ticket.slaProgressPercent)}%` : 'N/A'}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3">
                      <div 
                        className={`h-3 rounded-full transition-all duration-300 ${
                          ticket.slaStatus === 'violated' ? 'bg-red-500' :
                          ticket.slaStatus === 'at_risk' ? 'bg-orange-500' :
                          'bg-green-500'
                        }`}
                        style={{ 
                          width: `${Math.min(ticket.slaProgressPercent || 0, 100)}%` 
                        }}
                      />
                    </div>
                  </div>

                  {/* Detailed SLA Metrics */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Meta SLA:</span>
                        <span className="font-semibold">{ticket.slaHoursTotal || 24}h</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Tempo Decorrido:</span>
                        <span className="font-semibold">
                          {(() => {
                            if (!ticket.createdAt) return 'N/A';
                            const created = new Date(ticket.createdAt);
                            const now = new Date();
                            const diffMs = now.getTime() - created.getTime();
                            const diffHours = diffMs / (1000 * 60 * 60);
                            const hours = Math.floor(diffHours);
                            const minutes = Math.floor((diffHours - hours) * 60);
                            return `${hours}h ${minutes}m`;
                          })()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Tempo Restante:</span>
                        <span className={`font-semibold ${
                          ticket.slaStatus === 'violated' ? 'text-red-600' :
                          ticket.slaStatus === 'at_risk' ? 'text-orange-600' :
                          'text-green-600'
                        }`}>
                          {(() => {
                            if (!ticket.createdAt || !ticket.slaHoursTotal) return 'N/A';
                            const created = new Date(ticket.createdAt);
                            const now = new Date();
                            const diffMs = now.getTime() - created.getTime();
                            const diffHours = diffMs / (1000 * 60 * 60);
                            const remainingHours = ticket.slaHoursTotal - diffHours;
                            
                            if (remainingHours <= 0) {
                              const overdue = Math.abs(remainingHours);
                              const hours = Math.floor(overdue);
                              const minutes = Math.floor((overdue - hours) * 60);
                              return `${hours}h ${minutes}m vencido`;
                            }
                            
                            const hours = Math.floor(remainingHours);
                            const minutes = Math.floor((remainingHours - hours) * 60);
                            return `${hours}h ${minutes}m`;
                          })()}
                        </span>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Prioridade:</span>
                        <Badge className={`text-xs ${
                          ticket.priority === 'critical' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' :
                          ticket.priority === 'high' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' :
                          ticket.priority === 'medium' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' :
                          'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300'
                        }`}>
                          {ticket.priority === 'critical' ? 'Crítica' :
                           ticket.priority === 'high' ? 'Alta' :
                           ticket.priority === 'medium' ? 'Média' : 'Baixa'}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Status Atual:</span>
                        <Badge className={`text-xs ${
                          ticket.status === 'resolved' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300' :
                          ticket.status === 'in_progress' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300' :
                          ticket.status === 'on_hold' ? 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300' :
                          'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                        }`}>
                          {ticket.status === 'open' ? 'Aberto' :
                           ticket.status === 'in_progress' ? 'Em Andamento' :
                           ticket.status === 'on_hold' ? 'Pausado' :
                           ticket.status === 'resolved' ? 'Resolvido' : ticket.status}
                        </Badge>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600 dark:text-slate-400">Regra SLA:</span>
                        <span className="text-xs font-medium">
                          {ticket.slaSource || 'Padrão do Sistema'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* SLA Violation Warning */}
                  {ticket.slaStatus === 'violated' && (
                    <div className="mt-3 p-3 bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-md">
                      <div className="flex items-center space-x-2">
                        <AlertCircle className="w-4 h-4 text-red-600" />
                        <span className="text-sm font-semibold text-red-800 dark:text-red-300">
                          ⚠️ ATENÇÃO: SLA violado - Ação imediata necessária
                        </span>
                      </div>
                      <p className="text-xs text-red-700 dark:text-red-400 mt-1">
                        Este ticket ultrapassou o prazo definido. Entre em contato com o responsável imediatamente.
                      </p>
                    </div>
                  )}

                  {/* At Risk Warning */}
                  {ticket.slaStatus === 'at_risk' && (
                    <div className="mt-3 p-3 bg-orange-100 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-800 rounded-md">
                      <div className="flex items-center space-x-2">
                        <Clock className="w-4 h-4 text-orange-600" />
                        <span className="text-sm font-semibold text-orange-800 dark:text-orange-300">
                          🔔 SLA em risco - Monitoramento próximo
                        </span>
                      </div>
                      <p className="text-xs text-orange-700 dark:text-orange-400 mt-1">
                        Este ticket está próximo do vencimento. Monitore o progresso de perto.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>


          {/* Escalation Interface */}
          {showEscalationUI && (
            <Card className="border-orange-200 bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-900/20 dark:to-orange-800/20">
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <AlertCircle className="w-5 h-5 mr-2 text-orange-600" />
                  Escalação de Ticket
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-3 bg-orange-100 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-800 rounded-md">
                    <p className="text-sm text-orange-800 dark:text-orange-300">
                      <strong>⚠️ Atenção:</strong> A escalação irá alterar a prioridade para CRÍTICA e atribuir o ticket ao supervisor selecionado.
                    </p>
                  </div>

                  {escalationSupervisors.length > 0 ? (
                    <div>
                      <label className="block text-sm font-medium mb-2">
                        Selecione o supervisor para escalação:
                      </label>
                      <Select value={selectedSupervisor} onValueChange={setSelectedSupervisor}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Escolha um supervisor..." />
                        </SelectTrigger>
                        <SelectContent>
                          {escalationSupervisors.map((supervisor) => (
                            <SelectItem key={supervisor.id} value={supervisor.id}>
                              <div className="flex items-center space-x-2">
                                <Avatar className="w-6 h-6">
                                  <AvatarFallback className="text-xs bg-gradient-to-br from-[#2c4257] to-[#6b8fb0] text-white hover:from-[#2c4257] hover:to-[#6b8fb0] hover:text-white">
                                    {supervisor.name?.split(' ').map((n: string) => n[0]).join('').toUpperCase() || 'S'}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <span className="font-medium">{supervisor.name}</span>
                                  <span className="text-xs text-slate-600 ml-2">
                                    ({supervisor.role === 'administrador' ? 'Admin' : 'Supervisor'})
                                  </span>
                                  {supervisor.department && (
                                    <span className="text-xs text-slate-500 ml-1">
                                      - {supervisor.department.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-md">
                      <p className="text-sm text-red-800 dark:text-red-300">
                        Nenhum supervisor disponível para escalação no momento.
                      </p>
                    </div>
                  )}

                  <div className="flex justify-end space-x-2 pt-3 border-t">
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setShowEscalationUI(false);
                        setSelectedSupervisor('');
                      }}
                      disabled={isEscalating}
                    >
                      Cancelar
                    </Button>
                    <Button 
                      className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white"
                      onClick={handleEscalation}
                      disabled={!selectedSupervisor || isEscalating || escalationSupervisors.length === 0}
                    >
                      {isEscalating ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Escalando...
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-4 h-4 mr-2" />
                          Confirmar Escalação
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="flex justify-between pt-4 border-t">
            <Button variant="outline" onClick={onClose}>
              Fechar
            </Button>
            <div className="flex space-x-2">
              {!showEscalationUI && (
                <Button 
                  className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white"
                  onClick={handleOpenEscalation}
                  disabled={loading || ticket?.status === 'resolved'}
                >
                  <AlertCircle className="w-4 h-4 mr-2" />
                  Escalar Ticket
                </Button>
              )}
              <Button 
                onClick={() => {
                  window.location.href = '/tickets';
                  onClose();
                }}
              >
                Abrir no Kanban
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
