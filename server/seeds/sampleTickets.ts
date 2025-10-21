import { db } from '../db.js';
import { tickets, users, categories, subcategories } from '../../shared/schema.js';
import { eq } from 'drizzle-orm';

export async function createSampleTickets() {
  console.log('🎫 Criando tickets de exemplo...');

  try {
    // Get user and category data
    const [adminUser] = await db.select().from(users).where(eq(users.email, 'admin@empresa.com'));
    const categoriesList = await db.select().from(categories);
    const subcategoriesList = await db.select().from(subcategories);

    if (!adminUser) {
      console.log('❌ Usuário admin não encontrado');
      return;
    }

    // Create sample tickets
    const sampleTickets = [
      {
        ticketNumber: 'TK-001',
        subject: 'Computador não liga',
        description: 'O computador da estação 15 não está ligando após queda de energia.',
        status: 'open',
        priority: 'high',
        categoryId: categoriesList.find(c => c.name === 'Hardware')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'Computadores')?.id,
        requesterName: 'João Silva',
        requesterEmail: 'joao.silva@empresa.com',
        requesterPhone: '(11) 99999-1234',
        createdBy: adminUser.id,
        requesterDepartmentId: 'dept-operacional',
        responsibleDepartmentId: 'dept-ti'
      },
      {
        ticketNumber: 'TK-002',
        subject: 'Problema no sistema ERP',
        description: 'Sistema ERP apresentando lentidão excessiva, impossível trabalhar.',
        status: 'in_progress',
        priority: 'critical',
        categoryId: categoriesList.find(c => c.name === 'Software')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'Sistema ERP')?.id,
        requesterName: 'Maria Santos',
        requesterEmail: 'maria.santos@empresa.com',
        requesterPhone: '(11) 99999-5678',
        createdBy: adminUser.id,
        assignedTo: adminUser.id,
        requesterDepartmentId: 'dept-financeiro',
        responsibleDepartmentId: 'dept-ti'
      },
      {
        ticketNumber: 'TK-003',
        subject: 'Impressora não funciona',
        description: 'Impressora HP do 2º andar não está imprimindo, display mostra erro.',
        status: 'open',
        priority: 'medium',
        categoryId: categoriesList.find(c => c.name === 'Hardware')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'Impressoras')?.id,
        requesterName: 'Carlos Oliveira',
        requesterEmail: 'carlos.oliveira@empresa.com',
        requesterPhone: '(11) 99999-9012',
        createdBy: adminUser.id,
        requesterDepartmentId: 'dept-rh',
        responsibleDepartmentId: 'dept-ti'
      },
      {
        ticketNumber: 'TK-004',
        subject: 'Dúvida sobre plano de saúde',
        description: 'Gostaria de incluir dependente no plano de saúde. Como proceder?',
        status: 'on_hold',
        priority: 'low',
        categoryId: categoriesList.find(c => c.name === 'Benefícios')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'Plano de Saúde')?.id,
        requesterName: 'Ana Costa',
        requesterEmail: 'ana.costa@empresa.com',
        requesterPhone: '(11) 99999-3456',
        createdBy: adminUser.id,
        pauseReason: 'Aguardando documentação do dependente',
        pausedAt: new Date(),
        requesterDepartmentId: 'dept-operacional',
        responsibleDepartmentId: 'dept-rh'
      },
      {
        ticketNumber: 'TK-005',
        subject: 'Email não recebe mensagens',
        description: 'Não estou recebendo emails desde ontem. Caixa de entrada vazia.',
        status: 'resolved',
        priority: 'medium',
        categoryId: categoriesList.find(c => c.name === 'Software')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'E-mail')?.id,
        requesterName: 'Pedro Ferreira',
        requesterEmail: 'pedro.ferreira@empresa.com',
        requesterPhone: '(11) 99999-7890',
        createdBy: adminUser.id,
        assignedTo: adminUser.id,
        resolvedAt: new Date(),
        requesterDepartmentId: 'dept-financeiro',
        responsibleDepartmentId: 'dept-ti'
      },
      {
        ticketNumber: 'TK-006',
        subject: 'Solicitação de pagamento fornecedor',
        description: 'Solicito urgente pagamento da empresa XYZ conforme NF 12345.',
        status: 'open',
        priority: 'high',
        categoryId: categoriesList.find(c => c.name === 'Pagamentos')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'Fornecedores')?.id,
        requesterName: 'Luiza Mendes',
        requesterEmail: 'luiza.mendes@empresa.com',
        requesterPhone: '(11) 99999-4567',
        createdBy: adminUser.id,
        requesterDepartmentId: 'dept-operacional',
        responsibleDepartmentId: 'dept-financeiro'
      },
      {
        ticketNumber: 'TK-007',
        subject: 'Problema na rede',
        description: 'Internet muito lenta, sites não carregam adequadamente.',
        status: 'in_progress',
        priority: 'medium',
        categoryId: categoriesList.find(c => c.name === 'Hardware')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'Rede')?.id,
        requesterName: 'Roberto Lima',
        requesterEmail: 'roberto.lima@empresa.com',
        requesterPhone: '(11) 99999-2345',
        createdBy: adminUser.id,
        assignedTo: adminUser.id,
        requesterDepartmentId: 'dept-ti',
        responsibleDepartmentId: 'dept-ti'
      },
      {
        ticketNumber: 'TK-008',
        subject: 'Vale refeição não funcionando',
        description: 'Cartão vale refeição foi recusado em vários estabelecimentos.',
        status: 'closed',
        priority: 'low',
        categoryId: categoriesList.find(c => c.name === 'Benefícios')?.id,
        subcategoryId: subcategoriesList.find(s => s.name === 'Vale Refeição')?.id,
        requesterName: 'Fernanda Silva',
        requesterEmail: 'fernanda.silva@empresa.com',
        requesterPhone: '(11) 99999-8901',
        createdBy: adminUser.id,
        resolvedAt: new Date(Date.now() - 86400000), // 1 day ago
        requesterDepartmentId: 'dept-rh',
        responsibleDepartmentId: 'dept-rh'
      }
    ];

    // Insert tickets
    for (const ticket of sampleTickets) {
      await db.insert(tickets).values(ticket).onConflictDoNothing();
    }

    console.log(`✅ ${sampleTickets.length} tickets de exemplo criados!`);

  } catch (error) {
    console.error('❌ Erro ao criar tickets de exemplo:', error);
    throw error;
  }
}