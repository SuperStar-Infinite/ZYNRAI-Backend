import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";
import { getAuthHeadersOnly } from "@/lib/apiConfig";
import { 
  Heart, 
  Plus, 
  X, 
  Settings,
  User,
  ChefHat,
  Loader2
} from "lucide-react";

interface CustomerPreference {
  id: number;
  customer_id: number;
  restaurant_id: string;
  tag_id: number;
  preference_strength: string;
  source: string;
  tag: {
    id: number;
    display_name: string;
    tag_key: string;
    tag_type: string;
  };
}

interface PreferenceTag {
  id: number;
  restaurant_id: string;
  tag_key: string;
  tag_type: string;
  display_name: string;
}

interface CustomerPreferencesManagerProps {
  customerId: number;
  customerName?: string;
  className?: string;
}

export function CustomerPreferencesManager({ 
  customerId, 
  customerName, 
  className = "" 
}: CustomerPreferencesManagerProps) {
  const { currentRestaurant } = useRestaurant();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedTagId, setSelectedTagId] = useState<string>("");
  const [preferenceStrength, setPreferenceStrength] = useState<string>("strong");

  // Fetch customer preferences
  const { data: preferences = [], isLoading: preferencesLoading } = useQuery({
    queryKey: ["customer-preferences", customerId],
    queryFn: async () => {
      const response = await fetch(`/api/customers/${customerId}/preferences`, {
        headers: getAuthHeadersOnly()
      });
      if (!response.ok) throw new Error('Failed to fetch customer preferences');
      return response.json();
    },
    enabled: !!customerId,
  });

  // Fetch available preference tags
  const { data: availableTags = [], isLoading: tagsLoading } = useQuery({
    queryKey: ["preference-tags", currentRestaurant?.id],
    queryFn: async () => {
      if (!currentRestaurant?.id) return [];
      const response = await fetch(`/api/restaurants/${currentRestaurant.id}/preference-tags`, {
        headers: getAuthHeadersOnly()
      });
      if (!response.ok) throw new Error('Failed to fetch preference tags');
      return response.json();
    },
    enabled: !!currentRestaurant?.id,
  });

  // Add preference mutation
  const addPreferenceMutation = useMutation({
    mutationFn: async ({ tagId, strength }: { tagId: number; strength: string }) => {
      const response = await apiRequest("POST", `/api/customers/${customerId}/preferences`, {
        restaurant_id: currentRestaurant!.id,
        tag_id: tagId,
        preference_strength: strength,
        source: "staff"
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Preference Added",
        description: "Customer preference has been saved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["customer-preferences"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
      setSelectedTagId("");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Add Preference",
        description: error.message || "Could not save customer preference",
        variant: "destructive",
      });
    },
  });

  // Remove preference mutation
  const removePreferenceMutation = useMutation({
    mutationFn: async (tagId: number) => {
      const response = await fetch(`/api/customers/${customerId}/preferences/${tagId}`, {
        method: 'DELETE',
        headers: getAuthHeadersOnly()
      });
      if (!response.ok) throw new Error('Failed to remove preference');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Preference Removed",
        description: "Customer preference has been removed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["customer-preferences"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Remove Preference",
        description: error.message || "Could not remove customer preference",
        variant: "destructive",
      });
    },
  });

  const handleAddPreference = () => {
    if (!selectedTagId) return;
    
    addPreferenceMutation.mutate({
      tagId: parseInt(selectedTagId),
      strength: preferenceStrength
    });
  };

  const handleRemovePreference = (tagId: number) => {
    removePreferenceMutation.mutate(tagId);
  };

  // Filter out already selected preferences
  const existingTagIds = preferences.map((pref: CustomerPreference) => pref.tag_id);
  const availableUnselectedTags = availableTags.filter(
    (tag: PreferenceTag) => !existingTagIds.includes(tag.id)
  );

  const getStrengthColor = (strength: string) => {
    switch (strength) {
      case 'strong': return 'bg-green-100 text-green-800 border-green-200';
      case 'moderate': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'weak': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  const getTagTypeIcon = (tagType: string) => {
    switch (tagType) {
      case 'dietary': return <ChefHat className="w-3 h-3" />;
      case 'cuisine': return <Settings className="w-3 h-3" />;
      default: return <Heart className="w-3 h-3" />;
    }
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="w-5 h-5 text-blue-500" />
          Customer Preferences
          {customerName && <span className="text-sm font-normal text-gray-500">for {customerName}</span>}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Current Preferences */}
        <div>
          <Label className="text-sm font-medium mb-3 block">Current Preferences</Label>
          
          {preferencesLoading ? (
            <div className="flex items-center gap-2 py-4">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm text-gray-500">Loading preferences...</span>
            </div>
          ) : preferences.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {preferences.map((pref: CustomerPreference) => (
                <div 
                  key={pref.id} 
                  className={`flex items-center gap-2 px-3 py-2 rounded-full border ${getStrengthColor(pref.preference_strength)}`}
                  data-testid={`preference-${pref.tag.id}`}
                >
                  {getTagTypeIcon(pref.tag.tag_type)}
                  <span className="text-sm font-medium" data-testid={`text-preference-name-${pref.tag.id}`}>
                    {pref.tag.display_name}
                  </span>
                  <Badge variant="outline" className="text-xs">
                    {pref.preference_strength}
                  </Badge>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-4 w-4 p-0 text-gray-400 hover:text-red-600"
                    onClick={() => handleRemovePreference(pref.tag_id)}
                    data-testid={`button-remove-${pref.tag.id}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-gray-500">
              <Heart className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No preferences set yet.</p>
              <p className="text-xs">Add preferences to get personalized recommendations.</p>
            </div>
          )}
        </div>

        {/* Add New Preference */}
        <div className="border-t pt-4">
          <Label className="text-sm font-medium mb-3 block">Add New Preference</Label>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs mb-1 block">Preference Tag</Label>
              <Select 
                value={selectedTagId} 
                onValueChange={setSelectedTagId}
                disabled={tagsLoading || availableUnselectedTags.length === 0}
              >
                <SelectTrigger data-testid="select-tag">
                  <SelectValue placeholder={tagsLoading ? "Loading tags..." : "Select preference"} />
                </SelectTrigger>
                <SelectContent>
                  {availableUnselectedTags.map((tag: PreferenceTag) => (
                    <SelectItem key={tag.id} value={tag.id.toString()}>
                      <div className="flex items-center gap-2">
                        {getTagTypeIcon(tag.tag_type)}
                        <span>{tag.display_name}</span>
                        <Badge variant="outline" className="text-xs">
                          {tag.tag_type}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs mb-1 block">Strength</Label>
              <Select value={preferenceStrength} onValueChange={setPreferenceStrength}>
                <SelectTrigger data-testid="select-strength">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="strong">Strong</SelectItem>
                  <SelectItem value="moderate">Moderate</SelectItem>
                  <SelectItem value="weak">Weak</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <Button
                onClick={handleAddPreference}
                disabled={!selectedTagId || addPreferenceMutation.isPending}
                className="w-full"
                data-testid="button-add-preference"
              >
                {addPreferenceMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Add
                  </>
                )}
              </Button>
            </div>
          </div>

          {availableUnselectedTags.length === 0 && !tagsLoading && (
            <p className="text-xs text-gray-500 mt-2">
              All available preferences have been added to this customer.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}