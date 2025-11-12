import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  ChartLine, 
  Phone, 
  CalendarCheck, 
  ShoppingBag, 
  Utensils, 
  Users, 
  Settings,
  Bot,
  LogOut,
  Activity,
  Shield,
  UserPlus,
  Brain
} from "lucide-react";
import { useRestaurant } from "@/hooks/use-restaurant";

const baseNavigationItems = [
  { href: "/", label: "Dashboard", icon: ChartLine, alwaysShow: true },
  { href: "/analytics", label: "AI Analytics", icon: Brain, alwaysShow: true },
  { href: "/call-activity", label: "Call Activity", icon: Activity, feature: "call_activity" },
  { href: "/reservations", label: "Reservations", icon: CalendarCheck, feature: "reservations" },
  { href: "/orders", label: "Pickup Orders", icon: ShoppingBag, feature: "pickup_orders" },
  { href: "/menu", label: "Menu Management", icon: Utensils, alwaysShow: true },
  { href: "/customers", label: "Customers", icon: Users, alwaysShow: true },
  { href: "/admin", label: "Admin", icon: Shield, alwaysShow: true, adminOnly: true },
  { href: "/team", label: "Team", icon: UserPlus, alwaysShow: true },
  { href: "/settings", label: "Settings", icon: Settings, alwaysShow: true },
];

export function Sidebar() {
  const [location] = useLocation();
  const { currentRestaurant } = useRestaurant();
  
  // Filter navigation items based on restaurant features
  const navigationItems = baseNavigationItems.filter(item => {
    if (item.alwaysShow) return true;
    
    if (item.feature && currentRestaurant?.features_enabled) {
      return (currentRestaurant.features_enabled as any)[item.feature];
    }
    
    return true; // Show by default if no feature specified
  });

  return (
    <aside className="w-64 bg-white shadow-lg border-r border-gray-200 flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
            <Bot className="text-white text-lg" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-neutral">AI Receptionist</h1>
            <p className="text-sm text-gray-500">{currentRestaurant?.name || "Loading..."}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-2">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
          const isDisabled = item.feature && currentRestaurant?.features_enabled && !(currentRestaurant.features_enabled as any)[item.feature];
          
          return (
            <Link key={item.href} href={item.href}>
              <div
                className={cn(
                  "flex items-center space-x-3 p-3 rounded-lg transition-colors cursor-pointer",
                  isDisabled
                    ? "text-gray-400 cursor-not-allowed"
                    : isActive
                    ? "bg-primary/10 text-primary font-medium"
                    : "text-gray-700 hover:bg-gray-100"
                )}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </div>
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-gray-200">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
            <span className="text-white text-sm font-medium">JD</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-neutral truncate">John Doe</p>
            <p className="text-xs text-gray-500">Restaurant Admin</p>
          </div>
          <button className="text-gray-400 hover:text-gray-600">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
