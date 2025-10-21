import { jsPDF } from 'jspdf';
import fs from 'fs/promises';
import path from 'path';
import { storage } from './storage';
import { sendEmail } from './sendgrid';
import { sendEmailViaGraph, isMicrosoftGraphAvailable } from './microsoftGraph';
import { nanoid } from 'nanoid';

interface ServiceOrderData {
  ticket: any;
  finalizationData: any;
  comments: any[];
  assignedUser?: any;
  requesterUser?: any;
  department?: any;
  slaData?: any;
}

export class ServiceOrderGenerator {
  
  // Gerar PDF da ordem de serviço
  static async generateServiceOrderPDF(data: ServiceOrderData): Promise<string> {
    try {
      const { ticket, finalizationData, comments, assignedUser, requesterUser, department, slaData } = data;
      
      // Debug para ver exatamente os dados que chegam
      console.log('🔍 DADOS RECEBIDOS NO PDF:', {
        ticket: {
          id: ticket?.id,
          subject: ticket?.subject,
          title: ticket?.title,
          ticketNumber: ticket?.ticketNumber,
          ticket_number: ticket?.ticket_number,
          createdByUser: ticket?.createdByUser,
          requesterName: ticket?.requesterName,
          categoryName: ticket?.categoryName,
          subcategoryName: ticket?.subcategoryName,
          priority: ticket?.priority,
          description: ticket?.description
        },
        requesterUser,
        assignedUser,
        department
      });
      
      const doc = new jsPDF('p', 'mm', 'a4');
      
      // Configurações de estilo
      const primaryColor = [44, 66, 87] as [number, number, number]; // Cor OPUS #2c4257
      const secondaryColor = [74, 107, 133] as [number, number, number]; // #4a6b85
      
      // Header com logo e título
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, 210, 30, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      doc.text('ORDEM DE SERVIÇO', 105, 20, { align: 'center' });
      
      // Informações básicas
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      
      let yPosition = 45;
      const lineHeight = 7;
      
      // Número da OS e Ticket
      doc.setFont('helvetica', 'bold');
      doc.text('Ordem de Serviço:', 20, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.text(`OS-${ticket.ticketNumber?.replace('TK-', '') || ticket.ticket_number?.replace('TK-', '') || 'N/A'}`, 70, yPosition);
      
      doc.setFont('helvetica', 'bold');
      doc.text('Ticket:', 120, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.text(ticket.ticketNumber || ticket.ticket_number || 'N/A', 145, yPosition);
      
      yPosition += lineHeight;
      doc.setFont('helvetica', 'bold');
      doc.text('Data:', 20, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.text(new Date().toLocaleDateString('pt-BR'), 70, yPosition);
      
      yPosition += lineHeight * 2;
      
      // Seção: Solicitante
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('SOLICITANTE', 25, yPosition);
      
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      
      doc.text('Nome:', 25, yPosition);
      doc.text(requesterUser?.name || ticket.createdByUser?.name || ticket.requesterName || 'N/A', 60, yPosition);
      
      yPosition += lineHeight;
      doc.text('Email:', 25, yPosition);
      doc.text(requesterUser?.email || ticket.createdByUser?.email || ticket.requesterEmail || 'N/A', 60, yPosition);
      
      yPosition += lineHeight;
      doc.text('Departamento:', 25, yPosition);
      doc.text(ticket.requesterDepartment?.name || ticket.department?.name || department?.name || 'N/A', 60, yPosition);
      
      yPosition += lineHeight * 2;
      
      // Seção: Dados do Chamado
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('DADOS DO CHAMADO', 25, yPosition);
      
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      
      doc.text('Título:', 25, yPosition);
      const subjectLines = doc.splitTextToSize(ticket.subject || ticket.title || 'N/A', 120);
      doc.text(subjectLines, 60, yPosition);
      yPosition += lineHeight * Math.max(1, subjectLines.length);
      
      doc.text('Categoria:', 25, yPosition);
      doc.text(ticket.categoryName || ticket.category?.name || 'N/A', 60, yPosition);
      
      yPosition += lineHeight;
      doc.text('Subcategoria:', 25, yPosition);
      doc.text(ticket.subcategoryName || ticket.subcategory?.name || 'N/A', 60, yPosition);
      
      yPosition += lineHeight;
      doc.text('Prioridade:', 25, yPosition);
      const priorityMap = { 'low': 'Baixa', 'medium': 'Média', 'high': 'Alta', 'critical': 'Crítica' };
      doc.text(priorityMap[ticket.priority] || ticket.priority || 'N/A', 60, yPosition);
      
      yPosition += lineHeight;
      doc.text('Departamento Solicitante:', 25, yPosition);
      doc.text(ticket.requesterDepartment?.name || ticket.department?.name || 'Operacional', 60, yPosition);
      
      yPosition += lineHeight;
      doc.text('Departamento Responsável:', 25, yPosition);
      doc.text(ticket.responsibleDepartment?.name || 'Financeiro', 60, yPosition);
      
      yPosition += lineHeight * 2;
      
      // Seção: Descrição do Problema
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('DESCRIÇÃO DO PROBLEMA', 25, yPosition);
      
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      
      const descriptionLines = doc.splitTextToSize(ticket.description || 'N/A', 160);
      doc.text(descriptionLines, 25, yPosition);
      yPosition += lineHeight * Math.max(1, descriptionLines.length);
      
      yPosition += lineHeight * 2;
      
      // Seção: Resolução
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('RESOLUÇÃO', 25, yPosition);
      
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      
      const resolutionLines = doc.splitTextToSize(finalizationData?.comment || 'Preview da ordem de serviço em andamento...', 160);
      doc.text(resolutionLines, 25, yPosition);
      yPosition += lineHeight * Math.max(1, resolutionLines.length);
      
      yPosition += lineHeight * 2;
      
      // Seção: Tempo Trabalhado
      doc.setFillColor(...secondaryColor);
      doc.rect(20, yPosition - 5, 170, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('TEMPO TRABALHADO', 25, yPosition);
      
      yPosition += lineHeight * 1.5;
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'normal');
      
      doc.text(finalizationData?.hoursSpent || '0:00', 25, yPosition);
      
      if (finalizationData?.equipmentRemoved) {
        yPosition += lineHeight;
        doc.text('Equipamento Retirado:', 25, yPosition);
        const equipmentLines = doc.splitTextToSize(finalizationData.equipmentRemoved, 120);
        doc.text(equipmentLines, 60, yPosition);
        yPosition += lineHeight * Math.max(1, equipmentLines.length);
      }
      
      if (finalizationData?.materialsUsed) {
        yPosition += lineHeight;
        doc.text('Materiais Utilizados:', 25, yPosition);
        const materialsLines = doc.splitTextToSize(finalizationData.materialsUsed, 120);
        doc.text(materialsLines, 60, yPosition);
        yPosition += lineHeight * Math.max(1, materialsLines.length);
      }
      
      yPosition += lineHeight;
      doc.text('Comentário de Resolução:', 25, yPosition);
      const finalCommentLines = doc.splitTextToSize(finalizationData?.comment || 'N/A', 120);
      doc.text(finalCommentLines, 60, yPosition);
      yPosition += lineHeight * Math.max(1, finalCommentLines.length);
      
      yPosition += lineHeight * 2;
      
      // Seção: SLA e Performance
      if (slaData) {
        doc.setFillColor(...secondaryColor);
        doc.rect(20, yPosition - 5, 170, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.text('INFORMAÇÕES DE SLA', 25, yPosition);
        
        yPosition += lineHeight * 1.5;
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'normal');
        
        doc.text('Status SLA:', 25, yPosition);
        doc.text(slaData.slaStatus === 'met' ? 'Atendido' : slaData.slaStatus === 'at_risk' ? 'Em Risco' : 'Violado', 60, yPosition);
        
        yPosition += lineHeight;
        doc.text('Tempo Total:', 25, yPosition);
        doc.text(`${slaData.slaHoursTotal || 0}h`, 60, yPosition);
        
        yPosition += lineHeight * 2;
      }
      
      // Seção: Histórico de Comentários (se existir)
      if (comments && comments.length > 0) {
        doc.setFillColor(...secondaryColor);
        doc.rect(20, yPosition - 5, 170, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.text('HISTÓRICO DE COMENTÁRIOS', 25, yPosition);
        
        yPosition += lineHeight * 1.5;
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'normal');
        
        comments.slice(0, 5).forEach((comment, index) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          
          doc.setFont('helvetica', 'bold');
          doc.text(`${comment.user?.name || 'Usuário'} - ${new Date(comment.createdAt).toLocaleString('pt-BR')}:`, 25, yPosition);
          yPosition += lineHeight;
          
          doc.setFont('helvetica', 'normal');
          const commentLines = doc.splitTextToSize(comment.content, 160);
          doc.text(commentLines, 25, yPosition);
          yPosition += lineHeight * Math.max(1, commentLines.length) + 5;
        });
      }
      
      // Footer
      doc.setFillColor(...primaryColor);
      doc.rect(0, 277, 210, 20, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(10);
      doc.text('Grupo OPUS - Sistema TicketFlow Pro', 105, 287, { align: 'center' });
      doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 105, 292, { align: 'center' });
      
      // Salvar PDF
      const fileName = `OS_${ticket.ticketNumber?.replace('TK-', '') || nanoid(6)}_${Date.now()}.pdf`;
      const filePath = path.join(process.cwd(), 'service_orders', fileName);
      
      // Criar diretório se não existir
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      
      // Salvar arquivo
      const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
      await fs.writeFile(filePath, pdfBuffer);
      
      console.log(`📄 PDF da ordem de serviço gerado: ${filePath}`);
      return filePath;
      
    } catch (error) {
      console.error('❌ Erro ao gerar PDF da ordem de serviço:', error);
      throw error;
    }
  }
  
  // Enviar ordem de serviço por email
  static async sendServiceOrderEmail(
    orderData: ServiceOrderData,
    pdfPath: string,
    recipientEmail: string,
    recipientName: string,
    isRequester: boolean = false
  ): Promise<boolean> {
    try {
      const { ticket } = orderData;
      
      // Ler o arquivo PDF
      const pdfBuffer = await fs.readFile(pdfPath);
      const pdfBase64 = pdfBuffer.toString('base64');
      
      const subject = `Ordem de Serviço - ${ticket.ticketNumber} - ${isRequester ? 'Conclusão do Atendimento' : 'Serviço Realizado'}`;
      
      const htmlContent = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: linear-gradient(135deg, #2c4257 0%, #4a6b85 100%); color: white; padding: 20px; text-align: center;">
            <h1 style="margin: 0; font-size: 24px;">Ordem de Serviço</h1>
            <p style="margin: 10px 0 0 0; opacity: 0.9;">TicketFlow Pro - Grupo OPUS</p>
          </div>
          
          <div style="padding: 30px; background: #f8f9fa;">
            <p>Olá <strong>${recipientName}</strong>,</p>
            
            <p>${isRequester 
              ? 'Seu chamado foi resolvido com sucesso! Segue em anexo a ordem de serviço com todos os detalhes do atendimento realizado.'
              : 'Segue em anexo a ordem de serviço referente ao atendimento realizado.'
            }</p>
            
            <div style="background: white; border-left: 4px solid #2c4257; padding: 20px; margin: 20px 0; border-radius: 4px;">
              <h3 style="margin: 0 0 15px 0; color: #2c4257;">Detalhes do Chamado</h3>
              <p><strong>Número:</strong> ${ticket.ticketNumber}</p>
              <p><strong>Assunto:</strong> ${ticket.subject}</p>
              <p><strong>Status:</strong> Resolvido</p>
              <p><strong>Data de Conclusão:</strong> ${new Date().toLocaleString('pt-BR')}</p>
            </div>
            
            ${isRequester ? `
              <div style="background: #e8f5e8; border: 1px solid #4caf50; padding: 15px; border-radius: 4px; margin: 20px 0;">
                <p style="margin: 0; color: #2e7d32;"><strong>✅ Seu chamado foi resolvido!</strong></p>
                <p style="margin: 10px 0 0 0; color: #2e7d32;">Verifique a ordem de serviço em anexo para todos os detalhes do atendimento.</p>
              </div>
            ` : ''}
            
            <p>A ordem de serviço em anexo contém:</p>
            <ul style="color: #555;">
              <li>Informações completas do solicitante</li>
              <li>Detalhes do serviço realizado</li>
              <li>Histórico de comentários</li>
              <li>Informações de SLA e performance</li>
              <li>Dados do responsável pelo atendimento</li>
            </ul>
            
            <p style="margin-top: 30px;">
              Atenciosamente,<br>
              <strong>Equipe TicketFlow Pro</strong><br>
              Grupo OPUS
            </p>
          </div>
          
          <div style="background: #2c4257; color: white; padding: 15px; text-align: center; font-size: 12px;">
            <p style="margin: 0;">Este é um e-mail automático. Não responda a esta mensagem.</p>
            <p style="margin: 5px 0 0 0;">Grupo OPUS © ${new Date().getFullYear()}</p>
          </div>
        </div>
      `;
      
      const textContent = `
        Ordem de Serviço - ${ticket.ticketNumber}
        
        Olá ${recipientName},
        
        ${isRequester 
          ? 'Seu chamado foi resolvido com sucesso! Segue em anexo a ordem de serviço com todos os detalhes do atendimento realizado.'
          : 'Segue em anexo a ordem de serviço referente ao atendimento realizado.'
        }
        
        Detalhes do Chamado:
        - Número: ${ticket.ticketNumber}
        - Assunto: ${ticket.subject}
        - Status: Resolvido
        - Data de Conclusão: ${new Date().toLocaleString('pt-BR')}
        
        A ordem de serviço em anexo contém todas as informações do atendimento realizado.
        
        Atenciosamente,
        Equipe TicketFlow Pro
        Grupo OPUS
      `;
      
      // Buscar configuração de email do banco de dados
      const emailConfig = await storage.getActiveEmailConfig();
      
      if (!emailConfig || !emailConfig.enableServiceOrderEmails) {
        console.log('❌ Email não configurado ou desabilitado');
        return false;
      }
      
      const fromEmail = emailConfig.senderEmail;
      const fromName = emailConfig.senderName || 'TicketFlow Pro';
      
      if (emailConfig.provider === 'microsoft' && emailConfig.microsoftClientId && emailConfig.microsoftClientSecret && emailConfig.microsoftTenantId) {
        console.log('📧 Enviando email via Microsoft Graph (configuração do banco)');
        
        // Configurar temporariamente as variáveis de ambiente para o Microsoft Graph
        const originalEnv = {
          MICROSOFT_CLIENT_ID: process.env.MICROSOFT_CLIENT_ID,
          MICROSOFT_CLIENT_SECRET: process.env.MICROSOFT_CLIENT_SECRET,
          MICROSOFT_TENANT_ID: process.env.MICROSOFT_TENANT_ID,
          MICROSOFT_SENDER_EMAIL: process.env.MICROSOFT_SENDER_EMAIL
        };
        
        process.env.MICROSOFT_CLIENT_ID = emailConfig.microsoftClientId;
        process.env.MICROSOFT_CLIENT_SECRET = emailConfig.microsoftClientSecret;
        process.env.MICROSOFT_TENANT_ID = emailConfig.microsoftTenantId;
        process.env.MICROSOFT_SENDER_EMAIL = fromEmail;
        
        try {
          const result = await sendEmailViaGraph({
            to: recipientEmail,
            from: fromEmail,
            subject,
            text: textContent,
            html: htmlContent,
            attachments: [
              {
                content: pdfBase64,
                filename: `OS_${ticket.ticketNumber}_${Date.now()}.pdf`,
                type: 'application/pdf'
              }
            ]
          });
          
          // Restaurar variáveis originais
          Object.keys(originalEnv).forEach(key => {
            if (originalEnv[key as keyof typeof originalEnv] !== undefined) {
              process.env[key] = originalEnv[key as keyof typeof originalEnv];
            } else {
              delete process.env[key];
            }
          });
          
          return result;
        } catch (error) {
          // Restaurar variáveis originais em caso de erro
          Object.keys(originalEnv).forEach(key => {
            if (originalEnv[key as keyof typeof originalEnv] !== undefined) {
              process.env[key] = originalEnv[key as keyof typeof originalEnv];
            } else {
              delete process.env[key];
            }
          });
          throw error;
        }
      } else if (emailConfig.provider === 'sendgrid' && emailConfig.sendgridApiKey) {
        console.log('📧 Enviando email via SendGrid (configuração do banco)');
        
        // Configurar temporariamente a API key do SendGrid
        const originalApiKey = process.env.SENDGRID_API_KEY;
        process.env.SENDGRID_API_KEY = emailConfig.sendgridApiKey;
        
        try {
          const result = await sendEmail({
            to: recipientEmail,
            from: fromEmail,
            subject,
            text: textContent,
            html: htmlContent,
            attachments: [
              {
                content: pdfBase64,
                filename: `OS_${ticket.ticketNumber}_${Date.now()}.pdf`,
                type: 'application/pdf',
                disposition: 'attachment'
              }
            ]
          });
          
          // Restaurar API key original
          if (originalApiKey !== undefined) {
            process.env.SENDGRID_API_KEY = originalApiKey;
          } else {
            delete process.env.SENDGRID_API_KEY;
          }
          
          return result;
        } catch (error) {
          // Restaurar API key original em caso de erro
          if (originalApiKey !== undefined) {
            process.env.SENDGRID_API_KEY = originalApiKey;
          } else {
            delete process.env.SENDGRID_API_KEY;
          }
          throw error;
        }
      } else {
        console.log('❌ Nenhuma configuração de email válida encontrada');
        return false;
      }
      
    } catch (error) {
      console.error('❌ Erro ao enviar email da ordem de serviço:', error);
      throw error;
    }
  }
  
  // Função principal para gerar e enviar ordem de serviço
  static async generateAndSendServiceOrder(ticketId: string, finalizationData: any): Promise<boolean> {
    try {
      console.log(`📋 Iniciando geração de ordem de serviço para ticket ${ticketId}`);
      
      // Buscar dados do ticket
      const ticket = await storage.getTicket(ticketId);
      if (!ticket) {
        throw new Error('Ticket não encontrado');
      }
      
      // Buscar comentários do ticket
      const comments = await storage.getTicketComments(ticketId);
      
      // Buscar dados do usuário responsável
      let assignedUser = null;
      if (ticket.assignedTo) {
        assignedUser = await storage.getUser(ticket.assignedTo);
      }
      
      // Buscar dados do solicitante
      let requesterUser = null;
      if (ticket.createdBy) {
        requesterUser = await storage.getUser(ticket.createdBy);
      }
      
      // Buscar departamento
      let department = null;
      if (ticket.responsibleDepartmentId) {
        department = await storage.getDepartmentById(ticket.responsibleDepartmentId);
      }
      
      const orderData: ServiceOrderData = {
        ticket,
        finalizationData,
        comments,
        assignedUser,
        requesterUser,
        department,
        slaData: {
          slaStatus: 'met', // Você pode calcular isso baseado nos dados reais
          slaHoursTotal: 24
        }
      };
      
      // Gerar PDF
      const pdfPath = await this.generateServiceOrderPDF(orderData);
      
      // Criar registro da ordem de serviço no banco
      const orderNumber = `OS-${ticket.ticketNumber?.replace('TK-', '') || Date.now()}`;
      
      const serviceOrderRecord = await storage.createServiceOrder({
        ticketId: ticket.id,
        orderNumber,
        ticketNumber: ticket.ticketNumber,
        subject: ticket.subject,
        description: ticket.description,
        priority: ticket.priority,
        requesterName: requesterUser?.name || ticket.requesterName || 'N/A',
        requesterEmail: requesterUser?.email || ticket.requesterEmail || '',
        requesterDepartment: department?.name || '',
        assignedToName: assignedUser?.name || '',
        assignedToEmail: assignedUser?.email || '',
        responsibleDepartment: department?.name || '',
        resolutionComment: finalizationData?.comment || '',
        hoursSpent: finalizationData?.hoursSpent || '',
        equipmentRemoved: finalizationData?.equipmentRemoved || '',
        materialsUsed: finalizationData?.materialsUsed || '',
        slaHours: 24,
        slaStatus: 'met',
        commentsHistory: JSON.stringify(comments),
        pdfPath,
        status: 'generated'
      });
      
      // Enviar emails
      let emailsSent = 0;
      
      // Email para o solicitante
      if (requesterUser?.email || ticket.requesterEmail) {
        const requesterEmail = requesterUser?.email || ticket.requesterEmail;
        const requesterName = requesterUser?.name || ticket.requesterName || 'Solicitante';
        
        try {
          const sent = await this.sendServiceOrderEmail(orderData, pdfPath, requesterEmail, requesterName, true);
          if (sent) {
            emailsSent++;
            await storage.updateServiceOrder(serviceOrderRecord.id, {
              sentToRequester: true,
              requesterEmailSentAt: new Date()
            });
            console.log(`✅ Email enviado para solicitante: ${requesterEmail}`);
          }
        } catch (error) {
          console.error(`❌ Erro ao enviar email para solicitante ${requesterEmail}:`, error);
        }
      }
      
      // Email para o responsável (se diferente do solicitante)
      if (assignedUser?.email && assignedUser.email !== (requesterUser?.email || ticket.requesterEmail)) {
        try {
          const sent = await this.sendServiceOrderEmail(orderData, pdfPath, assignedUser.email, assignedUser.name, false);
          if (sent) {
            emailsSent++;
            await storage.updateServiceOrder(serviceOrderRecord.id, {
              sentToAssigned: true,
              assignedEmailSentAt: new Date()
            });
            console.log(`✅ Email enviado para responsável: ${assignedUser.email}`);
          }
        } catch (error) {
          console.error(`❌ Erro ao enviar email para responsável ${assignedUser.email}:`, error);
        }
      }
      
      // Atualizar status da ordem
      await storage.updateServiceOrder(serviceOrderRecord.id, {
        status: emailsSent > 0 ? 'sent' : 'generated'
      });
      
      console.log(`✅ Ordem de serviço ${orderNumber} processada com sucesso. Emails enviados: ${emailsSent}`);
      return emailsSent > 0;
      
    } catch (error) {
      console.error('❌ Erro ao gerar e enviar ordem de serviço:', error);
      throw error;
    }
  }

  // Método para gerar preview da ordem de serviço sem salvar arquivo
  static async generateServiceOrderPreview(ticketId: string, finalizationData: any): Promise<Buffer> {
    console.log('👁️ Gerando preview da ordem de serviço para:', ticketId);
    
    try {
      // Buscar dados do ticket com informações detalhadas
      const [ticket, comments, allUsers, departments, categories, subcategories] = await Promise.all([
        storage.getTicketWithSLA(ticketId),
        storage.getTicketComments(ticketId),
        storage.getAllUsers(),
        storage.getAllDepartments(),
        storage.getAllCategories(),
        storage.getAllSubcategories()
      ]);

      if (!ticket) {
        throw new Error('Ticket não encontrado');
      }

      // Debug para ver exatamente os dados que chegam
      console.log('🔍 DADOS RECEBIDOS NO PREVIEW:', {
        ticket: {
          id: ticket?.id,
          subject: ticket?.subject,
          title: ticket?.title,
          ticketNumber: ticket?.ticketNumber,
          ticket_number: ticket?.ticket_number,
          createdByUser: ticket?.createdByUser,
          requesterName: ticket?.requesterName,
          categoryName: ticket?.categoryName,
          subcategoryName: ticket?.subcategoryName,
          priority: ticket?.priority,
          description: ticket?.description
        }
      });

      // Encontrar dados relacionados usando os campos mapeados
      console.log('🔍 DEBUG BUSCA RELACIONADOS:');
      console.log('- Ticket createdBy:', ticket.createdBy);
      console.log('- Ticket categoryId:', ticket.categoryId);
      console.log('- Ticket subcategoryId:', ticket.subcategoryId);
      console.log('- Ticket assignedTo:', ticket.assignedTo);
      console.log('- Ticket requesterDepartmentId:', ticket.requesterDepartmentId);
      console.log('- AllUsers total:', allUsers.length);
      console.log('- Categories total:', categories.length);
      console.log('- Subcategories total:', subcategories.length);
      
      const assignedUser = allUsers.find(u => u.id === ticket.assignedTo);
      const requesterUser = allUsers.find(u => u.id === ticket.createdBy);
      const department = departments.find(d => d.id === ticket.requesterDepartmentId);
      const category = categories.find(c => c.id === ticket.categoryId);
      const subcategory = subcategories.find(s => s.id === ticket.subcategoryId);
      
      console.log('- RequesterUser encontrado:', requesterUser ? { id: requesterUser.id, name: requesterUser.name } : 'null');
      console.log('- Category encontrada:', category ? { id: category.id, name: category.name } : 'null');
      console.log('- Subcategory encontrada:', subcategory ? { id: subcategory.id, name: subcategory.name } : 'null');

      // Enriquecer ticket com dados relacionados para facilitar acesso no PDF
      const enrichedTicket = {
        ...ticket,
        // Usar dados que realmente chegam do banco
        subject: ticket.subject || 'Sem título',
        description: ticket.description || 'Sem descrição',
        ticketNumber: ticket.ticket_number || 'N/A',
        // Dados do solicitante - usar os dados relacionados encontrados
        createdByUser: requesterUser,
        requesterName: requesterUser?.name || ticket.requesterName || ticket.createdByName || 'N/A',
        requesterEmail: requesterUser?.email || ticket.requesterEmail || ticket.createdByEmail || 'N/A',
        // Dados de categoria/subcategoria - usar os dados relacionados encontrados
        categoryName: category?.name || ticket.categoryName || 'N/A',
        subcategoryName: subcategory?.name || ticket.subcategoryName || 'N/A',
        category: category,
        subcategory: subcategory,
        // Dados de departamento - usar os dados relacionados encontrados
        department: department,
        requesterDepartment: department,
        responsibleDepartment: department,
        departmentName: department?.name || ticket.requesterDepartmentName || 'N/A',
        // Dados do responsável
        assignedUser: assignedUser,
        assignedUserName: assignedUser?.name || 'Não atribuído'
      };

      // Preparar dados para o PDF
      const orderData: ServiceOrderData = {
        ticket: enrichedTicket,
        finalizationData,
        comments,
        assignedUser,
        requesterUser,
        department,
        slaData: {
          slaHoursTotal: ticket.slaHoursTotal || 0,
          slaStatus: ticket.slaStatus || 'unknown',
          slaHoursRemaining: ticket.slaHoursRemaining || 0,
          slaProgressPercent: ticket.slaProgressPercent || 0
        }
      };

      // Gerar PDF usando o método existente mas retornando buffer
      const doc = new jsPDF('p', 'mm', 'a4');
      
      // Configurações de estilo
      const primaryColor = [44, 66, 87] as [number, number, number];
      const secondaryColor = [74, 107, 133] as [number, number, number];
      
      // Header com logo e título
      doc.setFillColor(...primaryColor);
      doc.rect(0, 0, 210, 30, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      doc.text('ORDEM DE SERVIÇO', 105, 20, { align: 'center' });
      
      // Informações básicas
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      
      let yPosition = 45;
      const lineHeight = 7;
      
      // Número da OS e Ticket
      doc.setFont('helvetica', 'bold');
      doc.text('Ordem de Serviço:', 20, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.text(`OS-${ticket.ticketNumber?.replace('TK-', '') || 'N/A'}`, 70, yPosition);
      
      yPosition += lineHeight;
      doc.setFont('helvetica', 'bold');
      doc.text('Ticket:', 130, yPosition - lineHeight);
      doc.setFont('helvetica', 'normal');
      doc.text(ticket.ticketNumber || 'N/A', 155, yPosition - lineHeight);
      
      // Data
      doc.setFont('helvetica', 'bold');
      doc.text('Data:', 20, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.text(new Date().toLocaleDateString('pt-BR'), 40, yPosition);
      
      yPosition += lineHeight * 2;
      
      // Dados do solicitante
      doc.setFont('helvetica', 'bold');
      doc.text('SOLICITANTE', 20, yPosition);
      yPosition += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      doc.text(`Nome: ${enrichedTicket.requesterName}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Email: ${enrichedTicket.requesterEmail}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Departamento: ${enrichedTicket.departmentName}`, 20, yPosition);
      
      yPosition += lineHeight * 2;
      
      // Dados do atendimento
      doc.setFont('helvetica', 'bold');
      doc.text('DADOS DO CHAMADO', 20, yPosition);
      yPosition += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      doc.text(`Título: ${enrichedTicket.subject}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Categoria: ${enrichedTicket.categoryName}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Subcategoria: ${enrichedTicket.subcategoryName}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Prioridade: ${ticket.priority}`, 20, yPosition);
      yPosition += lineHeight;
      doc.text(`Responsável: ${enrichedTicket.assignedUserName}`, 20, yPosition);
      
      yPosition += lineHeight * 2;
      
      // Descrição do problema
      doc.setFont('helvetica', 'bold');
      doc.text('DESCRIÇÃO DO PROBLEMA', 20, yPosition);
      yPosition += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      const description = enrichedTicket.description || 'Não informado';
      const splitDescription = doc.splitTextToSize(description, 170);
      doc.text(splitDescription, 20, yPosition);
      yPosition += splitDescription.length * 5 + lineHeight;
      
      // Resolução
      doc.setFont('helvetica', 'bold');
      doc.text('RESOLUÇÃO', 20, yPosition);
      yPosition += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      const resolution = finalizationData.comment || 'Não informado';
      const splitResolution = doc.splitTextToSize(resolution, 170);
      doc.text(splitResolution, 20, yPosition);
      yPosition += splitResolution.length * 5 + lineHeight;
      
      // Tempo trabalhado
      doc.setFont('helvetica', 'bold');
      doc.text('TEMPO TRABALHADO', 20, yPosition);
      yPosition += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      doc.text(`${finalizationData.hoursSpent || 'Não informado'}`, 20, yPosition);
      yPosition += lineHeight * 2;
      
      // Equipamentos retirados
      if (finalizationData.equipmentRemoved) {
        doc.setFont('helvetica', 'bold');
        doc.text('EQUIPAMENTOS RETIRADOS', 20, yPosition);
        yPosition += lineHeight;
        
        doc.setFont('helvetica', 'normal');
        const splitEquipment = doc.splitTextToSize(finalizationData.equipmentRemoved, 170);
        doc.text(splitEquipment, 20, yPosition);
        yPosition += splitEquipment.length * 5 + lineHeight;
      }
      
      // Materiais utilizados
      if (finalizationData.materialsUsed) {
        doc.setFont('helvetica', 'bold');
        doc.text('MATERIAIS UTILIZADOS', 20, yPosition);
        yPosition += lineHeight;
        
        doc.setFont('helvetica', 'normal');
        const splitMaterials = doc.splitTextToSize(finalizationData.materialsUsed, 170);
        doc.text(splitMaterials, 20, yPosition);
        yPosition += splitMaterials.length * 5 + lineHeight;
      }
      
      // Rodapé
      doc.setFontSize(10);
      doc.setTextColor(128, 128, 128);
      doc.text('Documento gerado automaticamente pelo TicketFlow Pro', 105, 280, { align: 'center' });
      doc.text('Grupo OPUS - Sistema de Gestão de Tickets', 105, 290, { align: 'center' });
      
      // Retornar buffer do PDF
      return Buffer.from(doc.output('arraybuffer'));
      
    } catch (error) {
      console.error('❌ Erro ao gerar preview da ordem de serviço:', error);
      throw error;
    }
  }
}