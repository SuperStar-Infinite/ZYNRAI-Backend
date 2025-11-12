import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRestaurant } from "@/hooks/use-restaurant";

export function SentimentAnalysis() {
  const { currentRestaurant } = useRestaurant();
  
  const { data: metrics, isLoading } = useQuery<{
    sentimentScore: number;
    totalCalls: number;
    transferRate: number;
  }>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "metrics"],
    enabled: !!currentRestaurant?.id,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Customer Sentiment</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-48 flex items-center justify-center">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!metrics) return null;

  const transferRate = metrics.transferRate;
  const circumference = 2 * Math.PI * 56;
  const strokeDashoffset = circumference - (circumference * transferRate) / 100;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Customer Sentiment */}
      <Card className="bg-white shadow-sm border border-gray-200">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold text-neutral">Customer Sentiment</CardTitle>
            <span className="text-sm text-gray-500">Last 30 days</span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Positive Calls</span>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold text-neutral">658</p>
                <p className="text-xs text-gray-500">97.4% of total calls</p>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Needs Improvement</span>
              </div>
              <div className="text-right">
                <p className="text-lg font-semibold text-neutral">17</p>
                <p className="text-xs text-gray-500">2.5% of total calls</p>
              </div>
            </div>
          </div>
          
          <div className="mt-6 p-4 bg-green-50 rounded-lg">
            <div className="flex items-center space-x-2">
              <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center">
                <span className="text-white font-bold text-lg">{metrics.sentimentScore}</span>
              </div>
              <div>
                <p className="font-medium text-neutral">Overall Rating</p>
                <p className="text-sm text-gray-600">Based on call analysis</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Transfers to Human */}
      <Card className="bg-white shadow-sm border border-gray-200">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-neutral">Transfers to Human</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center mb-6">
            <div className="relative w-32 h-32">
              <svg className="transform -rotate-90 w-32 h-32">
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke="#E5E7EB"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="56"
                  stroke="#10B981"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-2xl font-bold text-neutral">{transferRate}</span>
              </div>
            </div>
          </div>
          <div className="text-center">
            <p className="text-sm text-gray-600 mb-4">Transfers to Human</p>
            <div className="text-xs text-gray-500 space-y-1">
              <p>11.4% of total calls</p>
              <p>248 handled by AI</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
