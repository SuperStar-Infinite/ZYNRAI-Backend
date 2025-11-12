import { useState, useEffect, createContext, useContext } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Restaurant } from "@shared/schema";
import { getAuthHeadersOnly } from "@/lib/apiConfig";

interface RestaurantContextType {
  currentRestaurant: Restaurant | null;
  restaurants: Restaurant[];
  setCurrentRestaurant: (restaurant: Restaurant) => void;
  isLoading: boolean;
}

const RestaurantContext = createContext<RestaurantContextType | undefined>(undefined);

export function RestaurantProvider({ children }: { children: React.ReactNode }) {
  const [currentRestaurant, setCurrentRestaurant] = useState<Restaurant | null>(null);
  
  const { data: restaurants = [], isLoading } = useQuery({
    queryKey: ["/api/restaurants"],
    queryFn: async () => {
      const response = await fetch("/api/restaurants?userId=demo-user", {
        headers: getAuthHeadersOnly()
      });
      if (!response.ok) throw new Error("Failed to fetch restaurants");
      return response.json() as Promise<Restaurant[]>;
    },
  });

  useEffect(() => {
    if (restaurants.length > 0 && !currentRestaurant) {
      // Default to Rothschild's main (with actual VAPI phone ID) or fallback
      const defaultRestaurant = restaurants.find((r: Restaurant) => r.id === "rothschilds_main") 
        || restaurants.find((r: Restaurant) => r.id === "rothschilds-restaurant") 
        || restaurants[0];
      setCurrentRestaurant(defaultRestaurant);
    }
  }, [restaurants, currentRestaurant]);

  return (
    <RestaurantContext.Provider
      value={{
        currentRestaurant,
        restaurants,
        setCurrentRestaurant,
        isLoading,
      }}
    >
      {children}
    </RestaurantContext.Provider>
  );
}

export function useRestaurant() {
  const context = useContext(RestaurantContext);
  if (context === undefined) {
    throw new Error("useRestaurant must be used within a RestaurantProvider");
  }
  return context;
}
