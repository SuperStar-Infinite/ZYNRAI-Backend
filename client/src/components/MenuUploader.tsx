import { useState } from "react";
import { ObjectUploader } from "./ObjectUploader";
import { MenuReviewDialog } from "./MenuReviewDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Upload, FileText, Camera, AlertCircle, CheckCircle, Loader2, Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";

interface MenuUploaderProps {
  onGetUploadParameters: () => Promise<{
    method: "PUT";
    url: string;
  }>;
  onComplete?: (result: any) => void;
  isProcessing?: boolean;
}

export function MenuUploader({ 
  onGetUploadParameters, 
  onComplete, 
  isProcessing = false 
}: MenuUploaderProps) {
  const [uploadStep, setUploadStep] = useState<'select' | 'uploading' | 'processing' | 'complete'>('select');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [parsedItems, setParsedItems] = useState<any[]>([]);
  const { toast } = useToast();
  const { currentRestaurant } = useRestaurant();

  const handleUploadComplete = async (result: any) => {
    if (!result?.successful?.[0]) return;
    
    setUploadStep('processing');
    setUploadedFileName(result.successful[0].name);
    
    try {
      // Parse the uploaded file
      const response = await apiRequest("POST", "/api/menu/parse", {
        fileUrl: result.successful[0].uploadURL,
        restaurantId: currentRestaurant?.id
      });
      
      const data = await response.json();
      
      if (data.items) {
        setParsedItems(data.items);
        setUploadStep('complete');
        setShowReviewDialog(true);
        
        if (data.duplicateCount > 0) {
          toast({
            title: "Duplicates Found",
            description: `Found ${data.duplicateCount} potential duplicates out of ${data.items.length} items.`,
            variant: "default"
          });
        }
      }
    } catch (error) {
      console.error("Error parsing menu:", error);
      toast({
        title: "Upload Error",
        description: "Failed to parse menu. Please try again.",
        variant: "destructive"
      });
      setUploadStep('select');
    }
  };

  const handleReviewComplete = () => {
    setShowReviewDialog(false);
    setParsedItems([]);
    setUploadStep('select');
    setUploadedFileName('');
    onComplete?.({ success: true });
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">
          Upload Restaurant Menu
        </CardTitle>
        <p className="text-gray-600 mt-2">Let AI extract your menu items automatically</p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Main Upload Area */}
        <div className="relative p-8 rounded-xl border-2 border-dashed border-gray-200 hover:border-gray-300 transition-all bg-gray-50/50">
          {uploadStep === 'processing' || isProcessing ? (
            <div className="text-center space-y-4">
              <div className="p-4 bg-blue-100 rounded-full w-fit mx-auto">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
              </div>
              <div>
                <p className="font-medium text-gray-900">Processing Your Menu</p>
                <p className="text-sm text-gray-600">AI is analyzing and extracting menu items...</p>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-6">
              <div className="p-4 bg-blue-100 rounded-full w-fit mx-auto">
                <Upload className="h-8 w-8 text-blue-600" />
              </div>
              
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Upload Your Menu</h3>
                <p className="text-gray-600">Drag & drop your menu file or click to browse</p>
              </div>
              
              <ObjectUploader
                maxNumberOfFiles={1}
                maxFileSize={20971520} // 20MB for PDFs
                onGetUploadParameters={onGetUploadParameters}
                onComplete={handleUploadComplete}
                buttonClassName="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-lg font-medium text-base"
              >
                Choose File
              </ObjectUploader>
              
              <p className="text-sm text-gray-500">
                PDF, PNG, JPEG, GIF, WebP • Max 20MB
              </p>
            </div>
          )}
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-start gap-3 p-4 bg-green-50 rounded-lg border border-green-200">
            <Camera className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-green-800">Photos Work Best</p>
              <p className="text-sm text-green-700">Clear photos of menu pages give the most accurate results</p>
            </div>
          </div>
          
          <div className="flex items-start gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <Sparkles className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-blue-800">AI-Powered Parsing</p>
              <p className="text-sm text-blue-700">Automatically detects items, prices, and categories</p>
            </div>
          </div>
        </div>

        {/* What Happens Next */}
        <div className="bg-gray-50 rounded-lg p-4 space-y-3 border border-gray-200">
          <h4 className="font-medium text-gray-900 flex items-center gap-2">
            <CheckCircle className="h-4 w-4 text-green-500" />
            What happens after upload:
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <div className="flex items-center gap-2 text-gray-600">
              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0"></div>
              <span>AI extracts all menu items</span>
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0"></div>
              <span>Items grouped by category</span>
            </div>
            <div className="flex items-center gap-2 text-gray-600">
              <div className="w-1.5 h-1.5 bg-blue-500 rounded-full flex-shrink-0"></div>
              <span>Review before publishing</span>
            </div>
          </div>
        </div>

        {/* Important Notice */}
        <Alert className="border-amber-200 bg-amber-50">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-800">
            <strong>Important:</strong> Please review AI-parsed items for accuracy before they go live on your phone system.
          </AlertDescription>
        </Alert>
      </CardContent>
      
      {/* Review Dialog */}
      <MenuReviewDialog
        open={showReviewDialog}
        onOpenChange={setShowReviewDialog}
        parsedItems={parsedItems}
        onConfirm={handleReviewComplete}
      />
    </Card>
  );
}