import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bell, Clock, Calendar, Phone, X } from "lucide-react";
import { useRestaurant } from "@/hooks/use-restaurant";
import { format, isToday, isTomorrow, addMinutes, isBefore } from "date-fns";

type Notification = {
  id: string;
  type: "reservation_reminder" | "pickup_ready" | "new_order" | "missed_call";
  title: string;
  message: string;
  time: Date;
  priority: "high" | "medium" | "low";
  isRead: boolean;
  actionData?: any;
};

export function NotificationCenter() {
  const { currentRestaurant } = useRestaurant();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const { data: reservations = [] } = useQuery<Array<{
    id: number;
    name: string;
    phone: string;
    guests: number;
    date_time: string;
    status: string;
    notes?: string;
  }>>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "reservations"],
    enabled: !!currentRestaurant?.id,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: orders = [] } = useQuery<Array<{
    id: number;
    name: string;
    phone: string;
    total_amount?: string;
    pickup_time: string;
    status: string;
    special_instructions?: string;
  }>>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "orders"],
    enabled: !!currentRestaurant?.id,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Generate notifications based on reservations and orders
  useEffect(() => {
    const newNotifications: Notification[] = [];
    const now = new Date();

    // Check for upcoming reservations (30 minutes before)
    reservations.forEach((reservation) => {
      const reservationTime = new Date(reservation.date_time);
      const reminderTime = addMinutes(reservationTime, -30);
      
      if (isBefore(now, reservationTime) && isBefore(reminderTime, now)) {
        newNotifications.push({
          id: `reservation-${reservation.id}`,
          type: "reservation_reminder",
          title: "Upcoming Reservation",
          message: `${reservation.name} - Party of ${reservation.guests} in 30 minutes`,
          time: reminderTime,
          priority: "high",
          isRead: false,
          actionData: reservation,
        });
      }
    });

    // Check for orders ready for pickup
    orders.forEach((order) => {
      if (order.status === "ready") {
        newNotifications.push({
          id: `order-ready-${order.id}`,
          type: "pickup_ready",
          title: "Order Ready for Pickup",
          message: `${order.name} - Order #${order.id} is ready`,
          time: new Date(order.pickup_time),
          priority: "high",
          isRead: false,
          actionData: order,
        });
      }
    });

    // Check for new orders (status = confirmed)
    orders.forEach((order) => {
      if (order.status === "confirmed") {
        newNotifications.push({
          id: `new-order-${order.id}`,
          type: "new_order",
          title: "New Pickup Order",
          message: `${order.name} - $${order.total_amount || "0.00"}`,
          time: new Date(order.pickup_time),
          priority: "medium",
          isRead: false,
          actionData: order,
        });
      }
    });

    // Sort by time (newest first) and update state
    const sortedNotifications = newNotifications.sort((a, b) => b.time.getTime() - a.time.getTime());
    setNotifications(sortedNotifications);
    setUnreadCount(sortedNotifications.filter(n => !n.isRead).length);
  }, [reservations, orders]);

  const markAsRead = (notificationId: string) => {
    setNotifications(prev => 
      prev.map(n => n.id === notificationId ? { ...n, isRead: true } : n)
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const dismissNotification = (notificationId: string) => {
    setNotifications(prev => prev.filter(n => n.id !== notificationId));
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  const getNotificationIcon = (type: Notification['type']) => {
    switch (type) {
      case "reservation_reminder":
        return <Calendar className="h-4 w-4" />;
      case "pickup_ready":
        return <Clock className="h-4 w-4" />;
      case "new_order":
        return <Phone className="h-4 w-4" />;
      default:
        return <Bell className="h-4 w-4" />;
    }
  };

  const getPriorityColor = (priority: Notification['priority']) => {
    switch (priority) {
      case "high":
        return "border-l-red-500 bg-red-50";
      case "medium":
        return "border-l-yellow-500 bg-yellow-50";
      case "low":
        return "border-l-blue-500 bg-blue-50";
    }
  };

  const formatNotificationTime = (time: Date) => {
    if (isToday(time)) return format(time, "h:mm a");
    if (isTomorrow(time)) return `Tomorrow ${format(time, "h:mm a")}`;
    return format(time, "MMM d, h:mm a");
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Bell className="h-4 w-4" />
          Notifications
          {unreadCount > 0 && (
            <Badge variant="destructive" className="h-5 w-5 p-0 flex items-center justify-center text-xs">
              {unreadCount}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px]">
          {notifications.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              No notifications at this time
            </div>
          ) : (
            <div className="space-y-1">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-3 border-l-4 hover:bg-gray-50 transition-colors ${getPriorityColor(notification.priority)} ${
                    !notification.isRead ? "bg-opacity-100" : "bg-opacity-30"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 flex-1">
                      <div className="flex-shrink-0 mt-1">
                        {getNotificationIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={`text-sm font-medium ${!notification.isRead ? "font-semibold" : ""}`}>
                            {notification.title}
                          </p>
                          {!notification.isRead && (
                            <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {notification.message}
                        </p>
                        <p className="text-xs text-muted-foreground mt-2">
                          {formatNotificationTime(notification.time)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {!notification.isRead && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => markAsRead(notification.id)}
                          className="h-6 w-6 p-0"
                        >
                          <Clock className="h-3 w-3" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => dismissNotification(notification.id)}
                        className="h-6 w-6 p-0"
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}