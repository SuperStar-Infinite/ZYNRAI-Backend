import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Edit, Trash2, Save, X, Upload, Image, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useRestaurant } from "@/hooks/use-restaurant";
import { getAuthHeadersOnly } from "@/lib/apiConfig";
import { ObjectUploader } from "./ObjectUploader";
import { CategoryInput } from "./CategoryInput";
import type { UploadResult } from "@uppy/core";

// Use the same simplified dietary tags as the AddMenuItemDialog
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

interface MenuItemEditorProps {
  item: {
    id: number;
    name: string;
    description: string;
    price: string;
    category: string;
    available: boolean;
    image_url?: string;
    dietary_tags?: string[];
    food_type?: string[];
  };
}

export function MenuItemEditor({ item }: MenuItemEditorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: item.name,
    description: item.description || '',
    price: String(item.price),
    category: item.category,
    available: item.available,
    dietary_tags: item.dietary_tags || [],
    food_type: (item as any).food_type || [],
    image_url: item.image_url || '',
    pronunciation: (item as any).pronunciation || ''
  });
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>(item.image_url || "");
  const [isGeneratingPronunciation, setIsGeneratingPronunciation] = useState(false);
  const [isGeneratingFoodTypes, setIsGeneratingFoodTypes] = useState(false);

  const { toast } = useToast();
  const { currentRestaurant } = useRestaurant();

  const toggleDietaryTag = (tag: string, checked: boolean) => {
    setFormData(prev => {
      const currentTags = prev.dietary_tags || [];
      if (checked) {
        return { ...prev, dietary_tags: [...currentTags, tag] };
      } else {
        return { ...prev, dietary_tags: currentTags.filter(t => t !== tag) };
      }
    });
  };

  const toggleFoodType = (type: string, checked: boolean) => {
    setFormData(prev => {
      const currentTypes = prev.food_type || [];
      if (checked) {
        return { ...prev, food_type: [...currentTypes, type] };
      } else {
        return { ...prev, food_type: currentTypes.filter((t: string) => t !== type) };
      }
    });
  };

  const generateFoodTypes = async () => {
    if (!formData.name.trim()) return;
    
    setIsGeneratingFoodTypes(true);
    try {
      const response = await fetch('/api/openai/food-types', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeadersOnly()
        },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description || ''
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.food_type && Array.isArray(data.food_type)) {
        setFormData(prev => ({ ...prev, food_type: data.food_type }));
        toast({
          title: "Food Types Generated",
          description: `Generated ${data.food_type.length} food type(s) for ${formData.name}`,
        });
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error('Error generating food types:', error);
      toast({
        title: "Error",
        description: "Failed to generate food types. Please try again or select manually.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingFoodTypes(false);
    }
  };

  const generatePronunciation = async () => {
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Please enter a menu item name first.",
        variant: "destructive",
      });
      return;
    }

    setIsGeneratingPronunciation(true);
    try {
      const response = await fetch("/api/openai/pronunciation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ itemName: formData.name }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate pronunciation");
      }

      const data = await response.json();
      setFormData(prev => ({ ...prev, pronunciation: data.pronunciation }));
      
      toast({
        title: "Success",
        description: "Pronunciation generated successfully!",
      });
    } catch (error) {
      console.error("Error generating pronunciation:", error);
      toast({
        title: "Error",
        description: "Failed to generate pronunciation. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGeneratingPronunciation(false);
    }
  };

  // Function to get upload parameters
  const handleGetUploadParameters = async () => {
    try {
      const response = await fetch("/api/objects/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
        },
        body: JSON.stringify({}),
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return {
        method: "PUT" as const,
        url: data.uploadURL,
      };
    } catch (error) {
      console.error("Error getting upload URL:", error);
      toast({
        title: "Upload Error",
        description: "Failed to get upload URL. Please try again.",
        variant: "destructive",
      });
      throw error;
    }
  };

  // Function to handle upload completion
  const handleUploadComplete = (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
    if (result.successful && result.successful.length > 0) {
      const uploadedFile = result.successful[0];
      const imageUrl = uploadedFile.uploadURL;
      setUploadedImageUrl(imageUrl || "");
      setFormData(prev => ({ ...prev, image_url: imageUrl || "" }));
      toast({
        title: "Upload Complete",
        description: "Image uploaded successfully!",
      });
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast({
        title: "Validation Error",
        description: "Item name is required.",
        variant: "destructive",
      });
      return;
    }

    const price = parseFloat(formData.price);
    if (isNaN(price) || price < 0) {
      toast({
        title: "Validation Error",
        description: "Please enter a valid price.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/menu/items/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeadersOnly()
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          description: formData.description.trim(),
          price: price.toString(),
          category: formData.category,
          available: formData.available,
          dietary_tags: formData.dietary_tags,
          food_type: formData.food_type,
          image_url: formData.image_url,
          pronunciation: formData.pronunciation.trim()
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to update item: ${response.status}`);
      }

      // Refresh the menu
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] });
      
      toast({
        title: "Item Updated",
        description: `${formData.name} has been updated successfully.`,
      });
      
      setIsOpen(false);
    } catch (error) {
      console.error("Error updating menu item:", error);
      toast({
        title: "Error",
        description: "Failed to update menu item. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete "${item.name}"? This action cannot be undone.`)) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/menu/items/${item.id}`, {
        method: "DELETE",
        headers: {
          ...getAuthHeadersOnly()
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to delete item: ${response.status}`);
      }

      // Refresh the menu
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] });
      
      toast({
        title: "Item Deleted",
        description: `${item.name} has been deleted successfully.`,
      });
      
      setIsOpen(false);
    } catch (error) {
      console.error("Error deleting menu item:", error);
      toast({
        title: "Error",
        description: "Failed to delete menu item. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleAvailabilityToggle = async () => {
    try {
      const newAvailability = !formData.available;
      
      const response = await fetch(`/api/menu/items/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeadersOnly()
        },
        body: JSON.stringify({
          available: newAvailability
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to update availability: ${response.status}`);
      }

      setFormData(prev => ({ ...prev, available: newAvailability }));
      
      // Refresh the menu
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] });
      
      toast({
        title: "Availability Updated",
        description: `${item.name} is now ${newAvailability ? 'available' : 'unavailable'}.`,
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

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Edit className="w-3 h-3 mr-1" />
          Edit
        </Button>
      </DialogTrigger>
      
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Menu Item</DialogTitle>
          <DialogDescription>
            Update the details of this menu item. Changes will be saved when you click Save.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-6">
          {/* Current Item Preview */}
          <Card>
            <CardContent className="p-4">
              <div className="flex gap-4">
                {item.image_url && (
                  <div className="flex-shrink-0">
                    <img 
                      src={item.image_url} 
                      alt={item.name}
                      className="w-20 h-20 object-cover rounded-lg border"
                    />
                  </div>
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-semibold">{item.name}</h3>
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
                  <p className="text-sm text-gray-600 mb-1">{item.description}</p>
                  <p className="font-bold">${parseFloat(item.price || '0').toFixed(2)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Edit Form */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="name">Item Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Enter item name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="price">Price *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                placeholder="0.00"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <CategoryInput
                value={formData.category}
                onChange={(value) => setFormData(prev => ({ ...prev, category: value }))}
                placeholder="Enter or select category"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="availability" className="flex items-center space-x-2">
                <span>Available for Order</span>
              </Label>
              <div className="flex items-center space-x-2">
                <Switch
                  id="availability"
                  checked={formData.available}
                  onCheckedChange={handleAvailabilityToggle}
                />
                <span className="text-sm text-gray-600">
                  {formData.available ? "Currently available" : "Currently unavailable"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Enter item description"
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pronunciation">Pronunciation Guide (Optional)</Label>
            <div className="flex gap-2">
              <Input
                id="pronunciation"
                value={formData.pronunciation}
                onChange={(e) => setFormData(prev => ({ ...prev, pronunciation: e.target.value }))}
                placeholder="e.g., bruschetta = broo-SKET-tah"
                className="flex-1"
              />
              <Button
                type="button"
                variant="outline"
                onClick={generatePronunciation}
                disabled={isGeneratingPronunciation || !formData.name.trim()}
                size="sm"
              >
                {isGeneratingPronunciation ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Generate"
                )}
              </Button>
            </div>
            <p className="text-xs text-gray-500">
              Help the AI pronounce this item correctly during phone calls
            </p>
          </div>

          {/* Dietary Tags */}
          <div className="space-y-3">
            <Label>Dietary Tags</Label>
            <div className="grid grid-cols-2 gap-3">
              {COMMON_DIETARY_TAGS.map((tag) => (
                <div key={tag} className="flex items-center space-x-2">
                  <Checkbox
                    id={`dietary-${tag}`}
                    checked={formData.dietary_tags?.includes(tag) || false}
                    onCheckedChange={(checked) => toggleDietaryTag(tag, checked as boolean)}
                  />
                  <label
                    htmlFor={`dietary-${tag}`}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    {tag}
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Food Types */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Food Types</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={generateFoodTypes}
                disabled={isGeneratingFoodTypes || !formData.name.trim()}
              >
                {isGeneratingFoodTypes ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Auto-Generate"
                )}
              </Button>
            </div>
            <p className="text-xs text-gray-500">
              Help voice AI understand what type of food this is (e.g., "steak", "seafood", "pasta")
            </p>
            <div className="grid grid-cols-3 gap-2">
              {COMMON_FOOD_TYPES.map((type) => (
                <div key={type} className="flex items-center space-x-2">
                  <Checkbox
                    id={`food-type-${type}`}
                    checked={formData.food_type?.includes(type) || false}
                    onCheckedChange={(checked) => toggleFoodType(type, checked as boolean)}
                  />
                  <label
                    htmlFor={`food-type-${type}`}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    {type}
                  </label>
                </div>
              ))}
            </div>
            {formData.food_type && formData.food_type.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {formData.food_type.map((type) => (
                  <Badge key={type} variant="secondary" className="text-xs">
                    {type}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Image Upload */}
          <div className="space-y-2">
            <Label>Menu Item Image</Label>
            <ObjectUploader
              maxNumberOfFiles={1}
              maxFileSize={5 * 1024 * 1024} // 5MB limit
              onGetUploadParameters={handleGetUploadParameters}
              onComplete={handleUploadComplete}
              buttonClassName="w-full"
            >
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                <span>{uploadedImageUrl || formData.image_url ? "Change Image" : "Upload Image"}</span>
              </div>
            </ObjectUploader>
            {(uploadedImageUrl || formData.image_url) && (
              <div className="flex items-center gap-2 text-sm text-green-600">
                <Image className="h-4 w-4" />
                <span>Image {uploadedImageUrl ? "uploaded" : "available"}</span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex justify-between pt-4 border-t">
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting || isSaving}
            >
              {isDeleting ? (
                <>
                  <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Item
                </>
              )}
            </Button>

            <div className="flex space-x-2">
              <Button
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isDeleting || isSaving}
              >
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={isDeleting || isSaving}
              >
                {isSaving ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}