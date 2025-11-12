import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";
import { Plus, Loader2, Upload, Image } from "lucide-react";
import { insertMenuItemSchema } from "@shared/schema";
import { ObjectUploader } from "./ObjectUploader";
import { CategoryInput } from "./CategoryInput";
import { CategoryRecommendation } from "./CategoryRecommendation";
import type { UploadResult } from "@uppy/core";

// Simplified dietary tags for easy selection
const COMMON_DIETARY_TAGS = [
  "Vegetarian",
  "Vegan", 
  "Gluten-Free",
  "Dairy-Free",
  "Spicy",
  "Contains Nuts"
];

// Common food types for voice AI classification
const COMMON_FOOD_TYPES = [
  "beef", "chicken", "pork", "lamb", "duck", "turkey",
  "fish", "salmon", "tuna", "shrimp", "crab", "lobster", "seafood",
  "pasta", "pizza", "soup", "salad", "sandwich", "burger", "steak", "ribs",
  "grilled", "fried", "roasted", "baked", "steamed",
  "italian", "asian", "mexican", "american", "mediterranean"
];

// Create a form schema with all the fields we want to collect
const formSchema = insertMenuItemSchema.extend({
  price: z.string().min(1, "Price is required").refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0;
  }, "Price must be a valid positive number"),
  dietary_tags: z.array(z.string()).default([]),
  food_type: z.array(z.string()).default([]),
  description: z.string().optional().default(""),
  image_url: z.string().optional().default(""),
  pronunciation_guide: z.string().optional().default(""),
  display_order: z.number().default(0),
  available: z.boolean().default(true),
});

type FormData = z.infer<typeof formSchema>;

interface AddMenuItemDialogProps {
  category?: string;
  children: React.ReactNode;
}

export function AddMenuItemDialog({ category, children }: AddMenuItemDialogProps) {
  const [open, setOpen] = useState(false);
  const [isGeneratingPronunciation, setIsGeneratingPronunciation] = useState(false);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string>("");
  const { toast } = useToast();
  const { currentRestaurant } = useRestaurant();
  const queryClient = useQueryClient();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      restaurant_id: currentRestaurant?.id || "",
      category: category || "",
      name: "",
      description: "",
      price: "",
      dietary_tags: [],
      food_type: [],
      available: true,
      image_url: "",
      pronunciation_guide: "",
      display_order: 0,
    },
  });

  // Function to generate pronunciation guide using OpenAI
  const generatePronunciation = async (itemName: string) => {
    if (!itemName.trim()) return;
    
    setIsGeneratingPronunciation(true);
    try {
      const response = await apiRequest("POST", "/api/openai/pronunciation", {
        itemName: itemName.trim()
      });
      const data = await response.json();
      
      if (data.pronunciation) {
        form.setValue("pronunciation_guide", data.pronunciation);
      }
    } catch (error) {
      console.error("Error generating pronunciation:", error);
      // Silently fail - pronunciation is optional
    } finally {
      setIsGeneratingPronunciation(false);
    }
  };

  // Watch for changes in item name to auto-generate pronunciation
  const itemName = form.watch("name");
  useEffect(() => {
    if (itemName && itemName.length > 2) {
      const timer = setTimeout(() => {
        generatePronunciation(itemName);
      }, 1000); // Debounce for 1 second
      
      return () => clearTimeout(timer);
    }
  }, [itemName]);

  const addItemMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/menu/items", {
        ...data,
        price: parseFloat(data.price).toString(),
      });
      return response.json();
    },
    onSuccess: (newItem) => {
      toast({
        title: "Item Added",
        description: `${newItem.name} has been added to ${newItem.category}.`,
      });
      queryClient.invalidateQueries({ 
        queryKey: ["/api/restaurants", currentRestaurant?.id, "menu"] 
      });
      setOpen(false);
      setUploadedImageUrl(""); // Clear uploaded image URL
      form.reset();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add menu item. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    if (!currentRestaurant?.id) {
      toast({
        title: "Error",
        description: "No restaurant selected.",
        variant: "destructive",
      });
      return;
    }

    addItemMutation.mutate({
      ...data,
      restaurant_id: currentRestaurant.id,
    });
  };

  const toggleDietaryTag = (tag: string, checked: boolean) => {
    const currentTags = form.getValues("dietary_tags") || [];
    if (checked) {
      form.setValue("dietary_tags", [...currentTags, tag]);
    } else {
      form.setValue("dietary_tags", currentTags.filter(t => t !== tag));
    }
  };

  const toggleFoodType = (type: string, checked: boolean) => {
    const currentTypes = form.getValues("food_type") || [];
    if (checked) {
      form.setValue("food_type", [...currentTypes, type]);
    } else {
      form.setValue("food_type", currentTypes.filter(t => t !== type));
    }
  };

  // Function to auto-generate food types using AI
  const generateFoodTypes = async () => {
    const itemName = form.getValues("name");
    const description = form.getValues("description");
    const category = form.getValues("category");
    
    if (!itemName.trim()) return;
    
    try {
      const response = await apiRequest("POST", "/api/openai/food-types", {
        itemName: itemName.trim(),
        description: description || "",
        category: category || ""
      });
      const data = await response.json();
      
      if (data.food_types && Array.isArray(data.food_types)) {
        form.setValue("food_type", data.food_types);
      }
    } catch (error) {
      console.error("Error generating food types:", error);
    }
  };

  // Function to get upload parameters
  const handleGetUploadParameters = async () => {
    try {
      const response = await fetch("/api/objects/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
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
      form.setValue("image_url", imageUrl || "");
      toast({
        title: "Upload Complete",
        description: "Image uploaded successfully!",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Add New Menu Item {category && `to ${category}`}
          </DialogTitle>
          <DialogDescription>
            Create a new menu item for your restaurant. Fill in the details below.
          </DialogDescription>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Item Name */}
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Item Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Grilled Salmon" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Price */}
              <FormField
                control={form.control}
                name="price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Price *</FormLabel>
                    <FormControl>
                      <Input 
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Category with AI Recommendation */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category *</FormLabel>
                    <FormControl>
                      <CategoryInput
                        value={field.value || ""}
                        onChange={field.onChange}
                        placeholder="e.g., Main Courses, Appetizers"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* AI Category Recommendation */}
              <CategoryRecommendation
                itemName={form.watch("name") || ""}
                itemDescription={form.watch("description") || ""}
                itemPrice={parseFloat(form.watch("price")) || 0}
                onRecommendation={(category) => form.setValue("category", category)}
                className="h-fit"
              />
            </div>

            {/* Description */}
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Describe the dish, ingredients, preparation method..."
                      className="min-h-[100px]"
                      value={field.value || ""}
                      onChange={field.onChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Image Upload */}
              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  Menu Item Image
                </label>
                <ObjectUploader
                  maxNumberOfFiles={1}
                  maxFileSize={5 * 1024 * 1024} // 5MB limit
                  onGetUploadParameters={handleGetUploadParameters}
                  onComplete={handleUploadComplete}
                  buttonClassName="w-full"
                >
                  <div className="flex items-center gap-2">
                    <Upload className="h-4 w-4" />
                    <span>{uploadedImageUrl ? "Change Image" : "Upload Image"}</span>
                  </div>
                </ObjectUploader>
                {uploadedImageUrl && (
                  <div className="flex items-center gap-2 text-sm text-green-600">
                    <Image className="h-4 w-4" />
                    <span>Image uploaded successfully</span>
                  </div>
                )}
              </div>

              {/* Pronunciation Guide */}
              <FormField
                control={form.control}
                name="pronunciation_guide"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-2">
                      <span>Pronunciation Guide</span>
                      {isGeneratingPronunciation && (
                        <div className="flex items-center space-x-1 text-xs text-gray-500">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>Generating...</span>
                        </div>
                      )}
                    </FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., bru-SHET-ta (auto-generated based on item name)" 
                        value={field.value || ""}
                        onChange={field.onChange}
                        disabled={isGeneratingPronunciation}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Dietary Tags */}
            <FormField
              control={form.control}
              name="dietary_tags"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dietary Tags</FormLabel>
                  <div className="grid grid-cols-2 gap-3 mt-2">
                    {COMMON_DIETARY_TAGS.map((tag) => (
                      <div key={tag} className="flex items-center space-x-2">
                        <Checkbox
                          id={`dietary-${tag}`}
                          checked={field.value?.includes(tag) || false}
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
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Food Types for Voice AI */}
            <FormField
              control={form.control}
              name="food_type"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center justify-between">
                    <FormLabel>Food Types (Voice AI Recognition)</FormLabel>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={generateFoodTypes}
                      className="text-xs"
                    >
                      Auto-Generate
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Help the AI voice assistant understand what customers are asking for
                  </p>
                  <div className="grid grid-cols-3 gap-2 mt-2 max-h-32 overflow-y-auto">
                    {COMMON_FOOD_TYPES.map((type) => (
                      <div key={type} className="flex items-center space-x-2">
                        <Checkbox
                          id={`food-type-${type}`}
                          checked={field.value?.includes(type) || false}
                          onCheckedChange={(checked) => toggleFoodType(type, checked as boolean)}
                        />
                        <label
                          htmlFor={`food-type-${type}`}
                          className="text-xs font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                        >
                          {type}
                        </label>
                      </div>
                    ))}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Display Order */}
              <FormField
                control={form.control}
                name="display_order"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Display Order</FormLabel>
                    <FormControl>
                      <Input 
                        type="number"
                        placeholder="0"
                        value={field.value || 0}
                        onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Available Switch */}
              <FormField
                control={form.control}
                name="available"
                render={({ field }) => (
                  <FormItem className="flex flex-col space-y-2">
                    <FormLabel>Availability</FormLabel>
                    <FormControl>
                      <div className="flex items-center space-x-2">
                        <Switch
                          checked={field.value || false}
                          onCheckedChange={field.onChange}
                        />
                        <span className="text-sm">
                          {field.value ? "Available" : "Unavailable"}
                        </span>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Submit Buttons */}
            <div className="flex justify-end space-x-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={addItemMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={addItemMutation.isPending}
              >
                {addItemMutation.isPending ? "Adding..." : "Add Item"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}