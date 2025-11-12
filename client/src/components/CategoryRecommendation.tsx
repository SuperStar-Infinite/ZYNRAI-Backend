import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Brain, 
  CheckCircle, 
  AlertCircle, 
  Lightbulb, 
  TrendingUp,
  Target
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useRestaurant } from "@/hooks/use-restaurant";

// Hide price/cost information from restaurant users (admin-only feature)
const isAdminUser = false;

interface CategoryRecommendation {
  category: string;
  confidence: number;
  reasoning: string;
  alternativeCategories?: string[];
}

interface CategoryRecommendationProps {
  itemName: string;
  itemDescription: string;
  itemPrice: number;
  onRecommendation?: (category: string) => void;
  className?: string;
}

export function CategoryRecommendation({
  itemName,
  itemDescription,
  itemPrice,
  onRecommendation,
  className
}: CategoryRecommendationProps) {
  const [recommendation, setRecommendation] = useState<CategoryRecommendation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { currentRestaurant } = useRestaurant();

  useEffect(() => {
    if (itemName && itemName.length > 2 && currentRestaurant?.id) {
      const timer = setTimeout(() => {
        getRecommendation();
      }, 1000); // Debounce to avoid too many API calls

      return () => clearTimeout(timer);
    }
  }, [itemName, itemDescription, itemPrice, currentRestaurant?.id]);

  const getRecommendation = async () => {
    if (!currentRestaurant?.id) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await apiRequest("POST", "/api/menu/recommend-category", {
        itemName,
        itemDescription,
        itemPrice,
        restaurantId: currentRestaurant.id
      });

      const data = await response.json();
      setRecommendation(data);
    } catch (error) {
      console.error("Error getting category recommendation:", error);
      setError("Failed to get AI recommendation");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Brain className="h-4 w-4 text-blue-600" />
          AI Category Suggestion
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-6 w-20" />
          </div>
        )}

        {error && (
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {recommendation && (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-medium text-sm">{recommendation.category}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onRecommendation?.(recommendation.category)}
                  className="h-6 px-2 text-xs"
                >
                  Use
                </Button>
              </div>
              <p className="text-xs text-gray-600 mt-1">
                {recommendation.reasoning}
              </p>
            </div>

            {recommendation.alternativeCategories && recommendation.alternativeCategories.length > 0 && (
              <div>
                <div className="text-xs text-gray-500 mb-1">Alternatives:</div>
                <div className="flex flex-wrap gap-1">
                  {recommendation.alternativeCategories.map((alt, index) => (
                    <Button
                      key={index}
                      size="sm"
                      variant="ghost"
                      onClick={() => onRecommendation?.(alt)}
                      className="h-5 px-1 text-xs"
                    >
                      {alt}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Confidence Indicator */}
            <div className="pt-2 border-t border-gray-100">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <span>AI Confidence</span>
                <div className="flex items-center gap-1">
                  <div className="w-16 h-1 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-300 ${
                        recommendation.confidence >= 0.8 ? 'bg-green-500' :
                        recommendation.confidence >= 0.6 ? 'bg-yellow-500' : 'bg-red-500'
                      }`}
                      style={{ width: `${recommendation.confidence * 100}%` }}
                    />
                  </div>
                  <span>{Math.round(recommendation.confidence * 100)}%</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {!recommendation && !isLoading && !error && (
          <div className="text-center py-3">
            <Button
              variant="outline"
              size="sm"
              onClick={getRecommendation}
              disabled={!itemName || itemName.length <= 2}
            >
              <Brain className="h-4 w-4 mr-1" />
              Get AI Suggestion
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface RestaurantAnalysisProps {
  className?: string;
}

export function RestaurantAnalysis({ className }: RestaurantAnalysisProps) {
  const [analysis, setAnalysis] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { currentRestaurant } = useRestaurant();

  const analyzeMenu = async () => {
    if (!currentRestaurant?.id) return;

    setIsLoading(true);
    try {
      const response = await fetch("/api/menu/analyze-categories", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
        },
        body: JSON.stringify({
          restaurantId: currentRestaurant.id
        })
      });

      if (!response.ok) {
        throw new Error(`Analysis failed: ${response.status}`);
      }

      const data = await response.json();
      console.log("Menu analysis result:", data);
      setAnalysis(data);
    } catch (error) {
      console.error("Error analyzing menu:", error);
    } finally {
      setIsLoading(false);
    }
  };

  if (!analysis) {
    return (
      <div className={className}>
        <Button onClick={analyzeMenu} disabled={isLoading} className="w-full">
          {isLoading ? "Analyzing..." : "Analyze Menu with AI"}
        </Button>
      </div>
    );
  }

  const profile = analysis.profile;

  return (
    <div className={`${className} space-y-6`}>
      {/* Menu Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Menu Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{profile.menuItemCount}</div>
              <div className="text-sm text-blue-700">Menu Items</div>
            </div>
            
            {isAdminUser && (
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">${profile.averagePrice?.toFixed(2)}</div>
                <div className="text-sm text-green-700">Average Price</div>
              </div>
            )}

            {profile.cuisineType && (
              <div className="text-center p-4 bg-purple-50 rounded-lg">
                <div className="text-lg font-bold text-purple-600">{profile.cuisineType}</div>
                <div className="text-sm text-purple-700">Cuisine Type</div>
              </div>
            )}

            {profile.priceRange && isAdminUser && (
              <div className="text-center p-4 bg-orange-50 rounded-lg">
                <div className="text-lg font-bold text-orange-600">
                  ${profile.priceRange.min} - ${profile.priceRange.max}
                </div>
                <div className="text-sm text-orange-700">Price Range</div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Popularity Analysis */}
      {profile.popularityAnalysis && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Popularity Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-red-50 rounded-lg">
                <div className="text-2xl font-bold text-red-600">
                  {profile.popularityAnalysis.averagePopularity}%
                </div>
                <div className="text-sm text-red-700">Avg Popularity</div>
              </div>
              
              <div className="text-center p-4 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">
                  {profile.popularityAnalysis.totalOrders}
                </div>
                <div className="text-sm text-blue-700">Total Orders</div>
              </div>

              <div className="text-center p-4 bg-yellow-50 rounded-lg">
                <div className="text-2xl font-bold text-yellow-600">
                  {profile.popularityAnalysis.recommendedCount}
                </div>
                <div className="text-sm text-yellow-700">Staff Picks</div>
              </div>
            </div>

            {/* Top Items */}
            {profile.popularityAnalysis.topItems && (
              <div>
                <h4 className="font-medium mb-3">Top Performing Items</h4>
                <div className="space-y-2">
                  {profile.popularityAnalysis.topItems.map((item: any, index: number) => (
                    <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <span className="text-sm font-medium">{item.name}</span>
                      <Badge variant="secondary">{item.score}% popularity</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Category Analysis */}
      {profile.categoryAnalysis && Object.keys(profile.categoryAnalysis).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5" />
              Category Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(profile.categoryAnalysis).map(([category, analysis]: [string, any]) => (
                <div key={category} className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium">{category}</h4>
                    <Badge variant="outline">{analysis.itemCount} items</Badge>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    {isAdminUser && (
                      <>
                        <div>
                          <span className="text-gray-500">Avg Price</span>
                          <div className="font-medium">${analysis.averagePrice}</div>
                        </div>
                        <div>
                          <span className="text-gray-500">Price Range</span>
                          <div className="font-medium">${analysis.priceRange.min} - ${analysis.priceRange.max}</div>
                        </div>
                      </>
                    )}
                    <div>
                      <span className="text-gray-500">Avg Popularity</span>
                      <div className="font-medium">{analysis.averagePopularity}%</div>
                    </div>
                    <div>
                      <span className="text-gray-500">Staff Picks</span>
                      <div className="font-medium">{analysis.recommendedItems}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Dietary Analysis */}
      {profile.dietaryAnalysis && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5" />
              Dietary Options
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">
                  {profile.dietaryAnalysis.dietaryPercentage.vegetarian}%
                </div>
                <div className="text-sm text-green-700">Vegetarian</div>
              </div>
              
              <div className="text-center p-4 bg-emerald-50 rounded-lg">
                <div className="text-2xl font-bold text-emerald-600">
                  {profile.dietaryAnalysis.dietaryPercentage.vegan}%
                </div>
                <div className="text-sm text-emerald-700">Vegan</div>
              </div>

              <div className="text-center p-4 bg-amber-50 rounded-lg">
                <div className="text-2xl font-bold text-amber-600">
                  {profile.dietaryAnalysis.dietaryPercentage.glutenFree}%
                </div>
                <div className="text-sm text-amber-700">Gluten-Free</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Categories */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5" />
            Categories
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {profile.categories.map((category: string, index: number) => (
              <Badge key={index} variant="outline">
                {category}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Re-analyze button */}
      <div className="flex justify-center pt-4 border-t">
        <Button onClick={analyzeMenu} variant="outline" size="sm" disabled={isLoading}>
          {isLoading ? "Analyzing..." : "Re-analyze Menu"}
        </Button>
      </div>
    </div>
  );
}