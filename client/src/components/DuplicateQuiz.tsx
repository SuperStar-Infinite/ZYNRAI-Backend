import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, ArrowRight, Check, X, Edit, Trash2, ChevronLeft, ChevronRight, Archive } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authenticatedFetch, getAuthHeadersOnly } from "@/lib/apiConfig";
import { calculateSimilarity, checkForDuplicate } from "@/utils/stringUtils";

interface DuplicateQuizProps {
  menuItems: any[];
  restaurantId: string;
  onComplete: () => void;
  onCancel: () => void;
}

interface QuizPair {
  items: any[];
  similarity: 'exact' | 'name_price' | 'similar';
  reason: string;
}

export function DuplicateQuiz({ menuItems, restaurantId, onComplete, onCancel }: DuplicateQuizProps) {
  const [currentPairIndex, setCurrentPairIndex] = useState(0);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    price: '',
    category: ''
  });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Using shared utility functions for string comparison

  // Create quiz pairs from duplicates
  const quizPairs = useMemo(() => {
    const pairs: QuizPair[] = [];
    const processed = new Set<number>();

    menuItems.forEach((item, index) => {
      if (processed.has(index)) return;

      const duplicates = menuItems.filter((otherItem, otherIndex) => {
        if (otherIndex <= index || processed.has(otherIndex)) return false;

        const duplicateCheck = checkForDuplicate(item, otherItem);
        return duplicateCheck.isDuplicate;
      });

      // Process each duplicate as a separate pair
      duplicates.forEach(duplicate => {
        const duplicateCheck = checkForDuplicate(item, duplicate);

        pairs.push({
          items: [item, duplicate],
          similarity: duplicateCheck.similarity === 'none' ? 'similar' : duplicateCheck.similarity,
          reason: duplicateCheck.reason
        });

        // Mark duplicate as processed
        const duplicateIndex = menuItems.findIndex(mi => mi.id === duplicate.id);
        if (duplicateIndex !== -1) processed.add(duplicateIndex);
      });

      // Mark original item as processed if it had duplicates
      if (duplicates.length > 0) {
        processed.add(index);
      }
    });

    return pairs;
  }, [menuItems]);

  const deleteItemMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const response = await authenticatedFetch(`/api/menu/items/${itemId}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        let errorMessage = `Failed to delete item (${response.status})`;
        try {
          const errorData = await response.json();
          if (errorData.message) {
            errorMessage = errorData.message;
          }
        } catch {
          // If response isn't JSON, use status text
          errorMessage = response.statusText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      // DELETE typically returns 204 No Content, so only parse JSON if there's content
      if (response.status === 204) return {};
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", restaurantId, "menu"] });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async ({ itemId, data }: { itemId: number; data: any }) => {
      const response = await authenticatedFetch(`/api/menu/items/${itemId}`, {
        method: 'PATCH',
        body: JSON.stringify(data)
      });
      if (!response.ok) {
        let errorMessage = `Failed to update item (${response.status})`;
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
      setShowEditDialog(false);
      setEditingItem(null);
    },
  });

  const handleKeepItem = async (itemToKeep: any, itemToDelete: any) => {
    try {
      await deleteItemMutation.mutateAsync(itemToDelete.id);
      
      toast({
        title: "Duplicate Resolved",
        description: `Kept "${itemToKeep.name}" and removed duplicate.`,
      });
      
      // Wait a moment for the deletion to complete, then move to next pair
      setTimeout(() => {
        // Re-check if we still have pairs after deletion
        if (currentPairIndex >= quizPairs.length - 1) {
          toast({
            title: "Quiz Complete!",
            description: "All duplicates have been resolved.",
          });
          onComplete();
        } else {
          nextPair();
        }
      }, 500);
    } catch (error) {
      console.error('Error resolving duplicate:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to resolve duplicate.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteBoth = async () => {
    const currentPair = quizPairs[currentPairIndex];
    if (!currentPair) return;

    try {
      // Delete both items
      await Promise.all([
        deleteItemMutation.mutateAsync(currentPair.items[0].id),
        deleteItemMutation.mutateAsync(currentPair.items[1].id)
      ]);
      
      toast({
        title: "Both Items Deleted",
        description: `Removed "${currentPair.items[0].name}" and "${currentPair.items[1].name}" from menu.`,
      });
      
      // Wait a moment for the deletions to complete, then move to next pair
      setTimeout(() => {
        // Re-check if we still have pairs after deletion
        if (currentPairIndex >= quizPairs.length - 1) {
          toast({
            title: "Quiz Complete!",
            description: "All duplicates have been resolved.",
          });
          onComplete();
        } else {
          nextPair();
        }
      }, 800);
    } catch (error) {
      console.error('Error deleting both items:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete items.",
        variant: "destructive",
      });
    }
  };

  const handleKeepBoth = () => {
    const currentPair = quizPairs[currentPairIndex];
    if (!currentPair) return;
    
    toast({
      title: "Both Items Kept",
      description: `Kept both versions of "${currentPair.items[0].name}" - they appear in different categories with different portions/prices.`,
    });
    
    // Move to next pair immediately since we're not changing anything
    if (currentPairIndex >= quizPairs.length - 1) {
      toast({
        title: "Quiz Complete!",
        description: "All duplicates have been resolved.",
      });
      onComplete();
    } else {
      nextPair();
    }
  };

  const handleEditAndKeep = (item: any) => {
    setEditingItem(item);
    setEditForm({
      name: item.name,
      description: item.description || '',
      price: String(item.price),
      category: item.category || ''
    });
    setShowEditDialog(true);
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;

    try {
      await updateItemMutation.mutateAsync({
        itemId: editingItem.id,
        data: {
          name: editForm.name,
          description: editForm.description,
          price: parseFloat(editForm.price),
          category: editForm.category
        }
      });

      // Delete the other item in the pair
      const currentPair = quizPairs[currentPairIndex];
      const otherItem = currentPair.items.find(item => item.id !== editingItem.id);
      if (otherItem) {
        await deleteItemMutation.mutateAsync(otherItem.id);
      }

      toast({
        title: "Duplicate Resolved",
        description: `Updated "${editForm.name}" and removed duplicate.`,
      });

      // Wait a moment for the operations to complete, then move to next pair
      setTimeout(() => {
        // Re-check if we still have pairs after deletion
        if (currentPairIndex >= quizPairs.length - 1) {
          toast({
            title: "Quiz Complete!",
            description: "All duplicates have been resolved.",
          });
          onComplete();
        } else {
          nextPair();
        }
      }, 500);
    } catch (error) {
      console.error('Error saving edit:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save changes.",
        variant: "destructive",
      });
    }
  };

  const nextPair = () => {
    // Check if we've completed all pairs
    if (currentPairIndex >= quizPairs.length - 1) {
      // Quiz complete
      toast({
        title: "Duplicates Resolved!",
        description: `Successfully cleaned up ${quizPairs.length} duplicate pairs.`,
      });
      onComplete();
      return;
    }
    
    setCurrentPairIndex(currentPairIndex + 1);
  };

  const previousPair = () => {
    if (currentPairIndex > 0) {
      setCurrentPairIndex(currentPairIndex - 1);
    }
  };

  if (quizPairs.length === 0 || currentPairIndex >= quizPairs.length) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Check className="h-12 w-12 text-green-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">
            {quizPairs.length === 0 ? "No Duplicates Found" : "Quiz Complete!"}
          </h3>
          <p className="text-muted-foreground mb-4">
            {quizPairs.length === 0 
              ? "Your menu is clean! All items appear to be unique."
              : "All duplicates have been resolved. Your menu is now clean!"
            }
          </p>
          <Button onClick={onCancel}>
            Close
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Early safety check - ensure we have valid pairs and index
  if (quizPairs.length === 0 || currentPairIndex >= quizPairs.length) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Check className="h-12 w-12 text-green-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold mb-2">Quiz Complete!</h3>
          <p className="text-muted-foreground mb-4">
            All duplicates have been resolved. Your menu is now clean!
          </p>
          <Button onClick={onCancel}>Close</Button>
        </CardContent>
      </Card>
    );
  }

  const currentPair = quizPairs[currentPairIndex];
  if (!currentPair) {
    // Safety check - if currentPair is undefined, complete the quiz
    setTimeout(() => onComplete(), 100);
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-muted-foreground">Completing quiz...</p>
        </CardContent>
      </Card>
    );
  }
  
  const progress = ((currentPairIndex + 1) / quizPairs.length) * 100;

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

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Duplicate Resolution Quiz</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Pair {currentPairIndex + 1} of {quizPairs.length} • {currentPair?.reason || 'Analyzing similarity...'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {getSimilarityBadge(currentPair.similarity)}
            </div>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full" 
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {currentPair.items.map((item, index) => (
              <div
                key={item.id}
                className="border rounded-lg p-4 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Option {index + 1}</h4>
                  <Badge variant="outline" className="text-xs">
                    ID: {item.id}
                  </Badge>
                </div>
                
                <div className="space-y-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Name</Label>
                    <p className="font-medium">{item.name}</p>
                  </div>
                  
                  <div>
                    <Label className="text-xs text-muted-foreground">Price</Label>
                    <p className="text-lg font-bold text-green-600">${item.price}</p>
                  </div>
                  
                  <div>
                    <Label className="text-xs text-muted-foreground">Category</Label>
                    <p className="text-sm">{item.category || 'No category'}</p>
                  </div>
                  
                  {item.description && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Description</Label>
                      <p className="text-sm text-muted-foreground line-clamp-3">
                        {item.description}
                      </p>
                    </div>
                  )}
                </div>
                
                <div className="flex flex-col gap-2">
                  <Button
                    onClick={() => handleKeepItem(item, currentPair.items[1 - index])}
                    className="w-full"
                    disabled={deleteItemMutation.isPending}
                  >
                    <Check className="h-4 w-4 mr-2" />
                    Keep This One
                  </Button>
                  
                  <Button
                    variant="outline"
                    onClick={() => handleEditAndKeep(item)}
                    className="w-full"
                    disabled={deleteItemMutation.isPending}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Edit & Keep
                  </Button>
                </div>
              </div>
            ))}
          </div>
          
          <div className="flex flex-col gap-4 pt-4 border-t">
            {/* Keep Both Items Option */}
            <div className="flex justify-center">
              <Button
                variant="default"
                onClick={handleKeepBoth}
                disabled={deleteItemMutation.isPending}
                className="flex items-center gap-2"
              >
                <Archive className="h-4 w-4" />
                Keep Both Items
              </Button>
            </div>
            
            {/* Delete Both Option */}
            <div className="flex justify-center">
              <Button
                variant="destructive"
                onClick={handleDeleteBoth}
                disabled={deleteItemMutation.isPending}
                className="flex items-center gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Neither - Delete Both Items
              </Button>
            </div>
            
            {/* Navigation Controls */}
            <div className="flex items-center justify-between">
              <Button
                variant="outline"
                onClick={previousPair}
                disabled={currentPairIndex === 0}
              >
                <ChevronLeft className="h-4 w-4 mr-2" />
                Previous
              </Button>
              
              <div className="flex gap-2">
                <Button variant="ghost" onClick={onCancel}>
                  Cancel Quiz
                </Button>
              </div>
              
              <Button
                variant="outline"
                onClick={nextPair}
                disabled={currentPairIndex === quizPairs.length - 1}
              >
                Skip
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Menu Item</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={editForm.name}
                onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
              />
            </div>
            
            <div>
              <Label htmlFor="price">Price</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                value={editForm.price}
                onChange={(e) => setEditForm(prev => ({ ...prev, price: e.target.value }))}
              />
            </div>
            
            <div>
              <Label htmlFor="category">Category</Label>
              <Input
                id="category"
                value={editForm.category}
                onChange={(e) => setEditForm(prev => ({ ...prev, category: e.target.value }))}
              />
            </div>
            
            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={editForm.description}
                onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>
            
            <div className="flex gap-2 pt-4">
              <Button
                onClick={handleSaveEdit}
                disabled={updateItemMutation.isPending || deleteItemMutation.isPending}
                className="flex-1"
              >
                {updateItemMutation.isPending ? (
                  "Saving..."
                ) : (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Save & Keep This
                  </>
                )}
              </Button>
              
              <Button
                variant="outline"
                onClick={() => setShowEditDialog(false)}
                disabled={updateItemMutation.isPending || deleteItemMutation.isPending}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}