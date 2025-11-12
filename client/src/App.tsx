import React, { useEffect } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { RestaurantProvider } from "@/hooks/use-restaurant";
import { Sidebar } from "@/components/layout/sidebar";


import Dashboard from "@/pages/dashboard";
import Analytics from "@/pages/analytics";
import CallActivity from "@/pages/call-activity";
import Reservations from "@/pages/reservations";
import Orders from "@/pages/orders";
import Menu from "@/pages/menu";
import Customers from "@/pages/customers";
import Settings from "@/pages/settings";

import Admin from "@/pages/admin";
import Team from "@/pages/team";
import InviteAccept from "@/pages/InviteAccept";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/analytics" component={Analytics} />
      <Route path="/call-activity" component={CallActivity} />
      <Route path="/reservations" component={Reservations} />
      <Route path="/orders" component={Orders} />
      <Route path="/menu" component={Menu} />
      <Route path="/customers" component={Customers} />
      <Route path="/admin" component={Admin} />
      <Route path="/team" component={Team} />
      <Route path="/invite/accept" component={InviteAccept} />
      <Route path="/settings" component={Settings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  // NUCLEAR OPTION: Completely bypass ALL pointer-events restrictions




  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RestaurantProvider>
          <div className="flex h-screen bg-light-bg">
            <Sidebar />
            <Router />
          </div>
          <Toaster />
        </RestaurantProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
