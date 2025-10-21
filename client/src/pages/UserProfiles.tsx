import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Edit2, Users, UserCheck, Eye } from "lucide-react";
import type { User } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SimpleUserModal from "../components/SimpleUserModal";

export default function UserProfiles() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingUser, setEditingUser] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string, role: string }) => {
      return apiRequest(`/api/users/${userId}`, "PATCH", { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setEditingUser(null);
      toast({
        title: "Usuário atualizado",
        description: "Perfil do usuário foi alterado com sucesso.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao atualizar usuário",
        variant: "destructive",
      });
    },
  });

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

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return (
          <div className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ backgroundColor: '#DC2626' }}>
            Administrador
          </div>
        );
      case 'supervisor':
        return (
          <div className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ backgroundColor: '#4a6b85' }}>
            Supervisor
          </div>
        );
      case 'colaborador':
        return (
          <div className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ backgroundColor: '#6b8fb0' }}>
            Colaborador
          </div>
        );
      default:
        return (
          <div className="px-3 py-1 rounded-full text-gray-600 text-sm font-medium border border-gray-300">
            {role}
          </div>
        );
    }
  };

  const getRolePermissions = (role: string) => {
    switch (role) {
      case 'role-admin':
        return 'Pode abrir e atender tickets, gerenciar sistema';
      case 'role-supervisor':
        return 'Pode abrir e atender tickets do departamento';
      case 'role-atendente':
        return 'Pode apenas abrir tickets';
      default:
        return 'Sem permissões definidas';
    }
  };

  const handleViewUser = (userId: string) => {
    console.log('🔍 handleViewUser called with:', userId);
    console.log('🔍 Available users:', users?.map(u => ({ id: u.id, name: u.name })));
    const user = users?.find(u => u.id === userId);
    console.log('🔍 Found user:', user);
    setSelectedUserId(userId);
    setIsDetailModalOpen(true);
    console.log('✅ Modal state set - userId:', userId, 'isOpen:', true);
  };

  const handleCloseModal = () => {
    setSelectedUserId(null);
    setIsDetailModalOpen(false);
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/4"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #ffffff 50%, #f1f5f9 100%)' }}>
      <div className="p-6 space-y-6">
        {/* Header com cores OPUS */}
        <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg" style={{ background: 'linear-gradient(135deg, #2c4257 0%, #4a6b85 100%)' }}>
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold" style={{ background: 'linear-gradient(135deg, #2c4257 0%, #4a6b85 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Perfis de Usuário
              </h1>
              <p className="text-gray-600 mt-1">Gerencie permissões e funções dos usuários do sistema</p>
            </div>
          </div>
        </div>

        {/* Stats Cards com cores OPUS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-0 shadow-lg overflow-hidden">
            <div className="h-1" style={{ background: 'linear-gradient(135deg, #DC2626 0%, #B91C1C 100%)' }}></div>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium" style={{ color: '#2c4257' }}>Administradores</CardTitle>
              <UserCheck className="h-5 w-5" style={{ color: '#DC2626' }} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" style={{ color: '#DC2626' }}>
                {users?.filter(u => u.role === 'admin').length || 0}
              </div>
              <p className="text-sm text-gray-600 mt-1">Podem atender qualquer ticket</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg overflow-hidden">
            <div className="h-1" style={{ background: 'linear-gradient(135deg, #2c4257 0%, #4a6b85 100%)' }}></div>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium" style={{ color: '#2c4257' }}>Supervisores</CardTitle>
              <UserCheck className="h-5 w-5" style={{ color: '#4a6b85' }} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" style={{ color: '#4a6b85' }}>
                {users?.filter(u => u.role === 'supervisor').length || 0}
              </div>
              <p className="text-sm text-gray-600 mt-1">Atendem tickets do departamento</p>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg overflow-hidden">
            <div className="h-1" style={{ background: 'linear-gradient(135deg, #6b8fb0 0%, #9db4c7 100%)' }}></div>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium" style={{ color: '#2c4257' }}>Colaboradores</CardTitle>
              <Users className="h-5 w-5" style={{ color: '#6b8fb0' }} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold" style={{ color: '#6b8fb0' }}>
                {users?.filter(u => u.role === 'colaborador').length || 0}
              </div>
              <p className="text-sm text-gray-600 mt-1">Apenas abrem tickets</p>
            </CardContent>
          </Card>
        </div>

        {/* Users Table */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="border-b border-gray-100">
            <CardTitle style={{ color: '#2c4257' }}>Lista de Usuários</CardTitle>
          <CardDescription>
            Configure as permissões de cada usuário no sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Perfil Atual</TableHead>
                <TableHead>Permissões</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users?.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell className="text-gray-600">{user.email}</TableCell>
                  <TableCell>
                    {editingUser === user.id ? (
                      <Select
                        defaultValue={user.role}
                        onValueChange={(value) => {
                          updateUserMutation.mutate({
                            userId: user.id,
                            role: value,
                          });
                        }}
                      >
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="colaborador">Colaborador</SelectItem>
                          <SelectItem value="supervisor">Supervisor</SelectItem>
                          <SelectItem value="admin">Administrador</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      getRoleBadge(user.role)
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-gray-600">
                    {getRolePermissions(user.role)}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {editingUser === user.id ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingUser(null)}
                          disabled={updateUserMutation.isPending}
                        >
                          Cancelar
                        </Button>
                      ) : (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="hover:bg-opacity-80"
                            style={{ 
                              color: '#4a6b85',
                              backgroundColor: 'rgba(107, 143, 176, 0.1)'
                            }}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              console.log('🔍 Button clicked for user:', user.id);
                              handleViewUser(user.id);
                            }}
                            data-testid={`view-user-${user.id}`}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="hover:bg-opacity-80"
                            style={{ 
                              color: '#4a6b85',
                              backgroundColor: 'rgba(107, 143, 176, 0.1)'
                            }}
                            onClick={() => setEditingUser(user.id)}
                            data-testid={`edit-user-${user.id}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modal de detalhes do usuário */}
      <SimpleUserModal
        user={selectedUserId ? users?.find(u => u.id === selectedUserId) : null}
        isOpen={isDetailModalOpen}
        onClose={handleCloseModal}
        onUserUpdate={(updatedUser) => {
          queryClient.setQueryData(["/api/users"], (oldUsers: any) => 
            oldUsers?.map((u: any) => u.id === updatedUser.id ? updatedUser : u)
          );
        }}
      />


        {/* Permission Info */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="border-b border-gray-100">
            <CardTitle className="text-lg" style={{ color: '#2c4257' }}>Explicação dos Perfis</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-lg p-4 border-l-4" style={{ 
                background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)', 
                borderLeftColor: '#DC2626' 
              }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ backgroundColor: '#DC2626' }}>
                    Administrador
                  </div>
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">
                  • Pode abrir tickets<br/>
                  • Pode atender qualquer ticket<br/>
                  • Acesso total ao sistema<br/>
                  • Gerencia usuários e configurações
                </p>
              </div>

              <div className="rounded-lg p-4 border-l-4" style={{ 
                background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', 
                borderLeftColor: '#4a6b85' 
              }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ backgroundColor: '#4a6b85' }}>
                    Supervisor
                  </div>
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">
                  • Pode abrir tickets<br/>
                  • Pode atender tickets do seu departamento<br/>
                  • Gerencia tickets do departamento<br/>
                  • Acesso limitado às configurações
                </p>
              </div>

              <div className="rounded-lg p-4 border-l-4" style={{ 
                background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)', 
                borderLeftColor: '#6b8fb0' 
              }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="px-3 py-1 rounded-full text-white text-sm font-medium" style={{ backgroundColor: '#6b8fb0' }}>
                    Colaborador
                  </div>
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">
                  • Pode apenas abrir tickets<br/>
                  • Não pode atender tickets<br/>
                  • Acesso limitado ao sistema<br/>
                  • Pode acompanhar seus próprios tickets
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}