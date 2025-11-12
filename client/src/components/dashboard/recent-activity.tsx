import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Phone, Calendar, HelpCircle, Play } from "lucide-react";
import { useRestaurant } from "@/hooks/use-restaurant";

export function RecentActivity() {
  const { currentRestaurant } = useRestaurant();
  
  const { data: activities = [], isLoading } = useQuery<Array<{
    id: string;
    type: string;
    summary: string;
    details: string;
    phone: string;
    duration: string;
    status: string;
    time: string;
    customer_sentiment?: string;
    transcript?: string;
  }>>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "activity"],
    enabled: !!currentRestaurant?.id,
  });

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "pickup_order":
        return <Phone className="text-blue-600 text-sm" />;
      case "reservation":
        return <Calendar className="text-green-600 text-sm" />;
      case "inquiry":
        return <HelpCircle className="text-orange-600 text-sm" />;
      case "question":
        return <HelpCircle className="text-purple-600 text-sm" />;
      default:
        return <Phone className="text-blue-600 text-sm" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "successful":
        return <Badge className="bg-green-100 text-green-700">Successful</Badge>;
      case "booked":
        return <Badge className="bg-green-100 text-green-700">Booked</Badge>;
      case "info_only":
        return <Badge className="bg-blue-100 text-blue-700">Info Only</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const getSentimentBadge = (sentiment?: string) => {
    if (!sentiment) return null;
    switch (sentiment.toLowerCase()) {
      case "excellent":
        return <Badge className="bg-green-100 text-green-800">😊 Excellent</Badge>;
      case "good":
        return <Badge className="bg-blue-100 text-blue-800">🙂 Good</Badge>;
      case "fair":
        return <Badge className="bg-yellow-100 text-yellow-800">😐 Fair</Badge>;
      case "poor":
        return <Badge className="bg-red-100 text-red-800">😞 Poor</Badge>;
      default:
        return <Badge variant="outline">{sentiment}</Badge>;
    }
  };

  const getIconBgColor = (type: string) => {
    switch (type) {
      case "pickup_order":
        return "bg-blue-100";
      case "reservation":
        return "bg-green-100";
      case "inquiry":
        return "bg-orange-100";
      case "question":
        return "bg-purple-100";
      default:
        return "bg-blue-100";
    }
  };

  if (isLoading) {
    return (
      <Card className="bg-white shadow-sm border border-gray-200">
        <CardHeader>
          <CardTitle>Recent Call Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="flex items-start space-x-3 p-3">
                  <div className="w-10 h-10 bg-gray-200 rounded-lg"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-white shadow-sm border border-gray-200">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-neutral">Recent Call Activity</CardTitle>
          <Button variant="link" className="text-primary text-sm hover:underline p-0">
            View All Logs
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {activities.map((activity) => (
            <div
              key={activity.id}
              className="flex items-start space-x-3 p-3 hover:bg-gray-50 rounded-lg transition-colors"
            >
              <div className={`p-2 ${getIconBgColor(activity.type)} rounded-lg mt-1`}>
                {getActivityIcon(activity.type)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-neutral truncate">
                    {activity.summary}
                  </p>
                  <span className="text-xs text-gray-500">{activity.time}</span>
                </div>
                <p className="text-xs text-gray-600 mt-1">{activity.details}</p>
                <div className="flex items-center mt-2 space-x-4">
                  <span className="text-xs text-gray-500">{activity.phone}</span>
                  <span className="text-xs text-gray-500">{activity.duration}</span>
                  {getStatusBadge(activity.status)}
                  {getSentimentBadge(activity.customer_sentiment)}
                </div>
              </div>
              <Button variant="ghost" size="icon" className="text-gray-400 hover:text-gray-600">
                <Play className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
