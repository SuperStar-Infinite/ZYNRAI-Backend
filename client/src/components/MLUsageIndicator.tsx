import { useQuery } from "@tanstack/react-query";
import { useRestaurant } from "@/hooks/use-restaurant";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertCircle, CheckCircle } from "lucide-react";

interface MLUsageStats {
  daily: Record<string, number>;
  monthly: Record<string, number>;
  totalCost: number;
}

// For now, we'll hide cost information from restaurant users (only admin can see costs)
// In a full implementation, this would check actual user roles from authentication
const isAdminUser = false; // Set to true only for system administrators

export function MLUsageIndicator() {
  const { currentRestaurant } = useRestaurant();
  
  const { data: usage } = useQuery<MLUsageStats>({
    queryKey: ['/api/restaurants', currentRestaurant?.id, 'ml-usage'],
    enabled: !!currentRestaurant?.id,
    refetchInterval: 60000, // Refresh every minute
  });

  if (!usage) return null;

  const monthlyRecommendations = usage.monthly.category_recommendation || 0;
  
  // Rate limits - focus on monthly limits for restaurants
  const monthlyLimit = 1000;
  
  const monthlyPercentage = (monthlyRecommendations / monthlyLimit) * 100;
  
  const isNearMonthlyLimit = monthlyPercentage > 80;
  const isExceeded = monthlyRecommendations >= monthlyLimit;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex items-center gap-2">
          <Badge 
            variant={isExceeded ? "destructive" : isNearMonthlyLimit ? "secondary" : "default"}
            className="text-xs"
          >
            {isExceeded ? (
              <AlertCircle className="h-3 w-3 mr-1" />
            ) : (
              <CheckCircle className="h-3 w-3 mr-1" />
            )}
            AI: {monthlyRecommendations}/{monthlyLimit}
          </Badge>
        </div>
      </TooltipTrigger>
      <TooltipContent>
        <div className="space-y-1 text-sm">
          <div><strong>Monthly AI Usage:</strong> {monthlyRecommendations}/{monthlyLimit} requests</div>
          {isAdminUser && (
            <div><strong>Monthly Cost:</strong> ${usage.totalCost.toFixed(4)}</div>
          )}
          {isExceeded && (
            <div className="text-red-400">Monthly limit reached! Resets next month.</div>
          )}
          {isNearMonthlyLimit && !isExceeded && (
            <div className="text-yellow-400">Approaching monthly limit</div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}