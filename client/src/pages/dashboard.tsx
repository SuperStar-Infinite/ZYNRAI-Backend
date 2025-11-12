import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TopBar } from "@/components/layout/topbar";
import { MetricsGrid } from "@/components/dashboard/metrics-grid";
import { ConversationsChart } from "@/components/dashboard/conversations-chart";
import { SentimentAnalysis } from "@/components/dashboard/sentiment-analysis";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ExportButton } from "@/components/ui/export-button";
import { useRestaurant } from "@/hooks/use-restaurant";

export default function Dashboard() {
  const { currentRestaurant } = useRestaurant();
  
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000), // Last 7 days
    to: new Date(),
  });

  // Fetch dashboard data for export
  const { data: metricsData } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "metrics"],
    enabled: !!currentRestaurant?.id,
  });

  const { data: activityData } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "activity"],
    enabled: !!currentRestaurant?.id,
  });

  const { data: conversationStats } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "conversation-stats"],
    enabled: !!currentRestaurant?.id,
  });

  // Fetch menu analysis data
  const { data: menuAnalysis } = useQuery({
    queryKey: ["/api/menu/analyze-categories", currentRestaurant?.id],
    queryFn: async () => {
      if (!currentRestaurant?.id) return null;
      const response = await fetch('/api/menu/analyze-categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a'
        },
        body: JSON.stringify({ restaurantId: currentRestaurant.id })
      });
      if (!response.ok) throw new Error('Failed to fetch menu analysis');
      const data = await response.json();
      return data.profile;
    },
    enabled: !!currentRestaurant?.id,
  });

  // Prepare export data with safety checks
  const exportData = [
    {
      section: "Metrics",
      totalCalls: (metricsData as any)?.totalCalls || 0,
      averageCallTime: (metricsData as any)?.averageCallTime || "0",
      uniqueCallers: (metricsData as any)?.uniqueCallers || 0,
      ordersPlaced: (metricsData as any)?.ordersPlaced || 0,
      sentimentScore: (metricsData as any)?.sentimentScore || 0,
      transferRate: (metricsData as any)?.transferRate || 0,
    },
    ...((activityData as any[]) || []).map((activity: any) => ({
      section: "Activity",
      type: activity.type,
      summary: activity.summary,
      phone: activity.phone,
      duration: activity.duration,
      status: activity.status,
      sentiment: activity.customer_sentiment,
      time: activity.time,
    })),
    ...((conversationStats as any[]) || []).map((stat: any) => ({
      section: "Conversation Stats",
      date: stat.date,
      calls: stat.calls,
      week: stat.week,
    })),
  ];

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="Dashboard Overview" 
        subtitle="Monitor your AI receptionist performance and restaurant operations"
      />
      
      <div className="p-6 space-y-6">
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
            data={exportData}
            filename="dashboard_report"
            disabled={!exportData || exportData.length === 0}
          />
        </div>

        {/* Restaurant Information Card */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-neutral">{currentRestaurant?.name || 'Loading...'}</h2>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium text-green-600">Voice AI Active</span>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Restaurant ID</p>
              <p className="font-medium">{currentRestaurant?.id || 'Loading...'}</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-gray-600">VAPI Phone ID</p>
              <p className="font-medium text-xs">{currentRestaurant?.vapi_phone_id || 'Loading...'}</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Cuisine Type</p>
              <p className="font-medium">{currentRestaurant?.cuisine_type || 'Loading...'}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Phone</p>
              <p className="font-medium">
                {currentRestaurant?.phone || 'Loading...'}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-gray-600">Hours</p>
              <p className="font-medium">
                {(() => {
                  if (!currentRestaurant?.business_hours) return 'Loading...';
                  
                  try {
                    // Use structured hours first if available
                    const structuredHours: any = currentRestaurant.business_hours_structured;
                    
                    if (structuredHours && structuredHours.monday) {
                      const formatTime = (time: number) => {
                        if (time === 24) return '12:00 AM';
                        const hour = Math.floor(time);
                        const minute = Math.round((time % 1) * 60);
                        const period = hour >= 12 ? 'PM' : 'AM';
                        const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
                        return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
                      };
                      
                      return `Mon-Sat: ${formatTime(structuredHours.monday.open)} - ${formatTime(structuredHours.monday.close)}`;
                    }
                    
                    // Fallback to simple business_hours
                    const simpleHours: any = currentRestaurant.business_hours;
                    if (simpleHours && simpleHours.open !== undefined && simpleHours.close !== undefined) {
                      const formatTime = (time: number) => {
                        const period = time >= 12 ? 'PM' : 'AM';
                        const displayHour = time === 0 ? 12 : time > 12 ? time - 12 : time;
                        return `${displayHour}:00 ${period}`;
                      };
                      
                      return `Daily: ${formatTime(simpleHours.open)} - ${formatTime(simpleHours.close)}`;
                    }
                    
                    return 'Business hours configured';
                  } catch (e) {
                    return 'Business hours available';
                  }
                })()}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full">
              Menu Analysis: {menuAnalysis && typeof menuAnalysis === 'object' && Object.keys(menuAnalysis).length > 0 ? 'Active' : 'Loading...'}
            </span>
            <span className="px-3 py-1 bg-green-100 text-green-800 text-sm rounded-full">
              AI Features: {currentRestaurant?.accepts_reservations ? 'Active' : 'Inactive'}
            </span>
            <span className="px-3 py-1 bg-purple-100 text-purple-800 text-sm rounded-full">
              {(() => {
                if (!menuAnalysis || typeof menuAnalysis !== 'object') return 'Loading... Menu Items';
                const count = (menuAnalysis as any)?.menuItemCount;
                return count !== undefined ? `${count} Menu Items` : 'Loading... Menu Items';
              })()}
            </span>
          </div>
        </div>

        <MetricsGrid />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <ConversationsChart />
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-lg font-semibold text-neutral mb-6">Transfers to Human</h3>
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
                    strokeDasharray="351.86"
                    strokeDashoffset="34"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-2xl font-bold text-neutral">77</span>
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
          </div>
        </div>

        <SentimentAnalysis />

        {/* Live API Testing and Menu Information */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h3 className="text-lg font-semibold text-neutral mb-4">Live API Testing & Menu Data</h3>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* API Testing */}
            <div className="space-y-4">
              <h4 className="font-medium">Test Voice AI APIs</h4>
              <div className="space-y-2">
                <button 
                  onClick={() => testMenuMatch('steak')}
                  className="w-full p-3 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg text-left transition-colors"
                >
                  <div className="font-medium">Test: "steak"</div>
                  <div className="text-sm text-gray-600">Should find Ribeye + Filet Mignon</div>
                </button>
                <button 
                  onClick={() => testMenuMatch('pasta with lobster')}
                  className="w-full p-3 bg-green-50 hover:bg-green-100 border border-green-200 rounded-lg text-left transition-colors"
                >
                  <div className="font-medium">Test: "pasta with lobster"</div>
                  <div className="text-sm text-gray-600">Should find Lobster Ravioli</div>
                </button>
                <button 
                  onClick={() => testRecommendations()}
                  className="w-full p-3 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg text-left transition-colors"
                >
                  <div className="font-medium">Test Smart Recommendations</div>
                  <div className="text-sm text-gray-600">Gluten-free items for customer</div>
                </button>
              </div>
            </div>

            {/* Menu Items Preview */}
            <div className="space-y-4">
              <h4 className="font-medium">Current Menu Items (8 total)</h4>
              <div className="space-y-2">
                <div className="p-2 bg-gray-50 rounded border">
                  <div className="font-medium">16oz Prime Bone-in Ribeye</div>
                  <div className="text-sm text-gray-600">$68.00 • 90% popularity • Staff recommended</div>
                </div>
                <div className="p-2 bg-gray-50 rounded border">
                  <div className="font-medium">Lobster Ravioli</div>
                  <div className="text-sm text-gray-600">$42.00 • 85% popularity • Staff recommended</div>
                </div>
                <div className="p-2 bg-gray-50 rounded border">
                  <div className="font-medium">Filet Mignon</div>
                  <div className="text-sm text-gray-600">$58.00 • 88% popularity • Staff recommended</div>
                </div>
                <div className="text-sm text-blue-600 cursor-pointer hover:underline">
                  View all 8 menu items →
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Notifications Section */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-neutral mb-4">Active Notifications</h3>
          <NotificationCenter />
        </div>
      </div>
    </div>
  );

  // Test functions for API calls
  const testMenuMatch = async (query: string) => {
    try {
      console.log(`Testing menu match for "${query}"...`);
      const response = await fetch('/api/menu-match', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a'
        },
        body: JSON.stringify({
          restaurantId: 'rothschilds_main',
          query: query
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error:', response.status, errorText);
        alert(`API Error (${response.status}): ${errorText}`);
        return;
      }
      
      const result = await response.json();
      console.log(`Menu match test for "${query}":`, result);
      
      if (result.matches && result.matches.length > 0) {
        const matchNames = result.matches.map((m: any) => m.name).join(', ');
        alert(`Found ${result.matches.length} matches for "${query}": ${matchNames}`);
      } else {
        alert(`No matches found for "${query}". Check console for details.`);
      }
    } catch (error) {
      console.error('Menu match test failed:', error);
      alert('Test failed. Check console for error details.');
    }
  };

  const testRecommendations = async () => {
    try {
      console.log('Testing smart recommendations...');
      const response = await fetch('/api/smart-recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a'
        },
        body: JSON.stringify({
          restaurantId: 'rothschilds_main',
          customerPhone: '+1555123456',
          dietaryFilter: 'gluten-free'
        })
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error:', response.status, errorText);
        alert(`API Error (${response.status}): ${errorText}`);
        return;
      }
      
      const result = await response.json();
      console.log('Smart recommendations test:', result);
      
      if (result.recommendations && result.recommendations.length > 0) {
        const itemNames = result.recommendations.map((r: any) => r.name).join(', ');
        alert(`Got ${result.recommendations.length} recommendations: ${itemNames}`);
      } else {
        alert('No recommendations found. Check console for details.');
      }
    } catch (error) {
      console.error('Recommendations test failed:', error);
      alert('Test failed. Check console for error details.');
    }
  };
}
