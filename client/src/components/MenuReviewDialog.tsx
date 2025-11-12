import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Edit2, X, Check, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useRestaurant } from "@/hooks/use-restaurant";

interface ParsedMenuItem {
  name: string;
  description?: string;
  price: number | null;
  category?: string;
  dietary_tags?: string[];
  allergens?: string[];
  dietary_info?: string[];
  food_type?: string[];
  isDuplicate?: boolean;
  existingItemId?: number;
  conflictType?: 'name' | 'name_price' | 'exact' | 'similar';
}

interface MenuReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parsedItems: ParsedMenuItem[];
  onConfirm: () => void;
}

const COMMON_DIETARY_TAGS = [
  "Vegetarian",
  "Vegan", 
  "Gluten-Free",
  "Dairy-Free",
  "Spicy",
  "Contains Nuts"
];

const COMMON_FOOD_TYPES = [
  "beef", "chicken", "pork", "lamb", "duck", "turkey",
  "fish", "salmon", "tuna", "shrimp", "crab", "lobster", "seafood",
  "pasta", "pizza", "soup", "salad", "sandwich", "burger", "steak", "ribs",
  "grilled", "fried", "roasted", "baked", "steamed",
  "italian", "asian", "mexican", "american", "mediterranean"
];

export function MenuReviewDialog({ 
  open, 
  onOpenChange, 
  parsedItems = [], 
  onConfirm 
}: MenuReviewDialogProps) {
  const [items, setItems] = useState<ParsedMenuItem[]>(parsedItems || []);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();
  const { currentRestaurant } = useRestaurant();

  // Update items when parsedItems changes
  useEffect(() => {
    setItems(parsedItems || []);
  }, [parsedItems]);

  const updateItem = (index: number, updates: Partial<ParsedMenuItem>) => {
    setItems(prev => prev.map((item, i) => 
      i === index ? { ...item, ...updates } : item
    ));
  };

  const removeItem = (index: number) => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const toggleDietaryTag = (index: number, tag: string, checked: boolean) => {
    const currentTags = items[index].dietary_tags || [];
    const newTags = checked 
      ? [...currentTags, tag]
      : currentTags.filter(t => t !== tag);
    
    updateItem(index, { dietary_tags: newTags });
  };

  const handleConfirm = async () => {
    if (!currentRestaurant?.id) {
      toast({
        title: "Error",
        description: "No restaurant selected.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    try {
      // Filter out removed items and duplicates user chose to skip
      const itemsToAdd = items.filter(item => !item.isDuplicate || item.conflictType !== 'exact');
      
      // Add items to menu
      const promises = itemsToAdd.map(item => 
        fetch("/api/menu/items", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
          },
          body: JSON.stringify({
            restaurant_id: currentRestaurant.id,
            name: item.name,
            description: item.description || '',
            price: item.price.toString(),
            category: item.category || 'Other',
            dietary_tags: item.dietary_tags || [],
            available: true
          })
        }).then(response => {
          if (!response.ok) {
            throw new Error(`Failed to add item: ${response.status}`);
          }
          return response.json();
        })
      );

      await Promise.all(promises);

      // Refresh menu data
      queryClient.invalidateQueries({ 
        queryKey: ["/api/restaurants", currentRestaurant.id, "menu"] 
      });

      toast({
        title: "Menu Updated",
        description: `Successfully added ${itemsToAdd.length} menu items.`,
      });

      onConfirm();
      onOpenChange(false);
    } catch (error) {
      console.error("Error adding menu items:", error);
      toast({
        title: "Error",
        description: "Failed to add menu items. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const duplicateCount = (items || []).filter(item => item.isDuplicate).length;
  const newItemCount = (items || []).filter(item => !item.isDuplicate).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Review Parsed Menu Items</DialogTitle>
          <DialogDescription>
            Review and edit the menu items parsed from your uploaded file before adding them to your menu.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-green-600">{newItemCount}</div>
                <div className="text-sm text-gray-600">New Items</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-orange-600">{duplicateCount}</div>
                <div className="text-sm text-gray-600">Potential Duplicates</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold text-blue-600">{(items || []).length}</div>
                <div className="text-sm text-gray-600">Total Parsed</div>
              </CardContent>
            </Card>
          </div>

          {/* Duplicate Warning */}
          {duplicateCount > 0 && (
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                Found {duplicateCount} potential duplicate items. Review and decide whether to add, skip, or modify them.
              </AlertDescription>
            </Alert>
          )}

          {/* Items List */}
          <div className="space-y-3">
            {items.map((item, index) => (
              <Card key={index} className={`${item.isDuplicate ? 'border-orange-300 bg-orange-50' : 'border-gray-200'}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      {editingIndex === index ? (
                        <EditItemForm
                          item={item}
                          onSave={(updates) => {
                            updateItem(index, updates);
                            setEditingIndex(null);
                          }}
                          onCancel={() => setEditingIndex(null)}
                          onToggleDietaryTag={(tag, checked) => toggleDietaryTag(index, tag, checked)}
                        />
                      ) : (
                        <DisplayItem 
                          item={item}
                          onEdit={() => setEditingIndex(index)}
                        />
                      )}
                    </div>
                    
                    <div className="flex items-center gap-2 ml-4">
                      {item.isDuplicate && (
                        <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-300">
                          {item.conflictType === 'exact' ? 'Exact Duplicate' : 
                           item.conflictType === 'name_price' ? 'Same Name & Price' : 'Similar Name'}
                        </Badge>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => removeItem(index)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {items.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No items to review. All parsed items have been removed.
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-between pt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleConfirm} 
              disabled={items.length === 0 || isProcessing}
              className="min-w-32"
            >
              {isProcessing ? "Adding Items..." : `Add ${items.filter(item => !item.isDuplicate || item.conflictType !== 'exact').length} Items`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface DisplayItemProps {
  item: ParsedMenuItem;
  onEdit: () => void;
}

function DisplayItem({ item, onEdit }: DisplayItemProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-lg">{item.name}</h3>
        <div className="flex items-center gap-2">
          <span className="font-bold text-green-600">${item.price.toFixed(2)}</span>
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Edit className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {item.description && (
        <p className="text-gray-600 text-sm">{item.description}</p>
      )}
      
      <div className="flex items-center gap-2">
        {item.category && (
          <Badge variant="secondary">{item.category}</Badge>
        )}
        {item.dietary_tags?.map(tag => (
          <Badge key={tag} variant="outline" className="text-xs">
            {tag}
          </Badge>
        ))}
      </div>
    </div>
  );
}

interface EditItemFormProps {
  item: ParsedMenuItem;
  onSave: (updates: Partial<ParsedMenuItem>) => void;
  onCancel: () => void;
  onToggleDietaryTag: (tag: string, checked: boolean) => void;
}

function EditItemForm({ item, onSave, onCancel, onToggleDietaryTag }: EditItemFormProps) {
  const [formData, setFormData] = useState({
    name: item.name,
    description: item.description || '',
    price: item.price.toString(),
    category: item.category || '',
  });

  const handleSave = () => {
    onSave({
      name: formData.name,
      description: formData.description,
      price: parseFloat(formData.price),
      category: formData.category,
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="name">Item Name</Label>
          <Input
            id="name"
            value={formData.name}
            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="price">Price</Label>
          <Input
            id="price"
            type="number"
            step="0.01"
            value={formData.price}
            onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="category">Category</Label>
        <Input
          id="category"
          value={formData.category}
          onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
        />
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
          rows={2}
        />
      </div>

      <div>
        <Label>Dietary Tags</Label>
        <div className="grid grid-cols-2 gap-2 mt-2">
          {COMMON_DIETARY_TAGS.map(tag => (
            <div key={tag} className="flex items-center space-x-2">
              <Checkbox
                id={`dietary-${tag}`}
                checked={item.dietary_tags?.includes(tag) || false}
                onCheckedChange={(checked) => onToggleDietaryTag(tag, checked as boolean)}
              />
              <Label htmlFor={`dietary-${tag}`} className="text-sm">
                {tag}
              </Label>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <Button onClick={handleSave} size="sm">
          <Save className="h-4 w-4 mr-1" />
          Save
        </Button>
        <Button variant="outline" onClick={onCancel} size="sm">
          Cancel
        </Button>
      </div>
    </div>
  );
}