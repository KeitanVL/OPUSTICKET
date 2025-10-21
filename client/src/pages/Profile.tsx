import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { usePermissions } from '@/contexts/PermissionContext';
import { 
  User, 
  Mail, 
  Building, 
  Calendar, 
  Shield,
  Activity,
  Ticket,
  Clock,
  CheckCircle,
  AlertCircle,
  Camera,
  Edit3,
  TrendingUp,
  Award,
  Star,
  Users
} from 'lucide-react';

interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  avatarUrl?: string;
  lastLoginAt?: string;
  department?: {
    id: string;
    name: string;
  };
  permissions?: string[];
}

interface TicketData {
  id: string;
  status: string;
  assignedTo?: string;
  requesterId?: string;
  createdAt: string;
}

export default function Profile() {
  const [currentUser, setCurrentUser] = useState<UserData | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { permissions, isLoading: permissionsLoading } = usePermissions();
  
  console.log('🔍 Profile permissions check:', { permissions, count: permissions?.length });

  // Load current user data
  const { data: currentUserData, isLoading: userLoading, error: userError } = useQuery({
    queryKey: ['/api/users/me'],
    retry: false,
    queryFn: async () => {
      const response = await fetch('/api/users/me', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Profile fetch failed:', response.status, errorText);
        throw new Error(`Erro ${response.status}: ${errorText}`);
      }
      return response.json();
    }
  });

  useEffect(() => {
    if (currentUserData) {
      setCurrentUser(currentUserData);
    }
  }, [currentUserData]);

  // Avatar upload mutation
  const uploadAvatarMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('avatar', file);
      
      const response = await fetch('/api/users/me/avatar', {
        method: 'POST',
        body: formData
      });
      
      if (!response.ok) throw new Error('Falha no upload da foto');
      return response.json();
    },
    onSuccess: (data) => {
      setCurrentUser(prev => prev ? { ...prev, avatarUrl: data.avatarUrl } : null);
      queryClient.invalidateQueries({ queryKey: ['/api/users/me'] });
      toast({ title: 'Foto atualizada', description: 'Sua foto de perfil foi alterada com sucesso.' });
    },
    onError: () => {
      toast({ 
        title: 'Erro no upload', 
        description: 'Não foi possível atualizar sua foto de perfil.',
        variant: 'destructive'
      });
    }
  });

  // Handle file upload
  const handleAvatarUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Validate file type and size
    if (!file.type.startsWith('image/')) {
      toast({ 
        title: 'Arquivo inválido', 
        description: 'Por favor, selecione uma imagem.',
        variant: 'destructive'
      });
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) { // 5MB
      toast({ 
        title: 'Arquivo muito grande', 
        description: 'A imagem deve ter no máximo 5MB.',
        variant: 'destructive'
      });
      return;
    }
    
    setIsUploading(true);
    uploadAvatarMutation.mutate(file);
  };

  // Fetch user's tickets for statistics
  const { data: tickets = [] } = useQuery<TicketData[]>({
    queryKey: ['/api/tickets'],
    enabled: !!currentUser,
  });

  // Fetch user statistics
  const { data: userStats } = useQuery({
    queryKey: ['/api/users/me/stats'],
    enabled: !!currentUser,
    queryFn: async () => {
      const response = await fetch('/api/users/me/stats', {
        credentials: 'include'
      });
      if (!response.ok) return null;
      return response.json();
    }
  });

  // Calculate statistics
  const createdTickets = tickets.filter(ticket => ticket.requesterId === currentUser?.id);
  const assignedTickets = tickets.filter(ticket => ticket.assignedTo === currentUser?.id);
  const resolvedTickets = assignedTickets.filter(ticket => ticket.status === 'resolved');
  const pendingTickets = assignedTickets.filter(ticket => 
    ['open', 'in_progress'].includes(ticket.status)
  );

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'admin':
        return 'Administrador';
      case 'supervisor':
        return 'Supervisor';
      case 'colaborador':
        return 'Colaborador';
      default:
        return role;
    }
  };

  const getRoleBadgeVariant = (role: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (role) {
      case 'admin':
        return 'destructive';
      case 'supervisor':
        return 'default';
      case 'colaborador':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR');
  };

  if (userLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/4"></div>
          <div className="h-64 bg-slate-200 dark:bg-slate-700 rounded"></div>
        </div>
      </div>
    );
  }

  if (userError || !currentUser) {
    return (
      <div className="p-6">
        <Card className="border-red-200 bg-red-50 dark:bg-red-900/20">
          <CardContent className="p-6 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
            <h3 className="text-lg font-semibold text-red-800 dark:text-red-200 mb-2">
              Erro ao carregar perfil
            </h3>
            <p className="text-red-600 dark:text-red-300 mb-4">
              Não foi possível carregar seus dados de perfil. Verifique se você está logado.
            </p>
            <Button 
              onClick={() => window.location.reload()}
              className="bg-red-600 hover:bg-red-700"
            >
              Recarregar Página
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header with OPUS gradient */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#2c4257] via-[#4a6b85] to-[#6b8fb0] p-8 text-white">
        <div className="relative z-10">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="w-20 h-20 border-4 border-white/20 shadow-xl">
                  {currentUser.avatarUrl && (
                    <AvatarImage src={currentUser.avatarUrl} alt={currentUser.name} />
                  )}
                  <AvatarFallback className="bg-white/20 text-white text-2xl font-bold backdrop-blur-sm">
                    {currentUser.name?.split(' ').map(n => n[0]).join('') || 'U'}
                  </AvatarFallback>
                </Avatar>
                <Button
                  size="sm"
                  variant="secondary"
                  className="absolute -bottom-1 -right-1 rounded-full w-8 h-8 p-0 shadow-lg"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading || uploadAvatarMutation.isPending}
                >
                  <Camera className="w-4 h-4" />
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>
              <div>
                <h1 className="text-3xl font-bold mb-2">{currentUser.name}</h1>
                <div className="flex items-center gap-3 mb-2">
                  <Badge variant="secondary" className="bg-white/20 text-white border-white/20">
                    {getRoleLabel(currentUser.role)}
                  </Badge>
                  {currentUser.isActive ? (
                    <Badge variant="secondary" className="bg-green-500/20 text-green-100 border-green-300/20">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Ativo
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="bg-red-500/20 text-red-100 border-red-300/20">
                      <AlertCircle className="w-3 h-3 mr-1" />
                      Inativo
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 text-white/80">
                  <div className="flex items-center gap-1">
                    <Mail className="w-4 h-4" />
                    <span>{currentUser.email}</span>
                  </div>
                  {currentUser.department && (
                    <div className="flex items-center gap-1">
                      <Building className="w-4 h-4" />
                      <span>{currentUser.department.name}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
        <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full -ml-12 -mb-12"></div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User Info Card */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader className="text-center">
              <div className="flex justify-center mb-4">
                <Avatar className="w-20 h-20">
                  <AvatarFallback className="bg-gradient-to-br from-[#2c4257] to-[#6b8fb0] text-white text-2xl font-semibold">
                    {currentUser.name?.split(' ').map(n => n[0]).join('') || 'U'}
                  </AvatarFallback>
                </Avatar>
              </div>
              <CardTitle className="text-xl">{currentUser.name}</CardTitle>
              <p className="text-muted-foreground">{currentUser.email}</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Função:</span>
                <Badge variant={getRoleBadgeVariant(currentUser.role)}>
                  {getRoleLabel(currentUser.role)}
                </Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Status:</span>
                {currentUser.isActive ? (
                  <Badge variant="outline" className="text-green-600 border-green-200">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Ativo
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-red-600 border-red-200">
                    <AlertCircle className="w-3 h-3 mr-1" />
                    Inativo
                  </Badge>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Membro desde:</span>
                <span className="text-sm text-muted-foreground">
                  {formatDate(currentUser.createdAt)}
                </span>
              </div>

              <div className="pt-4 space-y-3">
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <Mail className="w-4 h-4" />
                  <span>{currentUser.email}</span>
                </div>
                
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <Shield className="w-4 h-4" />
                  <span>Nível: {getRoleLabel(currentUser.role)}</span>
                </div>
                
                <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                  <Calendar className="w-4 h-4" />
                  <span>Cadastrado em {formatDate(currentUser.createdAt)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Statistics Cards */}
        <div className="lg:col-span-2 space-y-6">
          {/* Enhanced Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-l-4 border-l-[#2c4257]">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Chamados Criados</CardTitle>
                <Ticket className="h-4 w-4 text-[#4a6b85]" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-[#2c4257]">{createdTickets.length}</div>
                <p className="text-xs text-muted-foreground">
                  Total de solicitações abertas
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-blue-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Atribuídos</CardTitle>
                <Users className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">{assignedTickets.length}</div>
                <p className="text-xs text-muted-foreground">
                  Sob sua responsabilidade
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-green-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Resolvidos</CardTitle>
                <CheckCircle className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">{resolvedTickets.length}</div>
                <p className="text-xs text-muted-foreground">
                  Finalizados com sucesso
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-orange-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Pendentes</CardTitle>
                <Clock className="h-4 w-4 text-orange-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">{pendingTickets.length}</div>
                <p className="text-xs text-muted-foreground">
                  Aguardando resolução
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Performance Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="bg-gradient-to-br from-[#2c4257]/5 to-[#6b8fb0]/5 border-[#4a6b85]/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[#2c4257] dark:text-[#6b8fb0]">
                  <TrendingUp className="w-5 h-5" />
                  Performance Geral
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {assignedTickets.length > 0 ? (
                  <>
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">Taxa de Resolução:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-[#2c4257] dark:text-[#6b8fb0]">
                          {Math.round((resolvedTickets.length / assignedTickets.length) * 100)}%
                        </span>
                        <Award className="w-4 h-4 text-yellow-500" />
                      </div>
                    </div>
                    
                    <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3">
                      <div 
                        className="bg-gradient-to-r from-[#2c4257] to-[#6b8fb0] h-3 rounded-full transition-all duration-500" 
                        style={{ 
                          width: `${(resolvedTickets.length / assignedTickets.length) * 100}%` 
                        }}
                      ></div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-2">
                      <div className="text-center p-3 bg-white dark:bg-slate-800 rounded-lg border">
                        <div className="text-xl font-bold text-green-600">
                          {resolvedTickets.length}
                        </div>
                        <div className="text-xs text-muted-foreground">Resolvidos</div>
                      </div>
                      <div className="text-center p-3 bg-white dark:bg-slate-800 rounded-lg border">
                        <div className="text-xl font-bold text-orange-600">
                          {pendingTickets.length}
                        </div>
                        <div className="text-xs text-muted-foreground">Pendentes</div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-center py-6">
                    <Star className="w-12 h-12 mx-auto text-slate-400 mb-2" />
                    <p className="text-slate-600 dark:text-slate-400">Nenhum ticket atribuído ainda</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-blue-50/50 to-purple-50/50 border-blue-200/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-blue-700">
                  <Activity className="w-5 h-5" />
                  Resumo de Atividades
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-[#2c4257] rounded-full"></div>
                      <span className="text-sm font-medium">Total Interações</span>
                    </div>
                    <span className="text-lg font-bold text-[#2c4257]">
                      {createdTickets.length + assignedTickets.length}
                    </span>
                  </div>
                  
                  <div className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span className="text-sm font-medium">Nível de Acesso</span>
                    </div>
                    <Badge variant="outline" className="bg-gradient-to-r from-[#2c4257]/10 to-[#6b8fb0]/10">
                      {getRoleLabel(currentUser.role)}
                    </Badge>
                  </div>

                  {currentUser.lastLoginAt && (
                    <div className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-lg border">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        <span className="text-sm font-medium">Último Acesso</span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {formatDate(currentUser.lastLoginAt)}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center p-3 bg-white dark:bg-slate-800 rounded-lg border">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                      <span className="text-sm font-medium">Membro desde</span>
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {formatDate(currentUser.createdAt)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Resumo de Performance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {assignedTickets.length > 0 && (
                <>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Taxa de Resolução:</span>
                    <span className="text-sm font-bold">
                      {Math.round((resolvedTickets.length / assignedTickets.length) * 100)}%
                    </span>
                  </div>
                  
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-600 h-2 rounded-full" 
                      style={{ 
                        width: `${(resolvedTickets.length / assignedTickets.length) * 100}%` 
                      }}
                    ></div>
                  </div>
                </>
              )}
              
              <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {createdTickets.length + assignedTickets.length}
                  </div>
                  <div className="text-xs text-muted-foreground">Total de Interações</div>
                </div>
                
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {permissions?.length || 0}
                  </div>
                  <div className="text-xs text-muted-foreground">Permissões</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}