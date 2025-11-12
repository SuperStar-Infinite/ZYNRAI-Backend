import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopBar } from "@/components/layout/topbar";
import { MenuIntelligence } from "@/components/MenuIntelligence";
import { useRestaurant } from "@/hooks/use-restaurant";
import { 
  Phone, 
  Clock, 
  ThumbsUp, 
  TrendingUp,
  Users,
  Calendar,
  DollarSign,
  MessageSquare,
  Utensils,
  ShoppingBag,
  CalendarCheck,
  Activity
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from "recharts";

export default function Analytics() {
  const { currentRestaurant } = useRestaurant();
  const [activeTab, setActiveTab] = useState("menu");

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "metrics"],
    enabled: !!currentRestaurant?.id,
  });

  const { data: activity, isLoading: activityLoading } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "activity"],
    enabled: !!currentRestaurant?.id,
  });

  const { data: conversationStats, isLoading: conversationStatsLoading } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "conversation-stats"],
    enabled: !!currentRestaurant?.id,
  });

  const { data: menuItems = [] } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"],
    enabled: !!currentRestaurant?.id && activeTab === "menu",
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "orders"],
    enabled: !!currentRestaurant?.id && activeTab === "orders",
  });

  const { data: reservations = [] } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "reservations"],
    enabled: !!currentRestaurant?.id && activeTab === "reservations",
  });

  if (metricsLoading || activityLoading || conversationStatsLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <TopBar title="AI Analytics" subtitle="Loading analytics..." />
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

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="AI Analytics" 
        subtitle="Comprehensive analytics and insights powered by AI"
      />
      
      <div className="p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="menu" className="flex items-center space-x-2">
              <Utensils className="w-4 h-4" />
              <span>Menu</span>
            </TabsTrigger>
            <TabsTrigger value="calls" className="flex items-center space-x-2">
              <Phone className="w-4 h-4" />
              <span>Calls</span>
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center space-x-2">
              <ShoppingBag className="w-4 h-4" />
              <span>Orders</span>
            </TabsTrigger>
            <TabsTrigger value="reservations" className="flex items-center space-x-2">
              <CalendarCheck className="w-4 h-4" />
              <span>Reservations</span>
            </TabsTrigger>
            <TabsTrigger value="customers" className="flex items-center space-x-2">
              <Users className="w-4 h-4" />
              <span>Customers</span>
            </TabsTrigger>
          </TabsList>

          {/* Menu Analytics Tab */}
          <TabsContent value="menu" className="space-y-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Menu Intelligence & Analytics</h2>
              <p className="text-gray-600">AI-powered insights into your menu performance, categories, and optimization opportunities.</p>
            </div>
            
            <MenuIntelligence 
              restaurantId={currentRestaurant?.id || ""}
            />
          </TabsContent>

          {/* Call Analytics Tab */}
          <TabsContent value="calls" className="space-y-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">AI Call Performance</h2>
              <p className="text-gray-600">Detailed analytics on AI receptionist call handling and customer interactions.</p>
            </div>

            {/* Call Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Calls</CardTitle>
                  <Phone className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics?.totalCalls || 0}</div>
                  <p className="text-xs text-muted-foreground">
                    +{metrics?.callGrowth || 0}% from last month
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Avg Duration</CardTitle>
                  <Clock className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics?.avgDuration || 0}s</div>
                  <p className="text-xs text-muted-foreground">
                    Average call length
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
                  <ThumbsUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics?.successRate || 0}%</div>
                  <p className="text-xs text-muted-foreground">
                    Successfully resolved
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Customer Satisfaction</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics?.satisfaction || 0}/5</div>
                  <p className="text-xs text-muted-foreground">
                    Average rating
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Call Volume Chart */}
            {conversationStats && conversationStats.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Call Volume Over Time</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={conversationStats}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="count" fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Order Analytics Tab */}
          <TabsContent value="orders" className="space-y-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Pickup Order Analytics</h2>
              <p className="text-gray-600">Insights into order patterns, popular items, and order fulfillment performance.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
                  <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{orders.length}</div>
                  <p className="text-xs text-muted-foreground">This month</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Revenue</CardTitle>
                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    ${orders.reduce((sum, order) => sum + (order.total || 0), 0).toFixed(2)}
                  </div>
                  <p className="text-xs text-muted-foreground">Total revenue</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Avg Order Value</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    ${orders.length > 0 ? (orders.reduce((sum, order) => sum + (order.total || 0), 0) / orders.length).toFixed(2) : '0.00'}
                  </div>
                  <p className="text-xs text-muted-foreground">Per order</p>
                </CardContent>
              </Card>
            </div>

            {/* Order Status Distribution */}
            {orders.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Order Status Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Confirmed', value: orders.filter(o => o.status === 'confirmed').length },
                          { name: 'Preparing', value: orders.filter(o => o.status === 'preparing').length },
                          { name: 'Ready', value: orders.filter(o => o.status === 'ready').length },
                          { name: 'Completed', value: orders.filter(o => o.status === 'completed').length },
                        ].filter(item => item.value > 0)}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {orders.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Reservation Analytics Tab */}
          <TabsContent value="reservations" className="space-y-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Reservation Analytics</h2>
              <p className="text-gray-600">Booking trends, popular time slots, and reservation management insights.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Reservations</CardTitle>
                  <CalendarCheck className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{reservations.length}</div>
                  <p className="text-xs text-muted-foreground">This month</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Avg Party Size</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {reservations.length > 0 ? 
                      Math.round(reservations.reduce((sum, res) => sum + (res.party_size || 0), 0) / reservations.length) : 0
                    }
                  </div>
                  <p className="text-xs text-muted-foreground">People per booking</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Booking Rate</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {reservations.filter(r => r.status === 'confirmed').length}
                  </div>
                  <p className="text-xs text-muted-foreground">Confirmed bookings</p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Customer Analytics Tab */}
          <TabsContent value="customers" className="space-y-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Customer Analytics</h2>
              <p className="text-gray-600">Customer behavior patterns, preferences, and interaction insights.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Customers</CardTitle>
                  <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics?.activeCustomers || 0}</div>
                  <p className="text-xs text-muted-foreground">This month</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Return Rate</CardTitle>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics?.returnRate || 0}%</div>
                  <p className="text-xs text-muted-foreground">Repeat customers</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Satisfaction</CardTitle>
                  <MessageSquare className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{metrics?.satisfaction || 0}/5</div>
                  <p className="text-xs text-muted-foreground">Average rating</p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Customer Interaction Insights</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Phone Interactions</span>
                    <span className="text-sm text-gray-600">{metrics?.totalCalls || 0} calls</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Online Orders</span>
                    <span className="text-sm text-gray-600">{orders.length} orders</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium">Reservations Made</span>
                    <span className="text-sm text-gray-600">{reservations.length} bookings</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}