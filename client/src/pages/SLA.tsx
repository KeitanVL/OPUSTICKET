import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { AlertTriangle, Clock, TrendingUp, Target, Users, Activity, Zap, ArrowUp, Filter, Eye } from 'lucide-react';
import TicketDetailModal from '@/components/TicketDetailModal';
import { useToast } from '@/hooks/use-toast';

export default function SLA() {
  const { toast } = useToast();
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'critical' | 'at_risk' | 'violated'>('all');

  // Buscar dados reais
  const { data: tickets = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/tickets'],
  });

  const { data: departments = [] } = useQuery<any[]>({
    queryKey: ['/api/departments'],
  });

  const { data: users = [] } = useQuery<any[]>({
    queryKey: ['/api/users'],
  });

  // Calcular métricas em tempo real
  const activeTickets = tickets.filter((t: any) => ['open', 'in_progress', 'pending'].includes(t.status));
  const criticalTickets = activeTickets.filter((t: any) => t.slaStatus === 'violated');
  const atRiskTickets = activeTickets.filter((t: any) => t.slaStatus === 'at_risk');
  const metTickets = activeTickets.filter((t: any) => t.slaStatus === 'met');
  
  const slaCompliance = activeTickets.length > 0 ? 
    ((metTickets.length / activeTickets.length) * 100).toFixed(1) : '100';

  // Filtrar tickets baseado no filtro ativo
  const filteredTickets = activeTickets.filter((ticket: any) => {
    switch (activeFilter) {
      case 'critical': return ticket.slaStatus === 'violated';
      case 'at_risk': return ticket.slaStatus === 'at_risk';
      case 'violated': return ticket.slaStatus === 'violated';
      default: return true;
    }
  }).sort((a: any, b: any) => {
    // Priorizar críticos primeiro
    if (a.slaStatus === 'violated' && b.slaStatus !== 'violated') return -1;
    if (b.slaStatus === 'violated' && a.slaStatus !== 'violated') return 1;
    if (a.slaStatus === 'at_risk' && b.slaStatus === 'met') return -1;
    if (b.slaStatus === 'at_risk' && a.slaStatus === 'met') return 1;
    
    // Depois por tempo restante
    const aRemaining = a.slaHoursRemaining || 0;
    const bRemaining = b.slaHoursRemaining || 0;
    return aRemaining - bRemaining;
  });

  const openTicketModal = (ticketId: string) => {
    setSelectedTicketId(ticketId);
    setIsTicketModalOpen(true);
  };

  const formatTimeRemaining = (hoursRemaining: number) => {
    if (hoursRemaining <= 0) {
      const hoursViolated = Math.abs(hoursRemaining);
      return `${hoursViolated.toFixed(1)}h vencido`;
    }
    
    const hours = Math.floor(hoursRemaining);
    const minutes = Math.floor((hoursRemaining - hours) * 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes}m`;
    }
  };

  const getSlaColor = (status: string) => {
    switch (status) {
      case 'violated': return 'bg-red-500';
      case 'at_risk': return 'bg-yellow-500';
      default: return 'bg-green-500';
    }
  };

  const getSlaProgress = (ticket: any) => {
    if (!ticket.slaHoursTotal || ticket.slaHoursTotal <= 0) return 0;
    if (ticket.slaHoursRemaining <= 0) return 100;
    
    const elapsed = ticket.slaHoursTotal - ticket.slaHoursRemaining;
    return Math.min(100, (elapsed / ticket.slaHoursTotal) * 100);
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-6"></div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
          <div className="h-96 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-slate-800 min-h-screen">
      {/* Header com cores OPUS */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-[#2c4257] via-[#4a6b85] to-[#6b8fb0] bg-clip-text text-transparent">
            Monitoramento SLA
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Centro de comando para controle de SLA e ações críticas
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
          <span className="text-sm text-slate-600 dark:text-slate-400">Atualização em tempo real</span>
        </div>
      </div>


      {/* Métricas Principais */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {/* Compliance SLA - Card com cores OPUS */}
        <div className="bg-gradient-to-br from-white to-green-50 dark:bg-gradient-to-br dark:from-slate-800 dark:to-green-900/20 rounded-xl p-6 border-2 border-[#4a6b85] dark:border-[#6b8fb0] shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#2c4257] dark:text-slate-400">Compliance SLA</p>
              <p className="text-3xl font-bold bg-gradient-to-r from-[#2c4257] to-[#4a6b85] bg-clip-text text-transparent mt-1">{slaCompliance}%</p>
            </div>
            <div className="w-12 h-12 bg-gradient-to-br from-[#4a6b85]/20 to-[#6b8fb0]/30 rounded-lg flex items-center justify-center">
              <Target className="w-6 h-6 text-[#2c4257] dark:text-[#6b8fb0]" />
            </div>
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-[#2c4257] dark:text-slate-400">Meta: 95%</span>
              <span className={`font-medium ${parseFloat(slaCompliance) >= 95 ? 'text-green-600' : 'text-red-600'}`}>
                {parseFloat(slaCompliance) >= 95 ? '✓ Meta alcançada' : '⚠ Abaixo da meta'}
              </span>
            </div>
            <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
              <div 
                className="h-2 rounded-full bg-gradient-to-r from-[#4a6b85] to-[#6b8fb0] transition-all duration-300"
                style={{ width: `${parseFloat(slaCompliance)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tickets Críticos - Card com cores OPUS */}
        <div className="bg-gradient-to-br from-white to-red-50 dark:bg-gradient-to-br dark:from-slate-800 dark:to-red-900/20 rounded-xl p-6 border-2 border-red-200 dark:border-red-800 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Críticos</p>
              <p className="text-3xl font-bold text-red-600 dark:text-red-400 mt-1">{criticalTickets.length}</p>
            </div>
            <div className="w-12 h-12 bg-gradient-to-br from-red-100 to-red-200 dark:from-red-900/30 dark:to-red-800/40 rounded-lg flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
            </div>
          </div>
        </div>

        {/* Em Risco - Card com cores OPUS */}
        <div className="bg-gradient-to-br from-white to-orange-50 dark:bg-gradient-to-br dark:from-slate-800 dark:to-orange-900/20 rounded-xl p-6 border-2 border-orange-200 dark:border-orange-800 shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#2c4257] dark:text-slate-400">Em Risco</p>
              <p className="text-3xl font-bold text-orange-600 dark:text-orange-400 mt-1">{atRiskTickets.length}</p>
            </div>
            <div className="w-12 h-12 bg-gradient-to-br from-orange-100 to-orange-200 dark:from-orange-900/30 dark:to-orange-800/40 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-orange-600 dark:text-orange-400" />
            </div>
          </div>
          {atRiskTickets.length > 0 && (
            <div className="mt-4">
              <Button 
                onClick={() => setActiveFilter('at_risk')}
                className="w-full bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-semibold border-none shadow-md"
                size="sm"
              >
                <Activity className="w-4 h-4 mr-2" />
                Monitorar ({atRiskTickets.length})
              </Button>
            </div>
          )}
        </div>

        {/* Total Ativos - Card com cores OPUS */}
        <div className="bg-gradient-to-br from-white to-blue-50 dark:bg-gradient-to-br dark:from-slate-800 dark:to-blue-900/20 rounded-xl p-6 border-2 border-[#6b8fb0] dark:border-[#4a6b85] shadow-lg">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-[#2c4257] dark:text-slate-400">Tickets Ativos</p>
              <p className="text-3xl font-bold bg-gradient-to-r from-[#4a6b85] to-[#6b8fb0] bg-clip-text text-transparent mt-1">{activeTickets.length}</p>
            </div>
            <div className="w-12 h-12 bg-gradient-to-br from-[#6b8fb0]/20 to-[#4a6b85]/30 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-[#2c4257] dark:text-[#6b8fb0]" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-sm">
              <span className="text-green-600 dark:text-green-400 font-medium">{metTickets.length}</span>
              <span className="text-[#2c4257] dark:text-slate-400"> dentro do SLA</span>
            </div>
          </div>
        </div>
      </div>

      {/* Alertas Críticos */}
      {criticalTickets.length > 0 && (
        <Alert className="border-red-200 bg-red-50 dark:bg-red-950/20">
          <AlertTriangle className="h-5 w-5 text-red-600" />
          <AlertDescription className="text-red-800 dark:text-red-300">
            <strong>Atenção!</strong> {criticalTickets.length} ticket(s) com SLA violado precisam de ação imediata.
            <Button 
              onClick={() => setActiveFilter('critical')}
              variant="link" 
              className="p-0 h-auto text-red-800 dark:text-red-300 ml-2 underline"
            >
              Ver tickets críticos →
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Filtros e Lista */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg">
        {/* Header dos Filtros */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Tickets por SLA
            </h2>
            <div className="flex items-center space-x-2">
              <Filter className="w-4 h-4 text-slate-500" />
              <span className="text-sm text-slate-500">Filtros:</span>
            </div>
          </div>

          {/* Botões de Filtro */}
          <div className="flex items-center space-x-3 mt-4">
            {[
              { key: 'all', label: 'Todos', count: activeTickets.length, color: 'bg-slate-100 text-slate-700' },
              { key: 'critical', label: 'Críticos', count: criticalTickets.length, color: 'bg-red-100 text-red-700' },
              { key: 'at_risk', label: 'Em Risco', count: atRiskTickets.length, color: 'bg-yellow-100 text-yellow-700' },
            ].map(filter => (
              <button
                key={filter.key}
                onClick={() => setActiveFilter(filter.key as any)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeFilter === filter.key
                    ? filter.color + ' shadow-md scale-105'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-slate-700 dark:text-slate-400 dark:hover:bg-slate-600'
                }`}
              >
                {filter.label} ({filter.count})
              </button>
            ))}
          </div>
        </div>

        {/* Lista de Tickets */}
        <div className="p-6">
          {filteredTickets.length === 0 ? (
            <div className="text-center py-12">
              <Target className="w-16 h-16 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100 mb-2">
                {activeFilter === 'all' ? 'Nenhum ticket ativo' : 'Nenhum ticket nesta categoria'}
              </h3>
              <p className="text-slate-600 dark:text-slate-400">
                {activeFilter === 'critical' && 'Ótimo! Não há tickets com SLA violado.'}
                {activeFilter === 'at_risk' && 'Perfeito! Nenhum ticket em risco no momento.'}
                {activeFilter === 'all' && 'Todos os tickets foram resolvidos.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTickets.map((ticket: any) => (
                <div
                  key={ticket.id}
                  className={`border rounded-xl p-6 transition-all duration-200 hover:shadow-lg cursor-pointer ${
                    ticket.slaStatus === 'violated'
                      ? 'border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800'
                      : ticket.slaStatus === 'at_risk'
                      ? 'border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20 dark:border-yellow-800'
                      : 'border-slate-200 bg-slate-50 dark:bg-slate-750 dark:border-slate-700'
                  }`}
                  onClick={() => openTicketModal(ticket.id)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      {/* Header do Ticket */}
                      <div className="flex items-center space-x-3 mb-3">
                        <Badge variant="outline" className="font-mono text-xs">
                          {ticket.ticketNumber}
                        </Badge>
                        <Badge 
                          className={`${
                            ticket.priority === 'critical' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300' :
                            ticket.priority === 'high' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300' :
                            ticket.priority === 'medium' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300' :
                            'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {ticket.priority === 'critical' ? 'Crítica' :
                           ticket.priority === 'high' ? 'Alta' :
                           ticket.priority === 'medium' ? 'Média' : 'Baixa'}
                        </Badge>
                        {ticket.slaStatus === 'violated' && (
                          <div className="flex items-center space-x-1 text-red-600">
                            <AlertTriangle className="w-4 h-4" />
                            <span className="text-xs font-medium">SLA VIOLADO</span>
                          </div>
                        )}
                      </div>

                      {/* Título e Descrição */}
                      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
                        {ticket.subject}
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 text-sm mb-4 line-clamp-2">
                        {ticket.description}
                      </p>

                      {/* Informações do Ticket */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Solicitante:</span>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {ticket.requesterName || ticket.createdByUser?.name || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Categoria:</span>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {ticket.categoryName || 'N/A'}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Status:</span>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {ticket.status === 'open' ? 'Aberto' :
                             ticket.status === 'in_progress' ? 'Em Andamento' :
                             ticket.status === 'pending' ? 'Pendente' : 'Resolvido'}
                          </p>
                        </div>
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Criado em:</span>
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {new Date(ticket.createdAt).toLocaleDateString('pt-BR')}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* SLA Info */}
                    <div className="ml-6 text-right">
                      <div className="mb-2">
                        <span className="text-sm text-slate-500 dark:text-slate-400 block">Tempo Restante</span>
                        <span className={`text-lg font-bold ${
                          ticket.slaStatus === 'violated' ? 'text-red-600 dark:text-red-400' :
                          ticket.slaStatus === 'at_risk' ? 'text-yellow-600 dark:text-yellow-400' :
                          'text-green-600 dark:text-green-400'
                        }`}>
                          {formatTimeRemaining(ticket.slaHoursRemaining || 0)}
                        </span>
                      </div>

                      {/* Barra de Progresso SLA */}
                      <div className="w-32">
                        <div className="flex justify-between text-xs text-slate-500 mb-1">
                          <span>SLA</span>
                          <span>{getSlaProgress(ticket).toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full transition-all duration-300 ${getSlaColor(ticket.slaStatus)}`}
                            style={{ width: `${Math.min(getSlaProgress(ticket), 100)}%` }}
                          />
                        </div>
                      </div>

                      {/* Botões de Ação */}
                      <div className="mt-3 space-y-2">
                        {ticket.slaStatus === 'violated' ? (
                          <Button
                            onClick={(e) => {
                              e.stopPropagation();
                              openTicketModal(ticket.id);
                            }}
                            size="sm"
                            className="w-full bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white font-semibold border-none shadow-md"
                          >
                            <Zap className="w-4 h-4 mr-2" />
                            🚨 Ação Imediata
                          </Button>
                        ) : null}
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            openTicketModal(ticket.id);
                          }}
                          size="sm"
                          className="w-full"
                          variant={ticket.slaStatus === 'violated' ? 'outline' : 'default'}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          Ver Detalhes
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal de Detalhes */}
      <TicketDetailModal
        isOpen={isTicketModalOpen}
        onClose={() => {
          setIsTicketModalOpen(false);
          setSelectedTicketId(null);
        }}
        ticketId={selectedTicketId || ''}
      />
    </div>
  );
}