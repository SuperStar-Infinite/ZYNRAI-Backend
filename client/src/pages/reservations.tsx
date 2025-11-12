import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TopBar } from "@/components/layout/topbar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ExportButton } from "@/components/ui/export-button";
import { useRestaurant } from "@/hooks/use-restaurant";
import { Calendar, Clock, Users, Phone, CheckCircle, XCircle } from "lucide-react";
import { format } from "date-fns";

export default function Reservations() {
  const { currentRestaurant } = useRestaurant();
  const [dateRange, setDateRange] = useState<{
    from: Date | undefined;
    to: Date | undefined;
  }>({
    from: new Date(),
    to: new Date(),
  });

  const { data: reservations = [], isLoading } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "reservations"],
    queryFn: async () => {
      if (!currentRestaurant?.id) return [];
      const response = await fetch(`/api/restaurants/${currentRestaurant.id}/reservations`);
      if (!response.ok) throw new Error("Failed to fetch reservations");
      return response.json();
    },
    enabled: !!currentRestaurant?.id,
  });

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <TopBar title="Reservations" subtitle="Loading reservations..." />
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const upcomingReservations = reservations.filter((r: any) => {
    const resTime = r.reservation_time ? new Date(r.reservation_time) : null;
    return resTime && !isNaN(resTime.getTime()) && resTime > new Date();
  });
  
  const todayReservations = reservations.filter((r: any) => {
    const today = new Date();
    const resTime = r.reservation_time ? new Date(r.reservation_time) : null;
    if (!resTime || isNaN(resTime.getTime())) return false;
    return resTime.toDateString() === today.toDateString();
  });

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="Reservations" 
        subtitle="Manage table reservations and dining bookings"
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
            data={reservations}
            filename="reservations_report"
            disabled={!reservations || reservations.length === 0}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Today's Reservations</p>
                  <p className="text-2xl font-bold">{todayReservations.length}</p>
                </div>
                <Calendar className="w-8 h-8 text-primary" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Upcoming</p>
                  <p className="text-2xl font-bold">{upcomingReservations.length}</p>
                </div>
                <Clock className="w-8 h-8 text-blue-500" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total Guests</p>
                  <p className="text-2xl font-bold">
                    {reservations.reduce((sum, r) => sum + r.party_size, 0)}
                  </p>
                </div>
                <Users className="w-8 h-8 text-green-500" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>All Reservations</CardTitle>
          </CardHeader>
          <CardContent>
            {reservations.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No reservations found</p>
                <p className="text-sm text-gray-400">Reservations will appear here when customers book tables</p>
              </div>
            ) : (
              <div className="space-y-4">
                {reservations.map((reservation: any) => {
                  const resTime = reservation.reservation_time ? new Date(reservation.reservation_time) : null;
                  const isUpcoming = resTime && !isNaN(resTime.getTime()) && resTime > new Date();
                  const isToday = resTime && !isNaN(resTime.getTime()) && resTime.toDateString() === new Date().toDateString();
                  
                  return (
                    <div key={reservation.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <h3 className="font-semibold">{reservation.customer_name}</h3>
                            <Badge variant={isUpcoming ? "default" : "secondary"}>
                              {isUpcoming ? "Upcoming" : "Past"}
                            </Badge>
                            {isToday && (
                              <Badge variant="outline" className="bg-blue-50 text-blue-700">
                                Today
                              </Badge>
                            )}
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm text-gray-600">
                            <div className="flex items-center space-x-2">
                              <Calendar className="w-4 h-4" />
                              <span>{resTime && !isNaN(resTime.getTime()) ? format(resTime, "MMM d, yyyy") : "Invalid date"}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Clock className="w-4 h-4" />
                              <span>{resTime && !isNaN(resTime.getTime()) ? format(resTime, "h:mm a") : "Invalid time"}</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Users className="w-4 h-4" />
                              <span>{reservation.party_size} guests</span>
                            </div>
                            <div className="flex items-center space-x-2">
                              <Phone className="w-4 h-4" />
                              <span>{reservation.customer_phone}</span>
                            </div>
                          </div>
                          
                          {reservation.special_requests && (
                            <div className="mt-2 p-2 bg-gray-50 rounded text-sm">
                              <strong>Special Requests:</strong> {reservation.special_requests}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex space-x-2 ml-4">
                          <Button variant="outline" size="sm">
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Confirm
                          </Button>
                          <Button variant="outline" size="sm">
                            <XCircle className="w-4 h-4 mr-1" />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}