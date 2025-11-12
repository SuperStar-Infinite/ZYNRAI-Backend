import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X, Check, Edit2, Upload, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ObjectUploader } from "./ObjectUploader";

interface MenuItem {
  name: string;
  category: string;
  description: string;
  price: number | null;
  available: boolean;
  allergens: string[];
  dietary_info: string[];
  isDuplicate?: boolean;
  conflictType?: 'exact' | 'similar' | 'name_price';
}

interface InlineEditableMenuReviewProps {
  items: MenuItem[];
  onItemsChange: (items: MenuItem[]) => void;
  onConfirm: () => void;
  onCancel: () => void;
  duplicateCount: number;
  totalParsed: number;
  onAddItem?: (newItem: MenuItem) => void;
}

const categories = [
  "Appetizers", "Salads", "Soups", "Entrees", "Pasta", "Seafood", 
  "Steaks", "Desserts", "Beverages", "Specials", "Sides"
];

export function InlineEditableMenuReview({
  items,
  onItemsChange,
  onConfirm,
  onCancel,
  duplicateCount,
  totalParsed,
  onAddItem
}: InlineEditableMenuReviewProps) {
  const [editingItem, setEditingItem] = useState<number | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);

  const updateItem = (index: number, updates: Partial<MenuItem>) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], ...updates };
    onItemsChange(newItems);
  };

  const removeItem = (index: number) => {
    const newItems = items.filter((_, i) => i !== index);
    onItemsChange(newItems);
  };

  const EditableField = ({ 
    value, 
    onSave, 
    type = "text", 
    placeholder,
    multiline = false 
  }: {
    value: string | number | null;
    onSave: (value: string) => void;
    type?: "text" | "number";
    placeholder?: string;
    multiline?: boolean;
  }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editValue, setEditValue] = useState(String(value || ""));

    const handleSave = () => {
      onSave(editValue);
      setIsEditing(false);
    };

    const handleCancel = () => {
      setEditValue(String(value || ""));
      setIsEditing(false);
    };

    if (isEditing) {
      return (
        <div className="flex items-center gap-2">
          {multiline ? (
            <Textarea
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              placeholder={placeholder}
              className="min-h-[60px]"
              autoFocus
            />
          ) : (
            <Input
              type={type}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              placeholder={placeholder}
              className="flex-1"
              autoFocus
            />
          )}
          <Button size="sm" onClick={handleSave} className="h-8 w-8 p-0">
            <Check className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="outline" onClick={handleCancel} className="h-8 w-8 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>
      );
    }

    return (
      <div 
        className="group cursor-pointer hover:bg-gray-50 p-1 rounded transition-colors flex items-center gap-2"
        onClick={() => setIsEditing(true)}
      >
        <span className="flex-1">{value || placeholder}</span>
        <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-50 transition-opacity" />
      </div>
    );
  };

  const EditableSelect = ({ 
    value, 
    onSave, 
    options 
  }: {
    value: string;
    onSave: (value: string) => void;
    options: string[];
  }) => {
    const [isEditing, setIsEditing] = useState(false);

    if (isEditing) {
      return (
        <Select value={value} onValueChange={(newValue) => {
          onSave(newValue);
          setIsEditing(false);
        }}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map(option => (
              <SelectItem key={option} value={option}>{option}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    }

    return (
      <div 
        className="group cursor-pointer hover:bg-gray-50 p-1 rounded transition-colors flex items-center gap-2"
        onClick={() => setIsEditing(true)}
      >
        <Badge variant="outline">{value}</Badge>
        <Edit2 className="h-3 w-3 opacity-0 group-hover:opacity-50 transition-opacity" />
      </div>
    );
  };

  const handleAddItem = async (result: any) => {
    if (!result?.successful?.length) return;
    
    // Parse single uploaded file
    const fileUrl = result.successful[0].uploadURL;
    
    try {
      const response = await fetch("/api/menu/parse-single", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
        },
        body: JSON.stringify({ fileUrl })
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.items?.length > 0) {
          onAddItem?.(data.items[0]);
          setShowAddDialog(false);
        }
      }
    } catch (error) {
      console.error("Error parsing single item:", error);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-green-600">{items.filter(item => !item.isDuplicate).length}</div>
            <p className="text-xs text-muted-foreground">New Items</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-orange-600">{duplicateCount}</div>
            <p className="text-xs text-muted-foreground">Potential Duplicates</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-blue-600">{totalParsed}</div>
            <p className="text-xs text-muted-foreground">Total Parsed</p>
          </CardContent>
        </Card>
      </div>

      {/* Add Item Button */}
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Review Parsed Items</h3>
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Item
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Menu Item</DialogTitle>
            </DialogHeader>
            <div className="p-4">
              <ObjectUploader 
                onGetUploadParameters={async () => ({
                  method: "PUT" as const,
                  url: "/api/objects/upload"
                })}
                onComplete={handleAddItem}
                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-gray-400 transition-colors"
              >
                <Upload className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                <p className="text-sm font-medium">Upload Menu Item Image</p>
                <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
              </ObjectUploader>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Menu Items */}
      <div className="space-y-3">
        {items.map((item, index) => (
          <Card key={index} className={`transition-all ${item.isDuplicate ? 'border-orange-200 bg-orange-50' : ''}`}>
            <CardContent className="p-4">
              <div className="grid grid-cols-12 gap-4 items-start">
                {/* Name */}
                <div className="col-span-3">
                  <label className="text-xs font-medium text-gray-500 block mb-1">Name</label>
                  <EditableField
                    value={item.name}
                    onSave={(value) => updateItem(index, { name: value })}
                    placeholder="Item name"
                  />
                </div>

                {/* Category */}
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-500 block mb-1">Category</label>
                  <EditableSelect
                    value={item.category}
                    onSave={(value) => updateItem(index, { category: value })}
                    options={categories}
                  />
                </div>

                {/* Price */}
                <div className="col-span-2">
                  <label className="text-xs font-medium text-gray-500 block mb-1">Price</label>
                  <EditableField
                    value={item.price}
                    onSave={(value) => updateItem(index, { price: parseFloat(value) || null })}
                    type="number"
                    placeholder="0.00"
                  />
                </div>

                {/* Description */}
                <div className="col-span-4">
                  <label className="text-xs font-medium text-gray-500 block mb-1">Description</label>
                  <EditableField
                    value={item.description}
                    onSave={(value) => updateItem(index, { description: value })}
                    placeholder="Item description"
                    multiline
                  />
                </div>

                {/* Actions */}
                <div className="col-span-1 flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeItem(index)}
                    className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Tags */}
              <div className="mt-3 flex flex-wrap gap-2">
                {item.isDuplicate && (
                  <Badge variant="destructive" className="text-xs">
                    {item.conflictType === 'exact' ? 'Exact Duplicate' : 
                     item.conflictType === 'similar' ? 'Similar Item' : 'Price Conflict'}
                  </Badge>
                )}
                {item.allergens?.map(allergen => (
                  <Badge key={allergen} variant="outline" className="text-xs bg-red-50">
                    {allergen}
                  </Badge>
                ))}
                {item.dietary_info?.map(info => (
                  <Badge key={info} variant="outline" className="text-xs bg-green-50">
                    {info}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onConfirm} className="bg-blue-600 hover:bg-blue-700">
          Add {items.filter(item => !item.isDuplicate).length} Items to Menu
        </Button>
      </div>
    </div>
  );
}