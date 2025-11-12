import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Phone, Clock, Users, ShoppingCart } from "lucide-react";
import { useRestaurant } from "@/hooks/use-restaurant";

export function MetricsGrid() {
  const { currentRestaurant } = useRestaurant();
  
  const { data: metrics, isLoading } = useQuery<{
    totalCalls: number;
    averageCallTime: string;
    uniqueCallers: number;
    ordersPlaced: number;
    sentimentScore: number;
    transferRate: number;
  }>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "metrics"],
    enabled: !!currentRestaurant?.id,
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!metrics) return null;

  const metricCards = [
    {
      icon: Phone,
      title: "Total Calls",
      value: metrics.totalCalls.toLocaleString(),
      subtitle: "Today",
      change: "+12% from yesterday",
      color: "bg-blue-100 text-blue-600",
    },
    {
      icon: Clock,
      title: "On the Phone",
      value: metrics.averageCallTime,
      subtitle: "Average",
      change: "-5% efficiency up",
      color: "bg-green-100 text-green-600",
    },
    {
      icon: Users,
      title: "Unique Callers",
      value: metrics.uniqueCallers.toLocaleString(),
      subtitle: "Unique",
      change: "+8% new customers",
      color: "bg-purple-100 text-purple-600",
    },
    {
      icon: ShoppingCart,
      title: "Orders Placed",
      value: metrics.ordersPlaced.toLocaleString(),
      subtitle: "Today",
      change: "+15% conversion",
      color: "bg-orange-100 text-orange-600",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {metricCards.map((metric, index) => {
        const Icon = metric.icon;
        return (
          <Card key={index} className="bg-white shadow-sm border border-gray-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2 rounded-lg ${metric.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-sm text-gray-500">{metric.subtitle}</span>
              </div>
              <div className="space-y-1">
                <p className="text-2xl font-bold text-neutral">{metric.value}</p>
                <p className="text-sm text-gray-600">{metric.title}</p>
                <p className="text-xs text-green-600">{metric.change}</p>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
