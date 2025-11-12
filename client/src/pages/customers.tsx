import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TopBar } from "@/components/layout/topbar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { PersonalizedRecommendations } from "@/components/PersonalizedRecommendations";
import { CustomerPreferencesManager } from "@/components/CustomerPreferencesManager";
import { useRestaurant } from "@/hooks/use-restaurant";
import { Users, Phone, Calendar, Star, Plus, Search, History, Sparkles, Settings } from "lucide-react";
import { format } from "date-fns";

export default function Customers() {
  const { currentRestaurant } = useRestaurant();
  const [searchQuery, setSearchQuery] = useState("");

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "customers"],
    queryFn: async () => {
      if (!currentRestaurant?.id) return [];
      const response = await fetch(`/api/restaurants/${currentRestaurant.id}/customers`);
      if (!response.ok) throw new Error("Failed to fetch customers");
      return response.json();
    },
    enabled: !!currentRestaurant?.id,
  });

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <TopBar title="Customers" subtitle="Loading customers..." />
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Filter customers based on search query
  const filteredCustomers = customers.filter((customer: any) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      customer.name.toLowerCase().includes(query) ||
      customer.phone.toLowerCase().includes(query)
    );
  });

  const totalCustomers = customers.length;
  const recentCustomers = customers.filter((c: any) => {
    const lastVisit = new Date(c.last_visit);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return lastVisit > thirtyDaysAgo;
  }).length;
  
  const vipCustomers = customers.filter((c: any) => c.visit_count >= 5).length;

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="Customers" 
        subtitle="Manage customer relationships and preferences"
      />
      
      <div className="p-6 space-y-6">
        <div className="flex justify-between items-center">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 mr-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Customers</p>
                    <p className="text-2xl font-bold">{totalCustomers}</p>
                  </div>
                  <Users className="w-8 h-8 text-primary" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Recent (30 days)</p>
                    <p className="text-2xl font-bold">{recentCustomers}</p>
                  </div>
                  <Calendar className="w-8 h-8 text-blue-500" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">VIP Customers</p>
                    <p className="text-2xl font-bold">{vipCustomers}</p>
                  </div>
                  <Star className="w-8 h-8 text-yellow-500" />
                </div>
              </CardContent>
            </Card>
          </div>
          
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Add Customer
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-col space-y-4 md:flex-row md:items-center md:justify-between md:space-y-0">
              <CardTitle>Customer Directory</CardTitle>
              <div className="relative w-full md:w-80">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search by name or phone number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {customers.length === 0 ? (
              <div className="text-center py-8">
                <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No customers found</p>
                <p className="text-sm text-gray-400 mb-4">Customer profiles will appear here as they interact with your restaurant</p>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Customer
                </Button>
              </div>
            ) : filteredCustomers.length === 0 ? (
              <div className="text-center py-8">
                <Search className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No customers found</p>
                <p className="text-sm text-gray-400">
                  {searchQuery ? `No customers match "${searchQuery}"` : "Customer profiles will appear here as they interact with your restaurant"}
                </p>
                {searchQuery && (
                  <Button 
                    variant="outline" 
                    onClick={() => setSearchQuery("")}
                    className="mt-4"
                  >
                    Clear Search
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {filteredCustomers.map((customer: any) => (
                  <div key={customer.id} className="border rounded-lg p-3 hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-2">
                          <h3 className="font-semibold text-lg">{customer.name}</h3>
                          {customer.visit_count >= 5 && (
                            <Badge className="bg-yellow-100 text-yellow-800 text-xs">
                              <Star className="w-3 h-3 mr-1" />
                              VIP
                            </Badge>
                          )}
                        </div>
                        
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                          <div className="space-y-1 text-sm text-gray-600">
                            <div className="flex items-center space-x-2">
                              <Phone className="w-4 h-4 flex-shrink-0" />
                              <span className="truncate">{customer.phone}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Users className="w-4 h-4 flex-shrink-0" />
                              <span>{customer.visit_count} visits</span>
                            </div>
                          </div>
                          
                          <div className="text-sm text-gray-600">
                            <div className="flex items-center space-x-2">
                              <Calendar className="w-4 h-4 flex-shrink-0" />
                              <span>
                                Last: {customer.last_visit ? 
                                  format(new Date(customer.last_visit), "MMM d") : 
                                  'Never'
                                }
                              </span>
                            </div>
                          </div>
                          
                          <div className="flex justify-end space-x-2">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button size="sm" variant="outline" data-testid={`button-recommendations-${customer.id}`}>
                                  <Sparkles className="w-4 h-4 mr-1" />
                                  Recommendations
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                                <DialogHeader>
                                  <DialogTitle>AI Recommendations for {customer.name}</DialogTitle>
                                  <DialogDescription>
                                    Personalized menu suggestions based on customer preferences and order history
                                  </DialogDescription>
                                </DialogHeader>
                                <PersonalizedRecommendations 
                                  customerId={customer.id}
                                  customerName={customer.name}
                                  showControls={true}
                                />
                              </DialogContent>
                            </Dialog>

                            <Dialog>
                              <DialogTrigger asChild>
                                <Button size="sm" variant="outline" data-testid={`button-preferences-${customer.id}`}>
                                  <Settings className="w-4 h-4 mr-1" />
                                  Preferences
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-2xl">
                                <DialogHeader>
                                  <DialogTitle>Manage Preferences for {customer.name}</DialogTitle>
                                  <DialogDescription>
                                    Add or remove dietary preferences, cuisine types, and other customer preferences
                                  </DialogDescription>
                                </DialogHeader>
                                <CustomerPreferencesManager 
                                  customerId={customer.id}
                                  customerName={customer.name}
                                />
                              </DialogContent>
                            </Dialog>

                            <Button size="sm" variant="outline" data-testid={`button-history-${customer.id}`}>
                              <History className="w-4 h-4 mr-1" />
                              History
                            </Button>
                          </div>
                        </div>
                        
                        {(customer.dietary_restrictions?.length > 0 || customer.preferred_seating || customer.notes) && (
                          <div className="space-y-2">
                            {customer.dietary_restrictions && customer.dietary_restrictions.length > 0 && (
                              <div className="flex items-start space-x-2">
                                <span className="text-xs font-medium text-gray-500 mt-0.5">Diet:</span>
                                <div className="flex flex-wrap gap-1">
                                  {customer.dietary_restrictions.map((restriction: string, index: number) => (
                                    <Badge key={index} variant="outline" className="text-xs py-0">
                                      {restriction}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                            
                            {customer.preferred_seating && (
                              <div className="flex items-center space-x-2">
                                <span className="text-xs font-medium text-gray-500">Seating:</span>
                                <span className="text-xs text-gray-600">{customer.preferred_seating}</span>
                              </div>
                            )}
                            
                            {customer.notes && (
                              <div className="flex items-start space-x-2">
                                <span className="text-xs font-medium text-gray-500 mt-0.5">Notes:</span>
                                <span className="text-xs text-gray-600 line-clamp-2">{customer.notes}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}