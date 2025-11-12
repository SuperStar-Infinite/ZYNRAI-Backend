import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Check, Eye, Phone, Edit } from "lucide-react";
import { useRestaurant } from "@/hooks/use-restaurant";
import { useState } from "react";

export function CurrentOrders() {
  const { currentRestaurant } = useRestaurant();
  const [activeTab, setActiveTab] = useState<"orders" | "reservations">("orders");
  
  const { data: orders = [], isLoading: ordersLoading } = useQuery<Array<{
    id: number;
    name: string;
    phone: string;
    total_amount?: string;
    pickup_time: string;
    status: string;
    special_instructions?: string;
  }>>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "orders"],
    enabled: !!currentRestaurant?.id && activeTab === "orders",
  });

  const { data: reservations = [], isLoading: reservationsLoading } = useQuery<Array<{
    id: number;
    name: string;
    phone: string;
    guests: number;
    date_time: string;
    status: string;
    notes?: string;
  }>>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "reservations"],
    enabled: !!currentRestaurant?.id && activeTab === "reservations",
  });

  const isLoading = activeTab === "orders" ? ordersLoading : reservationsLoading;
  const data = activeTab === "orders" ? orders : reservations;

  const getStatusBadge = (status: string, type: "order" | "reservation") => {
    if (type === "order") {
      switch (status) {
        case "confirmed":
          return <Badge className="bg-blue-100 text-blue-700">Confirmed</Badge>;
        case "preparing":
          return <Badge className="bg-yellow-100 text-yellow-700">Preparing</Badge>;
        case "ready":
          return <Badge className="bg-green-100 text-green-700">Ready</Badge>;
        default:
          return <Badge>{status}</Badge>;
      }
    } else {
      switch (status) {
        case "booked":
          return <Badge className="bg-green-100 text-green-700">Confirmed</Badge>;
        case "cancelled":
          return <Badge className="bg-red-100 text-red-700">Cancelled</Badge>;
        default:
          return <Badge>{status}</Badge>;
      }
    }
  };

  const formatTime = (dateTime: string) => {
    const date = new Date(dateTime);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getTimeUntil = (dateTime: string) => {
    const now = new Date();
    const target = new Date(dateTime);
    const diffMs = target.getTime() - now.getTime();
    const diffMins = Math.round(diffMs / (1000 * 60));
    
    if (diffMins > 0) {
      return `In ${diffMins} mins`;
    } else {
      return `${Math.abs(diffMins)} mins ago`;
    }
  };

  return (
    <Card className="bg-white shadow-sm border border-gray-200">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-neutral">
            Current Orders & Reservations
          </CardTitle>
          <div className="flex space-x-2">
            <Button
              variant={activeTab === "orders" ? "default" : "secondary"}
              size="sm"
              onClick={() => setActiveTab("orders")}
            >
              Orders
            </Button>
            <Button
              variant={activeTab === "reservations" ? "default" : "secondary"}
              size="sm"
              onClick={() => setActiveTab("reservations")}
            >
              Reservations
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : data.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-500">
              No {activeTab === "orders" ? "orders" : "reservations"} found for today.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((item: any) => (
                  <TableRow key={item.id} className="hover:bg-gray-50">
                    <TableCell>
                      <div>
                        <p className="font-medium text-neutral">{item.name}</p>
                        <p className="text-sm text-gray-500">{item.phone}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={activeTab === "orders" ? "bg-blue-100 text-blue-700" : "bg-green-100 text-green-700"}>
                        {activeTab === "orders" ? "Pickup Order" : "Reservation"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="text-sm text-neutral">
                          {formatTime(activeTab === "orders" ? item.pickup_time : item.date_time)}
                        </p>
                        <p className="text-xs text-gray-500">
                          {getTimeUntil(activeTab === "orders" ? item.pickup_time : item.date_time)}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      {activeTab === "orders" ? (
                        <div>
                          <p className="text-sm text-neutral">{item.special_instructions || "No special instructions"}</p>
                          <p className="text-xs text-gray-500">Total: ${item.total_amount}</p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-sm text-neutral">Party of {item.guests}</p>
                          <p className="text-xs text-gray-500">{item.notes || "No notes"}</p>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(item.status, activeTab === "orders" ? "order" : "reservation")}
                    </TableCell>
                    <TableCell>
                      <div className="flex space-x-2">
                        {activeTab === "orders" ? (
                          <>
                            <Button variant="ghost" size="icon" className="text-primary hover:text-blue-700">
                              <Check className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="text-gray-400 hover:text-gray-600">
                              <Eye className="w-4 h-4" />
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button variant="ghost" size="icon" className="text-primary hover:text-blue-700">
                              <Phone className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="text-gray-400 hover:text-gray-600">
                              <Edit className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        
        {data.length > 0 && (
          <div className="mt-4 flex justify-center">
            <Button variant="link" className="text-primary hover:underline text-sm">
              Load More {activeTab === "orders" ? "Orders" : "Reservations"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
