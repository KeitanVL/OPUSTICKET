import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { 
  Maximize2, 
  Minimize2,
  AlertTriangle,
  Clock,
  Volume2,
  VolumeX,
  ArrowLeft,
  Users,
  TrendingUp,
  Activity,
  CheckCircle2,
  Award,
  Target
} from 'lucide-react';
import { useLocation } from 'wouter';
import { 
  PieChart, Pie, Cell, ResponsiveContainer, 
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, 
  RadialBarChart, RadialBar,
  AreaChart, Area, CartesianGrid,
  LineChart, Line
} from 'recharts';
// Logo file not found in assets - using text-based logo instead
// import OpusLogo from '@assets/Logo Grupo OPUS - azul claro.branco (2)_1759866911792.png';

interface TicketData {
  id: string;
  ticketNumber: string;
  title: string;
  subject: string;
  status: string;
  priority: string;
  createdAt: string;
  requesterName: string;
  slaStatus: string;
  department: { name: string };
  responsibleDepartment?: { name: string };
  assignedUser?: { name: string };
  createdByUser?: { name: string };
  category?: { name: string };
  categoryName?: string;
}

interface TicketStats {
  totalTickets: number;
  openTickets: number;
  resolvedToday: number;
  slaAtRisk: number;
}

interface DepartmentStat {
  department: string;
  totalTickets: number;
  openTickets: number;
  resolvedTickets: number;
}

interface TeamPerformance {
  userId: string;
  userName: string;
  assignedTickets: number;
  resolvedTickets: number;
  avgResolutionTime: string;
  slaCompliance: number;
}

export default function TVDashboard() {
  const [, setLocation] = useLocation();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [lastTicketCount, setLastTicketCount] = useState(0);
  const [lastCriticalCount, setLastCriticalCount] = useState(0);
  const [currentTime, setCurrentTime] = useState(new Date());
  const normalSoundRef = useRef<HTMLAudioElement | null>(null);
  const criticalSoundRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    normalSoundRef.current = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmgQBD2X2+/Pdy4FJI7V8dOCOQcSYLPy4ZJNBgFDrPL3xnk7BR19y/rq4mpXGAA5jtTx0YI8BA==");
    criticalSoundRef.current = new Audio("data:audio/wav;base64,UklGRjIEAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQ4EAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmgQBD2X2+/Pdy4FJI7V8dOCOQcSYLPy4ZJNBgFDrPL3xnk7BR19y/rq4mpXGAA5jtTx0YI8BA==");
    if (criticalSoundRef.current) criticalSoundRef.current.volume = 1.0;
    if (normalSoundRef.current) normalSoundRef.current.volume = 0.7;
  }, []);

  const { data: stats } = useQuery<TicketStats>({
    queryKey: ['/api/dashboard/stats', selectedDepartment],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedDepartment !== 'all') params.append('department', selectedDepartment);
      const response = await fetch(`/api/dashboard/stats?${params}`, { credentials: 'include' });
      if (!response.ok) throw new Error('Erro ao carregar estatísticas');
      return response.json();
    },
    refetchInterval: 15000,
  });

  const { data: tickets = [] } = useQuery<TicketData[]>({
    queryKey: ['/api/tickets', selectedDepartment],
    queryFn: async () => {
      const response = await fetch('/api/tickets', { credentials: 'include' });
      if (!response.ok) throw new Error('Erro ao carregar tickets');
      const allTickets = await response.json();
      return selectedDepartment === 'all' ? allTickets : allTickets.filter((t: TicketData) => t.department?.name === selectedDepartment);
    },
    refetchInterval: 10000,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['/api/departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments', { credentials: 'include' });
      if (!response.ok) throw new Error('Erro ao carregar departamentos');
      return response.json();
    }
  });

  const { data: departmentStats = [] } = useQuery<DepartmentStat[]>({
    queryKey: ['/api/dashboard/department-stats'],
    queryFn: async () => {
      const response = await fetch('/api/dashboard/department-stats', { credentials: 'include' });
      if (!response.ok) throw new Error('Erro ao carregar estatísticas');
      return response.json();
    },
    refetchInterval: 15000,
  });

  const { data: teamPerformance = [] } = useQuery<TeamPerformance[]>({
    queryKey: ['/api/dashboard/team-performance'],
    queryFn: async () => {
      const response = await fetch('/api/dashboard/team-performance', { credentials: 'include' });
      if (!response.ok) throw new Error('Erro ao carregar performance');
      return response.json();
    },
    refetchInterval: 15000,
  });

  useEffect(() => {
    if (!tickets || !soundEnabled) {
      setLastTicketCount(tickets?.length || 0);
      const critical = tickets?.filter(t => t.priority === 'critical' || t.slaStatus === 'violated') || [];
      setLastCriticalCount(critical.length);
      return;
    }

    const critical = tickets.filter(t => t.priority === 'critical' || t.slaStatus === 'violated');
    
    if (critical.length > lastCriticalCount && lastCriticalCount >= 0) {
      criticalSoundRef.current?.play().then(() => {
        setTimeout(() => criticalSoundRef.current?.play(), 500);
        setTimeout(() => criticalSoundRef.current?.play(), 1000);
      }).catch(e => console.log('Erro ao tocar som crítico:', e));
    } else if (tickets.length > lastTicketCount && lastTicketCount > 0) {
      normalSoundRef.current?.play().catch(e => console.log('Erro ao tocar som:', e));
    }

    setLastTicketCount(tickets.length);
    setLastCriticalCount(critical.length);
  }, [tickets, lastTicketCount, lastCriticalCount, soundEnabled]);

  const criticalTickets = tickets?.filter(t => t.priority === 'critical' || t.slaStatus === 'violated');
  const inProgressTickets = tickets?.filter(t => t.status === 'in_progress');
  const slaViolatedTickets = tickets?.filter(t => t.slaStatus === 'violated');

  // Dados para gráfico DONUT (Status)
  const statusData = [
    { name: 'Abertos', value: tickets?.filter(t => t.status === 'open').length || 0, fill: '#dc2626' },
    { name: 'Em Progresso', value: tickets?.filter(t => t.status === 'in_progress').length || 0, fill: '#3b82f6' },
    { name: 'Pausados', value: tickets?.filter(t => t.status === 'on_hold').length || 0, fill: '#f59e0b' },
    { name: 'Resolvidos', value: tickets?.filter(t => t.status === 'resolved').length || 0, fill: '#059669' },
  ].filter(d => d.value > 0);

  // Dados para gráfico de BARRAS VERTICAIS (Prioridade)
  const priorityData = [
    { name: 'Crítica', value: tickets?.filter(t => t.priority === 'critical').length || 0, fill: '#ef4444' },
    { name: 'Alta', value: tickets?.filter(t => t.priority === 'high').length || 0, fill: '#f97316' },
    { name: 'Média', value: tickets?.filter(t => t.priority === 'medium').length || 0, fill: '#eab308' },
    { name: 'Baixa', value: tickets?.filter(t => t.priority === 'low').length || 0, fill: '#22c55e' },
  ];

  // Dados para gráfico RADIAL (SLA)
  const slaRadialData = [
    { 
      name: 'OK', 
      value: tickets?.filter(t => t.slaStatus === 'met').length || 0, 
      fill: '#10b981',
      percentage: tickets.length > 0 ? Math.round((tickets?.filter(t => t.slaStatus === 'met').length || 0) / tickets.length * 100) : 0
    },
    { 
      name: 'Em Risco', 
      value: tickets?.filter(t => t.slaStatus === 'at_risk').length || 0, 
      fill: '#f59e0b',
      percentage: tickets.length > 0 ? Math.round((tickets?.filter(t => t.slaStatus === 'at_risk').length || 0) / tickets.length * 100) : 0
    },
    { 
      name: 'Violado', 
      value: tickets?.filter(t => t.slaStatus === 'violated').length || 0, 
      fill: '#ef4444',
      percentage: tickets.length > 0 ? Math.round((tickets?.filter(t => t.slaStatus === 'violated').length || 0) / tickets.length * 100) : 0
    },
  ].filter(d => d.value > 0);

  // Dados para gráfico de ÁREA (Departamentos)
  const deptAreaData = departmentStats?.slice(0, 6).map(dept => ({
    name: dept.department.length > 10 ? dept.department.substring(0, 10) + '.' : dept.department,
    Abertos: dept.openTickets,
    Resolvidos: dept.resolvedTickets,
    Total: dept.totalTickets
  })) || [];

  const topPerformers = teamPerformance?.slice(0, 5).sort((a, b) => b.resolvedTickets - a.resolvedTickets) || [];

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (error) {
      console.error('Erro fullscreen:', error);
    }
  };

  const exitTVMode = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    setLocation('/');
  };

  const formatTime = (date: Date) => date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const formatDate = (date: Date) => date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  
  const getTimeAgo = (dateString: string) => {
    const diffMs = new Date().getTime() - new Date(dateString).getTime();
    const hours = Math.floor(diffMs / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);
    return hours > 0 ? `${hours}h ${mins}min` : `${mins}min`;
  };

  const getPriorityBadge = (priority: string) => {
    const colors: Record<string, string> = {
      critical: 'bg-red-100 text-red-800 border-red-300',
      high: 'bg-orange-100 text-orange-800 border-orange-300',
      medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      low: 'bg-green-100 text-green-800 border-green-300'
    };
    const labels: Record<string, string> = {
      critical: 'Crítica', high: 'Alta', medium: 'Média', low: 'Baixa'
    };
    return <Badge className={`${colors[priority] || 'bg-gray-100'} border text-xs font-semibold`}>{labels[priority] || priority}</Badge>;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-slate-900 dark:to-blue-950">
      {/* Header */}
      <div className="bg-white dark:bg-slate-800 border-b-2 border-[#4a90e2] shadow-sm">
        <div className="container mx-auto px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 bg-gradient-to-br from-[#4a90e2] to-[#357abd] rounded-xl flex items-center justify-center p-2">
                <span className="text-white font-bold text-xl">GO</span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-800 dark:text-white">TicketFlow - Dashboard TV</h1>
                <p className="text-xs text-slate-600 dark:text-slate-300">Monitoramento em Tempo Real</p>
              </div>
            </div>

            <div className="text-right">
              <div className="text-2xl font-bold text-slate-800 dark:text-white tabular-nums">{formatTime(currentTime)}</div>
              <div className="text-xs text-slate-600 dark:text-slate-300 capitalize">{formatDate(currentTime)}</div>
            </div>

            <div className="flex items-center gap-2">
              <Button onClick={exitTVMode} variant="outline" size="sm" className="h-9 text-xs" data-testid="button-exit-tv">
                <ArrowLeft className="mr-1" size={16} />
                Sair
              </Button>

              <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                <SelectTrigger className="w-48 h-9 text-xs" data-testid="select-department">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Departamentos</SelectItem>
                  {departments.map((dept: any) => (
                    <SelectItem key={dept.id} value={dept.name}>{dept.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button onClick={() => setSoundEnabled(!soundEnabled)} variant="outline" size="sm" className="h-9 w-9" data-testid="button-toggle-sound">
                {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </Button>

              <Button onClick={toggleFullscreen} variant="outline" size="sm" className="h-9 w-9" data-testid="button-fullscreen">
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-6 space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-4 gap-6">
          <div className="bg-white dark:bg-slate-800 rounded-xl p-8 shadow-lg border-2 border-slate-200" data-testid="card-total">
            <div className="flex items-center justify-between mb-3">
              <Activity className="text-[#4a90e2]" size={48} />
              <span className="text-6xl font-bold text-slate-800 dark:text-white tabular-nums">{stats?.totalTickets || 0}</span>
            </div>
            <p className="text-lg font-semibold text-slate-600">Total de Tickets</p>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl p-8 shadow-lg border-2 border-slate-200" data-testid="card-open">
            <div className="flex items-center justify-between mb-3">
              <TrendingUp className="text-blue-600" size={48} />
              <span className="text-6xl font-bold text-slate-800 dark:text-white tabular-nums">{stats?.openTickets || 0}</span>
            </div>
            <p className="text-lg font-semibold text-slate-600">Tickets Abertos</p>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl p-8 shadow-lg border-2 border-slate-200" data-testid="card-resolved">
            <div className="flex items-center justify-between mb-3">
              <CheckCircle2 className="text-green-600" size={48} />
              <span className="text-6xl font-bold text-slate-800 dark:text-white tabular-nums">{stats?.resolvedToday || 0}</span>
            </div>
            <p className="text-lg font-semibold text-slate-600">Resolvidos Hoje</p>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl p-8 shadow-lg border-2 border-red-300" data-testid="card-sla">
            <div className="flex items-center justify-between mb-3">
              <AlertTriangle className="text-red-600" size={48} />
              <span className="text-6xl font-bold text-red-600 tabular-nums">{stats?.slaAtRisk || 0}</span>
            </div>
            <p className="text-lg font-semibold text-slate-600">SLA em Risco</p>
          </div>
        </div>

        {/* Linha 1: Gráficos Variados */}
        <div className="grid grid-cols-12 gap-6">
          {/* Status - DONUT Chart */}
          <div className="col-span-3 bg-white dark:bg-slate-800 rounded-xl p-6 shadow-lg border-2 border-slate-200">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Target size={24} className="text-[#4a90e2]" />
              Status dos Tickets
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie 
                  data={statusData} 
                  cx="50%" 
                  cy="50%" 
                  innerRadius={60} 
                  outerRadius={100} 
                  dataKey="value" 
                  label={false}
                  paddingAngle={2}
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: '14px' }} />
                <Legend 
                  wrapperStyle={{ fontSize: '14px' }} 
                  iconType="circle"
                  iconSize={12}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Prioridades - BARRAS VERTICAIS */}
          <div className="col-span-3 bg-white dark:bg-slate-800 rounded-xl p-6 shadow-lg border-2 border-slate-200">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <AlertTriangle size={24} className="text-orange-600" />
              Por Prioridade
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={priorityData} margin={{ top: 20, right: 10, left: -15, bottom: 5 }}>
                <XAxis 
                  dataKey="name" 
                  stroke="#64748b" 
                  style={{ fontSize: '14px' }} 
                  tickLine={false}
                  interval={0}
                />
                <YAxis 
                  stroke="#64748b" 
                  style={{ fontSize: '13px' }} 
                  tickLine={false}
                />
                <Tooltip contentStyle={{ fontSize: '14px' }} />
                <Bar 
                  dataKey="value" 
                  radius={[8, 8, 0, 0]}
                  label={{ position: 'top', fontSize: 16, fontWeight: 'bold' }}
                >
                  {priorityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* SLA - RADIAL BAR */}
          <div className="col-span-3 bg-white dark:bg-slate-800 rounded-xl p-6 shadow-lg border-2 border-slate-200">
            <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
              <Clock size={24} className="text-green-600" />
              Conformidade SLA
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <RadialBarChart 
                cx="50%" 
                cy="50%" 
                innerRadius="20%" 
                outerRadius="90%" 
                data={slaRadialData} 
                startAngle={180} 
                endAngle={0}
              >
                <RadialBar 
                  label={{ position: 'insideStart', fill: '#fff', fontSize: 16, fontWeight: 'bold' }} 
                  background 
                  dataKey="percentage" 
                />
                <Legend 
                  iconSize={12} 
                  iconType="circle"
                  wrapperStyle={{ fontSize: '14px' }} 
                  layout="horizontal" 
                  verticalAlign="bottom" 
                />
                <Tooltip contentStyle={{ fontSize: '14px' }} />
              </RadialBarChart>
            </ResponsiveContainer>
          </div>

          {/* Ranking - Top Atendentes */}
          <div className="col-span-3 bg-white dark:bg-slate-800 rounded-lg p-4 shadow-sm border border-slate-200">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-2">
              <Award size={16} className="text-yellow-600" />
              Top Atendentes
            </h3>
            <div className="space-y-2">
              {topPerformers.map((performer, index) => (
                <div key={performer.userId} className="flex items-center gap-2 bg-slate-50 dark:bg-slate-700 rounded-lg p-2">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    index === 0 ? 'bg-yellow-500 text-white' : 
                    index === 1 ? 'bg-gray-400 text-white' : 
                    index === 2 ? 'bg-orange-600 text-white' : 
                    'bg-blue-500 text-white'
                  }`}>
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-white truncate">{performer.userName}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {performer.resolvedTickets} resolvidos
                    </p>
                  </div>
                  <div className="text-xs font-bold text-green-600">{performer.slaCompliance}%</div>
                </div>
              ))}
              {topPerformers.length === 0 && (
                <p className="text-xs text-center text-slate-500 py-4">Sem dados</p>
              )}
            </div>
          </div>
        </div>

        {/* Linha 2: Tickets Críticos, Em Andamento e SLA */}
        <div className="grid grid-cols-3 gap-4">
          {/* Tickets Críticos */}
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 shadow-sm border border-red-300">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="text-red-600" size={20} />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">Tickets Críticos</h3>
              <Badge className="bg-red-100 text-red-800 border-red-300 ml-auto text-xs">{criticalTickets?.length || 0}</Badge>
            </div>
            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {criticalTickets?.slice(0, 5).map(ticket => (
                <div key={ticket.id} className="bg-red-50 dark:bg-red-950/20 rounded-lg p-2 border border-red-200" data-testid={`critical-${ticket.id}`}>
                  <div className="flex items-start justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800">{ticket.ticketNumber}</span>
                    {getPriorityBadge(ticket.priority)}
                  </div>
                  <p className="text-xs text-slate-700 mb-1 line-clamp-1">{ticket.title || ticket.subject}</p>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1 truncate"><Users size={10} /> {ticket.createdByUser?.name || ticket.requesterName}</span>
                    <span className="flex items-center gap-1"><Clock size={10} /> {getTimeAgo(ticket.createdAt)}</span>
                  </div>
                </div>
              ))}
              {(!criticalTickets || criticalTickets.length === 0) && (
                <p className="text-center text-slate-500 text-xs py-8">Nenhum ticket crítico</p>
              )}
            </div>
          </div>

          {/* Em Atendimento */}
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 shadow-sm border border-slate-200">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="text-blue-600" size={20} />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">Em Atendimento</h3>
              <Badge className="bg-blue-100 text-blue-800 border-blue-300 ml-auto text-xs">{inProgressTickets?.length || 0}</Badge>
            </div>
            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {inProgressTickets?.slice(0, 5).map(ticket => (
                <div key={ticket.id} className="bg-blue-50 dark:bg-blue-950/20 rounded-lg p-2 border border-blue-200" data-testid={`progress-${ticket.id}`}>
                  <div className="flex items-start justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800">{ticket.ticketNumber}</span>
                    {getPriorityBadge(ticket.priority)}
                  </div>
                  <p className="text-xs text-slate-700 mb-1 line-clamp-1">{ticket.title || ticket.subject}</p>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1 truncate"><Users size={10} /> {ticket.assignedUser?.name || 'Não atribuído'}</span>
                    <span className="flex items-center gap-1"><Clock size={10} /> {getTimeAgo(ticket.createdAt)}</span>
                  </div>
                </div>
              ))}
              {(!inProgressTickets || inProgressTickets.length === 0) && (
                <p className="text-center text-slate-500 text-xs py-8">Nenhum em atendimento</p>
              )}
            </div>
          </div>

          {/* SLA Atrasado */}
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 shadow-sm border border-orange-300">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="text-orange-600" size={20} />
              <h3 className="text-sm font-bold text-slate-800 dark:text-white">SLA Atrasado</h3>
              <Badge className="bg-orange-100 text-orange-800 border-orange-300 ml-auto text-xs">{slaViolatedTickets?.length || 0}</Badge>
            </div>
            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {slaViolatedTickets?.slice(0, 5).map(ticket => (
                <div key={ticket.id} className="bg-orange-50 dark:bg-orange-950/20 rounded-lg p-2 border border-orange-200" data-testid={`sla-${ticket.id}`}>
                  <div className="flex items-start justify-between mb-1">
                    <span className="text-xs font-bold text-slate-800">{ticket.ticketNumber}</span>
                    {getPriorityBadge(ticket.priority)}
                  </div>
                  <p className="text-xs text-slate-700 mb-1 line-clamp-1">{ticket.title || ticket.subject}</p>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="flex items-center gap-1 truncate"><Users size={10} /> {ticket.createdByUser?.name || ticket.requesterName}</span>
                    <span className="flex items-center gap-1 text-orange-600 font-semibold"><AlertTriangle size={10} /> Atrasado</span>
                  </div>
                </div>
              ))}
              {(!slaViolatedTickets || slaViolatedTickets.length === 0) && (
                <p className="text-center text-slate-500 text-xs py-8">Nenhum SLA violado</p>
              )}
            </div>
          </div>
        </div>

        {/* Gráfico de ÁREA - Departamentos */}
        {deptAreaData.length > 0 && (
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 shadow-sm border border-slate-200">
            <h3 className="text-sm font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-2">
              <TrendingUp size={16} className="text-[#4a90e2]" />
              Desempenho por Departamento
            </h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={deptAreaData}>
                <defs>
                  <linearGradient id="colorAbertos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                  </linearGradient>
                  <linearGradient id="colorResolvidos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis 
                  dataKey="name" 
                  stroke="#64748b" 
                  style={{ fontSize: '11px' }} 
                  tickLine={false}
                />
                <YAxis 
                  stroke="#64748b" 
                  style={{ fontSize: '11px' }} 
                  tickLine={false}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area 
                  type="monotone" 
                  dataKey="Abertos" 
                  stroke="#3b82f6" 
                  fillOpacity={1} 
                  fill="url(#colorAbertos)" 
                  strokeWidth={2}
                />
                <Area 
                  type="monotone" 
                  dataKey="Resolvidos" 
                  stroke="#10b981" 
                  fillOpacity={1} 
                  fill="url(#colorResolvidos)" 
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
