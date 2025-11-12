import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  Brain, 
  TestTube, 
  Sparkles, 
  Target,
  TrendingUp,
  AlertCircle,
  Clock,
  Eye
} from "lucide-react";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";

// Hide price/cost information from restaurant users (admin-only feature)
const isAdminUser = false;

// Test menu items to demonstrate the ML capabilities
const TEST_ITEMS = [
  {
    name: "Lobster Bisque",
    description: "Rich and creamy lobster soup with cognac and fresh herbs",
    price: 18
  },
  {
    name: "Crispy Calamari",
    description: "Golden fried squid rings served with marinara sauce",
    price: 14
  },
  {
    name: "Wagyu Beef Tenderloin",
    description: "Premium Japanese beef grilled to perfection with truffle sauce",
    price: 65
  },
  {
    name: "Margherita Pizza",
    description: "Classic pizza with fresh mozzarella, basil, and San Marzano tomatoes",
    price: 22
  },
  {
    name: "Tiramisu",
    description: "Traditional Italian dessert with mascarpone, coffee, and cocoa",
    price: 12
  }
];

interface CategoryRecommendation {
  category: string;
  confidence: number;
  reasoning: string;
  alternativeCategories?: string[];
  rateLimitInfo?: {
    remaining: number;
    resetTime: string;
  };
}

export function MLTestPanel() {
  const [testItem, setTestItem] = useState({
    name: "",
    description: "",
    price: 0
  });
  const [isLoading, setIsLoading] = useState(false);
  const [recommendation, setRecommendation] = useState<CategoryRecommendation | null>(null);
  const [lastTestedItem, setLastTestedItem] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [selectedTest, setSelectedTest] = useState<any>(null);
  
  const { currentRestaurant } = useRestaurant();

  const handleTestItem = async (item?: typeof TEST_ITEMS[0]) => {
    const itemToTest = item || testItem;
    
    if (!itemToTest.name || !currentRestaurant?.id) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/menu/recommend-category", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
        },
        body: JSON.stringify({
          itemName: itemToTest.name,
          itemDescription: itemToTest.description,
          itemPrice: itemToTest.price,
          restaurantId: currentRestaurant.id
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        if (response.status === 429) {
          setError(`Rate limit exceeded: ${errorData.message}`);
          return;
        }
        throw new Error(errorData.error || `Request failed: ${response.status}`);
      }

      const result = await response.json();
      console.log("ML Recommendation result:", result);

      setRecommendation(result);
      setLastTestedItem(itemToTest);
      setRecommendations(prev => [{
        ...itemToTest,
        recommendation: result,
        timestamp: new Date().toLocaleTimeString()
      }, ...prev.slice(0, 4)]); // Keep only last 5 results

    } catch (error) {
      console.error("Error testing ML recommendation:", error);
      setError(error instanceof Error ? error.message : "Failed to get recommendation. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return "text-green-600 bg-green-50 border-green-200";
    if (confidence >= 0.6) return "text-yellow-600 bg-yellow-50 border-yellow-200";
    return "text-red-600 bg-red-50 border-red-200";
  };

  const getConfidenceIcon = (confidence: number) => {
    if (confidence >= 0.8) return <Target className="h-4 w-4" />;
    if (confidence >= 0.6) return <TrendingUp className="h-4 w-4" />;
    return <AlertCircle className="h-4 w-4" />;
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TestTube className="h-5 w-5 text-blue-600" />
          ML Category Test Panel
          <Badge variant="secondary" className="text-xs">
            <Sparkles className="h-3 w-3 mr-1" />
            Live Testing
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Test Custom Item */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Test Custom Item
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              placeholder="Item name"
              value={testItem.name}
              onChange={(e) => setTestItem(prev => ({ ...prev, name: e.target.value }))}
            />
            {isAdminUser && (
              <Input
                type="number"
                placeholder="Price"
                value={testItem.price || ""}
                onChange={(e) => setTestItem(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
              />
            )}
            <Button 
              onClick={() => handleTestItem()}
              disabled={!testItem.name || isLoading}
            >
              {isLoading ? "Testing..." : "Test Item"}
            </Button>
          </div>
          
          <Textarea
            placeholder="Item description (optional)"
            value={testItem.description}
            onChange={(e) => setTestItem(prev => ({ ...prev, description: e.target.value }))}
            rows={2}
          />
        </div>

        {/* Quick Test Items */}
        <div className="space-y-4">
          <h3 className="text-sm font-medium text-gray-700">Quick Test Examples:</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {TEST_ITEMS.map((item, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                onClick={() => handleTestItem(item)}
                disabled={isLoading}
                className="justify-start h-auto p-3"
              >
                <div className="text-left">
                  <div className="font-medium text-sm">{item.name}</div>
                  {isAdminUser && (
                    <div className="text-xs text-gray-500">${item.price}</div>
                  )}
                </div>
              </Button>
            ))}
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="space-y-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        )}

        {/* Current Recommendation */}
        {recommendation && lastTestedItem && !isLoading && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Latest Recommendation</h3>
            <div className="p-4 border rounded-lg bg-gray-50">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h4 className="font-medium text-lg">{lastTestedItem.name}</h4>
                  {lastTestedItem.description && (
                    <p className="text-sm text-gray-600 mt-1">{lastTestedItem.description}</p>
                  )}
                  {isAdminUser && lastTestedItem.price && (
                    <p className="text-sm text-gray-500">${lastTestedItem.price}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <Badge className={`${getConfidenceColor(recommendation.confidence)} border`}>
                  {getConfidenceIcon(recommendation.confidence)}
                  <span className="ml-1">{Math.round(recommendation.confidence * 100)}% confident</span>
                </Badge>
                <Badge variant="outline">
                  {recommendation.category}
                </Badge>
              </div>
              <p className="text-sm text-gray-600 mb-2">{recommendation.reasoning}</p>
              
              {recommendation.alternativeCategories && recommendation.alternativeCategories.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-1">Alternative suggestions:</p>
                  <div className="flex gap-1 flex-wrap">
                    {recommendation.alternativeCategories.map((alt, idx) => (
                      <Badge key={idx} variant="secondary" className="text-xs">
                        {alt}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}


            </div>
          </div>
        )}

        {/* Recent Tests */}
        {recommendations.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Recent Tests</h3>
            <div className="space-y-2">
              {recommendations.map((rec, index) => (
                <Dialog key={index}>
                  <DialogTrigger asChild>
                    <div className="flex items-center justify-between p-3 border rounded bg-white hover:bg-gray-50 cursor-pointer transition-colors">
                      <div>
                        <div className="font-medium">{rec.name}</div>
                        <div className="text-sm text-gray-600 flex items-center gap-2">
                          <span>{rec.recommendation.category}</span>
                          <Badge variant="outline" className="text-xs">
                            {Math.round(rec.recommendation.confidence * 100)}%
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-xs text-gray-500 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {rec.timestamp}
                        </div>
                        <Eye className="h-4 w-4 text-gray-400" />
                      </div>
                    </div>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-2">
                        <TestTube className="h-5 w-5" />
                        Test Details: {rec.name}
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-6">
                      {/* Tested Item Details */}
                      <div className="p-4 bg-gray-50 rounded-lg">
                        <h4 className="font-medium mb-2">Tested Item</h4>
                        <div className="space-y-2">
                          <div>
                            <span className="font-medium">Name:</span> {rec.name}
                          </div>
                          {rec.description && (
                            <div>
                              <span className="font-medium">Description:</span> {rec.description}
                            </div>
                          )}
                          {isAdminUser && rec.price && (
                            <div>
                              <span className="font-medium">Price:</span> ${rec.price}
                            </div>
                          )}
                          <div>
                            <span className="font-medium">Tested at:</span> {rec.timestamp}
                          </div>
                        </div>
                      </div>

                      {/* Recommendation Results */}
                      <div className="space-y-4">
                        <h4 className="font-medium">AI Recommendation</h4>
                        <div className="p-4 border rounded-lg">
                          <div className="flex items-center gap-2 mb-3">
                            <Badge className={`${getConfidenceColor(rec.recommendation.confidence)} border`}>
                              {getConfidenceIcon(rec.recommendation.confidence)}
                              <span className="ml-1">{Math.round(rec.recommendation.confidence * 100)}% confident</span>
                            </Badge>
                            <Badge variant="outline">{rec.recommendation.category}</Badge>
                          </div>
                          
                          <div className="text-sm text-gray-700 mb-3">
                            <strong>Reasoning:</strong> {rec.recommendation.reasoning}
                          </div>

                          {rec.recommendation.alternativeCategories && rec.recommendation.alternativeCategories.length > 0 && (
                            <div className="text-sm">
                              <strong>Alternative suggestions:</strong>
                              <div className="flex flex-wrap gap-1 mt-1">
                                {rec.recommendation.alternativeCategories.map((alt: string, altIndex: number) => (
                                  <Badge key={altIndex} variant="secondary" className="text-xs">
                                    {alt}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}

                          {rec.recommendation.rateLimitInfo && (
                            <div className="text-xs text-gray-500 mt-3 pt-3 border-t">
                              Rate Limit: {rec.recommendation.rateLimitInfo.remaining} requests remaining
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}