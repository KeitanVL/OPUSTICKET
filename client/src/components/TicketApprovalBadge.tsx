import { Shield, Clock, User, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface TicketApprovalBadgeProps {
  approvalStatus?: string;
  approvalRequiredBy?: string;
  approvalRequestedAt?: string;
  approverName?: string;
  className?: string;
}

export function TicketApprovalBadge({ 
  approvalStatus, 
  approvalRequiredBy, 
  approvalRequestedAt,
  approverName,
  className = "" 
}: TicketApprovalBadgeProps) {
  if (!approvalStatus || approvalStatus === 'none') {
    return null;
  }

  const getApprovalDisplay = () => {
    switch (approvalStatus) {
      case 'pending':
        return {
          icon: <Clock className="w-3 h-3" />,
          text: "APROVAÇÃO",
          variant: "secondary" as const,
          color: "bg-orange-100 text-orange-800 border-orange-200",
          tooltip: `Ticket bloqueado aguardando aprovação${approverName ? ` de ${approverName}` : ''}${approvalRequestedAt ? ` desde ${new Date(approvalRequestedAt).toLocaleString('pt-BR')}` : ''}`
        };
      case 'approved':
        return {
          icon: <Shield className="w-3 h-3" />,
          text: "Aprovado",
          variant: "default" as const,
          color: "bg-green-100 text-green-800 border-green-200",
          tooltip: "Ticket aprovado e liberado para atendimento"
        };
      case 'rejected':
        return {
          icon: <AlertCircle className="w-3 h-3" />,
          text: "Rejeitado",
          variant: "destructive" as const,
          color: "bg-red-100 text-red-800 border-red-200",
          tooltip: "Ticket rejeitado na aprovação"
        };
      default:
        return null;
    }
  };

  const display = getApprovalDisplay();
  if (!display) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge 
            variant={display.variant} 
            className={`${display.color} flex items-center gap-1 ${className}`}
          >
            {display.icon}
            <span className="text-xs font-medium">{display.text}</span>
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p>{display.tooltip}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}