import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Edit2, X, Check, DollarSign, Plus, Upload, Camera, Volume2, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useRestaurant } from "@/hooks/use-restaurant";
import { ObjectUploader } from "./ObjectUploader";

interface ParsedMenuItem {
  name: string;
  description?: string;
  price: number | null;
  category?: string;
  allergens?: string[];
  dietary_info?: string[];
  image?: string;
  pronunciation_guide?: string;
  pronunciation?: string;
  isDuplicate?: boolean;
  existingItemId?: number;
  conflictType?: 'exact' | 'similar' | 'name_price';
}

const COMMON_DIETARY_TAGS = [
  "Vegetarian", "Vegan", "Gluten-Free", "Dairy-Free", "Spicy", "Chef Special",
  "House Favorite", "Seasonal", "Low Carb", "Keto Friendly", "Heart Healthy"
];

const COMMON_ALLERGENS = [
  "Dairy", "Gluten", "Nuts", "Tree Nuts", "Peanuts", "Shellfish", 
  "Fish", "Eggs", "Soy", "Sesame"
];

interface SimpleMenuReviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  parsedItems: ParsedMenuItem[];
  onConfirm: () => void;
}

export function SimpleMenuReview({ 
  open, 
  onOpenChange, 
  parsedItems = [], 
  onConfirm 
}: SimpleMenuReviewProps) {
  const { toast } = useToast();
  const { currentRestaurant } = useRestaurant();
  const [editedItems, setEditedItems] = useState<ParsedMenuItem[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [generatingPronunciation, setGeneratingPronunciation] = useState<number | null>(null);

  // Initialize items when parsedItems change
  useEffect(() => {
    if (parsedItems.length > 0) {
      setEditedItems(parsedItems);
    }
  }, [parsedItems]);

  const duplicateCount = editedItems.filter(item => item.isDuplicate).length;
  const newItemCount = editedItems.filter(item => !item.isDuplicate).length;

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...editedItems];
    newItems[index] = { ...newItems[index], [field]: value };
    setEditedItems(newItems);
  };

  const removeItem = (index: number) => {
    const newItems = editedItems.filter((_, i) => i !== index);
    setEditedItems(newItems);
  };

  const addTag = (index: number, tagType: 'dietary_info' | 'allergens', tag: string) => {
    const item = editedItems[index];
    const currentTags = item[tagType] || [];
    if (!currentTags.includes(tag)) {
      updateItem(index, tagType, [...currentTags, tag]);
    }
  };

  const removeTag = (index: number, tagType: 'dietary_info' | 'allergens', tagToRemove: string) => {
    const item = editedItems[index];
    const currentTags = item[tagType] || [];
    updateItem(index, tagType, currentTags.filter(tag => tag !== tagToRemove));
  };

  const handleImageUpload = async (index: number, result: any) => {
    if (result?.successful?.length) {
      const imageUrl = result.successful[0].uploadURL;
      updateItem(index, 'image', imageUrl);
      
      toast({
        title: "Image Uploaded",
        description: "Menu item image uploaded successfully"
      });
    }
  };

  const generatePronunciation = async (index: number, itemName: string) => {
    if (!itemName || itemName.length < 2) return;
    
    setGeneratingPronunciation(index);
    try {
      const data = await apiRequest("POST", "/api/pronunciation/generate", {
        itemName
      });
      
      if (data && data.pronunciation) {
        updateItem(index, 'pronunciation_guide', data.pronunciation);
        updateItem(index, 'pronunciation', data.pronunciation);
        toast({
          title: "Pronunciation Generated",
          description: "Pronunciation guide generated successfully"
        });
      }
    } catch (error) {
      console.error("Error generating pronunciation:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to generate pronunciation guide"
      });
    } finally {
      setGeneratingPronunciation(null);
    }
  };

  const handleConfirm = async () => {
    setIsProcessing(true);
    try {
      // Filter out duplicates and add items to menu
      const itemsToAdd = editedItems.filter(item => !item.isDuplicate);
      
      for (const item of itemsToAdd) {
        await apiRequest(
          "POST",
          `/api/menu/items`,
          {
            restaurant_id: currentRestaurant?.id,
            name: item.name,
            description: item.description || "",
            price: parseFloat(item.price?.toString() || "0"),
            category: item.category || "Uncategorized",
            dietary_tags: [...(item.allergens || []), ...(item.dietary_info || [])],
            image_url: item.image || "",
            pronunciation_guide: item.pronunciation || item.pronunciation_guide || "",
            available: true
          }
        );
      }

      // Invalidate menu queries to refresh the UI
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] });
      
      toast({
        title: "Menu Items Added",
        description: `Successfully added ${itemsToAdd.length} items to your menu.`
      });

      onConfirm();
    } catch (error) {
      console.error("Error adding menu items:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to add menu items. Please try again."
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Review & Edit Parsed Menu Items</DialogTitle>
        </DialogHeader>
        
        <div className="flex flex-col h-[80vh]">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mb-4">
            <Card>
              <CardContent className="pt-4">
                <div className="text-2xl font-bold text-green-600">{newItemCount}</div>
                <p className="text-xs text-muted-foreground">New Items</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-2xl font-bold text-orange-600">{duplicateCount}</div>
                <p className="text-xs text-muted-foreground">Duplicates</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <div className="text-2xl font-bold text-blue-600">{editedItems.length}</div>
                <p className="text-xs text-muted-foreground">Total Parsed</p>
              </CardContent>
            </Card>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-auto space-y-3">
            {editedItems.map((item, index) => (
              <Card key={index} className={`${item.isDuplicate ? 'border-orange-200 bg-orange-50' : ''}`}>
                <CardContent className="p-4">
                  <div className="grid grid-cols-12 gap-3 items-start">
                    {/* Item Image */}
                    <div className="col-span-1">
                      <label className="text-xs font-medium text-gray-500 block mb-1">Image</label>
                      <div className="flex flex-col items-center gap-2">
                        {item.image ? (
                          <div className="relative">
                            <img 
                              src={item.image} 
                              alt={item.name}
                              className="w-12 h-12 object-cover rounded-lg"
                            />
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => updateItem(index, 'image', undefined)}
                              className="absolute -top-1 -right-1 h-4 w-4 p-0 bg-red-500 text-white hover:bg-red-600 rounded-full"
                            >
                              <X className="h-2 w-2" />
                            </Button>
                          </div>
                        ) : (
                          <ObjectUploader
                            onGetUploadParameters={async () => {
                              const response = await fetch("/api/objects/upload", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" }
                              });
                              const data = await response.json();
                              return { method: "PUT" as const, url: data.uploadURL };
                            }}
                            onComplete={(result) => handleImageUpload(index, result)}
                            maxNumberOfFiles={1}
                            maxFileSize={5242880}
                            buttonClassName="h-12 w-12 p-0 bg-gray-100 hover:bg-gray-200 border-2 border-dashed border-gray-300"
                          >
                            <Camera className="h-4 w-4 text-gray-400" />
                          </ObjectUploader>
                        )}
                      </div>
                    </div>

                    {/* Name */}
                    <div className="col-span-3">
                      <label className="text-xs font-medium text-gray-500 block mb-1">Name</label>
                      {editingIndex === index ? (
                        <Input
                          value={item.name}
                          onChange={(e) => updateItem(index, 'name', e.target.value)}
                          className="text-sm"
                        />
                      ) : (
                        <div 
                          className="p-2 hover:bg-gray-50 rounded cursor-pointer group flex items-center gap-2"
                          onClick={() => setEditingIndex(index)}
                        >
                          <span className="font-medium">{item.name}</span>
                          <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-50" />
                        </div>
                      )}
                    </div>

                    {/* Price */}
                    <div className="col-span-2">
                      <label className="text-xs font-medium text-gray-500 block mb-1">Price</label>
                      {editingIndex === index ? (
                        <div className="flex items-center gap-1">
                          <DollarSign className="h-4 w-4 text-gray-400" />
                          <Input
                            type="number"
                            step="0.01"
                            value={item.price || ''}
                            onChange={(e) => updateItem(index, 'price', parseFloat(e.target.value) || null)}
                            className="text-sm"
                          />
                        </div>
                      ) : (
                        <div 
                          className="p-2 hover:bg-gray-50 rounded cursor-pointer group flex items-center gap-2"
                          onClick={() => setEditingIndex(index)}
                        >
                          <span className="text-green-600 font-medium">
                            ${item.price?.toFixed(2) || 'N/A'}
                          </span>
                          <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-50" />
                        </div>
                      )}
                    </div>

                    {/* Category */}
                    <div className="col-span-2">
                      <label className="text-xs font-medium text-gray-500 block mb-1">Category</label>
                      {editingIndex === index ? (
                        <Input
                          value={item.category || ''}
                          onChange={(e) => updateItem(index, 'category', e.target.value)}
                          className="text-sm"
                        />
                      ) : (
                        <div 
                          className="p-2 hover:bg-gray-50 rounded cursor-pointer group flex items-center gap-2"
                          onClick={() => setEditingIndex(index)}
                        >
                          <Badge variant="outline">{item.category || 'Uncategorized'}</Badge>
                          <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-50" />
                        </div>
                      )}
                    </div>

                    {/* Description */}
                    <div className="col-span-3">
                      <label className="text-xs font-medium text-gray-500 block mb-1">Description</label>
                      {editingIndex === index ? (
                        <Textarea
                          value={item.description || ''}
                          onChange={(e) => updateItem(index, 'description', e.target.value)}
                          className="text-sm min-h-[60px]"
                        />
                      ) : (
                        <div 
                          className="p-2 hover:bg-gray-50 rounded cursor-pointer group min-h-[60px] flex items-start gap-2"
                          onClick={() => setEditingIndex(index)}
                        >
                          <span className="text-sm text-gray-600 flex-1">{item.description || 'No description'}</span>
                          <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-50 mt-1" />
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="col-span-1 flex items-center justify-end gap-1">
                      {editingIndex === index ? (
                        <Button
                          size="sm"
                          onClick={() => setEditingIndex(null)}
                          className="h-8 w-8 p-0"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => removeItem(index)}
                          className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Dietary Tags & Allergens */}
                  <div className="mt-3 space-y-3">
                    {item.isDuplicate && (
                      <Badge variant="destructive" className="text-xs">
                        {item.conflictType === 'exact' ? 'Exact Duplicate' : 
                         item.conflictType === 'similar' ? 'Similar Item' : 'Price Conflict'}
                      </Badge>
                    )}
                    
                    {/* Dietary Info Tags */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-gray-500">Dietary:</span>
                      {item.dietary_info?.map(info => (
                        <Badge key={info} variant="outline" className="text-xs bg-green-50 pr-1">
                          {info}
                          <button
                            onClick={() => removeTag(index, 'dietary_info', info)}
                            className="ml-1 hover:bg-red-100 rounded-full p-0.5"
                          >
                            <X className="h-2 w-2" />
                          </button>
                        </Badge>
                      ))}
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" size="sm" className="h-6 w-6 p-0 rounded-full">
                            <Plus className="h-3 w-3" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-48 p-2">
                          <div className="grid grid-cols-1 gap-1">
                            {COMMON_DIETARY_TAGS.map(tag => (
                              <Button
                                key={tag}
                                variant="ghost"
                                size="sm"
                                className="justify-start text-xs h-7"
                                onClick={() => addTag(index, 'dietary_info', tag)}
                              >
                                {tag}
                              </Button>
                            ))}
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Allergen Tags */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-gray-500">Allergens:</span>
                      {item.allergens?.map(allergen => (
                        <Badge key={allergen} variant="outline" className="text-xs bg-red-50 pr-1">
                          {allergen}
                          <button
                            onClick={() => removeTag(index, 'allergens', allergen)}
                            className="ml-1 hover:bg-red-100 rounded-full p-0.5"
                          >
                            <X className="h-2 w-2" />
                          </button>
                        </Badge>
                      ))}
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" size="sm" className="h-6 w-6 p-0 rounded-full">
                            <Plus className="h-3 w-3" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-48 p-2">
                          <div className="grid grid-cols-1 gap-1">
                            {COMMON_ALLERGENS.map(allergen => (
                              <Button
                                key={allergen}
                                variant="ghost"
                                size="sm"
                                className="justify-start text-xs h-7"
                                onClick={() => addTag(index, 'allergens', allergen)}
                              >
                                {allergen}
                              </Button>
                            ))}
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>

                    {/* Pronunciation Guide */}
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-gray-500">Pronunciation:</span>
                      {item.pronunciation || item.pronunciation_guide ? (
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs bg-blue-50">
                            {item.pronunciation || item.pronunciation_guide}
                          </Badge>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              updateItem(index, 'pronunciation_guide', '');
                              updateItem(index, 'pronunciation', '');
                            }}
                            className="h-5 w-5 p-0 text-gray-400 hover:text-red-500"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => generatePronunciation(index, item.name)}
                          disabled={generatingPronunciation === index}
                          className="h-6 text-xs flex items-center gap-1"
                        >
                          {generatingPronunciation === index ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Volume2 className="h-3 w-3" />
                          )}
                          {generatingPronunciation === index ? 'Generating...' : 'Generate'}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleConfirm}
              disabled={isProcessing || newItemCount === 0}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {isProcessing ? "Adding Items..." : `Add ${newItemCount} Items to Menu`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}