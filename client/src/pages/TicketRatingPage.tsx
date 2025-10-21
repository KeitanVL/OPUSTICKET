import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Star, CheckCircle, Clock, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Ticket {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  createdAt: string;
  resolvedAt: string;
  assignedTo?: string;
  assignedToName?: string;
}

interface TicketRating {
  id: string;
  rating: number;
  feedback?: string;
  ratedAt: string;
}

export default function TicketRatingPage() {
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Buscar usuário atual do localStorage
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  
  // Buscar tickets resolvidos do usuário atual que podem ser avaliados
  const { data: tickets = [], isLoading } = useQuery<Ticket[]>({
    queryKey: ["/api/tickets/resolved-for-rating"],
    queryFn: async () => {
      const response = await fetch(`/api/tickets/resolved-for-rating?userId=${currentUser.id}`);
      if (!response.ok) throw new Error("Erro ao buscar tickets");
      return response.json();
    },
  });

  // Mutation para criar avaliação
  const createRatingMutation = useMutation({
    mutationFn: async (data: { ticketId: string; rating: number; feedback?: string }) => {
      const response = await fetch("/api/tickets/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Erro ao enviar avaliação");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Avaliação enviada!",
        description: "Obrigado pelo seu feedback.",
      });
      setSelectedTicket(null);
      setRating(0);
      setFeedback("");
      queryClient.invalidateQueries({ queryKey: ["/api/tickets/resolved-for-rating"] });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Não foi possível enviar a avaliação.",
        variant: "destructive",
      });
    },
  });

  const handleSubmitRating = () => {
    if (!selectedTicket || rating === 0) return;
    
    createRatingMutation.mutate({
      ticketId: selectedTicket,
      rating,
      feedback: feedback.trim() || undefined,
    });
  };

  const renderStars = (currentRating: number, interactive: boolean = false) => {
    return Array.from({ length: 5 }, (_, index) => (
      <Star
        key={index}
        className={`w-6 h-6 cursor-pointer transition-colors ${
          index < currentRating
            ? "text-yellow-400 fill-yellow-400"
            : "text-gray-300 hover:text-yellow-200"
        }`}
        onClick={interactive ? () => setRating(index + 1) : undefined}
      />
    ));
  };

  const getPriorityColor = (priority: string) => {
    switch (priority.toLowerCase()) {
      case "critical": return "bg-red-100 text-red-800";
      case "high": return "bg-orange-100 text-orange-800";
      case "medium": return "bg-yellow-100 text-yellow-800";
      case "low": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (isLoading) {
    return (
      <div className="container mx-auto p-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Avaliar Tickets</h1>
        <div className="text-center py-8">Carregando tickets...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Avaliar Tickets</h1>
      <p className="text-gray-600 mb-6">
        Avalie os tickets que foram resolvidos para nos ajudar a melhorar nosso atendimento.
      </p>

      {tickets.length === 0 ? (
        <Card>
          <CardContent className="text-center py-8">
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Nenhum ticket para avaliar
            </h3>
            <p className="text-gray-500">
              Você não possui tickets resolvidos pendentes de avaliação.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {tickets.map((ticket) => (
            <Card key={ticket.id} className="border border-gray-200">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">
                    {ticket.ticketNumber} - {ticket.subject}
                  </CardTitle>
                  <div className="flex items-center space-x-2">
                    <Badge className={getPriorityColor(ticket.priority)}>
                      {ticket.priority}
                    </Badge>
                    <Badge variant="outline" className="bg-green-50 text-green-700">
                      Resolvido
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <p className="text-gray-600 line-clamp-2">{ticket.description}</p>
                  
                  <div className="flex items-center space-x-4 text-sm text-gray-500">
                    <div className="flex items-center space-x-1">
                      <Clock className="w-4 h-4" />
                      <span>Resolvido em {new Date(ticket.resolvedAt).toLocaleDateString('pt-BR')}</span>
                    </div>
                    {ticket.assignedToName && (
                      <div className="flex items-center space-x-1">
                        <User className="w-4 h-4" />
                        <span>Atendido por {ticket.assignedToName}</span>
                      </div>
                    )}
                  </div>

                  {selectedTicket === ticket.id ? (
                    <div className="border-t pt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Como você avalia este atendimento?
                        </label>
                        <div className="flex items-center space-x-1">
                          {renderStars(rating, true)}
                        </div>
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Comentários (opcional)
                        </label>
                        <Textarea
                          value={feedback}
                          onChange={(e) => setFeedback(e.target.value)}
                          placeholder="Compartilhe sua experiência com o atendimento..."
                          rows={3}
                        />
                      </div>

                      <div className="flex space-x-2">
                        <Button
                          onClick={handleSubmitRating}
                          disabled={rating === 0 || createRatingMutation.isPending}
                          className="bg-[#2c4257] hover:bg-[#4a6b85]"
                        >
                          {createRatingMutation.isPending ? "Enviando..." : "Enviar Avaliação"}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setSelectedTicket(null);
                            setRating(0);
                            setFeedback("");
                          }}
                        >
                          Cancelar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      onClick={() => setSelectedTicket(ticket.id)}
                      variant="outline"
                      className="w-full"
                    >
                      Avaliar este Ticket
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}