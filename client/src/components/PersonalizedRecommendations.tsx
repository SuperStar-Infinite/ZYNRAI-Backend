import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";
import { getAuthHeadersOnly } from "@/lib/apiConfig";
import { 
  Sparkles, 
  Star, 
  Clock, 
  DollarSign, 
  Heart,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Settings,
  ChefHat,
  Utensils,
  Loader2,
  Plus
} from "lucide-react";

interface RecommendationItem {
  menuItem: {
    id: number;
    name: string;
    description: string;
    price: string;
    category: string;
    dietary_tags: string[];
    food_type: string[];
    image_url?: string;
    pronunciation_guide?: string;
  };
  score: number;
  rationale: string;
  basedOnTags?: Array<{
    id: number;
    display_name: string;
    tag_key: string;
    tag_type: string;
  }>;
}

interface PersonalizedRecommendationsProps {
  customerId: number;
  customerName?: string;
  className?: string;
  showControls?: boolean;
  onAddToOrder?: (item: any, quantity?: number) => void;
  limit?: number;
}

export function PersonalizedRecommendations({ 
  customerId, 
  customerName, 
  className = "",
  showControls = true,
  onAddToOrder,
  limit: propLimit
}: PersonalizedRecommendationsProps) {
  const { currentRestaurant } = useRestaurant();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Recommendation options
  const [limit, setLimit] = useState(propLimit || 5);
  const [excludeRecentlyOrdered, setExcludeRecentlyOrdered] = useState(true);
  const [preferenceBoost, setPreferenceBoost] = useState(1.5);
  
  // Feedback state
  const [feedbackSession, setFeedbackSession] = useState<string | null>(null);
  const [feedbackNotes, setFeedbackNotes] = useState("");

  // Fetch personalized recommendations
  const { data: recommendationsData, isLoading, refetch } = useQuery({
    queryKey: ["recommendations", customerId, currentRestaurant?.id, limit, excludeRecentlyOrdered, preferenceBoost],
    queryFn: async () => {
      if (!currentRestaurant?.id || !customerId) return null;
      
      const params = new URLSearchParams({
        restaurantId: currentRestaurant.id,
        limit: limit.toString(),
        excludeRecentlyOrdered: excludeRecentlyOrdered.toString(),
        preferenceBoost: preferenceBoost.toString()
      });

      const response = await fetch(`/api/customers/${customerId}/recommendations?${params}`, {
        headers: getAuthHeadersOnly()
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch recommendations');
      }
      
      return response.json();
    },
    enabled: !!currentRestaurant?.id && !!customerId,
  });

  // Submit feedback mutation
  const feedbackMutation = useMutation({
    mutationFn: async ({ sessionId, rating, notes }: { 
      sessionId: string; 
      rating: 'positive' | 'negative'; 
      notes?: string 
    }) => {
      const response = await apiRequest("POST", `/api/recommendations/${sessionId}/feedback`, {
        customer_rating: rating,
        staff_notes: notes || "",
        feedback_type: "staff_review"
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Feedback Submitted",
        description: "Thank you for rating these recommendations!",
      });
      setFeedbackSession(null);
      setFeedbackNotes("");
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Feedback Failed",
        description: error.message || "Failed to submit feedback",
        variant: "destructive",
      });
    },
  });

  const handleFeedback = (rating: 'positive' | 'negative') => {
    if (!recommendationsData?.sessionId) return;
    
    feedbackMutation.mutate({
      sessionId: recommendationsData.sessionId,
      rating,
      notes: feedbackNotes
    });
  };

  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            Personalized Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="ml-2">Generating recommendations...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!recommendationsData?.recommendations?.length) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            Personalized Recommendations
            {customerName && <span className="text-sm font-normal text-gray-500">for {customerName}</span>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-500">
            <ChefHat className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>No recommendations available.</p>
            <p className="text-sm">Add customer preferences to get personalized suggestions.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const recommendations: RecommendationItem[] = recommendationsData.recommendations;

  return (
    <Card className={className}>
      <CardHeader className="space-y-4">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            Personalized Recommendations
            {customerName && <span className="text-sm font-normal text-gray-500">for {customerName}</span>}
          </div>
          <Badge variant="outline" className="text-xs">
            Session: {recommendationsData.sessionId?.slice(0, 8)}...
          </Badge>
        </CardTitle>

        {/* Recommendation Controls */}
        {showControls && (
          <div className="bg-gray-50 p-4 rounded-lg space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Settings className="w-4 h-4" />
              <span className="text-sm font-medium">Recommendation Settings</span>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label className="text-xs">Number of Recommendations</Label>
                <Select value={limit.toString()} onValueChange={(value) => setLimit(parseInt(value))}>
                  <SelectTrigger data-testid="select-limit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3 items</SelectItem>
                    <SelectItem value="5">5 items</SelectItem>
                    <SelectItem value="8">8 items</SelectItem>
                    <SelectItem value="10">10 items</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Preference Boost: {preferenceBoost}x</Label>
                <Slider
                  value={[preferenceBoost]}
                  onValueChange={([value]) => setPreferenceBoost(value)}
                  min={1}
                  max={3}
                  step={0.1}
                  className="w-full"
                  data-testid="slider-preference-boost"
                />
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="excludeRecent"
                  checked={excludeRecentlyOrdered}
                  onChange={(e) => setExcludeRecentlyOrdered(e.target.checked)}
                  data-testid="checkbox-exclude-recent"
                />
                <Label htmlFor="excludeRecent" className="text-xs">
                  Exclude recently ordered
                </Label>
              </div>
            </div>

            <Button 
              onClick={() => refetch()} 
              size="sm"
              data-testid="button-refresh"
            >
              Refresh Recommendations
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Recommendations List */}
        <div className="space-y-4">
          {recommendations.map((rec, index) => (
            <div 
              key={`${rec.menuItem.id}-${index}`} 
              className="border rounded-lg p-4 hover:bg-gray-50 transition-colors"
              data-testid={`recommendation-${rec.menuItem.id}`}
            >
              <div className="flex justify-between items-start mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-lg" data-testid={`text-name-${rec.menuItem.id}`}>
                      {rec.menuItem.name}
                    </h3>
                    <Badge variant="secondary" className="text-xs" data-testid={`badge-score-${rec.menuItem.id}`}>
                      Score: {rec.score}
                    </Badge>
                  </div>
                  <p className="text-gray-600 mb-2" data-testid={`text-description-${rec.menuItem.id}`}>
                    {rec.menuItem.description}
                  </p>
                  
                  {/* Rationale */}
                  <div className="bg-blue-50 p-3 rounded-md mb-3">
                    <p className="text-sm text-blue-800" data-testid={`text-rationale-${rec.menuItem.id}`}>
                      <MessageSquare className="w-4 h-4 inline mr-1" />
                      {rec.rationale}
                    </p>
                  </div>

                  {/* Tags and Details */}
                  <div className="flex flex-wrap gap-2 mb-3">
                    <div className="flex items-center gap-1 text-green-600">
                      <DollarSign className="w-4 h-4" />
                      <span className="text-sm font-medium" data-testid={`text-price-${rec.menuItem.id}`}>
                        ${rec.menuItem.price}
                      </span>
                    </div>
                    
                    <Badge variant="outline" data-testid={`badge-category-${rec.menuItem.id}`}>
                      {rec.menuItem.category}
                    </Badge>

                    {rec.menuItem.dietary_tags?.map((tag, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}

                    {rec.basedOnTags?.map((tag, i) => (
                      <Badge key={i} variant="default" className="text-xs bg-purple-100 text-purple-800">
                        <Heart className="w-3 h-3 mr-1" />
                        {tag.display_name}
                      </Badge>
                    ))}
                  </div>

                  {rec.menuItem.pronunciation_guide && (
                    <p className="text-xs text-gray-500 italic">
                      Pronunciation: {rec.menuItem.pronunciation_guide}
                    </p>
                  )}
                </div>
                
                {/* Add to Order Button */}
                {onAddToOrder && (
                  <div className="ml-4">
                    <Button
                      onClick={() => onAddToOrder(rec.menuItem, 1)}
                      size="sm"
                      variant="default"
                      className="bg-green-600 hover:bg-green-700"
                      data-testid={`button-add-to-order-${rec.menuItem.id}`}
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Add to Order
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Feedback Section */}
        <div className="border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <Label className="text-sm font-medium">Rate these recommendations</Label>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleFeedback('positive')}
                disabled={feedbackMutation.isPending}
                data-testid="button-feedback-positive"
              >
                <ThumbsUp className="w-4 h-4 mr-1" />
                Helpful
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setFeedbackSession(recommendationsData.sessionId)}
                data-testid="button-feedback-negative"
              >
                <ThumbsDown className="w-4 h-4 mr-1" />
                Not Helpful
              </Button>
            </div>
          </div>

          {feedbackSession && (
            <div className="space-y-3 bg-gray-50 p-3 rounded-lg">
              <Textarea
                placeholder="What could be improved with these recommendations?"
                value={feedbackNotes}
                onChange={(e) => setFeedbackNotes(e.target.value)}
                data-testid="textarea-feedback-notes"
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={() => handleFeedback('negative')}
                  disabled={feedbackMutation.isPending}
                  data-testid="button-submit-feedback"
                >
                  Submit Feedback
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setFeedbackSession(null)}
                  data-testid="button-cancel-feedback"
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}