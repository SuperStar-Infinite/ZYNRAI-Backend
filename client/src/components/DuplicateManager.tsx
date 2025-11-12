import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Edit, Trash2, Eye, EyeOff, PlayCircle } from "lucide-react";
import { DuplicateQuiz } from "@/components/DuplicateQuiz";

import { MenuItemEditor } from "@/components/MenuItemEditor";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { getAuthHeadersOnly } from "@/lib/apiConfig";
import { calculateSimilarity, checkForDuplicate } from "@/utils/stringUtils";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface DuplicateGroup {
  items: any[];
  similarity: 'exact' | 'name_price' | 'similar';
  baseItem: any;
}

interface DuplicateManagerProps {
  menuItems: any[];
  restaurantId: string;
}

export function DuplicateManager({ menuItems, restaurantId }: DuplicateManagerProps) {
  const [selectedItemForEdit, setSelectedItemForEdit] = useState<any>(null);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Using shared utility functions for string comparison

  // Find duplicate groups
  const duplicateGroups = useMemo(() => {
    const groups: DuplicateGroup[] = [];
    const processed = new Set<number>();

    menuItems.forEach((item, index) => {
      if (processed.has(index)) return;

      const duplicates = menuItems.filter((otherItem, otherIndex) => {
        if (otherIndex <= index || processed.has(otherIndex)) return false;
        const duplicateCheck = checkForDuplicate(item, otherItem);
        return duplicateCheck.isDuplicate;
      });

      if (duplicates.length > 0) {
        const allItems = [item, ...duplicates];
        
        // Determine similarity type based on the highest scoring duplicate
        let similarity: 'exact' | 'name_price' | 'similar' = 'similar';
        let highestScore = 0;
        
        duplicates.forEach(dup => {
          const duplicateCheck = checkForDuplicate(item, dup);
          if (duplicateCheck.score > highestScore) {
            similarity = duplicateCheck.similarity === 'none' ? 'similar' : duplicateCheck.similarity;
            highestScore = duplicateCheck.score;
          }
        });

        groups.push({
          items: allItems,
          similarity,
          baseItem: item
        });

        // Mark all items in this group as processed
        allItems.forEach(groupItem => {
          const idx = menuItems.findIndex(mi => mi.id === groupItem.id);
          if (idx !== -1) processed.add(idx);
        });
      }
    });

    return groups;
  }, [menuItems]);

  const deleteItemMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const response = await fetch(`/api/menu/items/${itemId}`, {
        method: 'DELETE',
        headers: getAuthHeadersOnly()
      });
      if (!response.ok) {
        let errorMessage = `Failed to delete item (${response.status})`;
        try {
          const errorData = await response.json();
          if (errorData.message) {
            errorMessage = errorData.message;
          }
        } catch {
          errorMessage = response.statusText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", restaurantId, "menu"] });
      toast({
        title: "Item Deleted",
        description: "Duplicate menu item has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete menu item.",
        variant: "destructive",
      });
    },
  });

  const getSimilarityBadge = (similarity: string) => {
    switch (similarity) {
      case 'exact':
        return <Badge variant="destructive">Exact Duplicate</Badge>;
      case 'name_price':
        return <Badge variant="default">Same Name, Different Price</Badge>;
      case 'similar':
        return <Badge variant="secondary">Similar Names</Badge>;
      default:
        return <Badge variant="outline">Similar</Badge>;
    }
  };

  if (duplicateGroups.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-green-600" />
            No Duplicates Found
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Your menu doesn't have any duplicate items. All menu items appear to be unique.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (showQuiz) {
    return (
      <DuplicateQuiz
        menuItems={menuItems}
        restaurantId={restaurantId}
        onComplete={() => {
          setShowQuiz(false);
          queryClient.invalidateQueries({ queryKey: ["/api/restaurants", restaurantId, "menu"] });
        }}
        onCancel={() => setShowQuiz(false)}
      />
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              Duplicate Items Detected
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setShowDuplicates(!showDuplicates)}
            >
              {showDuplicates ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showDuplicates ? 'Hide' : 'Show'} Duplicates
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-muted-foreground">
                Found {duplicateGroups.length} groups of duplicate items. Use the quiz for easy cleanup or manage manually.
              </p>
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setShowQuiz(true)}
                  className="flex items-center gap-2"
                >
                  <PlayCircle className="h-4 w-4" />
                  Start Quiz
                </Button>
                <Badge variant="outline">
                  {duplicateGroups.reduce((sum, group) => sum + group.items.length, 0)} total duplicates
                </Badge>
              </div>
            </div>

            {showDuplicates && (
              <div className="space-y-6">
                {duplicateGroups.map((group, groupIndex) => (
                  <div key={groupIndex} className="border rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">Group {groupIndex + 1}</h4>
                      {getSimilarityBadge(group.similarity)}
                    </div>
                    
                    <div className="grid gap-3">
                      {group.items.map((item, itemIndex) => (
                        <div 
                          key={item.id} 
                          className={`flex items-center justify-between p-3 rounded border ${
                            itemIndex === 0 ? 'bg-blue-50 border-blue-200' : 'bg-gray-50'
                          }`}
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h5 className="font-medium">{item.name}</h5>
                              {itemIndex === 0 && (
                                <Badge variant="outline" className="text-xs">Original</Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {item.category} • ${item.price} 
                              {item.description && ` • ${item.description.substring(0, 50)}...`}
                            </p>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedItemForEdit(item)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            
                            {itemIndex > 0 && (
                              <ConfirmDialog
                                trigger={
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={deleteItemMutation.isPending}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                }
                                title="Delete Menu Item"
                                description={`Are you sure you want to delete "${item.name}"? This action cannot be undone.`}
                                confirmText="Delete"
                                variant="destructive"
                                onConfirm={() => deleteItemMutation.mutate(item.id)}
                                isLoading={deleteItemMutation.isPending}
                              />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      {selectedItemForEdit && (
        <MenuItemEditor item={selectedItemForEdit} />
      )}
    </>
  );
}