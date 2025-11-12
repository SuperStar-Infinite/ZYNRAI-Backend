import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { TopBar } from "@/components/layout/topbar";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CompactMenuUploader } from "@/components/CompactMenuUploader";
import { MenuItemUploader } from "@/components/MenuItemUploader";
import { MenuItemEditor } from "@/components/MenuItemEditor";
import { AddMenuItemDialog } from "@/components/AddMenuItemDialog";

import { MenuOrganizer } from "@/components/MenuOrganizer";

import { useRestaurant } from "@/hooks/use-restaurant";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { getAuthHeadersOnly } from "@/lib/apiConfig";
import { Utensils, Plus, Edit, Trash2, DollarSign, Upload, FileText, Loader2, ArrowUpDown, ChevronDown, ChevronRight, Search, AlertCircle } from "lucide-react";
import { MenuSearch } from "@/components/MenuSearch";
import { DuplicateManager } from "@/components/DuplicateManager";
import { MenuSyncManager } from "@/components/MenuSyncManager";
import { DeveloperPanel } from "@/components/DeveloperPanel";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import type { UploadResult } from "@uppy/core";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default function Menu() {
  const { currentRestaurant } = useRestaurant();
  const [isProcessing, setIsProcessing] = useState(false);
  const [showOrganizer, setShowOrganizer] = useState(false);
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});
  const [filteredMenuItems, setFilteredMenuItems] = useState<any[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: menuItems = [], isLoading } = useQuery({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"],
    queryFn: async () => {
      if (!currentRestaurant?.id) return [];
      const response = await fetch(`/api/restaurants/${currentRestaurant.id}/menu`, {
        headers: getAuthHeadersOnly()
      });
      if (!response.ok) throw new Error("Failed to fetch menu items");
      return response.json();
    },
    enabled: !!currentRestaurant?.id,
  });

  // Sort menu items by display_order first, then group by category
  const sortedMenuItems = [...menuItems].sort((a: any, b: any) => 
    (a.display_order || 0) - (b.display_order || 0)
  );

  // Use all items since search is temporarily disabled
  const displayItems = sortedMenuItems;

  // Group by category while preserving the category order from display_order
  const menuByCategory = displayItems.reduce((acc: Record<string, any[]>, item: any) => {
    const category = item.category || 'Other';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(item);
    return acc;
  }, {});

  // Get categories in the order they appear in the sorted items (preserves organizer order)
  const categoryOrder = Array.from(new Set(displayItems.map((item: any) => item.category || 'Other')));
  
  // Create ordered category object
  const orderedMenuByCategory: Record<string, any[]> = {};
  categoryOrder.forEach(category => {
    if (menuByCategory[category]) {
      orderedMenuByCategory[category] = menuByCategory[category];
    }
  });

  // Open the first category by default
  React.useEffect(() => {
    const firstCategory = Object.keys(orderedMenuByCategory)[0];
    if (firstCategory && Object.keys(openCategories).length === 0) {
      setOpenCategories({
        [firstCategory]: true
      });
    }
  }, [orderedMenuByCategory, openCategories]);

  // Menu upload mutations
  const parseMenuMutation = useMutation({
    mutationFn: async ({ fileUrl, restaurantId }: { fileUrl: string; restaurantId: string }) => {
      const response = await apiRequest("POST", "/api/menu/parse", { fileUrl, restaurantId });
      return await response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Menu Upload Successful",
        description: data.message || "Menu has been processed and items added successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] });
      setIsProcessing(false);
    },
    onError: (error: any) => {
      toast({
        title: "Menu Upload Failed",
        description: error.message || "Failed to process menu file",
        variant: "destructive",
      });
      setIsProcessing(false);
    },
  });

  const handleGetUploadParameters = async () => {
    const response = await fetch("/api/objects/upload", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeadersOnly()
      },
      body: JSON.stringify({})
    });
    
    if (!response.ok) {
      throw new Error(`Upload parameters request failed: ${response.status}`);
    }
    
    const data = await response.json();
    return {
      method: "PUT" as const,
      url: data.uploadURL,
    };
  };

  const handleToggleAvailability = async (itemId: number, newAvailability: boolean) => {
    try {
      const response = await fetch(`/api/menu/items/${itemId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
        },
        body: JSON.stringify({
          available: newAvailability
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to update availability: ${response.status}`);
      }

      // Refresh the menu
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] });
      
      toast({
        title: "Availability Updated",
        description: `Item is now ${newAvailability ? 'available' : 'unavailable'}.`,
      });
    } catch (error) {
      console.error("Error updating availability:", error);
      toast({
        title: "Error",
        description: "Failed to update availability. Please try again.",
        variant: "destructive",
      });
    }
  };



  const handleUploadComplete = (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
    if (result.successful && result.successful.length > 0 && currentRestaurant?.id) {
      setIsProcessing(true);
      toast({
        title: "Processing Menu",
        description: "Reading and parsing your menu file...",
      });
      
      const uploadUrl = result.successful[0].uploadURL;
      if (uploadUrl) {
        parseMenuMutation.mutate({
          fileUrl: uploadUrl as string,
          restaurantId: currentRestaurant.id,
        });
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <TopBar title="Menu Management" subtitle="Loading menu..." />
        <div className="p-6">
          <div className="animate-pulse space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const totalItems = sortedMenuItems.length;
  const displayedItems = displayItems.length;
  const availableItems = displayItems.filter((item: any) => item.available !== false).length;
  const avgPrice = displayItems.length > 0 ? 
    displayItems.reduce((sum: number, item: any) => sum + (typeof item.price === 'string' ? parseFloat(item.price) : (item.price || 0)), 0) / displayItems.length : 0;

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="Menu Management" 
        subtitle="Manage your restaurant's menu items and categories"
      />
      
      <div className="p-6 space-y-6">
        {/* Supabase Sync Manager */}
        {currentRestaurant?.id && (
          <MenuSyncManager restaurantId={currentRestaurant.id} />
        )}

        {/* Developer Panel - Only visible in development */}
        {currentRestaurant?.id && (
          <DeveloperPanel restaurantId={currentRestaurant.id} />
        )}
        
        {/* Menu Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Items</CardTitle>
              <Utensils className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{displayedItems}</div>
              <p className="text-xs text-muted-foreground">
                {displayedItems !== totalItems ? `of ${totalItems} total` : 'Menu items'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Available</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{availableItems}</div>
              <p className="text-xs text-muted-foreground">Ready to order</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Price</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${avgPrice.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">Per item</p>
            </CardContent>
          </Card>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between items-center">
          <div className="flex gap-2">
            <AddMenuItemDialog>
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Add Item
              </Button>
            </AddMenuItemDialog>
            
            <CompactMenuUploader
              onGetUploadParameters={handleGetUploadParameters}
              onComplete={handleUploadComplete}
              isProcessing={isProcessing}
            />
            
            {sortedMenuItems.length > 0 && (
              <Button 
                variant="outline" 
                onClick={() => setShowOrganizer(true)}
              >
                <ArrowUpDown className="w-4 h-4 mr-2" />
                Organize Menu
              </Button>
            )}
          </div>
        </div>

        {/* Menu Search and Filters - Temporarily disabled due to SelectItem error */}
        {/* <MenuSearch 
          menuItems={sortedMenuItems}
          onFilteredItemsChange={setFilteredMenuItems}
        /> */}

        {/* Duplicate Manager */}
        <ErrorBoundary 
          fallback={
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">Unable to load duplicate detection. Please refresh the page.</p>
              </CardContent>
            </Card>
          }
        >
          <DuplicateManager 
            menuItems={menuItems} 
            restaurantId={currentRestaurant?.id || ''} 
          />
        </ErrorBoundary>

        {Object.keys(orderedMenuByCategory).length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center">
              <Utensils className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No menu items found</p>
              <p className="text-sm text-gray-400 mb-4">Start building your menu by adding categories and items</p>
              <AddMenuItemDialog>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Add First Item
                </Button>
              </AddMenuItemDialog>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {Object.entries(orderedMenuByCategory).map(([category, items]) => {
              const isOpen = openCategories[category] ?? false;
              const toggleCategory = () => {
                setOpenCategories(prev => ({
                  ...prev,
                  [category]: !prev[category]
                }));
              };

              return (
                <Card key={category}>
                  <Collapsible open={isOpen} onOpenChange={toggleCategory}>
                    <CardHeader className="pb-4">
                      <div className="flex justify-between items-center">
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            className="flex items-center space-x-2 p-0 h-auto hover:bg-transparent"
                          >
                            <div className="flex items-center space-x-2">
                              {isOpen ? (
                                <ChevronDown className="w-4 h-4 text-gray-500" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-gray-500" />
                              )}
                              <CardTitle className="flex items-center space-x-2">
                                <span>{category}</span>
                                <Badge variant="outline">{(items as any[]).length} items</Badge>
                              </CardTitle>
                            </div>
                          </Button>
                        </CollapsibleTrigger>
                        <AddMenuItemDialog category={category}>
                          <Button 
                            variant="outline" 
                            size="sm"
                          >
                            <Plus className="w-4 h-4 mr-1" />
                            Add to {category}
                          </Button>
                        </AddMenuItemDialog>
                      </div>
                    </CardHeader>
                    <CollapsibleContent>
                      <CardContent className="pt-0">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {(items as any[]).map((item: any) => (
                      <div key={item.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                        <div className="flex gap-4">
                          {/* Item Image */}
                          <div className="flex-shrink-0">
                            {item.image_url ? (
                              <img 
                                src={item.image_url} 
                                alt={item.name}
                                className="w-20 h-20 object-cover rounded-lg border"
                                onError={(e) => {
                                  console.error('Image failed to load:', item.image_url);
                                  (e.target as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-20 h-20 bg-gray-100 rounded-lg border flex items-center justify-center">
                                <Utensils className="w-8 h-8 text-gray-400" />
                              </div>
                            )}
                          </div>
                          
                          {/* Item Details */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center space-x-2 mb-1">
                              <h3 className="font-semibold truncate">{item.name}</h3>
                              <Badge 
                                variant={item.available ? "default" : "secondary"}
                                className={item.available ? 
                                  "bg-green-100 text-green-800 border-green-200" : 
                                  "bg-red-100 text-red-800 border-red-200"
                                }
                              >
                                {item.available ? "Available" : "Unavailable"}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600 mb-2 line-clamp-2">{item.description}</p>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-lg font-bold">${typeof item.price === 'string' ? parseFloat(item.price).toFixed(2) : (item.price || 0).toFixed(2)}</span>
                            </div>
                            
                            {/* Action Buttons */}
                            <div className="flex gap-2 flex-wrap">
                              <MenuItemUploader
                                menuItemId={item.id}
                                menuItemName={item.name}
                                currentImageUrl={item.image_url}
                                onImageUpdate={(url) => {
                                  // Invalidate queries to refresh the menu
                                  queryClient.invalidateQueries({ queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] });
                                }}
                              />
                              <MenuItemEditor item={item} />
                              <div className="flex items-center space-x-2">
                                <Switch
                                  id={`availability-${item.id}`}
                                  checked={item.available}
                                  onCheckedChange={(checked) => handleToggleAvailability(item.id, checked)}
                                />
                                <Label 
                                  htmlFor={`availability-${item.id}`}
                                  className="text-sm font-medium cursor-pointer"
                                >
                                  {item.available ? "Available" : "Unavailable"}
                                </Label>
                              </div>
                            </div>
                            
                            {item.dietary_tags && item.dietary_tags.length > 0 && (
                              <div className="mt-2">
                                <p className="text-xs text-gray-500">
                                  Dietary: {item.dietary_tags.join(', ')}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Collapsible>
                </Card>
              );
            })}
          </div>
        )}

        {/* Menu Intelligence - AI Tools at Bottom */}

      </div>

      {/* Menu Organizer Modal */}
      <MenuOrganizer 
        open={showOrganizer} 
        onOpenChange={setShowOrganizer} 
      />
    </div>
  );
}