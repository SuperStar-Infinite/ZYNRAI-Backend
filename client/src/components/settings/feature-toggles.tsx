import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface FeatureToggles {
  accepts_reservations: boolean;
  accepts_pickup: boolean;
  call_activity_enabled: boolean;
}

export function FeatureToggles() {
  const { currentRestaurant } = useRestaurant();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id],
    queryFn: async () => {
      if (!currentRestaurant?.id) throw new Error("No restaurant selected");
      const response = await fetch(`/api/restaurants/${currentRestaurant.id}`, {
        headers: {
          "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a",
        },
      });
      if (!response.ok) throw new Error("Failed to fetch restaurant features");
      const restaurant = await response.json();
      return {
        accepts_reservations: restaurant.accepts_reservations ?? false,
        accepts_pickup: restaurant.accepts_pickup ?? false,
        call_activity_enabled: restaurant.call_activity_enabled ?? false,
      };
    },
    enabled: !!currentRestaurant?.id,
  });

  const features: FeatureToggles = data || {
    accepts_reservations: false,
    accepts_pickup: false,
    call_activity_enabled: false,
  };


  const updateFeaturesMutation = useMutation({
    mutationFn: async (newFeatures: FeatureToggles) => {
      if (!currentRestaurant?.id) throw new Error("No restaurant selected");

      const response = await fetch(
        `/api/restaurants/${currentRestaurant.id}/features`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization:
              "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a",
          },
          body: JSON.stringify(newFeatures),
        },
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.error || `HTTP ${response.status}: ${response.statusText}`,
        );
      }

      return response.json();
    },
    onSuccess: () => {
      // Invalidate queries to refresh the data
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants"] });
      queryClient.invalidateQueries({
        queryKey: ["/api/restaurants", currentRestaurant?.id],
      });

      toast({
        title: "Features Updated",
        description: "Your restaurant features have been updated successfully.",
      });
    },
    onError: (error: Error) => {
      console.error("Feature toggle error:", error);
      toast({
        title: "Update Failed",
        description:
          error.message ||
          "Failed to update restaurant features. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleFeatureToggle = (
    feature: keyof FeatureToggles,
    enabled: boolean,
  ) => {
    try {
      const newFeatures = { ...features, [feature]: enabled };
      console.log("Updating features:", { from: features, to: newFeatures });
      updateFeaturesMutation.mutate(newFeatures);
    } catch (error) {
      console.error("Error in handleFeatureToggle:", error);
      toast({
        title: "Toggle Error",
        description: "Something went wrong while updating the feature.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Restaurant Features</CardTitle>
        <CardDescription>
          Configure which features are available for your restaurant. Disabled
          features will be hidden from the navigation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label
              htmlFor="reservations-toggle"
              className="text-base font-medium"
            >
              Table Reservations
            </Label>
            <p className="text-sm text-gray-500">
              Allow customers to make table reservations through the AI
              receptionist
            </p>
          </div>
          <Switch
            id="reservations-toggle"
            checked={features.accepts_reservations}
            onCheckedChange={(checked) =>
              handleFeatureToggle("accepts_reservations", checked)
            }
            disabled={updateFeaturesMutation.isPending || isLoading}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="pickup-toggle" className="text-base font-medium">
              Pickup Orders
            </Label>
            <p className="text-sm text-gray-500">
              Enable takeout and pickup order management
            </p>
          </div>
          <Switch
            id="pickup-toggle"
            checked={features.accepts_pickup}
            onCheckedChange={(checked) =>
              handleFeatureToggle("accepts_pickup", checked)
            }
            disabled={updateFeaturesMutation.isPending || isLoading}
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label
              htmlFor="call-activity-toggle"
              className="text-base font-medium"
            >
              Call Activity Logs
            </Label>
            <p className="text-sm text-gray-500">
              Track and display detailed call activity and interaction history
            </p>
          </div>
          <Switch
            id="call-activity-toggle"
            checked={features.call_activity_enabled}
            onCheckedChange={(checked) =>
              handleFeatureToggle("call_activity_enabled", checked)
            }
            disabled={updateFeaturesMutation.isPending || isLoading}
            data-testid="switch-call-activity"
          />
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="text-sm font-medium text-blue-900 mb-1">
            Feature Impact
          </h4>
          <p className="text-sm text-blue-700">
            Disabling features will hide related navigation items and prevent
            customers from accessing those services through the AI receptionist.
          </p>
          {updateFeaturesMutation.isPending && (
            <p className="text-sm text-blue-600 mt-2">Updating features...</p>
          )}
          {isLoading && (
            <p className="text-sm text-blue-600 mt-2">Loading features...</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
