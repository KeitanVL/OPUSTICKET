import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { 
  HelpCircle, 
  MessageCircle, 
  Mail, 
  Phone, 
  Clock, 
  User,
  Settings,
  Ticket,
  BarChart3,
  Users,
  Shield,
  BookOpen,
  Video,
  FileText,
  Search,
  ChevronRight,
  ExternalLink,
  Send
} from 'lucide-react';

export default function HelpSupport() {
  const [searchQuery, setSearchQuery] = useState('');
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
    priority: 'medium'
  });

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Aqui seria implementada a lógica de envio do formulário
    console.log('Formulário de contato enviado:', contactForm);
    alert('Sua mensagem foi enviada com sucesso! Nossa equipe entrará em contato em breve.');
    setContactForm({ name: '', email: '', subject: '', message: '', priority: 'medium' });
  };

  const faqData = [
    {
      question: "Como criar um novo ticket?",
      answer: "Para criar um novo ticket, clique no botão 'Novo Ticket' no dashboard principal ou acesse o menu 'Criar Ticket'. Preencha os dados obrigatórios como título, descrição, categoria e prioridade."
    },
    {
      question: "Como acompanhar o status do meu ticket?",
      answer: "Acesse a página 'Tickets' no menu lateral para visualizar todos os seus tickets no formato Kanban. Os tickets são organizados por status: Aberto, Em Andamento, Pausado e Resolvido."
    },
    {
      question: "O que significa SLA e como funciona?",
      answer: "SLA (Service Level Agreement) é o acordo de nível de serviço que define o tempo máximo para resolução de tickets. O sistema calcula automaticamente o tempo restante e alerta quando há risco de violação."
    },
    {
      question: "Como alterar minha senha?",
      answer: "Acesse o menu 'Perfil' no canto superior direito, clique em 'Configurações' e depois em 'Alterar Senha'. Digite sua senha atual e a nova senha duas vezes."
    },
    {
      question: "Posso anexar arquivos aos tickets?",
      answer: "Sim! Ao criar ou editar um ticket, use a seção 'Anexos' para adicionar documentos, imagens ou outros arquivos relevantes ao seu chamado."
    },
    {
      question: "Como funciona o sistema de aprovações?",
      answer: "Tickets que requerem aprovação são enviados automaticamente para supervisores ou administradores. Você pode acompanhar o status na Central de Aprovações."
    },
    {
      question: "O que fazer se esquecer minha senha?",
      answer: "Na tela de login, clique em 'Esqueci minha senha' e siga as instruções para receber um link de recuperação por e-mail."
    },
    {
      question: "Como alterar a prioridade de um ticket?",
      answer: "Apenas usuários com permissão (supervisores e administradores) podem alterar a prioridade. Acesse o ticket e clique em 'Editar' para modificar a prioridade."
    }
  ];

  const guiaRapido = [
    {
      icon: <Ticket className="h-6 w-6" />,
      title: "Criar Ticket",
      description: "Abra um novo chamado de suporte",
      steps: ["Clique em 'Novo Ticket'", "Preencha título e descrição", "Selecione categoria e prioridade", "Clique em 'Criar Ticket'"]
    },
    {
      icon: <User className="h-6 w-6" />,
      title: "Gerenciar Perfil",
      description: "Atualize suas informações pessoais",
      steps: ["Acesse menu 'Perfil'", "Edite informações desejadas", "Clique em 'Salvar Alterações'"]
    },
    {
      icon: <BarChart3 className="h-6 w-6" />,
      title: "Visualizar Relatórios",
      description: "Acesse estatísticas e métricas",
      steps: ["Vá para 'Analytics'", "Selecione período desejado", "Visualize gráficos e dados"]
    },
    {
      icon: <Settings className="h-6 w-6" />,
      title: "Configurações",
      description: "Personalize o sistema",
      steps: ["Acesse 'Configurações'", "Escolha suas preferências", "Aplique as alterações"]
    }
  ];

  const videoTutorials = [
    { title: "Introdução ao TicketFlow Pro", duration: "5:30", url: "#" },
    { title: "Como criar seu primeiro ticket", duration: "3:45", url: "#" },
    { title: "Navegando pelo Dashboard", duration: "4:15", url: "#" },
    { title: "Gerenciando aprovações", duration: "6:20", url: "#" },
    { title: "Relatórios e Analytics", duration: "7:10", url: "#" }
  ];

  const filteredFAQ = faqData.filter(faq => 
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-6 space-y-8 max-w-7xl">
        {/* Header */}
        <div className="text-center space-y-4 py-8">
          <div className="flex items-center justify-center space-x-3">
            <HelpCircle className="h-10 w-10 text-[#2c4257]" />
            <h1 className="text-4xl font-bold text-[#2c4257] dark:text-white">
              Ajuda & Suporte
            </h1>
          </div>
          <p className="text-lg text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">
            Encontre respostas rápidas, tutoriais e entre em contato conosco para obter suporte especializado
          </p>
        </div>

        {/* Search Bar */}
        <div className="max-w-2xl mx-auto mb-8">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
            <Input
              placeholder="Buscar por ajuda, tutoriais, perguntas frequentes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 py-6 text-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* FAQ Section */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <MessageCircle className="h-6 w-6 text-[#2c4257]" />
                <span>Perguntas Frequentes</span>
              </CardTitle>
              <CardDescription>
                Respostas para as dúvidas mais comuns sobre o sistema
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Accordion type="single" collapsible className="w-full">
                {filteredFAQ.map((faq, index) => (
                  <AccordionItem key={index} value={`item-${index}`}>
                    <AccordionTrigger className="text-left">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-gray-600 dark:text-gray-300">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
              
              {filteredFAQ.length === 0 && searchQuery && (
                <div className="text-center py-8 text-gray-500">
                  <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nenhuma pergunta encontrada para "{searchQuery}"</p>
                  <p className="text-sm mt-2">Tente usar palavras-chave diferentes ou entre em contato conosco</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Guide */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BookOpen className="h-6 w-6 text-[#2c4257]" />
                <span>Guia Rápido</span>
              </CardTitle>
              <CardDescription>
                Passos básicos para usar o sistema eficientemente
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {guiaRapido.map((guia, index) => (
                  <div key={index} className="border rounded-lg p-6 space-y-4 hover:shadow-md transition-shadow bg-card">
                    <div className="flex items-start space-x-4">
                      <div className="p-3 bg-[#2c4257]/10 rounded-lg text-[#2c4257] flex-shrink-0">
                        {guia.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-lg mb-2">{guia.title}</h4>
                        <p className="text-sm text-gray-600 dark:text-gray-300">{guia.description}</p>
                      </div>
                    </div>
                    <div className="space-y-1">
                      {guia.steps.map((step, stepIndex) => (
                        <div key={stepIndex} className="flex items-center space-x-2 text-sm">
                          <span className="flex-shrink-0 w-5 h-5 bg-[#2c4257] text-white rounded-full flex items-center justify-center text-xs">
                            {stepIndex + 1}
                          </span>
                          <span className="text-gray-600 dark:text-gray-300">{step}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Video Tutorials */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Video className="h-6 w-6 text-[#2c4257]" />
                <span>Tutoriais em Vídeo</span>
              </CardTitle>
              <CardDescription>
                Aprenda através de vídeos explicativos
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {videoTutorials.map((video, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg hover:shadow-sm transition-shadow">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-red-100 rounded-lg">
                        <Video className="h-5 w-5 text-red-600" />
                      </div>
                      <div>
                        <h4 className="font-medium">{video.title}</h4>
                        <div className="flex items-center space-x-2 text-sm text-gray-500">
                          <Clock className="h-4 w-4" />
                          <span>{video.duration}</span>
                        </div>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm">
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Contact Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Phone className="h-6 w-6 text-[#2c4257]" />
                <span>Entre em Contato</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <Mail className="h-5 w-5 text-gray-500" />
                  <div>
                    <p className="font-medium">E-mail</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300">suporte@grupoopus.com.br</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <Phone className="h-5 w-5 text-gray-500" />
                  <div>
                    <p className="font-medium">Telefone</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300">(11) 3000-0000</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <Clock className="h-5 w-5 text-gray-500" />
                  <div>
                    <p className="font-medium">Horário de Atendimento</p>
                    <p className="text-sm text-gray-600 dark:text-gray-300">Seg-Sex: 8h às 18h</p>
                  </div>
                </div>
              </div>
              
              <Separator />
              
              <form onSubmit={handleContactSubmit} className="space-y-3">
                <Input
                  placeholder="Seu nome"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({...contactForm, name: e.target.value})}
                  required
                />
                <Input
                  type="email"
                  placeholder="Seu e-mail"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({...contactForm, email: e.target.value})}
                  required
                />
                <Input
                  placeholder="Assunto"
                  value={contactForm.subject}
                  onChange={(e) => setContactForm({...contactForm, subject: e.target.value})}
                  required
                />
                <Textarea
                  placeholder="Descreva sua dúvida ou problema..."
                  value={contactForm.message}
                  onChange={(e) => setContactForm({...contactForm, message: e.target.value})}
                  rows={3}
                  required
                />
                <div className="flex space-x-2">
                  <Badge 
                    variant={contactForm.priority === 'low' ? 'default' : 'secondary'}
                    className="cursor-pointer"
                    onClick={() => setContactForm({...contactForm, priority: 'low'})}
                  >
                    Baixa
                  </Badge>
                  <Badge 
                    variant={contactForm.priority === 'medium' ? 'default' : 'secondary'}
                    className="cursor-pointer"
                    onClick={() => setContactForm({...contactForm, priority: 'medium'})}
                  >
                    Média
                  </Badge>
                  <Badge 
                    variant={contactForm.priority === 'high' ? 'default' : 'secondary'}
                    className="cursor-pointer"
                    onClick={() => setContactForm({...contactForm, priority: 'high'})}
                  >
                    Alta
                  </Badge>
                </div>
                <Button type="submit" className="w-full bg-[#2c4257] hover:bg-[#1e2f3f]">
                  <Send className="h-4 w-4 mr-2" />
                  Enviar Mensagem
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Quick Links */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <ExternalLink className="h-6 w-6 text-[#2c4257]" />
                <span>Links Úteis</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <a href="/profile" className="flex items-center justify-between p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <div className="flex items-center space-x-2">
                  <User className="h-4 w-4 text-gray-500" />
                  <span>Meu Perfil</span>
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </a>
              <a href="/settings" className="flex items-center justify-between p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <div className="flex items-center space-x-2">
                  <Settings className="h-4 w-4 text-gray-500" />
                  <span>Configurações</span>
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </a>
              <a href="/tickets" className="flex items-center justify-between p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <div className="flex items-center space-x-2">
                  <Ticket className="h-4 w-4 text-gray-500" />
                  <span>Meus Tickets</span>
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </a>
              <a href="/analytics" className="flex items-center justify-between p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <div className="flex items-center space-x-2">
                  <BarChart3 className="h-4 w-4 text-gray-500" />
                  <span>Relatórios</span>
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </a>
            </CardContent>
          </Card>

          {/* System Status */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Shield className="h-6 w-6 text-green-600" />
                <span>Status do Sistema</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm">Servidor Principal</span>
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-800 dark:text-white">
                    Online
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Base de Dados</span>
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-800 dark:text-white">
                    Conectado
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">E-mail</span>
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-800 dark:text-white">
                    Funcionando
                  </Badge>
                </div>
                <Separator />
                <p className="text-xs text-gray-500 text-center">
                  Última verificação: há 2 minutos
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
        </div>
      </div>
    </div>
  );
}