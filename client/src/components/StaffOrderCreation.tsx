import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { PersonalizedRecommendations } from "./PersonalizedRecommendations";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";
import { getAuthHeadersOnly } from "@/lib/apiConfig";
import { 
  Phone, 
  Search, 
  User, 
  ShoppingCart, 
  Plus,
  Minus,
  DollarSign,
  Clock,
  Sparkles,
  CheckCircle,
  AlertTriangle
} from "lucide-react";

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  pronunciation?: string;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
  dietary_restrictions?: string[];
  visit_count: number;
}

interface StaffOrderCreationProps {
  onOrderComplete?: () => void;
}

export function StaffOrderCreation({ onOrderComplete }: StaffOrderCreationProps) {
  const { currentRestaurant } = useRestaurant();
  const { toast } = useToast();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [pickupTime, setPickupTime] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 30);
    return now.toISOString().slice(0, 16);
  });
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [customerLookupComplete, setCustomerLookupComplete] = useState(false);

  // Look up customer by phone number
  const { data: customer, isLoading: customerLoading } = useQuery({
    queryKey: ["customer-lookup", phoneNumber],
    queryFn: async () => {
      if (!phoneNumber || phoneNumber.length < 10) return null;
      
      const response = await fetch(`/api/customers/lookup?phone=${encodeURIComponent(phoneNumber)}`, {
        headers: getAuthHeadersOnly()
      });
      
      if (response.status === 404) {
        return null; // Customer not found
      }
      
      if (!response.ok) {
        throw new Error('Failed to lookup customer');
      }
      
      return response.json();
    },
    enabled: phoneNumber.length >= 10,
  });

  // Get menu items for adding to cart
  const { data: menuItems = [] } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"],
    enabled: !!currentRestaurant?.id,
  });

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const response = await apiRequest("POST", `/api/restaurants/${currentRestaurant?.id}/orders`, orderData);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Order Created Successfully",
        description: `Pickup order created for ${selectedCustomer?.name || customerName}`,
      });
      
      // Reset form
      setPhoneNumber("");
      setCustomerName("");
      setSelectedCustomer(null);
      setCart([]);
      setSpecialInstructions("");
      setCustomerLookupComplete(false);
      
      const now = new Date();
      now.setMinutes(now.getMinutes() + 30);
      setPickupTime(now.toISOString().slice(0, 16));
      
      onOrderComplete?.();
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to Create Order",
        description: error.message || "Please try again",
      });
    },
  });

  const handleCustomerLookup = () => {
    if (customer) {
      setSelectedCustomer(customer);
      setCustomerName(customer.name);
    } else {
      setSelectedCustomer(null);
    }
    setCustomerLookupComplete(true);
  };

  const addToCart = (item: any, quantity = 1) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(cartItem => cartItem.id === item.id);
      if (existingItem) {
        return prevCart.map(cartItem =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + quantity }
            : cartItem
        );
      } else {
        return [...prevCart, {
          id: item.id,
          name: item.name,
          price: parseFloat(item.price),
          quantity,
          pronunciation: item.pronunciation
        }];
      }
    });
  };

  const updateCartItemQuantity = (itemId: number, newQuantity: number) => {
    if (newQuantity <= 0) {
      setCart(cart.filter(item => item.id !== itemId));
    } else {
      setCart(cart.map(item =>
        item.id === itemId ? { ...item, quantity: newQuantity } : item
      ));
    }
  };

  const cartTotal = cart.reduce((total, item) => total + (item.price * item.quantity), 0);

  const handleCreateOrder = () => {
    if (cart.length === 0) {
      toast({
        variant: "destructive",
        title: "Cart is Empty",
        description: "Please add items to the cart before creating an order",
      });
      return;
    }

    if (!customerName.trim()) {
      toast({
        variant: "destructive",
        title: "Customer Name Required",
        description: "Please enter a customer name",
      });
      return;
    }

    const orderData = {
      restaurant_id: currentRestaurant?.id,
      customer_id: selectedCustomer?.id || null,
      name: customerName,
      phone: phoneNumber,
      pickup_time: new Date(pickupTime).toISOString(),
      items: cart.map(item => ({
        name: item.name,
        quantity: item.quantity,
        price: item.price
      })),
      total_amount: cartTotal.toFixed(2),
      special_instructions: specialInstructions.trim() || "Order placed by staff",
      status: "confirmed"
    };

    createOrderMutation.mutate(orderData);
  };

  return (
    <div className="space-y-6">
      {/* Customer Lookup Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Phone className="w-5 h-5" />
            <span>Customer Information</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex space-x-2">
            <div className="flex-1">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                placeholder="(555) 123-4567"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                data-testid="input-phone-lookup"
              />
            </div>
            <Button
              onClick={handleCustomerLookup}
              disabled={phoneNumber.length < 10 || customerLoading}
              className="mt-6"
              data-testid="button-customer-lookup"
            >
              <Search className="w-4 h-4 mr-1" />
              {customerLoading ? "Searching..." : "Look Up"}
            </Button>
          </div>

          {customerLookupComplete && (
            <div className="mt-4">
              {customer ? (
                <div className="p-3 border rounded-lg bg-green-50 border-green-200">
                  <div className="flex items-center space-x-2 mb-2">
                    <User className="w-4 h-4 text-green-600" />
                    <span className="font-medium text-green-800">Customer Found</span>
                    {customer.visit_count >= 5 && (
                      <Badge className="bg-yellow-100 text-yellow-800">VIP</Badge>
                    )}
                  </div>
                  <div className="text-sm space-y-1">
                    <p><strong>Name:</strong> {customer.name}</p>
                    <p><strong>Phone:</strong> {customer.phone}</p>
                    <p><strong>Visits:</strong> {customer.visit_count}</p>
                    {customer.dietary_restrictions && customer.dietary_restrictions.length > 0 && (
                      <div>
                        <strong>Dietary Restrictions:</strong>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {customer.dietary_restrictions.map((restriction: string, index: number) => (
                            <Badge key={index} variant="outline" className="text-xs">
                              {restriction}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-3 border rounded-lg bg-yellow-50 border-yellow-200">
                  <div className="flex items-center space-x-2 mb-2">
                    <AlertTriangle className="w-4 h-4 text-yellow-600" />
                    <span className="font-medium text-yellow-800">New Customer</span>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-yellow-700">Customer not found in system. Please enter their name:</p>
                    <Input
                      placeholder="Customer Name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      data-testid="input-customer-name"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Personalized Recommendations Section */}
      {selectedCustomer && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Sparkles className="w-5 h-5 text-purple-600" />
              <span>Personalized Recommendations for {selectedCustomer.name}</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <PersonalizedRecommendations
              customerId={selectedCustomer.id}
              customerName={selectedCustomer.name}
              showControls={false}
              onAddToOrder={addToCart}
              limit={4}
            />
          </CardContent>
        </Card>
      )}

      {/* Cart Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <ShoppingCart className="w-5 h-5" />
            <span>Order Cart</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {cart.length === 0 ? (
            <p className="text-gray-500 text-center py-4">Cart is empty. Add items from recommendations or select from menu.</p>
          ) : (
            <>
              <div className="space-y-2">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-2 border rounded">
                    <div className="flex-1">
                      <span className="font-medium">{item.name}</span>
                      <span className="text-sm text-gray-600 ml-2">${item.price.toFixed(2)} each</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateCartItemQuantity(item.id, item.quantity - 1)}
                        data-testid={`button-decrease-${item.id}`}
                      >
                        <Minus className="w-3 h-3" />
                      </Button>
                      <span className="w-8 text-center">{item.quantity}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateCartItemQuantity(item.id, item.quantity + 1)}
                        data-testid={`button-increase-${item.id}`}
                      >
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                    <div className="w-20 text-right font-medium">
                      ${(item.price * item.quantity).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
              
              <Separator />
              
              <div className="flex justify-between items-center font-bold text-lg">
                <span>Total:</span>
                <span>${cartTotal.toFixed(2)}</span>
              </div>
            </>
          )}

          {/* Order Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <Label htmlFor="pickupTime">Pickup Time</Label>
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-gray-400" />
                <Input
                  id="pickupTime"
                  type="datetime-local"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  data-testid="input-pickup-time"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="instructions">Special Instructions</Label>
              <Textarea
                id="instructions"
                placeholder="Any special instructions..."
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                rows={3}
                data-testid="textarea-instructions"
              />
            </div>
          </div>

          <Button
            onClick={handleCreateOrder}
            disabled={cart.length === 0 || !customerName.trim() || createOrderMutation.isPending}
            className="w-full mt-4"
            data-testid="button-create-order"
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            {createOrderMutation.isPending ? "Creating Order..." : `Create Order - $${cartTotal.toFixed(2)}`}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}