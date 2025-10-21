import { useQuery } from "@tanstack/react-query";
import type { PriorityStats } from "@shared/schema";

const priorityConfig = {
  critical: { color: "bg-error", textColor: "text-error" },
  high: { color: "bg-warning", textColor: "text-warning" },
  medium: { color: "bg-primary", textColor: "text-primary" },
  low: { color: "bg-success", textColor: "text-success" },
};

interface PriorityBreakdownProps {
  filters?: {
    dateFilter: string;
    priorityFilter: string;
    departmentFilter: string;
  };
}

export default function PriorityBreakdown({ filters }: PriorityBreakdownProps) {
  // Build query parameters
  const buildQueryParams = () => {
    const params = new URLSearchParams();
    if (filters?.dateFilter) params.append('dateFilter', filters.dateFilter);
    if (filters?.departmentFilter && filters.departmentFilter !== 'all') params.append('department', filters.departmentFilter);
    // Note: We don't include priority filter for priority breakdown as it would skew the distribution
    return params.toString();
  };

  const queryParams = buildQueryParams();

  const { data: priorityStats, isLoading } = useQuery<PriorityStats>({
    queryKey: ["/api/dashboard/priority-stats", queryParams],
    queryFn: async () => {
      const url = `/api/dashboard/priority-stats${queryParams ? `?${queryParams}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch priority stats');
      return response.json();
    }
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 bg-gray-20 rounded-full"></div>
                <div className="h-4 bg-gray-20 rounded w-16"></div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-32 bg-gray-20 rounded-full h-2"></div>
                <div className="h-4 bg-gray-20 rounded w-8"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!priorityStats) {
    return (
      <div className="text-center text-gray-50">
        No priority data available
      </div>
    );
  }

  const priorities = [
    { key: "critical", label: "Crítica", ...priorityStats.critical },
    { key: "high", label: "Alta", ...priorityStats.high },
    { key: "medium", label: "Média", ...priorityStats.medium },
    { key: "low", label: "Baixa", ...priorityStats.low },
  ];

  return (
    <div className="space-y-4">
      {priorities.map((priority) => {
        const config = priorityConfig[priority.key as keyof typeof priorityConfig];
        
        return (
          <div key={priority.key} className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-3 h-3 ${config.color} rounded-full`}></div>
              <span className="text-sm text-slate-700 dark:text-slate-300">{priority.label}</span>
            </div>
            <div className="flex items-center space-x-3">
              <div className="w-32 bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                <div 
                  className={`${config.color} h-2 rounded-full transition-all duration-300`}
                  style={{ width: `${priority.percentage}%` }}
                ></div>
              </div>
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 w-8 text-right">
                {priority.count}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
