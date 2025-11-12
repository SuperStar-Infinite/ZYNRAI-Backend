import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { TopBar } from "@/components/layout/topbar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ExportButton } from "@/components/ui/export-button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StaffOrderCreation } from "@/components/StaffOrderCreation";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { ShoppingBag, Clock, DollarSign, Phone, CheckCircle, XCircle, Package, Plus } from "lucide-react";
import { format } from "date-fns";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { getAuthHeadersOnly } from "@/lib/apiConfig";

export default function Orders() {
  const { currentRestaurant } = useRestaurant();
  const { toast } = useToast();
  const [orderToCancel, setOrderToCancel] = useState<any>(null);
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: new Date(),
    to: new Date(),
  });

  const { data: orders = [], isLoading } = useQuery<Array<{
    id: number;
    name: string;
    phone: string;
    total_amount: string;
    pickup_time: string;
    status: string;
    special_instructions?: string;
    items: Array<{ name: string; quantity: number; price: number }>;
    created_at?: string;
  }>>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "orders"],
    enabled: !!currentRestaurant?.id,
  });

  const cancelOrderMutation = useMutation({
    mutationFn: async (orderId: number) => {
      const response = await fetch(`/api/orders/${orderId}`, {
        method: 'DELETE',
        headers: {
          ...getAuthHeadersOnly(),
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        throw new Error(`Failed to cancel order: ${response.status}`);
      }
      
      return response.status === 204 ? null : response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/restaurants", currentRestaurant?.id, "orders"]
      });
      toast({
        title: "Order Cancelled",
        description: "The pickup order has been successfully cancelled.",
      });
      setOrderToCancel(null);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to cancel order. Please try again.",
      });
      setOrderToCancel(null);
    },
  });

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <TopBar title="Pickup Orders" subtitle="Loading orders..." />
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const activeOrders = orders.filter((o: any) => o.status !== 'completed' && o.status !== 'cancelled');
  const readyOrders = orders.filter((o: any) => o.status === 'ready');
  const totalRevenue = orders.reduce((sum: number, o: any) => sum + (parseFloat(o.total_amount) || 0), 0);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'bg-blue-100 text-blue-800';
      case 'preparing': return 'bg-yellow-100 text-yellow-800';
      case 'ready': return 'bg-green-100 text-green-800';
      case 'completed': return 'bg-gray-100 text-gray-800';
      case 'cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="Pickup Orders" 
        subtitle="Manage takeout and pickup orders"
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
            
            <Dialog open={showCreateOrder} onOpenChange={setShowCreateOrder}>
              <DialogTrigger asChild>
                <Button data-testid="button-create-new-order">
                  <Plus className="w-4 h-4 mr-2" />
                  Create New Order
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-6xl max-h-[95vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Create New Pickup Order</DialogTitle>
                  <DialogDescription>
                    Help a customer place a personalized order with AI-powered recommendations
                  </DialogDescription>
                </DialogHeader>
                <StaffOrderCreation 
                  onOrderComplete={() => {
                    setShowCreateOrder(false);
                    queryClient.invalidateQueries({
                      queryKey: ["/api/restaurants", currentRestaurant?.id, "orders"]
                    });
                  }}
                />
              </DialogContent>
            </Dialog>
          </div>
          
          <ExportButton
            data={orders}
            filename="pickup_orders_report"
            disabled={!orders || orders.length === 0}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Active Orders</p>
                  <p className="text-2xl font-bold">{activeOrders.length}</p>
                </div>
                <ShoppingBag className="w-8 h-8 text-primary" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Ready for Pickup</p>
                  <p className="text-2xl font-bold">{readyOrders.length}</p>
                </div>
                <Package className="w-8 h-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Orders</p>
                  <p className="text-2xl font-bold">{orders.length}</p>
                </div>
                <Clock className="w-8 h-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Revenue</p>
                  <p className="text-2xl font-bold">${totalRevenue.toFixed(2)}</p>
                </div>
                <DollarSign className="w-8 h-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Orders</CardTitle>
          </CardHeader>
          <CardContent>
            {orders.length === 0 ? (
              <div className="text-center py-8">
                <ShoppingBag className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No orders found</p>
                <p className="text-sm text-gray-400">Pickup orders will appear here when customers place orders</p>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => (
                  <div key={order.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <h3 className="font-semibold">{order.name} - Order #{order.id}</h3>
                        <Badge className={getStatusColor(order.status)}>
                          {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                        </Badge>
                      </div>
                      <div className="text-lg font-bold">${parseFloat(order.total_amount || "0").toFixed(2)}</div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-gray-600 mb-3">
                      <div className="flex items-center space-x-2">
                        <Clock className="w-4 h-4" />
                        <span>Ordered {order.created_at ? format(new Date(order.created_at), "MMM d, h:mm a") : "N/A"}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Phone className="w-4 h-4" />
                        <span>{order.phone}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Package className="w-4 h-4" />
                        <span>
                          {order.pickup_time ? 
                            `Pickup: ${format(new Date(order.pickup_time), "h:mm a")}` : 
                            'ASAP'
                          }
                        </span>
                      </div>
                    </div>
                    
                    <div className="mb-3">
                      <p className="font-medium mb-2">Items:</p>
                      <div className="bg-gray-50 p-3 rounded text-sm">
                        {Array.isArray(order.items) ? (
                          order.items.map((item: any, index: number) => (
                            <div key={index} className="flex justify-between">
                              <span>{item.quantity}x {item.name}</span>
                              <span>${(item.price * item.quantity).toFixed(2)}</span>
                            </div>
                          ))
                        ) : (
                          <p className="text-gray-500">Order details not available</p>
                        )}
                      </div>
                    </div>
                    
                    {order.special_instructions && (
                      <div className="mb-3 p-2 bg-yellow-50 rounded text-sm">
                        <strong>Special Instructions:</strong> {order.special_instructions}
                      </div>
                    )}
                    
                    <div className="flex space-x-2">
                      {order.status === 'confirmed' && (
                        <Button size="sm" variant="outline">
                          Start Preparing
                        </Button>
                      )}
                      {order.status === 'preparing' && (
                        <Button size="sm" variant="default">
                          Mark Ready
                        </Button>
                      )}
                      {order.status === 'ready' && (
                        <Button size="sm" variant="default">
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Complete Pickup
                        </Button>
                      )}
                      <Button size="sm" variant="outline">
                        <Phone className="w-4 h-4 mr-1" />
                        Call Customer
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => setOrderToCancel(order)}
                        disabled={cancelOrderMutation.isPending}
                      >
                        <XCircle className="w-4 h-4 mr-1" />
                        Cancel
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Cancellation Confirmation Dialog */}
      <AlertDialog open={!!orderToCancel} onOpenChange={() => setOrderToCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Pickup Order</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                Are you sure you want to delete this pickup order? This action cannot be undone.
                {orderToCancel && (
                  <div className="mt-2 p-2 bg-gray-50 rounded text-sm">
                    <strong>{orderToCancel.name} - Order #{orderToCancel.id}</strong>
                    <br />
                    Total: ${parseFloat(orderToCancel.total_amount || "0").toFixed(2)}
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelOrderMutation.isPending}>
              Keep Order
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => orderToCancel && cancelOrderMutation.mutate(orderToCancel.id)}
              disabled={cancelOrderMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {cancelOrderMutation.isPending ? "Cancelling..." : "Yes, Cancel Order"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}