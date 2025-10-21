import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { 
  Clock, User, FileText, Calendar, AlertCircle,
  CheckCircle, Building2, Tag, MessageCircle, UserPlus,
  Edit, Trash2, Settings, X, Paperclip, Download
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { TicketComments } from './TicketComments';

interface TicketModalProps {
  ticket: any;
  children: React.ReactNode;
  onUpdate?: (ticket: any) => void;
  onEdit?: (ticket: any) => void;
  onDelete?: (ticketId: string) => void;
  userRole?: string;
}

export default function TicketModal({ ticket, children, onUpdate, onEdit, onDelete, userRole = 'admin' }: TicketModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customFields, setCustomFields] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    subject: '',
    description: '',
    priority: '',
    status: '',
    assignedTo: 'unassigned'
  });
  const [users, setUsers] = useState<any[]>([]);
  const [isAssigning, setIsAssigning] = useState(false);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);
  const { toast } = useToast();

  // Load ticket attachments
  const loadAttachments = async () => {
    if (!ticket?.id) return;
    
    setLoadingAttachments(true);
    try {
      const response = await fetch(`/api/tickets/${ticket.id}/attachments`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const attachmentsData = await response.json();
        setAttachments(attachmentsData);
      } else {
        console.error('Failed to load attachments');
      }
    } catch (error) {
      console.error('Error loading attachments:', error);
    } finally {
      setLoadingAttachments(false);
    }
  };

  // Handle attachment download
  const handleDownloadAttachment = async (attachment: any) => {
    try {
      const response = await fetch(`/api/tickets/${ticket.id}/attachments/${attachment.id}/download`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = attachment.fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
        
        toast({
          title: "Download iniciado",
          description: `${attachment.fileName} está sendo baixado.`
        });
      } else {
        throw new Error('Failed to download attachment');
      }
    } catch (error) {
      console.error('Error downloading attachment:', error);
      toast({
        title: "Erro no download",
        description: "Não foi possível baixar o anexo. Tente novamente.",
        variant: "destructive"
      });
    }
  };

  // Handle service order preview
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
          ticketId: ticket.id,
          finalizationData: {
            comment: 'Preview da ordem de serviço em andamento...',
            hoursSpent: '0:00', // Será calculado automaticamente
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

  const handleDelete = async () => {
    if (window.confirm(`Tem certeza que deseja excluir o ticket ${ticket.ticketNumber}? Esta ação não pode ser desfeita.`)) {
      try {
        const response = await fetch(`/api/tickets/${ticket.id}`, {
          method: 'DELETE',
          credentials: 'include'
        });

        if (response.ok) {
          toast({
            title: "Ticket excluído",
            description: "O ticket foi excluído com sucesso."
          });
          setIsOpen(false);
          onDelete?.(ticket.id);
        } else {
          throw new Error('Falha ao excluir ticket');
        }
      } catch (error) {
        console.error('Erro ao excluir ticket:', error);
        toast({
          title: "Erro ao excluir",
          description: "Não foi possível excluir o ticket. Tente novamente.",
          variant: "destructive"
        });
      }
    }
  };

  const handleEdit = () => {
    setEditData({
      subject: ticket.subject || '',
      description: ticket.description || '',
      priority: ticket.priority || '',
      status: ticket.status || '',
      assignedTo: ticket.assignedTo || 'unassigned'
    });
    setIsEditing(true);
  };

  const handleSaveEdit = async () => {
    try {
      // Preparar dados com assignedTo tratado corretamente
      const dataToSend = {
        ...editData,
        assignedTo: editData.assignedTo === 'unassigned' ? null : editData.assignedTo
      };
      
      const response = await fetch(`/api/tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(dataToSend)
      });

      if (response.ok) {
        toast({
          title: "Ticket atualizado",
          description: "O ticket foi atualizado com sucesso."
        });
        setIsEditing(false);
        if (onUpdate) {
          onUpdate();
        }
        // Fechar o modal
        setIsOpen(false);
      } else {
        throw new Error('Falha ao atualizar ticket');
      }
    } catch (error) {
      console.error('Erro ao atualizar ticket:', error);
      toast({
        title: "Erro ao atualizar",
        description: "Não foi possível atualizar o ticket. Tente novamente.",
        variant: "destructive"
      });
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditData({
      subject: ticket.subject || '',
      description: ticket.description || '',
      priority: ticket.priority || '',
      status: ticket.status || '',
      assignedTo: ticket.assignedTo || 'unassigned'
    });
  };

  // Buscar campos customizados e usuários quando o modal abrir
  useEffect(() => {
    if (isOpen && ticket?.id) {
      setLoading(true);
      console.log("🔍 Buscando campos customizados para:", ticket.ticketNumber);
      
      // Load attachments
      loadAttachments();
      console.log("📋 Subcategoria do ticket:", ticket.subcategoryId);
      
      // Função para tentar buscar campos via fallback usando todos os campos
      const tryFallbackFieldMapping = async () => {
        try {
          console.log("🔄 Iniciando fallback - buscando todos os campos customizados...");
          const response = await fetch('/api/custom-fields', { credentials: 'include' });
          const allFields = await response.json();
          console.log("📦 Todos os campos encontrados no banco:", allFields);
          
          if (ticket.formData) {
            const formData = typeof ticket.formData === 'string' ? JSON.parse(ticket.formData) : ticket.formData;
            console.log("📋 FormData parseado:", formData);
            
            // Tentar diferentes caminhos para os campos customizados
            const customFieldsFromMain = formData.customFields || {};
            const customFieldsFromOriginal = formData.originalRequestBody?.customFields || {};
            
            // Combinar ambos os objetos (priorizando customFields principal)
            const allCustomFields = { ...customFieldsFromOriginal, ...customFieldsFromMain };
            console.log("🔗 Campos customizados encontrados no ticket:", allCustomFields);
            
            if (Object.keys(allCustomFields).length === 0) {
              console.log("ℹ️ Nenhum campo customizado encontrado no formData");
              setCustomFields([]);
              setLoading(false);
              return;
            }
            
            const mappedFields = Object.entries(allCustomFields)
              .filter(([_, value]) => value && value !== '')
              .map(([fieldId, value]) => {
                console.log(`🔍 Procurando campo com ID: ${fieldId}`);
                const field = allFields.find((f: any) => f.id === fieldId);
                if (field) {
                  console.log(`✅ Campo encontrado: ${field.name} = ${value}`);
                  return {
                    customField: field,
                    value: String(value)
                  };
                } else {
                  console.warn(`⚠️ Campo não encontrado no banco: ${fieldId}, valor: ${value}`);
                  // Retorna campo com informações básicas mesmo se não encontrado no banco
                  return {
                    customField: { id: fieldId, name: `Campo ID: ${fieldId.slice(0, 8)}...` },
                    value: String(value)
                  };
                }
              });
            
            console.log("✅ Campos mapeados via fallback:", mappedFields);
            setCustomFields(mappedFields);
          } else {
            console.log("ℹ️ Ticket sem formData");
            setCustomFields([]);
          }
        } catch (error) {
          console.error("❌ Erro no fallback:", error);
          setCustomFields([]);
        }
        setLoading(false);
      };

      // SEMPRE usar fallback para garantir que campos orphaned sejam capturados
      console.log("🔄 Usando estratégia de fallback para todos os tickets");
      tryFallbackFieldMapping();

      // Buscar usuários atribuíveis (não solicitantes)
      fetch('/api/users/assignable', {
        credentials: 'include'
      })
        .then(res => res.json())
        .then(data => {
          console.log("✅ Usuários atribuíveis encontrados:", data);
          setUsers(data || []);
        })
        .catch(err => {
          console.error("❌ Erro ao buscar usuários atribuíveis:", err);
          setUsers([]);
        });
    }
  }, [isOpen, ticket?.id]);

  // Timer para atualizar o SLA em tempo real (apenas para tickets não pausados e não resolvidos)
  useEffect(() => {
    if (!isOpen || !ticket?.id || ticket.status === 'resolved' || ticket.status === 'on_hold') {
      return;
    }

    const interval = setInterval(() => {
      console.log('📊 Atualizando progresso SLA para ticket:', ticket.ticketNumber);
      // Forçar reload de tickets do Kanban para pegar progresso atualizado
      if (onUpdate) {
        onUpdate();
      }
    }, 15000); // Atualizar a cada 15 segundos

    return () => clearInterval(interval);
  }, [isOpen, ticket?.id, ticket?.status, onUpdate]);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-800 dark:text-white dark:border-red-600';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-800 dark:text-white dark:border-orange-600';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-800 dark:text-white dark:border-yellow-600';
      case 'low': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-800 dark:text-white dark:border-green-600';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'critical': return 'Crítica';
      case 'high': return 'Alta';
      case 'medium': return 'Média';
      case 'low': return 'Baixa';
      default: return 'Não definida';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-blue-100 text-blue-800 dark:bg-blue-800 dark:text-white';
      case 'in_progress': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-800 dark:text-white';
      case 'on_hold': return 'bg-purple-100 text-purple-800 dark:bg-purple-800 dark:text-white';
      case 'resolved': return 'bg-green-100 text-green-800 dark:bg-green-800 dark:text-white';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'open': return 'A Fazer';
      case 'in_progress': return 'Atendendo';
      case 'on_hold': return 'Pausado';
      case 'resolved': return 'Resolvido';
      default: return 'Desconhecido';
    }
  };

  if (!ticket) return <>{children}</>;

  return (
    <>
      <div onClick={() => setIsOpen(true)} className="cursor-pointer">
        {children}
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden flex flex-col">
          <DialogHeader className="pr-8">
            <DialogTitle className="flex justify-between items-start">
              <div className="flex flex-col space-y-2">
                <span className="text-xl font-semibold">Chamado {ticket.ticketNumber}</span>
                <div className="flex items-center space-x-2">
                  <Badge className={getStatusColor(ticket.status)}>
                    {getStatusLabel(ticket.status)}
                  </Badge>
                  <Badge className={getPriorityColor(ticket.priority)}>
                    {getPriorityLabel(ticket.priority)}
                  </Badge>
                </div>
              </div>
              
              
              {/* Botões de Ação */}
              <div className="flex items-center space-x-2 mt-2">
                  {!isEditing ? (
                    <>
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
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleEdit}
                        className="flex items-center space-x-1"
                      >
                        <Edit className="w-4 h-4" />
                        <span>Editar</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleDelete}
                        className="flex items-center space-x-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Excluir</span>
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleSaveEdit}
                        className="flex items-center space-x-1 text-green-600 hover:text-green-700 hover:bg-green-50"
                      >
                        <CheckCircle className="w-4 h-4" />
                        <span>Salvar</span>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCancelEdit}
                        className="flex items-center space-x-1"
                      >
                        <X className="w-4 h-4" />
                        <span>Cancelar</span>
                      </Button>
                    </>
                  )}
                </div>
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-hidden">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
              {/* Coluna Esquerda - Informações do Ticket */}
              <div className="space-y-6 overflow-y-auto max-h-[calc(95vh-120px)]">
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
                  {isEditing ? (
                    <Input
                      value={editData.subject}
                      onChange={(e) => setEditData(prev => ({ ...prev, subject: e.target.value }))}
                      className="mt-1"
                    />
                  ) : (
                    <p className="text-sm text-gray-900 mt-1">{ticket.subject}</p>
                  )}
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Descrição</label>
                  {isEditing ? (
                    <Textarea
                      value={editData.description}
                      onChange={(e) => setEditData(prev => ({ ...prev, description: e.target.value }))}
                      className="mt-1"
                      rows={3}
                    />
                  ) : (
                    <p className="text-sm text-gray-900 mt-1">{ticket.description}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600">Prioridade</label>
                    {isEditing ? (
                      <Select 
                        value={editData.priority} 
                        onValueChange={(value) => setEditData(prev => ({ ...prev, priority: value }))}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Baixa</SelectItem>
                          <SelectItem value="medium">Média</SelectItem>
                          <SelectItem value="high">Alta</SelectItem>
                          <SelectItem value="critical">Crítica</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge className={`${getPriorityColor(ticket.priority)} mt-1`}>
                        {getPriorityLabel(ticket.priority)}
                      </Badge>
                    )}
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-600">Status</label>
                    {isEditing ? (
                      <Select 
                        value={editData.status} 
                        onValueChange={(value) => setEditData(prev => ({ ...prev, status: value }))}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">A Fazer</SelectItem>
                          <SelectItem value="in_progress">Atendendo</SelectItem>
                          <SelectItem value="on_hold">Pausado</SelectItem>
                          <SelectItem value="resolved">Resolvido</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge className={`${getStatusColor(ticket.status)} mt-1`}>
                        {getStatusLabel(ticket.status)}
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600">Categoria</label>
                    <p className="text-sm text-gray-900">{ticket.categoryName || 'Não informada'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600">Subcategoria</label>
                    <p className="text-sm text-gray-900">{ticket.subcategoryName || 'Não informada'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600">Departamento Solicitante</label>
                    <p className="text-sm text-gray-900">{ticket.requesterDepartment?.name || 'Não informado'}</p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600">Departamento Responsável</label>
                    <p className="text-sm text-gray-900">{ticket.responsibleDepartment?.name || 'TI'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* CAMPOS CUSTOMIZADOS - SEÇÃO DESTACADA */}
            <Card className="border-2 border-blue-200 bg-blue-50/30">
              <CardHeader className="bg-blue-100/50">
                <CardTitle className="text-lg font-semibold flex items-center text-blue-800">
                  <Tag className="w-5 h-5 mr-2" />
                  Informações Específicas da Subcategoria
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 mt-4">
                {loading ? (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-600">Carregando campos customizados...</p>
                  </div>
                ) : customFields.length > 0 ? (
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
                              {(attachment.fileSize / 1024 / 1024).toFixed(2)} MB • {attachment.fileType}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDownloadAttachment(attachment)}
                          className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <Paperclip className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">Nenhum anexo encontrado neste ticket</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Atribuições */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold flex items-center">
                  <UserPlus className="w-5 h-5 mr-2" />
                  Atribuições
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-600">Responsável</label>
                    {isEditing ? (
                      <Select 
                        value={editData.assignedTo} 
                        onValueChange={(value) => setEditData(prev => ({ ...prev, assignedTo: value }))}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue placeholder="Selecionar responsável" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">Não atribuído</SelectItem>
                          {users.map(user => (
                            <SelectItem key={user.id} value={user.id}>
                              {user.name} ({user.role})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="text-sm text-gray-900">{ticket.assignedToUser?.name || 'Não atribuído'}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600">Solicitante</label>
                    <p className="text-sm text-gray-900">{ticket.createdByUser?.name || 'Administrador'}</p>
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-600">Data de Criação</label>
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <p className="text-sm text-gray-900">
                      {ticket.createdAt ? format(new Date(ticket.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : 'Data não disponível'}
                    </p>
                  </div>
                </div>

                {ticket.tags && ticket.tags.length > 0 && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Tags</label>
                    <div className="flex flex-wrap gap-2 mt-1">
                      {ticket.tags.map((tag: string, index: number) => (
                        <Badge key={index} variant="secondary" className="text-xs">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* SLA */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg font-semibold flex items-center">
                  <Clock className="w-5 h-5 mr-2" />
                  SLA
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">Progresso SLA</span>
                    <span className={`text-sm font-medium ${
                      ticket.slaStatus === 'violated' ? 'text-red-600' : 
                      (ticket.slaProgressPercent || 0) > 80 ? 'text-yellow-600' : 
                      'text-green-600'
                    }`}>
                      {Math.round(ticket.slaProgressPercent || 0)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded h-2">
                    <div 
                      className={`h-2 rounded transition-all duration-300 ${
                        ticket.slaStatus === 'violated' ? 'bg-red-500' : 
                        (ticket.slaProgressPercent || 0) > 80 ? 'bg-yellow-500' : 
                        'bg-green-500'
                      }`}
                      style={{ width: `${Math.min(ticket.slaProgressPercent || 0, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>Meta: {ticket.slaHoursTotal || 4}h ({(ticket.slaSource || 'padrão').includes('regra SLA') ? 'configurado' : 'padrão'})</span>
                    <span>{ticket.slaStatus === 'violated' ? 'Vencido' : 'Dentro do prazo'}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

              </div>
              
              {/* Coluna Direita - Comentários */}
              <div className="flex flex-col h-[calc(95vh-120px)]">
                <TicketComments ticketId={ticket.id} ticketNumber={ticket.ticketNumber} />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}