import { useState } from "react";
import { ObjectUploader } from "./ObjectUploader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Upload, Image, Camera, CheckCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiRequest } from "@/lib/queryClient";
import type { UploadResult } from "@uppy/core";

interface MenuItemUploaderProps {
  menuItemId: number;
  menuItemName: string;
  currentImageUrl?: string;
  onImageUpdate: (imageUrl: string) => void;
}

export function MenuItemUploader({ 
  menuItemId, 
  menuItemName, 
  currentImageUrl,
  onImageUpdate 
}: MenuItemUploaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [uploadStep, setUploadStep] = useState<'select' | 'uploading' | 'complete'>('select');
  const [newImageUrl, setNewImageUrl] = useState<string>('');

  const handleGetUploadParameters = async () => {
    const response = await fetch("/api/objects/upload", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
      },
      body: JSON.stringify({})
    });
    
    if (!response.ok) {
      throw new Error(`Failed to get upload URL: ${response.status}`);
    }
    
    const data = await response.json();
    return {
      method: "PUT" as const,
      url: data.uploadURL,
    };
  };

  const handleUploadComplete = async (result: UploadResult<Record<string, unknown>, Record<string, unknown>>) => {
    if (result.successful && result.successful.length > 0) {
      const uploadedFile = result.successful[0];
      const imageUrl = uploadedFile.uploadURL as string;
      
      setNewImageUrl(imageUrl);
      setUploadStep('complete');
      
      // Update the menu item with the new image URL
      try {
        const response = await apiRequest("PATCH", `/api/menu/items/${menuItemId}/image`, {
          image_url: imageUrl
        });
        
        if (response.ok) {
          onImageUpdate(imageUrl);
          setTimeout(() => {
            setIsOpen(false);
            setUploadStep('select');
            setNewImageUrl('');
          }, 1500);
        }
      } catch (error) {
        console.error("Failed to update menu item image:", error);
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="flex items-center gap-2">
          {currentImageUrl ? (
            <>
              <Image className="w-4 h-4" />
              Update Image
            </>
          ) : (
            <>
              <Camera className="w-4 h-4" />
              Add Image
            </>
          )}
        </Button>
      </DialogTrigger>
      
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {currentImageUrl ? 'Update' : 'Add'} Image for {menuItemName}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {/* Current Image Preview */}
          {currentImageUrl && (
            <Card>
              <CardContent className="p-4">
                <p className="text-sm font-medium mb-2">Current Image:</p>
                <img 
                  src={currentImageUrl} 
                  alt={menuItemName}
                  className="w-full h-32 object-cover rounded-lg border"
                />
              </CardContent>
            </Card>
          )}

          {/* Upload Step Indicator */}
          <div className="flex items-center gap-2 text-sm">
            <Badge variant={uploadStep === 'select' ? 'default' : 'secondary'}>
              1. Select Image
            </Badge>
            <div className="h-px bg-gray-300 flex-1" />
            <Badge variant={uploadStep === 'uploading' ? 'default' : 'secondary'}>
              2. Upload
            </Badge>
            <div className="h-px bg-gray-300 flex-1" />
            <Badge variant={uploadStep === 'complete' ? 'default' : 'secondary'}>
              3. Complete
            </Badge>
          </div>

          {/* Upload Status */}
          {uploadStep === 'complete' && (
            <Alert>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                Image uploaded successfully! The menu item will update shortly.
              </AlertDescription>
            </Alert>
          )}

          {/* Image Upload Component */}
          <Card className="border-2 border-dashed border-blue-200 bg-blue-50/50">
            <CardContent className="p-6 text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="p-3 bg-blue-100 rounded-full">
                  <Image className="w-8 h-8 text-blue-600" />
                </div>
                
                <div>
                  <h3 className="font-medium text-gray-900 mb-1">
                    Upload Menu Item Image
                  </h3>
                  <p className="text-sm text-gray-600">
                    Choose a high-quality image that shows your dish
                  </p>
                </div>

                <ObjectUploader
                  maxNumberOfFiles={1}
                  maxFileSize={5 * 1024 * 1024} // 5MB
                  onGetUploadParameters={handleGetUploadParameters}
                  onComplete={handleUploadComplete}
                  buttonClassName="w-full"
                >
                  <div className="flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    Choose Image File
                  </div>
                </ObjectUploader>

                <p className="text-xs text-gray-500">
                  Supports: JPG, PNG, WebP • Max size: 5MB
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}