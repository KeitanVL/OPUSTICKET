import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MessageCircle, Clock, User, Bot, Plus, Send } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { apiRequest } from '@/lib/queryClient';

interface Comment {
  id: string;
  content: string;
  isSystem: boolean;
  createdAt: string;
  userId: string;
  userName: string;
  userEmail: string;
}

interface TicketCommentsProps {
  ticketId: string;
  ticketNumber: string;
}

export function TicketComments({ ticketId, ticketNumber }: TicketCommentsProps) {
  const [newComment, setNewComment] = useState('');
  const [showAddComment, setShowAddComment] = useState(false);
  const queryClient = useQueryClient();

  // Fetch comments
  const { data: comments = [], isLoading } = useQuery({
    queryKey: ['ticket-comments', ticketId],
    queryFn: async () => {
      const response = await fetch(`/api/tickets/${ticketId}/comments`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Erro ao carregar comentários');
      }
      return response.json();
    },
  });

  // Add comment mutation
  const addCommentMutation = useMutation({
    mutationFn: async (content: string) => {
      const response = await fetch(`/api/tickets/${ticketId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          content,
          isSystem: false
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Erro ao enviar comentário');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket-comments', ticketId] });
      setNewComment('');
      setShowAddComment(false);
    },
    onError: (error: Error) => {
      console.error('Erro ao enviar comentário:', error);
      // Aqui você pode adicionar uma notificação de erro se necessário
    }
  });

  const handleAddComment = () => {
    if (newComment.trim()) {
      addCommentMutation.mutate(newComment.trim());
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return formatDistanceToNow(new Date(dateString), {
        addSuffix: true,
        locale: ptBR
      });
    } catch {
      return 'Data inválida';
    }
  };

  if (isLoading) {
    return (
      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4">
          <MessageCircle className="w-5 h-5 text-[#2c4257]" />
          <h3 className="text-lg font-semibold text-gray-900">Comentários</h3>
        </div>
        <div className="text-center py-8 text-gray-500">
          Carregando comentários...
        </div>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-[#2c4257]" />
          <h3 className="text-lg font-semibold text-gray-900">
            Comentários {comments.length > 0 && `(${comments.length})`}
          </h3>
        </div>
        
        {!showAddComment && (
          <Button
            onClick={() => setShowAddComment(true)}
            size="sm"
            className="bg-[#2c4257] hover:bg-[#4a6b85] text-white"
          >
            <Plus className="w-4 h-4 mr-1" />
            Adicionar
          </Button>
        )}
      </div>
      
      <div className="flex-1 flex flex-col p-4">

        {/* Add Comment Form */}
        {showAddComment && (
          <div className="mb-4 space-y-3">
            <Textarea
              placeholder="Escreva seu comentário..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="min-h-[100px] resize-none"
              data-testid="textarea-new-comment"
            />
            <div className="flex gap-2 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowAddComment(false);
                  setNewComment('');
                }}
                size="sm"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleAddComment}
                disabled={!newComment.trim() || addCommentMutation.isPending}
                size="sm"
                className="bg-[#2c4257] hover:bg-[#4a6b85] text-white"
                data-testid="button-add-comment"
              >
                <Send className="w-4 h-4 mr-1" />
                {addCommentMutation.isPending ? 'Enviando...' : 'Enviar'}
              </Button>
            </div>
          </div>
        )}

        {/* Comments List */}
        {comments.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-gray-500">
              <MessageCircle className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="text-lg font-medium mb-1">Nenhum comentário ainda</p>
              <p className="text-sm">Seja o primeiro a comentar neste ticket</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 border rounded-lg overflow-hidden">
            <div 
              className="h-full w-full overflow-y-auto overflow-x-hidden"
              id="ticket-comments-scroll"
              style={{ maxHeight: 'calc(95vh - 300px)', minHeight: '400px' }}
            >
              <div className="p-4 space-y-4">
                {comments.map((comment: Comment, index: number) => (
                  <div key={comment.id}>
                    <div className="flex gap-3">
                      {/* Avatar/Icon */}
                      <div className="flex-shrink-0">
                        {comment.isSystem ? (
                          <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#2c4257] to-[#4a6b85] flex items-center justify-center">
                            <Bot className="w-4 h-4 text-white" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center">
                            <User className="w-4 h-4 text-gray-600" />
                          </div>
                        )}
                      </div>

                      {/* Comment Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="font-medium text-gray-900 text-sm">
                            {comment.isSystem ? 'Sistema' : comment.userName || 'Usuário'}
                          </span>
                          
                          {comment.isSystem && (
                            <Badge variant="secondary" className="text-xs bg-gradient-to-r from-[#2c4257] to-[#4a6b85] text-white">
                              Automático
                            </Badge>
                          )}
                          
                          <div className="flex items-center gap-1 text-xs text-gray-500 ml-auto">
                            <Clock className="w-3 h-3" />
                            {formatDate(comment.createdAt)}
                          </div>
                        </div>
                        
                        <div className={`rounded-lg p-3 ${
                          comment.isSystem 
                            ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200' 
                            : 'bg-gray-50 border border-gray-200'
                        }`}>
                          <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">
                            {comment.content}
                          </p>
                        </div>
                      </div>
                    </div>
                    
                    {index < comments.length - 1 && (
                      <Separator className="mt-4" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}