import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TopBar } from "@/components/layout/topbar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ExportButton } from "@/components/ui/export-button";
import { useRestaurant } from "@/hooks/use-restaurant";
import { Phone, Calendar, HelpCircle, Play, ChevronDown, ChevronUp } from "lucide-react";

export default function CallActivity() {
  const { currentRestaurant } = useRestaurant();
  const [expandedTranscripts, setExpandedTranscripts] = useState<Set<string>>(new Set());
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), // Last 7 days
    to: new Date(),
  });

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
        return <Phone className="text-blue-600 w-5 h-5" />;
      case "reservation":
        return <Calendar className="text-green-600 w-5 h-5" />;
      case "inquiry":
        return <HelpCircle className="text-orange-600 w-5 h-5" />;
      case "question":
        return <HelpCircle className="text-purple-600 w-5 h-5" />;
      default:
        return <Phone className="text-blue-600 w-5 h-5" />;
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

  const toggleTranscript = (activityId: string) => {
    const newExpanded = new Set(expandedTranscripts);
    if (newExpanded.has(activityId)) {
      newExpanded.delete(activityId);
    } else {
      newExpanded.add(activityId);
    }
    setExpandedTranscripts(newExpanded);
  };

  const formatTranscript = (transcript: string) => {
    return transcript.split('\n').map((line, index) => {
      const isCustomer = line.startsWith('Customer:');
      const isAI = line.startsWith('AI:');
      
      return (
        <div key={index} className={`mb-2 ${isCustomer ? 'text-blue-900' : isAI ? 'text-green-800' : ''}`}>
          {isCustomer && <strong className="text-blue-700">Customer: </strong>}
          {isAI && <strong className="text-green-700">AI: </strong>}
          {line.replace(/^(Customer:|AI:)\s*/, '')}
        </div>
      );
    });
  };

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <TopBar title="Call Activity Log" subtitle="Loading call history..." />
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="Call Activity Log" 
        subtitle="Complete history of AI receptionist interactions with full transcripts"
      />
      
      <div className="p-6 space-y-4">
        {/* Date Range and Export Controls */}
        <div className="flex items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center space-x-4">
            <DateRangePicker
              value={dateRange}
              onChange={setDateRange}
              placeholder="Select date range"
            />
          </div>
          <ExportButton
            data={activities || []}
            filename="call_activity_report"
            disabled={!activities || activities.length === 0}
          />
        </div>
        {activities.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Phone className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No call activity found</p>
              <p className="text-sm text-gray-400">Call logs will appear here as customers interact with your AI receptionist</p>
            </CardContent>
          </Card>
        ) : (
          activities.map((activity) => (
            <Card key={activity.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-start space-x-4">
                  <div className={`p-3 ${getIconBgColor(activity.type)} rounded-lg flex-shrink-0`}>
                    {getActivityIcon(activity.type)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-lg font-semibold text-gray-900">{activity.summary}</h3>
                      <span className="text-sm text-gray-500">{activity.time}</span>
                    </div>
                    
                    <p className="text-gray-600 mb-3">{activity.details}</p>
                    
                    <div className="flex items-center space-x-4 mb-3">
                      <span className="text-sm text-gray-500">📞 {activity.phone}</span>
                      <span className="text-sm text-gray-500">⏱️ {activity.duration}</span>
                      {getStatusBadge(activity.status)}
                      {getSentimentBadge(activity.customer_sentiment)}
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex space-x-2">
                        <Button variant="ghost" size="sm">
                          <Play className="w-4 h-4 mr-1" />
                          Listen
                        </Button>
                        {activity.transcript && (
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => toggleTranscript(activity.id)}
                          >
                            {expandedTranscripts.has(activity.id) ? (
                              <>
                                <ChevronUp className="w-4 h-4 mr-1" />
                                Hide Transcript
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-4 h-4 mr-1" />
                                View Transcript
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                    
                    {activity.transcript && expandedTranscripts.has(activity.id) && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-lg border-l-4 border-blue-500">
                        <h4 className="font-medium text-gray-900 mb-3">Full Conversation Transcript</h4>
                        <div className="text-sm leading-relaxed">
                          {formatTranscript(activity.transcript)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}