import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Download, BarChart3, PieChart, Users, Clock, Target, Filter, Star } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LineChart, Line, BarChart, Bar, PieChart as RechartsPieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';


export default function ReportsNew() {
  const [dateRange, setDateRange] = useState({
    startDate: '2024-01-01',
    endDate: new Date().toISOString().split('T')[0]
  });
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedPriority, setSelectedPriority] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Query para obter departamentos
  const { data: departments = [] } = useQuery<any[]>({
    queryKey: ["/api/departments"],
  });

  // Query para obter usuários
  const { data: users = [] } = useQuery<any[]>({
    queryKey: ["/api/users"],
  });

  // Queries para relatórios com dados reais conectados ao banco
  const { data: slaAnalysis, isLoading: loadingSlaAnalysis } = useQuery({
    queryKey: ["/api/reports/sla-analysis"],
    queryFn: () => 
      fetch(`/api/reports/sla-analysis`)
        .then(res => res.json())
        .then(data => {
          console.log('SLA Analysis data received:', data);
          return data;
        }),
  });

  const { data: departmentPerformance = [], isLoading: loadingDeptPerf } = useQuery({
    queryKey: ["/api/reports/department-performance", dateRange.startDate, dateRange.endDate],
    queryFn: () => 
      fetch(`/api/reports/department-performance?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`)
        .then(res => res.json()),
  });

  const { data: userPerformanceData = [], isLoading: loadingUserPerf } = useQuery({
    queryKey: ["/api/reports/user-performance", dateRange.startDate, dateRange.endDate, selectedDepartment],
    queryFn: () => 
      fetch(`/api/reports/user-performance?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}&departmentId=${selectedDepartment}`)
        .then(res => res.json()),
  });

  // Ensure userPerformance is always an array
  const userPerformance = Array.isArray(userPerformanceData) ? userPerformanceData : [];

  const { data: resolutionTimeAnalysis, isLoading: loadingResTime } = useQuery({
    queryKey: ["/api/reports/resolution-time-analysis", dateRange.startDate, dateRange.endDate, selectedDepartment],
    queryFn: () => 
      fetch(`/api/reports/resolution-time-analysis?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}&departmentId=${selectedDepartment}`)
        .then(res => res.json()),
  });

  const { data: ticketVolumeTrends, isLoading: loadingVolumeTrends } = useQuery({
    queryKey: ["/api/reports/ticket-volume-trends", dateRange.startDate, dateRange.endDate],
    queryFn: () => 
      fetch(`/api/reports/ticket-volume-trends?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`)
        .then(res => res.json()),
  });

  const { data: ticketVolumeMonthly, isLoading: loadingVolumeMonthly } = useQuery({
    queryKey: ["/api/reports/ticket-volume-monthly", dateRange.startDate, dateRange.endDate],
    queryFn: () => 
      fetch(`/api/reports/ticket-volume-monthly?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`)
        .then(res => res.json()),
  });

  const { data: satisfactionAnalysis, isLoading: loadingSatisfaction } = useQuery({
    queryKey: ["/api/reports/satisfaction-analysis", dateRange.startDate, dateRange.endDate],
    queryFn: () => 
      fetch(`/api/reports/satisfaction-analysis?startDate=${dateRange.startDate}&endDate=${dateRange.endDate}`)
        .then(res => res.json()),
  });

  // Nova query para distribuição por status usando dados reais
  const { data: statusDistribution = [], isLoading: loadingStatusDistribution } = useQuery({
    queryKey: ["/api/reports/status-distribution", selectedDepartment],
    queryFn: () => 
      fetch(`/api/reports/status-distribution?departmentId=${selectedDepartment}`)
        .then(res => res.json()),
  });

  const { data: agingAnalysis, isLoading: loadingAging } = useQuery({
    queryKey: ["/api/reports/aging-analysis"],
    queryFn: () => 
      fetch(`/api/reports/aging-analysis`)
        .then(res => res.json()),
  });

  const { data: priorityDistribution, isLoading: loadingPriority } = useQuery({
    queryKey: ["/api/reports/priority-distribution"],
    queryFn: () => 
      fetch(`/api/reports/priority-distribution`)
        .then(res => res.json()),
  });

  const { data: filteredTickets = [], isLoading: loadingTickets } = useQuery({
    queryKey: ["/api/reports/filtered-tickets", dateRange.startDate, dateRange.endDate, selectedDepartment, selectedPriority, selectedStatus],
    queryFn: () => {
      const params = new URLSearchParams({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        departmentId: selectedDepartment,
        priority: selectedPriority,
        status: selectedStatus,
      });
      return fetch(`/api/reports/filtered-tickets?${params}`)
        .then(res => res.json());
    },
  });

  const COLORS = ['#3b82f6', '#ef4444', '#eab308', '#22c55e'];

  // Funções de exportação
  const exportToPDF = () => {
    window.print();
  };

  const exportToExcel = () => {
    // Preparar dados para Excel
    const data = filteredTickets || [];
    const headers = ['ID', 'Título', 'Status', 'Prioridade', 'Departamento', 'Criado em', 'Atualizado em'];
    
    let csvContent = headers.join(',') + '\n';
    data.forEach((ticket: any) => {
      const row = [
        ticket.id,
        `"${ticket.title || ''}"`,
        ticket.status || '',
        ticket.priority || '',
        ticket.departmentName || '',
        new Date(ticket.createdAt).toLocaleDateString('pt-BR'),
        new Date(ticket.updatedAt).toLocaleDateString('pt-BR')
      ];
      csvContent += row.join(',') + '\n';
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `relatorio-tickets-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Relatórios Avançados</h1>
          <p className="text-gray-600 mt-2">Análises detalhadas e insights sobre o desempenho do sistema</p>
        </div>
        <div className="flex items-center space-x-3">
          <Button variant="outline" onClick={exportToPDF}>
            <Download className="w-4 h-4 mr-2" />
            Exportar PDF
          </Button>
          <Button variant="outline" onClick={exportToExcel}>
            <Download className="w-4 h-4 mr-2" />
            Exportar Excel
          </Button>
        </div>
      </div>

      {/* Filtros Funcionais */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Filter className="w-5 h-5" />
            <span>Filtros de Análise</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Data Início</label>
              <input
                type="date"
                value={dateRange.startDate}
                onChange={(e) => setDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Data Fim</label>
              <input
                type="date"
                value={dateRange.endDate}
                onChange={(e) => setDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Departamento</label>
              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos os departamentos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os departamentos</SelectItem>
                  {departments.map((dept: any) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Prioridade</label>
              <Select value={selectedPriority} onValueChange={setSelectedPriority}>
                <SelectTrigger>
                  <SelectValue placeholder="Todas as prioridades" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as prioridades</SelectItem>
                  <SelectItem value="critical">Crítica</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                  <SelectItem value="medium">Média</SelectItem>
                  <SelectItem value="low">Baixa</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700 mb-1 block">Status</label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Todos os status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value="open">Aberto</SelectItem>
                  <SelectItem value="in_progress">Em Progresso</SelectItem>
                  <SelectItem value="resolved">Resolvido</SelectItem>
                  <SelectItem value="closed">Fechado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs dos Relatórios */}
      <Tabs defaultValue="sla" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 lg:grid-cols-7">
          <TabsTrigger value="sla">SLA</TabsTrigger>
          <TabsTrigger value="daily">Chamados/Dia</TabsTrigger>
          <TabsTrigger value="aging">Envelhecimento</TabsTrigger>
          <TabsTrigger value="departments">Departamentos</TabsTrigger>
          <TabsTrigger value="users">Usuários</TabsTrigger>
          <TabsTrigger value="satisfaction">Satisfação</TabsTrigger>
          <TabsTrigger value="overview">Visão Geral</TabsTrigger>
        </TabsList>

        {/* Tab SLA */}
        <TabsContent value="sla">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Target className="w-5 h-5" />
                  <span>Cumprimento de SLA</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingSlaAnalysis ? (
                  <div className="text-center py-4">Carregando dados...</div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                      <div>
                        <div className="text-2xl font-bold text-green-600">
                          {slaAnalysis?.overallCompliance || 0}%
                        </div>
                        <div className="text-sm text-green-700">SLA Cumprido</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm text-gray-600">
                          {slaAnalysis?.compliantTickets || 0} de {slaAnalysis?.totalTickets || 0} tickets
                        </div>
                        <Progress value={slaAnalysis?.overallCompliance || 0} className="w-20 mt-1" />
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm">Crítico (4h)</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">
                            {slaAnalysis?.priorityBreakdown?.critical?.compliance || 0}%
                          </span>
                          <Progress 
                            value={slaAnalysis?.priorityBreakdown?.critical?.compliance || 0} 
                            className="w-16" 
                          />
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm">Alto (8h)</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">
                            {slaAnalysis?.priorityBreakdown?.high?.compliance || 0}%
                          </span>
                          <Progress 
                            value={slaAnalysis?.priorityBreakdown?.high?.compliance || 0} 
                            className="w-16" 
                          />
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm">Médio (24h)</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">
                            {slaAnalysis?.priorityBreakdown?.medium?.compliance || 0}%
                          </span>
                          <Progress 
                            value={slaAnalysis?.priorityBreakdown?.medium?.compliance || 0} 
                            className="w-16" 
                          />
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm">Baixo (72h)</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-sm font-medium">
                            {slaAnalysis?.priorityBreakdown?.low?.compliance || 0}%
                          </span>
                          <Progress 
                            value={slaAnalysis?.priorityBreakdown?.low?.compliance || 0} 
                            className="w-16" 
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tickets em Risco de SLA</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingSlaAnalysis ? (
                  <div className="text-center py-4">Carregando dados...</div>
                ) : slaAnalysis?.ticketsAtRisk?.length > 0 ? (
                  <div className="space-y-3">
                    {slaAnalysis.ticketsAtRisk.map((ticket: any, index: number) => (
                      <div key={index} className={`p-3 border rounded-lg ${
                        ticket.remainingHours < 2 ? 'bg-red-50 border-red-200' :
                        ticket.remainingHours < 8 ? 'bg-orange-50 border-orange-200' :
                        'bg-yellow-50 border-yellow-200'
                      }`}>
                        <div className="flex justify-between items-start">
                          <div>
                            <div className={`font-medium ${
                              ticket.remainingHours < 2 ? 'text-red-800' :
                              ticket.remainingHours < 8 ? 'text-orange-800' :
                              'text-yellow-800'
                            }`}>
                              {ticket.ticketNumber}
                            </div>
                            <div className={`text-sm ${
                              ticket.remainingHours < 2 ? 'text-red-600' :
                              ticket.remainingHours < 8 ? 'text-orange-600' :
                              'text-yellow-600'
                            }`}>
                              {ticket.title}
                            </div>
                          </div>
                          <Badge variant={
                            ticket.remainingHours < 2 ? 'destructive' :
                            ticket.remainingHours < 8 ? 'secondary' :
                            'outline'
                          }>
                            {ticket.remainingHours}h restantes
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Target className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>Nenhum ticket em risco de SLA</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Chamados por Dia */}
        <TabsContent value="daily">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Calendar className="w-5 h-5" />
                  <span>Volume de Chamados por Dia</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingVolumeTrends ? (
                  <div className="text-center py-8">Carregando dados...</div>
                ) : (
                  <div className="space-y-6">
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={ticketVolumeTrends?.dailyData || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 12 }} />
                          <YAxis tick={{ fill: "#6b7280", fontSize: 12 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="created" fill="#3b82f6" name="Criados" />
                          <Bar dataKey="resolved" fill="#22c55e" name="Resolvidos" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center p-4 bg-blue-50 rounded-lg">
                        <div className="text-2xl font-bold text-blue-600">
                          {ticketVolumeTrends?.summary?.totalWeek || 0}
                        </div>
                        <div className="text-sm text-blue-700">Total Semanal</div>
                      </div>
                      <div className="text-center p-4 bg-green-50 rounded-lg">
                        <div className="text-2xl font-bold text-green-600">
                          {ticketVolumeTrends?.summary?.totalResolved || 0}
                        </div>
                        <div className="text-sm text-green-700">Resolvidos</div>
                      </div>
                      <div className="text-center p-4 bg-orange-50 rounded-lg">
                        <div className="text-2xl font-bold text-orange-600">
                          {ticketVolumeTrends?.summary?.dailyAverage || 0}
                        </div>
                        <div className="text-sm text-orange-700">Média Diária</div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Calendar className="w-5 h-5" />
                  <span>Volume de Chamados por Mês</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingVolumeMonthly ? (
                  <div className="text-center py-8">Carregando dados...</div>
                ) : (
                  <div className="space-y-6">
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={ticketVolumeMonthly?.monthlyData || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis dataKey="month" tick={{ fill: "#6b7280", fontSize: 12 }} />
                          <YAxis tick={{ fill: "#6b7280", fontSize: 12 }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="created" fill="#3b82f6" name="Criados" />
                          <Bar dataKey="resolved" fill="#22c55e" name="Resolvidos" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center p-4 bg-blue-50 rounded-lg">
                        <div className="text-2xl font-bold text-blue-600">
                          {ticketVolumeMonthly?.summary?.totalSemester || 0}
                        </div>
                        <div className="text-sm text-blue-700">Total Semestral</div>
                      </div>
                      <div className="text-center p-4 bg-green-50 rounded-lg">
                        <div className="text-2xl font-bold text-green-600">
                          {ticketVolumeMonthly?.summary?.totalResolved || 0}
                        </div>
                        <div className="text-sm text-green-700">Resolvidos</div>
                      </div>
                      <div className="text-center p-4 bg-orange-50 rounded-lg">
                        <div className="text-2xl font-bold text-orange-600">
                          {ticketVolumeMonthly?.summary?.monthlyAverage || 0}
                        </div>
                        <div className="text-sm text-orange-700">Média Mensal</div>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Envelhecimento */}
        <TabsContent value="aging">
          <div className="space-y-6">
            {/* Info Card */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <Clock className="w-10 h-10 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Análise de Envelhecimento
                  </h3>
                  <p className="text-sm text-gray-600 mb-3">
                    Este relatório analisa o tempo de vida dos tickets ativos no sistema, 
                    excluindo tickets já resolvidos ou fechados.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                      <div className="text-sm text-gray-600 mb-1">Total de Tickets</div>
                      <div className="text-3xl font-bold text-gray-900">{filteredTickets.length || 0}</div>
                      <div className="text-xs text-gray-500 mt-1">Todos os status</div>
                    </div>
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                      <div className="text-sm text-gray-600 mb-1">Tickets Ativos</div>
                      <div className="text-3xl font-bold text-blue-600">
                        {Array.isArray(agingAnalysis) 
                          ? agingAnalysis.reduce((sum: number, item: any) => sum + (item?.count || 0), 0)
                          : 0}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">Abertos, em progresso ou pausados</div>
                    </div>
                    <div className="bg-white rounded-lg p-4 shadow-sm">
                      <div className="text-sm text-gray-600 mb-1">Taxa de Resolução</div>
                      <div className="text-3xl font-bold text-green-600">
                        {filteredTickets.length > 0 && Array.isArray(agingAnalysis)
                          ? Math.round(((filteredTickets.length - agingAnalysis.reduce((sum: number, item: any) => sum + (item?.count || 0), 0)) / filteredTickets.length) * 100)
                          : filteredTickets.length > 0 
                            ? Math.round((filteredTickets.filter((t: any) => t.status === 'resolved').length / filteredTickets.length) * 100)
                            : 0}%
                      </div>
                      <div className="text-xs text-gray-500 mt-1">Tickets resolvidos</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart Card */}
            <Card className="shadow-lg">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-gray-50">
                <CardTitle className="flex items-center space-x-2">
                  <PieChart className="w-6 h-6 text-blue-600" />
                  <span className="text-xl">Distribuição por Tempo de Vida</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                {loadingAging ? (
                  <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Carregando dados...</p>
                  </div>
                ) : (
                  <div className="space-y-8">
                    <div className="h-[400px] flex items-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsPieChart>
                          <Pie
                            data={agingAnalysis || []}
                            cx="50%"
                            cy="50%"
                            innerRadius={90}
                            outerRadius={150}
                            paddingAngle={4}
                            dataKey="value"
                            label={false}
                            labelLine={false}
                          >
                            {(agingAnalysis || []).map((entry: any, index: number) => (
                              <Cell key={`cell-${index}`} fill={entry.color} stroke="#fff" strokeWidth={3} />
                            ))}
                          </Pie>
                          <Tooltip 
                            formatter={(value: any, name: any, props: any) => [
                              `${props.payload.count} tickets (${value}%)`,
                              props.payload.name
                            ]}
                            contentStyle={{ 
                              borderRadius: '12px', 
                              border: '1px solid #e5e7eb',
                              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                              padding: '12px'
                            }}
                          />
                          <Legend 
                            verticalAlign="middle" 
                            align="right"
                            layout="vertical"
                            iconType="circle"
                            formatter={(value: any, entry: any) => {
                              const item = entry.payload;
                              return (
                                <span className="text-sm font-medium">
                                  {item.name}: {item.count} ({item.value}%)
                                </span>
                              );
                            }}
                            wrapperStyle={{ paddingLeft: '30px', fontSize: '14px' }}
                          />
                        </RechartsPieChart>
                      </ResponsiveContainer>
                    </div>
                    
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      {(agingAnalysis || []).map((category: any, index: number) => (
                        <div 
                          key={index} 
                          className={`relative p-5 border-2 rounded-xl transition-all hover:shadow-lg ${
                            category.name === '7+ dias' 
                              ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-300' 
                              : 'bg-gradient-to-br from-white to-gray-50 border-gray-200 hover:border-blue-300'
                          }`}
                        >
                          <div className="flex items-center space-x-2 mb-3">
                            <div 
                              className="w-4 h-4 rounded-full flex-shrink-0 shadow-md" 
                              style={{ backgroundColor: category.color }}
                            ></div>
                            <div className={`text-sm font-semibold ${
                              category.name === '7+ dias' ? 'text-red-700' : 'text-gray-700'
                            }`}>
                              {category.name}
                            </div>
                          </div>
                          <div className={`text-4xl font-bold mb-2 ${
                            category.name === '7+ dias' ? 'text-red-600' : 'text-gray-900'
                          }`}>
                            {category.count}
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="text-xs text-gray-600 font-medium">
                              {category.value}% do total
                            </div>
                            {category.name === '7+ dias' && category.count > 0 && (
                              <Badge variant="destructive" className="text-xs">Atenção!</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Departamentos */}
        <TabsContent value="departments">
          <div className="space-y-6">
            {/* Department Overview Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <BarChart3 className="w-5 h-5" />
                    <span>Performance por Departamento</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingDeptPerf ? (
                    <div className="text-center py-8">Carregando dados...</div>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart 
                          data={departmentPerformance || []}
                          margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="name" angle={-45} textAnchor="end" height={80} />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="totalTickets" fill="#3b82f6" name="Total de Tickets" />
                          <Bar dataKey="resolvedTickets" fill="#22c55e" name="Tickets Resolvidos" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Target className="w-5 h-5" />
                    <span>Taxa de Resolução</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingDeptPerf ? (
                    <div className="text-center py-8">Carregando dados...</div>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsPieChart>
                          <Pie
                            data={(departmentPerformance || []).map((dept: any) => ({
                              name: dept.name,
                              value: dept.resolutionRate || 0,
                              fill: dept.resolutionRate >= 80 ? '#22c55e' : 
                                    dept.resolutionRate >= 60 ? '#eab308' : '#ef4444'
                            }))}
                            cx="50%"
                            cy="50%"
                            innerRadius={40}
                            outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                          />
                          <Tooltip formatter={(value: any) => [`${value}%`, 'Taxa de Resolução']} />
                          <Legend />
                        </RechartsPieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Clock className="w-5 h-5" />
                    <span>Tempo Médio de Resolução</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingDeptPerf ? (
                    <div className="text-center py-8">Carregando dados...</div>
                  ) : (
                    <div className="space-y-4">
                      {(departmentPerformance || []).map((dept: any, index: number) => (
                        <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <div className={`w-3 h-3 rounded-full ${
                              dept.avgResolutionTime <= 24 ? 'bg-green-500' :
                              dept.avgResolutionTime <= 48 ? 'bg-yellow-500' : 'bg-red-500'
                            }`}></div>
                            <span className="font-medium">{dept.name}</span>
                          </div>
                          <span className="text-lg font-bold">
                            {dept.avgResolutionTime ? `${dept.avgResolutionTime}h` : 'N/A'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Department Details Table */}
            <Card>
              <CardHeader>
                <CardTitle>Análise Detalhada por Departamento</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingDeptPerf ? (
                  <div className="text-center py-8">Carregando dados...</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-3 px-4 font-medium">Departamento</th>
                          <th className="text-center py-3 px-4 font-medium">Tickets Totais</th>
                          <th className="text-center py-3 px-4 font-medium">Resolvidos</th>
                          <th className="text-center py-3 px-4 font-medium">Taxa (%)</th>
                          <th className="text-center py-3 px-4 font-medium">Tempo Médio</th>
                          <th className="text-center py-3 px-4 font-medium">Status SLA</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(departmentPerformance || []).map((dept: any, index: number) => (
                          <tr key={index} className="border-b hover:bg-gray-50">
                            <td className="py-3 px-4">
                              <div className="flex items-center space-x-3">
                                <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                                  <span className="text-blue-600 text-xs font-semibold">
                                    {dept.name?.slice(0, 2).toUpperCase()}
                                  </span>
                                </div>
                                <span className="font-medium">{dept.name}</span>
                              </div>
                            </td>
                            <td className="text-center py-3 px-4 font-semibold">
                              {dept.totalTickets || 0}
                            </td>
                            <td className="text-center py-3 px-4">
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                {dept.resolvedTickets || 0}
                              </span>
                            </td>
                            <td className="text-center py-3 px-4">
                              <div className="flex items-center justify-center space-x-2">
                                <div className="w-16 bg-gray-200 rounded-full h-2">
                                  <div 
                                    className={`h-2 rounded-full ${
                                      dept.resolutionRate >= 80 ? 'bg-green-500' :
                                      dept.resolutionRate >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${Math.min(dept.resolutionRate || 0, 100)}%` }}
                                  ></div>
                                </div>
                                <span className="text-sm font-medium">
                                  {dept.resolutionRate || 0}%
                                </span>
                              </div>
                            </td>
                            <td className="text-center py-3 px-4 font-medium">
                              {dept.avgResolutionTime ? `${dept.avgResolutionTime}h` : 'N/A'}
                            </td>
                            <td className="text-center py-3 px-4">
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                dept.slaCompliance >= 90 ? 'bg-green-100 text-green-800' :
                                dept.slaCompliance >= 70 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {dept.slaCompliance ? `${dept.slaCompliance}%` : 'N/A'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Usuários */}
        <TabsContent value="users">
          <div className="space-y-6">
            {/* User Performance Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Users className="w-5 h-5" />
                    <span>Top Performers</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingUserPerf ? (
                    <div className="text-center py-8">Carregando dados...</div>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart 
                          data={(userPerformance || [])
                            .sort((a: any, b: any) => (b.resolvedTickets || 0) - (a.resolvedTickets || 0))
                            .slice(0, 10)}
                          layout="horizontal"
                          margin={{ top: 20, right: 30, left: 60, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis type="number" />
                          <YAxis dataKey="name" type="category" width={60} />
                          <Tooltip />
                          <Bar dataKey="resolvedTickets" fill="#22c55e" name="Tickets Resolvidos" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Target className="w-5 h-5" />
                    <span>Distribuição por Função</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingUserPerf ? (
                    <div className="text-center py-8">Carregando dados...</div>
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsPieChart>
                          <Pie
                            data={[
                              { 
                                name: 'Administradores', 
                                value: (userPerformance || []).filter((u: any) => u.role === 'admin').length,
                                fill: '#dc2626'
                              },
                              { 
                                name: 'Supervisores', 
                                value: (userPerformance || []).filter((u: any) => u.role === 'supervisor').length,
                                fill: '#2563eb'
                              },
                              { 
                                name: 'Colaboradores', 
                                value: (userPerformance || []).filter((u: any) => u.role === 'collaborator').length,
                                fill: '#16a34a'
                              }
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={40}
                            outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                          />
                          <Tooltip />
                          <Legend />
                        </RechartsPieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* User Performance Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5" />
                  <span>Análise de Produtividade</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loadingUserPerf ? (
                  <div className="text-center py-8">Carregando dados...</div>
                ) : (
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart 
                        data={userPerformance || []}
                        margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="name" 
                          angle={-45} 
                          textAnchor="end" 
                          height={80}
                          interval={0}
                        />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="totalTickets" fill="#3b82f6" name="Tickets Atribuídos" />
                        <Bar dataKey="resolvedTickets" fill="#22c55e" name="Tickets Resolvidos" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Detailed User Performance Table */}
            <Card>
              <CardHeader>
                <CardTitle>Ranking de Performance</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingUserPerf ? (
                  <div className="text-center py-8">Carregando dados...</div>
                ) : (
                  <div className="space-y-4">
                    {(userPerformance || [])
                      .sort((a: any, b: any) => (b.efficiency || 0) - (a.efficiency || 0))
                      .map((user: any, index: number) => (
                      <div key={index} className={`flex items-center justify-between p-4 rounded-lg border ${
                        index === 0 ? 'bg-gradient-to-r from-yellow-50 to-yellow-100 border-yellow-200' :
                        index === 1 ? 'bg-gradient-to-r from-gray-50 to-gray-100 border-gray-200' :
                        index === 2 ? 'bg-gradient-to-r from-orange-50 to-orange-100 border-orange-200' :
                        'bg-gray-50 border-gray-200'
                      }`}>
                        <div className="flex items-center space-x-4">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                            index === 0 ? 'bg-yellow-500' :
                            index === 1 ? 'bg-gray-400' :
                            index === 2 ? 'bg-orange-500' : 'bg-blue-500'
                          }`}>
                            {index + 1}
                          </div>
                          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-blue-600 font-semibold text-sm">
                              {user.name?.split(' ').map((n: string) => n[0]).join('') || 'U'}
                            </span>
                          </div>
                          <div>
                            <h4 className="font-semibold text-gray-900">{user.name}</h4>
                            <div className="flex items-center space-x-2">
                              <Badge variant={
                                user.role === 'admin' ? 'default' :
                                user.role === 'supervisor' ? 'secondary' : 'outline'
                              }>
                                {user.role === 'admin' ? 'Administrador' :
                                 user.role === 'supervisor' ? 'Supervisor' : 'Colaborador'}
                              </Badge>
                              <span className="text-sm text-gray-500">
                                {user.department || 'N/A'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-8 text-sm">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-blue-600">{user.totalTickets || 0}</div>
                            <div className="text-gray-500">Atribuídos</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-green-600">{user.resolvedTickets || 0}</div>
                            <div className="text-gray-500">Resolvidos</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-purple-600">{user.efficiency || 0}%</div>
                            <div className="text-gray-500">Eficiência</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-orange-600">
                              {user.avgResolutionTime ? `${user.avgResolutionTime}h` : 'N/A'}
                            </div>
                            <div className="text-gray-500">Tempo Médio</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Satisfação */}
        <TabsContent value="satisfaction">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Índice de Satisfação Geral</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingSatisfaction ? (
                  <div className="text-center py-8">Carregando dados...</div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-6xl font-bold text-blue-600 mb-4">
                      {satisfactionAnalysis?.averageRating || 'N/A'}
                    </div>
                    <div className="text-lg text-gray-600 mb-2">de 5.0</div>
                    <div className="text-sm text-gray-500">
                      Baseado em {satisfactionAnalysis?.totalRatings || 0} avaliações
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Distribuição das Avaliações</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingSatisfaction ? (
                  <div className="text-center py-4">Carregando dados...</div>
                ) : (
                  <div className="space-y-3">
                    {satisfactionAnalysis?.distribution?.map((rating: any) => (
                      <div key={rating.stars} className="flex items-center space-x-3">
                        <span className="text-sm w-8">{rating.stars}★</span>
                        <Progress value={rating.percentage} className="flex-1" />
                        <span className="text-sm w-8">{rating.percentage}%</span>
                      </div>
                    )) || (
                      <div className="text-center py-4 text-gray-500">
                        Sem dados de avaliação disponíveis
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Comentários Recentes</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingSatisfaction ? (
                  <div className="text-center py-4">Carregando dados...</div>
                ) : satisfactionAnalysis?.recentFeedback?.length > 0 ? (
                  <div className="space-y-4">
                    {satisfactionAnalysis.recentFeedback.map((feedback: any) => (
                      <div key={feedback.id} className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                        <div className="flex items-center space-x-2 mb-2">
                          <div className="text-sm font-medium">{feedback.customerName}</div>
                          <div className="text-yellow-400">
                            {'★'.repeat(feedback.rating)}{'☆'.repeat(5 - feedback.rating)}
                          </div>
                        </div>
                        <div className="text-sm text-gray-600">"{feedback.comment}"</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <Star className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>Nenhum comentário disponível</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Visão Geral */}
        <TabsContent value="overview">
          <div className="space-y-6">
            {/* Header Card */}
            <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-xl p-8 text-white shadow-xl">
              <h2 className="text-3xl font-bold mb-2">Visão Geral do Sistema</h2>
              <p className="text-blue-100">Panorama completo do desempenho e status dos tickets</p>
            </div>

            {/* KPI Cards Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="relative overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-12 w-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-md">
                      <BarChart3 className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-1">Total de Tickets</p>
                    <p className="text-4xl font-bold text-gray-900 mb-2">
                      {Array.isArray(filteredTickets) ? filteredTickets.length : 0}
                    </p>
                    <div className="flex items-center space-x-2">
                      <div className="text-xs text-gray-600">
                        {Array.isArray(agingAnalysis) 
                          ? agingAnalysis.reduce((sum: number, item: any) => sum + (item?.count || 0), 0)
                          : 0} ativos
                      </div>
                      <div className="h-1 w-1 bg-gray-400 rounded-full"></div>
                      <div className="text-xs text-gray-600">
                        {Array.isArray(filteredTickets) ? filteredTickets.filter((t: any) => t.status === 'closed' || t.status === 'resolved').length : 0} finalizados
                      </div>
                    </div>
                  </div>
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-blue-600"></div>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-12 w-12 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-md">
                      <Target className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-1">Taxa de Resolução</p>
                    <p className="text-4xl font-bold text-green-600 mb-2">
                      {Array.isArray(filteredTickets) && filteredTickets.length > 0 ? 
                        Math.round((filteredTickets.filter((t: any) => t.status === 'closed' || t.status === 'resolved').length / filteredTickets.length) * 100) 
                        : 0}%
                    </p>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-green-500 to-green-600 h-2 rounded-full transition-all" 
                        style={{ 
                          width: `${Array.isArray(filteredTickets) && filteredTickets.length > 0 ? 
                            Math.round((filteredTickets.filter((t: any) => t.status === 'closed' || t.status === 'resolved').length / filteredTickets.length) * 100) 
                            : 0}%` 
                        }}
                      ></div>
                    </div>
                  </div>
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-green-500 to-green-600"></div>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-12 w-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-xl flex items-center justify-center shadow-md">
                      <Clock className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-1">SLA em Risco</p>
                    <p className="text-4xl font-bold text-orange-600 mb-2">
                      {slaAnalysis?.ticketsAtRisk?.length || 0}
                    </p>
                    <div className="text-xs text-gray-600">
                      {slaAnalysis?.totalTickets 
                        ? `${Math.round(((slaAnalysis.ticketsAtRisk?.length || 0) / slaAnalysis.totalTickets) * 100)}% do total` 
                        : 'Nenhum risco'}
                    </div>
                  </div>
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-orange-500 to-orange-600"></div>
                </CardContent>
              </Card>

              <Card className="relative overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="h-12 w-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md">
                      <Star className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-600 uppercase tracking-wide mb-1">Satisfação</p>
                    <p className="text-4xl font-bold text-purple-600 mb-2">
                      {satisfactionAnalysis?.averageRating ? 
                        parseFloat(satisfactionAnalysis.averageRating).toFixed(1) : 'N/A'}
                    </p>
                    <div className="text-xs text-gray-600">
                      {satisfactionAnalysis?.totalRatings ? `${satisfactionAnalysis.totalRatings} avaliações` : 'Sem avaliações ainda'}
                    </div>
                  </div>
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-purple-600"></div>
                </CardContent>
              </Card>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center space-x-2 text-lg font-semibold">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg">
                      <PieChart className="w-4 h-4 text-white" />
                    </div>
                    <span>Distribuição por Status</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingStatusDistribution ? (
                    <div className="text-center py-8">Carregando dados...</div>
                  ) : (
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsPieChart>
                          <defs>
                            {statusDistribution.map((entry: any, index: number) => (
                              <linearGradient key={`gradient-${index}`} id={`gradient-${entry.name}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={entry.color} stopOpacity={0.95}/>
                                <stop offset="100%" stopColor={entry.color} stopOpacity={0.7}/>
                              </linearGradient>
                            ))}
                          </defs>
                          <Pie
                            data={statusDistribution}
                            cx="50%"
                            cy="50%"
                            innerRadius={70}
                            outerRadius={110}
                            paddingAngle={3}
                            dataKey="value"
                            animationBegin={0}
                            animationDuration={800}
                            label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                            labelLine={{ stroke: '#94a3b8', strokeWidth: 1 }}
                          >
                            {statusDistribution.map((entry: any, index: number) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={`url(#gradient-${entry.name})`}
                                style={{
                                  filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))',
                                  cursor: 'pointer'
                                }}
                              />
                            ))}
                          </Pie>
                          <Tooltip 
                            formatter={(value: any) => [value, 'tickets']}
                            contentStyle={{
                              backgroundColor: 'rgba(255, 255, 255, 0.95)',
                              border: 'none',
                              borderRadius: '8px',
                              boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                            }}
                          />
                          <Legend 
                            verticalAlign="bottom" 
                            height={36}
                            iconType="circle"
                            wrapperStyle={{
                              paddingTop: '20px'
                            }}
                          />
                        </RechartsPieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center space-x-2 text-lg font-semibold">
                    <div className="p-2 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg">
                      <BarChart3 className="w-4 h-4 text-white" />
                    </div>
                    <span>Distribuição por Prioridade</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {loadingPriority ? (
                    <div className="text-center py-8">Carregando dados...</div>
                  ) : (
                    <div className="h-80">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart 
                          data={priorityDistribution || []}
                          margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
                        >
                          <defs>
                            {(priorityDistribution || []).map((entry: any, index: number) => (
                              <linearGradient key={`bar-gradient-${index}`} id={`bar-gradient-${entry.name}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={entry.color} stopOpacity={0.9}/>
                                <stop offset="100%" stopColor={entry.color} stopOpacity={0.6}/>
                              </linearGradient>
                            ))}
                          </defs>
                          <CartesianGrid 
                            strokeDasharray="3 3" 
                            stroke="#e2e8f0" 
                            vertical={false}
                          />
                          <XAxis 
                            dataKey="name" 
                            tick={{ fill: '#64748b', fontSize: 12 }}
                            axisLine={{ stroke: '#cbd5e1' }}
                          />
                          <YAxis 
                            tick={{ fill: '#64748b', fontSize: 12 }}
                            axisLine={{ stroke: '#cbd5e1' }}
                          />
                          <Tooltip 
                            cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
                            contentStyle={{
                              backgroundColor: 'rgba(255, 255, 255, 0.95)',
                              border: 'none',
                              borderRadius: '8px',
                              boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                            }}
                          />
                          <Bar 
                            dataKey="value" 
                            radius={[8, 8, 0, 0]}
                            animationBegin={0}
                            animationDuration={800}
                            maxBarSize={80}
                          >
                            {(priorityDistribution || []).map((entry: any, index: number) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={`url(#bar-gradient-${entry.name})`}
                                style={{
                                  filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.1))',
                                  cursor: 'pointer'
                                }}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Performance Indicators */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Target className="w-5 h-5" />
                  <span>Indicadores de Performance</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center p-6 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
                    <div className="w-16 h-16 bg-blue-200 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Users className="w-8 h-8 text-blue-600" />
                    </div>
                    <div className="text-2xl font-bold text-blue-600 mb-2">{users.length}</div>
                    <div className="text-sm text-blue-700 font-medium">Usuários Ativos</div>
                    <div className="text-xs text-blue-600 mt-1">Sistema em operação</div>
                  </div>

                  <div className="text-center p-6 bg-gradient-to-br from-green-50 to-green-100 rounded-lg">
                    <div className="w-16 h-16 bg-green-200 rounded-full flex items-center justify-center mx-auto mb-4">
                      <BarChart3 className="w-8 h-8 text-green-600" />
                    </div>
                    <div className="text-2xl font-bold text-green-600 mb-2">{departments.length}</div>
                    <div className="text-sm text-green-700 font-medium">Departamentos</div>
                    <div className="text-xs text-green-600 mt-1">Estrutura organizacional</div>
                  </div>

                  <div className="text-center p-6 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg">
                    <div className="w-16 h-16 bg-purple-200 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Target className="w-8 h-8 text-purple-600" />
                    </div>
                    <div className="text-2xl font-bold text-purple-600 mb-2">
                      {slaAnalysis?.overallCompliance || 0}%
                    </div>
                    <div className="text-sm text-purple-700 font-medium">Cumprimento SLA</div>
                    <div className="text-xs text-purple-600 mt-1">Meta de excelência</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}