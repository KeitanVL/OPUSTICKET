import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  CheckCircle2, 
  X, 
  Eye, 
  Clock, 
  User, 
  Calendar, 
  AlertTriangle,
  Filter,
  Search,
  MoreHorizontal,
  ChevronRight,
  FileText,
  Building2,
  Tag,
  RefreshCw,
  Paperclip,
  Download
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";

interface Approval {
  id: string;
  ticketId: string;
  ticketNumber: string;
  requesterName: string;
  subject: string;
  description: string;
  type: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  requestedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  justification?: string;
  amount?: string;
  department?: string;
}

interface TicketDetails {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  priority: string;
  status: string;
  categoryName?: string;
  subcategoryName?: string;
  requesterDepartment?: { name: string };
  responsibleDepartment?: { name: string };
  requesterName: string;
  requesterEmail?: string;
  requesterPhone?: string;
  createdAt: string;
  updatedAt: string;
}

export default function ApprovalsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedTab, setSelectedTab] = useState<'pending' | 'processed'>('pending');
  const [selectedApproval, setSelectedApproval] = useState<Approval | null>(null);
  const [ticketDetails, setTicketDetails] = useState<TicketDetails | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loadingTicketDetails, setLoadingTicketDetails] = useState(false);
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');

  // Buscar aprovações pendentes
  const { data: pendingApprovals = [], isLoading: isLoadingPending } = useQuery({
    queryKey: ['/api/approvals'],
    queryFn: async () => {
      const response = await fetch('/api/approvals');
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    },
    refetchInterval: 30000,
  });

  // Buscar aprovações processadas
  const { data: processedApprovals = [], isLoading: isLoadingProcessed } = useQuery({
    queryKey: ['/api/approvals/processed'],
    queryFn: async () => {
      const response = await fetch('/api/approvals/processed');
      if (!response.ok) return [];
      const data = await response.json();
      return Array.isArray(data) ? data : [];
    },
    refetchInterval: 30000,
  });

  // Mutation para aprovar/rejeitar
  const updateApprovalMutation = useMutation({
    mutationFn: async ({ id, status, justification }: { id: string; status: 'approved' | 'rejected'; justification?: string }) => {
      console.log('🔄 Processing approval:', { id, status, justification });
      
      const response = await fetch(`/api/approvals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, justification })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Erro ao processar aprovação');
      }
      
      const result = await response.json();
      console.log('✅ Approval processed:', result);
      return result;
    },
    onSuccess: (data) => {
      // Invalidar ambas as queries para atualizar as listas
      queryClient.invalidateQueries({ queryKey: ['/api/approvals'] });
      queryClient.invalidateQueries({ queryKey: ['/api/approvals/processed'] });
      queryClient.invalidateQueries({ queryKey: ['/api/tickets'] });
      
      const statusText = data.status === 'approved' ? 'aprovada' : 'rejeitada';
      
      setIsModalOpen(false);
      setSelectedApproval(null);
      
      toast({
        title: `Solicitação ${statusText}`,
        description: `A aprovação foi ${statusText} com sucesso. O ticket foi atualizado.`,
      });
    },
    onError: (error: any) => {
      console.error('❌ Error processing approval:', error);
      toast({
        title: "Erro ao processar aprovação",
        description: error.message || "Erro interno do servidor.",
        variant: "destructive",
      });
    },
  });

  // Função para filtrar aprovações
  const filterApprovals = (approvals: Approval[]) => {
    return approvals.filter((approval: Approval) => {
      const matchesSearch = approval.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           approval.requesterName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           approval.ticketNumber.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesType = filterType === 'all' || approval.type === filterType;
      const matchesPriority = filterPriority === 'all' || approval.priority === filterPriority;
      
      return matchesSearch && matchesType && matchesPriority;
    });
  };

  // Aplicar filtros nas listas separadas
  const filteredPendingApprovals = filterApprovals(pendingApprovals);
  const filteredProcessedApprovals = filterApprovals(processedApprovals);

  const getPriorityConfig = (priority: string) => {
    const configs = {
      low: { 
        color: '#6b8fb0', 
        bg: '#f0f4f7', 
        label: 'Baixa',
        icon: '●'
      },
      medium: { 
        color: '#4a6b85', 
        bg: '#e8f0f5', 
        label: 'Média',
        icon: '●'
      },
      high: { 
        color: '#dc6020', 
        bg: '#fef3f0', 
        label: 'Alta',
        icon: '●'
      },
      critical: { 
        color: '#dc2626', 
        bg: '#fef2f2', 
        label: 'Crítica',
        icon: '⚠'
      }
    } as const;

    return configs[priority as keyof typeof configs] || configs.medium;
  };

  const getStatusConfig = (status: string) => {
    const configs = {
      pending: { 
        color: '#dc6020', 
        bg: '#fef3f0', 
        label: 'Pendente'
      },
      approved: { 
        color: '#16a34a', 
        bg: '#f0fdf4', 
        label: 'Aprovado'
      },
      rejected: { 
        color: '#dc2626', 
        bg: '#fef2f2', 
        label: 'Rejeitado'
      }
    } as const;

    return configs[status as keyof typeof configs] || configs.pending;
  };

  const getTypeIcon = (type: string) => {
    if (type.toLowerCase().includes('compra') || type.toLowerCase().includes('equipamento')) {
      return <Building2 className="w-4 h-4" />;
    }
    if (type.toLowerCase().includes('acesso') || type.toLowerCase().includes('sistema')) {
      return <User className="w-4 h-4" />;
    }
    return <FileText className="w-4 h-4" />;
  };

  const handleApprove = (approval: Approval) => {
    updateApprovalMutation.mutate({ 
      id: approval.id, 
      status: 'approved' 
    });
  };

  const handleReject = (approval: Approval) => {
    updateApprovalMutation.mutate({ 
      id: approval.id, 
      status: 'rejected',
      justification: 'Rejeitado pelo aprovador'
    });
  };

  const handleViewApproval = async (approval: Approval) => {
    setSelectedApproval(approval);
    setIsModalOpen(true);
    
    // Buscar detalhes completos do ticket
    setLoadingTicketDetails(true);
    try {
      const ticketResponse = await fetch(`/api/tickets/${approval.ticketId}`);
      if (ticketResponse.ok) {
        const ticketData = await ticketResponse.json();
        setTicketDetails(ticketData);
        
        // Buscar campos customizados
        const customFieldsResponse = await fetch(`/api/tickets/${approval.ticketId}/custom-fields`);
        if (customFieldsResponse.ok) {
          const customFieldsData = await customFieldsResponse.json();
          setCustomFields(customFieldsData);
        }
        
        // Buscar anexos
        setLoadingAttachments(true);
        const attachmentsResponse = await fetch(`/api/tickets/${approval.ticketId}/attachments`);
        if (attachmentsResponse.ok) {
          const attachmentsData = await attachmentsResponse.json();
          setAttachments(attachmentsData);
        }
        setLoadingAttachments(false);
      }
    } catch (error) {
      console.error('Erro ao buscar detalhes do ticket:', error);
    } finally {
      setLoadingTicketDetails(false);
    }
  };

  const getStats = () => {
    const pending = pendingApprovals.length;
    const approved = processedApprovals.filter(a => a.status === 'approved').length;
    const rejected = processedApprovals.filter(a => a.status === 'rejected').length;
    const total = pending + approved + rejected;
    
    return { pending, approved, rejected, total };
  };

  const { pending, approved, rejected, total } = getStats();

  if (isLoadingPending || isLoadingProcessed) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Carregando aprovações...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header Section */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Central de Aprovações</h1>
              <p className="text-gray-600 mt-2">Gerencie solicitações que requerem aprovação</p>
            </div>
            
            {/* Quick Stats */}
            <div className="flex items-center gap-8">
              <div className="text-center">
                <div 
                  className="text-3xl font-bold"
                  style={{ color: '#dc6020' }}
                >
                  {pending}
                </div>
                <div className="text-sm text-gray-600">Pendentes</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600">{approved}</div>
                <div className="text-sm text-gray-600">Aprovadas</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-red-600">{rejected}</div>
                <div className="text-sm text-gray-600">Rejeitadas</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Filters and Search */}
        <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Buscar por ticket, solicitante ou assunto..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os tipos</SelectItem>
                  <SelectItem value="Compra de Equipamento">Compra de Equipamento</SelectItem>
                  <SelectItem value="Acesso ao Sistema">Acesso ao Sistema</SelectItem>
                </SelectContent>
              </Select>

              <Select value={filterPriority} onValueChange={setFilterPriority}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="Prioridade" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as prioridades</SelectItem>
                  <SelectItem value="low">Baixa</SelectItem>
                  <SelectItem value="medium">Média</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                  <SelectItem value="critical">Crítica</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Refresh Button */}
            <Button
              onClick={() => {
                queryClient.invalidateQueries({ queryKey: ['/api/approvals'] });
                queryClient.invalidateQueries({ queryKey: ['/api/approvals/processed'] });
              }}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Atualizar
            </Button>

            {/* Tab Selector */}
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setSelectedTab('pending')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  selectedTab === 'pending'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Pendentes ({pending})
              </button>
              <button
                onClick={() => setSelectedTab('processed')}
                className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  selectedTab === 'processed'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Processadas ({approved + rejected})
              </button>
            </div>
          </div>
        </div>

        {/* Approvals List */}
        <div className="space-y-4">
          {selectedTab === 'pending' ? (
            filteredPendingApprovals.length === 0 ? (
              <Card className="p-12 text-center">
                <CheckCircle2 className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Nenhuma aprovação pendente
                </h3>
                <p className="text-gray-600">
                  {searchQuery || filterType !== 'all' || filterPriority !== 'all' 
                    ? 'Nenhuma aprovação encontrada com os filtros aplicados.'
                    : 'Todas as solicitações foram processadas.'}
                </p>
              </Card>
            ) : (
              filteredPendingApprovals.map((approval: Approval) => {
                const priorityConfig = getPriorityConfig(approval.priority);
                const statusConfig = getStatusConfig(approval.status);
                
                return (
                  <Card key={approval.id} className="hover:shadow-md transition-shadow">
                    <div className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-4 flex-1">
                          <div 
                            className="w-12 h-12 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: priorityConfig.bg }}
                          >
                            <div style={{ color: priorityConfig.color }}>
                              {getTypeIcon(approval.type)}
                            </div>
                          </div>
                          
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-semibold text-lg text-gray-900">
                                {approval.ticketNumber}
                              </h3>
                              <Badge 
                                className="text-xs px-2 py-1"
                                style={{ 
                                  backgroundColor: priorityConfig.bg,
                                  color: priorityConfig.color,
                                  border: `1px solid ${priorityConfig.color}20`
                                }}
                              >
                                {priorityConfig.icon} {priorityConfig.label}
                              </Badge>
                              <Badge 
                                className="text-xs px-2 py-1"
                                style={{ 
                                  backgroundColor: statusConfig.bg,
                                  color: statusConfig.color,
                                  border: `1px solid ${statusConfig.color}20`
                                }}
                              >
                                {statusConfig.label}
                              </Badge>
                            </div>
                            
                            <h4 className="font-medium text-gray-900 mb-2">
                              {approval.subject}
                            </h4>
                            
                            <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                              {approval.description}
                            </p>
                            
                            <div className="flex items-center gap-6 text-sm text-gray-500">
                              <div className="flex items-center gap-1">
                                <User className="w-4 h-4" />
                                {approval.requesterName}
                              </div>
                              <div className="flex items-center gap-1">
                                <Tag className="w-4 h-4" />
                                {approval.type}
                              </div>
                              <div className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                {new Date(approval.requestedAt).toLocaleDateString('pt-BR')}
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 ml-6">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewApproval(approval)}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            Visualizar
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleApprove(approval)}
                            disabled={updateApprovalMutation.isPending}
                            className="bg-green-600 hover:bg-green-700 text-white"
                          >
                            <CheckCircle2 className="w-4 h-4 mr-1" />
                            Aprovar
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleReject(approval)}
                            disabled={updateApprovalMutation.isPending}
                          >
                            <X className="w-4 h-4 mr-1" />
                            Rejeitar
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })
            )
          ) : (
            filteredProcessedApprovals.length === 0 ? (
              <Card className="p-12 text-center">
                <Clock className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Nenhuma aprovação processada
                </h3>
                <p className="text-gray-600">
                  Aprovações processadas aparecerão aqui.
                </p>
              </Card>
            ) : (
              filteredProcessedApprovals.map((approval: Approval) => {
                const priorityConfig = getPriorityConfig(approval.priority);
                const statusConfig = getStatusConfig(approval.status);
                
                return (
                  <Card key={approval.id} className="hover:shadow-md transition-shadow opacity-90">
                    <div className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-4 flex-1">
                          <div 
                            className="w-12 h-12 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: statusConfig.bg }}
                          >
                            <div style={{ color: statusConfig.color }}>
                              {approval.status === 'approved' ? 
                                <CheckCircle2 className="w-5 h-5" /> : 
                                <X className="w-5 h-5" />
                              }
                            </div>
                          </div>
                          
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-semibold text-lg text-gray-900">
                                {approval.ticketNumber}
                              </h3>
                              <Badge 
                                className="text-xs px-2 py-1"
                                style={{ 
                                  backgroundColor: statusConfig.bg,
                                  color: statusConfig.color,
                                  border: `1px solid ${statusConfig.color}20`
                                }}
                              >
                                {statusConfig.label}
                              </Badge>
                            </div>
                            
                            <h4 className="font-medium text-gray-900 mb-2">
                              {approval.subject}
                            </h4>
                            
                            <div className="flex items-center gap-6 text-sm text-gray-500">
                              <div className="flex items-center gap-1">
                                <User className="w-4 h-4" />
                                {approval.requesterName}
                              </div>
                              <div className="flex items-center gap-1">
                                <Tag className="w-4 h-4" />
                                {approval.type}
                              </div>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2 ml-6">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewApproval(approval)}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            Visualizar
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })
            )
          )}
        </div>
      </div>

      {/* Modal de Detalhes Completo do Ticket */}
      {selectedApproval && (
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3">
                <div 
                  className="w-10 h-10 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: '#2c4257' }}
                >
                  <FileText className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-xl font-bold">{selectedApproval.ticketNumber}</div>
                  <div className="text-sm font-normal text-gray-600">{selectedApproval.subject}</div>
                </div>
              </DialogTitle>
            </DialogHeader>

            <div className="flex-1 overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
                {/* Coluna Esquerda - Informações do Ticket */}
                <div className="space-y-6 overflow-y-auto max-h-[calc(95vh-120px)]">
                  {loadingTicketDetails ? (
                    <div className="text-center py-8">
                      <p className="text-gray-500">Carregando detalhes do ticket...</p>
                    </div>
                  ) : (
                    <>
                      {/* Informações Principais */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-lg font-semibold flex items-center">
                            <FileText className="w-5 h-5 mr-2" />
                            Informações Principais
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div>
                            <label className="text-sm font-medium text-gray-600">Título</label>
                            <p className="text-sm text-gray-900 mt-1">{ticketDetails?.subject || selectedApproval.subject}</p>
                          </div>
                          
                          <div>
                            <label className="text-sm font-medium text-gray-600">Descrição</label>
                            <p className="text-sm text-gray-900 mt-1">{ticketDetails?.description || selectedApproval.description}</p>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="text-sm font-medium text-gray-600">Prioridade</label>
                              <div className="mt-1">
                                <Badge 
                                  className="text-xs px-2 py-1"
                                  style={{ 
                                    backgroundColor: getPriorityConfig(selectedApproval.priority).bg,
                                    color: getPriorityConfig(selectedApproval.priority).color,
                                    border: `1px solid ${getPriorityConfig(selectedApproval.priority).color}20`
                                  }}
                                >
                                  {getPriorityConfig(selectedApproval.priority).label}
                                </Badge>
                              </div>
                            </div>

                            <div>
                              <label className="text-sm font-medium text-gray-600">Status</label>
                              <div className="mt-1">
                                <Badge 
                                  className="text-xs px-2 py-1"
                                  style={{ 
                                    backgroundColor: getStatusConfig(selectedApproval.status).bg,
                                    color: getStatusConfig(selectedApproval.status).color,
                                    border: `1px solid ${getStatusConfig(selectedApproval.status).color}20`
                                  }}
                                >
                                  {getStatusConfig(selectedApproval.status).label}
                                </Badge>
                              </div>
                            </div>
                          </div>

                          {ticketDetails && (
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="text-sm font-medium text-gray-600">Categoria</label>
                                <p className="text-sm text-gray-900">{ticketDetails.categoryName || 'Não informada'}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium text-gray-600">Subcategoria</label>
                                <p className="text-sm text-gray-900">{ticketDetails.subcategoryName || 'Não informada'}</p>
                              </div>
                            </div>
                          )}

                          {ticketDetails && (
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <label className="text-sm font-medium text-gray-600">Departamento Solicitante</label>
                                <p className="text-sm text-gray-900">{ticketDetails.requesterDepartment?.name || 'Não informado'}</p>
                              </div>
                              <div>
                                <label className="text-sm font-medium text-gray-600">Departamento Responsável</label>
                                <p className="text-sm text-gray-900">{ticketDetails.responsibleDepartment?.name || 'TI'}</p>
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="text-sm font-medium text-gray-600">Solicitante</label>
                              <p className="text-sm text-gray-900">{selectedApproval.requesterName}</p>
                            </div>
                            <div>
                              <label className="text-sm font-medium text-gray-600">Tipo de Aprovação</label>
                              <p className="text-sm text-gray-900">{selectedApproval.type}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Campos Customizados */}
                      <Card className="border-2 border-blue-200 bg-blue-50/30">
                        <CardHeader className="bg-blue-100/50">
                          <CardTitle className="text-lg font-semibold flex items-center text-blue-800">
                            <Tag className="w-5 h-5 mr-2" />
                            Informações Específicas da Subcategoria
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4 mt-4">
                          {customFields.length > 0 ? (
                            <div className="space-y-4">
                              {customFields.map((field, index) => (
                                <div key={index} className="bg-white p-4 rounded-lg border border-blue-200">
                                  <label className="text-sm font-semibold text-blue-700 block mb-2">
                                    {field.customField?.name || `Campo ${index + 1}`}:
                                  </label>
                                  <div className="bg-blue-50 p-3 rounded border">
                                    <p className="text-sm text-blue-900 font-medium">
                                      {field.value || 'Não informado'}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-4">
                              <p className="text-sm text-gray-600">Nenhum campo específico foi preenchido neste ticket.</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {/* Anexos */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-lg font-semibold flex items-center">
                            <Paperclip className="w-5 h-5 mr-2" />
                            Anexos
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          {loadingAttachments ? (
                            <div className="text-center py-4">
                              <p className="text-sm text-gray-600">Carregando anexos...</p>
                            </div>
                          ) : attachments.length > 0 ? (
                            <div className="space-y-3">
                              {attachments.map((attachment, index) => (
                                <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border">
                                  <div className="flex items-center space-x-3">
                                    <FileText className="w-5 h-5 text-gray-500" />
                                    <div>
                                      <p className="text-sm font-medium text-gray-900">{attachment.fileName}</p>
                                      <p className="text-xs text-gray-500">
                                        {attachment.fileSize ? (attachment.fileSize / 1024 / 1024).toFixed(2) + ' MB' : 'Tamanho desconhecido'} • {attachment.fileType || 'Tipo desconhecido'}
                                      </p>
                                    </div>
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      // Download attachment logic
                                      window.open(`/api/tickets/${selectedApproval.ticketId}/attachments/${attachment.id}/download`, '_blank');
                                    }}
                                  >
                                    <Download className="w-4 h-4" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-4">
                              <p className="text-sm text-gray-600">Nenhum anexo foi adicionado a este ticket.</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </>
                  )}
                </div>

                {/* Coluna Direita - Aprovação e Justificativa */}
                <div className="space-y-6 overflow-y-auto max-h-[calc(95vh-120px)]">
                  {/* Seção de Aprovação */}
                  <Card className="border-2 border-orange-200 bg-orange-50/30">
                    <CardHeader className="bg-orange-100/50">
                      <CardTitle className="text-lg font-semibold flex items-center text-orange-800">
                        <AlertTriangle className="w-5 h-5 mr-2" />
                        Central de Aprovações
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4 mt-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Status da Aprovação</label>
                        <div className="mt-1">
                          <Badge 
                            className="text-xs px-2 py-1"
                            style={{ 
                              backgroundColor: getStatusConfig(selectedApproval.status).bg,
                              color: getStatusConfig(selectedApproval.status).color,
                              border: `1px solid ${getStatusConfig(selectedApproval.status).color}20`
                            }}
                          >
                            {getStatusConfig(selectedApproval.status).label}
                          </Badge>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium text-gray-700">Data da Solicitação</label>
                        <p className="text-sm text-gray-900 mt-1">
                          {new Date(selectedApproval.requestedAt).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>

                      {selectedApproval.amount && (
                        <div>
                          <label className="text-sm font-medium text-gray-700">Valor</label>
                          <p className="text-sm text-gray-900 mt-1">{selectedApproval.amount}</p>
                        </div>
                      )}

                      {selectedApproval.justification && (
                        <div>
                          <label className="text-sm font-medium text-gray-700">Justificativa</label>
                          <div className="mt-2 p-4 bg-gray-50 rounded-lg">
                            <p className="text-gray-900">{selectedApproval.justification}</p>
                          </div>
                        </div>
                      )}

                      {selectedApproval.status === 'pending' && (
                        <div className="space-y-3 pt-4 border-t">
                          <p className="text-sm font-medium text-gray-700">Ações de Aprovação</p>
                          <div className="flex flex-col gap-3">
                            <Button
                              onClick={() => {
                                handleApprove(selectedApproval);
                                setIsModalOpen(false);
                              }}
                              disabled={updateApprovalMutation.isPending}
                              className="bg-green-600 hover:bg-green-700 w-full"
                              data-testid="button-approve"
                            >
                              <CheckCircle2 className="w-4 h-4 mr-2" />
                              Aprovar Solicitação
                            </Button>
                            <Button
                              variant="destructive"
                              onClick={() => {
                                handleReject(selectedApproval);
                                setIsModalOpen(false);
                              }}
                              disabled={updateApprovalMutation.isPending}
                              className="w-full"
                              data-testid="button-reject"
                            >
                              <X className="w-4 h-4 mr-2" />
                              Rejeitar Solicitação
                            </Button>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Histórico de Atualizações */}
                  {ticketDetails && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg font-semibold flex items-center">
                          <Clock className="w-5 h-5 mr-2" />
                          Informações de Rastreamento
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <label className="text-sm font-medium text-gray-600">Criado em</label>
                          <p className="text-sm text-gray-900 mt-1">
                            {new Date(ticketDetails.createdAt).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                        <div>
                          <label className="text-sm font-medium text-gray-600">Última atualização</label>
                          <p className="text-sm text-gray-900 mt-1">
                            {new Date(ticketDetails.updatedAt).toLocaleDateString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}