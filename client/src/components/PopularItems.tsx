import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Star, Users } from "lucide-react";

interface PopularItem {
  id: number;
  name: string;
  description: string;
  price: string;
  category: string;
  popularity_score: number;
  order_count: number;
  is_recommended: boolean;
  dietary_tags: string[];
}

interface PopularItemsProps {
  restaurantId: string;
  category?: string;
  limit?: number;
  showRecommendedOnly?: boolean;
}

export function PopularItems({ 
  restaurantId, 
  category, 
  limit = 5, 
  showRecommendedOnly = false 
}: PopularItemsProps) {
  const { data: items, isLoading } = useQuery<PopularItem[]>({
    queryKey: [
      showRecommendedOnly 
        ? `/api/restaurants/${restaurantId}/recommended-items`
        : `/api/restaurants/${restaurantId}/popular-items`,
      { category, limit }
    ],
    queryFn: async () => {
      const url = showRecommendedOnly 
        ? `/api/restaurants/${restaurantId}/recommended-items?limit=${limit}`
        : `/api/restaurants/${restaurantId}/popular-items?${new URLSearchParams({
            ...(category && { category }),
            limit: limit.toString()
          })}`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch items');
      return response.json();
    }
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            {showRecommendedOnly ? "Staff Recommendations" : "Popular Items"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!items || items.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            {showRecommendedOnly ? "Staff Recommendations" : "Popular Items"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm">
            {showRecommendedOnly 
              ? "No staff recommendations available yet."
              : "No popular items data available yet."
            }
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {showRecommendedOnly ? (
            <Star className="w-5 h-5 text-yellow-500" />
          ) : (
            <TrendingUp className="w-5 h-5" />
          )}
          {showRecommendedOnly ? "Staff Recommendations" : "Popular Items"}
          {category && <Badge variant="outline">{category}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {items.map((item, index) => (
            <div 
              key={item.id} 
              className="flex items-start justify-between p-3 rounded-lg border hover:bg-gray-50 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    #{index + 1}
                  </span>
                  <h4 className="font-medium">{item.name}</h4>
                  {item.is_recommended && (
                    <Star className="w-4 h-4 text-yellow-500 fill-current" />
                  )}
                </div>
                
                <p className="text-sm text-muted-foreground mb-2">
                  {item.description}
                </p>
                
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {item.order_count} orders
                  </span>
                  <span className="flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" />
                    {item.popularity_score}% popularity
                  </span>
                  <Badge variant="secondary" className="text-xs">
                    {item.category}
                  </Badge>
                </div>
              </div>
              
              <div className="text-right ml-4">
                <span className="font-semibold">${item.price}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default PopularItems;