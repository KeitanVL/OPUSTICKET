import { db } from "./db";
import { comments } from "@shared/schema";
// @ts-ignore - date-fns locale import
import { format } from "date-fns";
// @ts-ignore - date-fns locale import  
import { ptBR } from "date-fns/locale";

export interface AuditEvent {
  ticketId: string;
  userId: string;
  action: string;
  changes?: Record<string, { from: any; to: any }>;
  metadata?: Record<string, any>;
}

export class AuditLogger {
  /**
   * Registra uma alteração no ticket como comentário automático
   */
  static async logTicketChange(event: AuditEvent): Promise<void> {
    try {
      const comment = await this.generateChangeComment(event);
      
      if (comment) {
        await db.insert(comments).values({
          ticketId: event.ticketId,
          userId: event.userId,
          content: comment,
          isSystem: true,
          createdAt: new Date()
        });
        
        console.log(`📝 Comentário de auditoria criado para ticket ${event.ticketId}: ${event.action}`);
      }
    } catch (error) {
      console.error('❌ Erro ao criar comentário de auditoria:', error);
    }
  }

  /**
   * Gera o conteúdo do comentário baseado no tipo de alteração
   */
  private static async generateChangeComment(event: AuditEvent): Promise<string | null> {
    const timestamp = format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
    
    switch (event.action) {
      case 'ticket_updated':
        return this.generateUpdateComment(event, timestamp);
      
      case 'status_changed':
        return this.generateStatusChangeComment(event, timestamp);
      
      case 'priority_changed':
        return this.generatePriorityChangeComment(event, timestamp);
      
      case 'assigned':
        return this.generateAssignmentComment(event, timestamp);
      
      case 'approved':
        return this.generateApprovalComment(event, timestamp);
      
      case 'rejected':
        return this.generateRejectionComment(event, timestamp);
      
      case 'ticket_created':
        return this.generateCreationComment(event, timestamp);
      
      case 'automation_triggered':
        return this.generateAutomationComment(event, timestamp);
      
      default:
        return null;
    }
  }

  private static generateUpdateComment(event: AuditEvent, timestamp: string): string {
    const changes = event.changes || {};
    const changeList: string[] = [];
    
    Object.entries(changes).forEach(([field, change]) => {
      const fieldName = this.getFieldDisplayName(field);
      const fromValue = this.formatFieldValue(field, change.from);
      const toValue = this.formatFieldValue(field, change.to);
      
      if (fromValue !== toValue) {
        changeList.push(`• ${fieldName}: ${fromValue} → ${toValue}`);
      }
    });
    
    if (changeList.length === 0) return null;
    
    return `🔄 TICKET ATUALIZADO\n\nAlterações realizadas:\n${changeList.join('\n')}\n\nModificado em: ${timestamp}`;
  }

  private static generateStatusChangeComment(event: AuditEvent, timestamp: string): string {
    const { from, to } = event.changes?.status || {};
    const fromStatus = this.getStatusDisplayName(from);
    const toStatus = this.getStatusDisplayName(to);
    
    return `📋 STATUS ALTERADO\n\nStatus: ${fromStatus} → ${toStatus}\n\nAlterado em: ${timestamp}`;
  }

  private static generatePriorityChangeComment(event: AuditEvent, timestamp: string): string {
    const { from, to } = event.changes?.priority || {};
    
    return `⚡ PRIORIDADE ALTERADA\n\nPrioridade: ${from} → ${to}\n\nAlterado em: ${timestamp}`;
  }

  private static generateAssignmentComment(event: AuditEvent, timestamp: string): string {
    const { to: assignedTo } = event.changes?.assignedTo || {};
    const assigneeName = event.metadata?.assigneeName || assignedTo;
    
    return `👤 TICKET ATRIBUÍDO\n\nResponsável: ${assigneeName}\n\nAtribuído em: ${timestamp}`;
  }

  private static generateApprovalComment(event: AuditEvent, timestamp: string): string {
    const justification = event.metadata?.justification || 'Sem justificativa fornecida';
    const approverName = event.metadata?.approverName || 'Sistema';
    
    return `✅ APROVAÇÃO CONCEDIDA\n\nAprovado por: ${approverName}\nJustificativa: ${justification}\n\nProcessado em: ${timestamp}`;
  }

  private static generateRejectionComment(event: AuditEvent, timestamp: string): string {
    const justification = event.metadata?.justification || 'Sem justificativa fornecida';
    const rejectorName = event.metadata?.rejectorName || 'Sistema';
    
    return `❌ APROVAÇÃO REJEITADA\n\nRejeitado por: ${rejectorName}\nJustificativa: ${justification}\n\nProcessado em: ${timestamp}`;
  }

  private static generateCreationComment(event: AuditEvent, timestamp: string): string {
    const creatorName = event.metadata?.creatorName || 'Sistema';
    
    return `🎫 TICKET CRIADO\n\nCriado por: ${creatorName}\n\nCriado em: ${timestamp}`;
  }

  private static generateAutomationComment(event: AuditEvent, timestamp: string): string {
    const ruleName = event.metadata?.ruleName || 'Regra de automação';
    const actions = event.metadata?.actions || [];
    
    const actionList = actions.map((action: any) => 
      `• ${this.getActionDisplayName(action)}`
    ).join('\n');
    
    return `🤖 AUTOMAÇÃO EXECUTADA\n\nRegra: ${ruleName}\nAções executadas:\n${actionList}\n\nExecutado em: ${timestamp}`;
  }

  /**
   * Converte nomes de campos técnicos para nomes amigáveis
   */
  private static getFieldDisplayName(field: string): string {
    const fieldNames: Record<string, string> = {
      subject: 'Título',
      description: 'Descrição',
      priority: 'Prioridade',
      status: 'Status',
      assignedTo: 'Responsável',
      category: 'Categoria',
      subcategory: 'Subcategoria',
      requesterName: 'Solicitante',
      requesterEmail: 'Email do Solicitante',
      requesterPhone: 'Telefone do Solicitante',
      responsibleDepartment: 'Departamento Responsável'
    };
    
    return fieldNames[field] || field;
  }

  /**
   * Formata valores de campos para exibição
   */
  private static formatFieldValue(field: string, value: any): string {
    if (value === null || value === undefined || value === '') {
      return 'Não definido';
    }
    
    // Formatação específica por tipo de campo
    switch (field) {
      case 'status':
        return this.getStatusDisplayName(value);
      case 'priority':
        return value;
      case 'assignedTo':
        return value === 'unassigned' ? 'Não atribuído' : value;
      default:
        return String(value);
    }
  }

  /**
   * Converte status técnico para nome amigável
   */
  private static getStatusDisplayName(status: string): string {
    const statusNames: Record<string, string> = {
      open: 'Aberto',
      in_progress: 'Em Andamento',
      on_hold: 'Pausado',
      resolved: 'Resolvido',
      closed: 'Fechado',
      cancelled: 'Cancelado',
      pending_approval: 'Pendente de Aprovação'
    };
    
    return statusNames[status] || status;
  }

  /**
   * Converte ações de automação para nomes amigáveis
   */
  private static getActionDisplayName(action: any): string {
    const { type, value } = action;
    
    switch (type) {
      case 'assign_user':
        return `Atribuir para usuário: ${value}`;
      case 'change_status':
        return `Alterar status para: ${this.getStatusDisplayName(value)}`;
      case 'change_priority':
        return `Alterar prioridade para: ${value}`;
      case 'add_comment':
        return `Adicionar comentário: ${value}`;
      case 'send_for_approval':
        return `Enviar para aprovação: ${value}`;
      default:
        return `${type}: ${value}`;
    }
  }
}