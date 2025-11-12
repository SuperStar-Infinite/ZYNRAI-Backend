import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useRestaurant } from "@/hooks/use-restaurant";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { GripVertical, ArrowUpDown, Save } from "lucide-react";
import type { MenuItem } from "@shared/schema";

interface MenuOrganizerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MenuOrganizer({ open, onOpenChange }: MenuOrganizerProps) {
  const { currentRestaurant } = useRestaurant();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [draggedItem, setDraggedItem] = useState<MenuItem | null>(null);
  const [draggedCategory, setDraggedCategory] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Fetch menu items
  const { data: menuItems = [], isLoading } = useQuery({
    queryKey: [`/api/restaurants/${currentRestaurant?.id}/menu`],
    enabled: !!currentRestaurant?.id && open,
  });

  // Create sorted items directly from menuItems - no useState for this
  const sortedItems = React.useMemo(() => {
    if (!menuItems || !Array.isArray(menuItems)) return [];
    const items = menuItems as MenuItem[];
    return [...items].sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
  }, [menuItems]);

  const [localItems, setLocalItems] = useState<MenuItem[]>([]);

  // Set localItems when the modal opens or when sortedItems changes
  React.useEffect(() => {
    if (open && sortedItems.length > 0) {
      setLocalItems([...sortedItems]);
      setHasChanges(false);
    }
  }, [open, sortedItems.length]); // Depend on both open and items length

  // Update display orders
  const updateOrderMutation = useMutation({
    mutationFn: async (updates: { id: number; display_order: number }[]) => {
      const response = await fetch(`/api/restaurants/${currentRestaurant?.id}/menu/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      if (!response.ok) throw new Error("Failed to update order");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Menu order updated successfully!",
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"],
      });
      setHasChanges(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update menu order. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleItemDragStart = (e: React.DragEvent, item: MenuItem) => {
    setDraggedItem(item);
    setDraggedCategory(null);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "item");
  };

  const handleCategoryDragStart = (e: React.DragEvent, category: string) => {
    setDraggedCategory(category);
    setDraggedItem(null);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", "category");
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleItemDrop = (e: React.DragEvent, targetItem: MenuItem) => {
    e.preventDefault();
    
    if (!draggedItem || draggedItem.id === targetItem.id) {
      setDraggedItem(null);
      return;
    }

    const newItems = [...localItems];
    const draggedIndex = newItems.findIndex(item => item.id === draggedItem.id);
    const targetIndex = newItems.findIndex(item => item.id === targetItem.id);

    // Remove dragged item and insert at new position
    newItems.splice(draggedIndex, 1);
    newItems.splice(targetIndex, 0, draggedItem);

    // Update display orders
    const updatedItems = newItems.map((item, index) => ({
      ...item,
      display_order: index + 1,
    }));

    setLocalItems(updatedItems);
    setHasChanges(true);
    setDraggedItem(null);
  };

  const handleCategoryDrop = (e: React.DragEvent, targetCategory: string) => {
    e.preventDefault();
    
    if (!draggedCategory || draggedCategory === targetCategory) {
      setDraggedCategory(null);
      return;
    }

    // Get all items from each category
    const allItems = [...localItems];
    const draggedCategoryItems = allItems.filter(item => (item.category || "Uncategorized") === draggedCategory);
    const targetCategoryItems = allItems.filter(item => (item.category || "Uncategorized") === targetCategory);
    
    // Get all other categories in their original order
    const categoryOrder = [...new Set(allItems.map(item => item.category || "Uncategorized"))];
    const draggedCategoryIndex = categoryOrder.indexOf(draggedCategory);
    const targetCategoryIndex = categoryOrder.indexOf(targetCategory);
    
    // Remove dragged category and insert it before target category
    categoryOrder.splice(draggedCategoryIndex, 1);
    categoryOrder.splice(targetCategoryIndex, 0, draggedCategory);
    
    // Rebuild items array in the new category order
    const reorderedItems: MenuItem[] = [];
    categoryOrder.forEach(category => {
      const categoryItems = allItems.filter(item => (item.category || "Uncategorized") === category);
      reorderedItems.push(...categoryItems);
    });

    // Update display orders
    const updatedItems = reorderedItems.map((item, index) => ({
      ...item,
      display_order: index + 1,
    }));

    setLocalItems(updatedItems);
    setHasChanges(true);
    setDraggedCategory(null);
  };

  const handleSave = () => {
    const updates = localItems.map((item, index) => ({
      id: item.id,
      display_order: index + 1,
    }));
    updateOrderMutation.mutate(updates);
  };

  const groupedItems = localItems.reduce((acc, item) => {
    const category = item.category || "Uncategorized";
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(item);
    return acc;
  }, {} as Record<string, MenuItem[]>);

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ArrowUpDown className="h-5 w-5" />
              Organize Menu
            </CardTitle>
            <p className="text-sm text-gray-600 mt-1">
              Drag items or entire categories to reorder them. This affects how the AI presents your menu to customers.
            </p>
          </div>
          <div className="flex gap-2">
            {hasChanges && (
              <Button
                onClick={handleSave}
                disabled={updateOrderMutation.isPending}
                className="bg-green-600 hover:bg-green-700"
              >
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {hasChanges ? "Cancel" : "Close"}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="overflow-y-auto max-h-[70vh]">
          {isLoading ? (
            <div className="text-center py-8">Loading menu items...</div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedItems).map(([category, items]) => (
                <div key={category} className="space-y-2">
                  <div
                    draggable
                    onDragStart={(e) => handleCategoryDragStart(e, category)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleCategoryDrop(e, category)}
                    className={`font-semibold text-lg border-b pb-2 cursor-move hover:bg-blue-50 px-2 py-1 rounded transition-colors ${
                      draggedCategory === category ? "opacity-50" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="h-4 w-4 text-gray-400" />
                      <span>{category}</span>
                      <span className="text-sm text-gray-500">({items.length} items)</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {items.map((item, index) => (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => handleItemDragStart(e, item)}
                        onDragOver={handleDragOver}
                        onDrop={(e) => handleItemDrop(e, item)}
                        className={`p-3 border rounded-lg cursor-move hover:bg-gray-50 transition-colors ${
                          draggedItem?.id === item.id ? "opacity-50" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <GripVertical className="h-5 w-5 text-gray-400" />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{item.name}</span>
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
                            <p className="text-sm text-gray-600 mt-1">
                              ${parseFloat(item.price || '0').toFixed(2)}
                              {item.description && ` • ${item.description.slice(0, 100)}${item.description.length > 100 ? '...' : ''}`}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}