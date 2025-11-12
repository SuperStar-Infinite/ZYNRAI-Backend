import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Upload, FileText, Camera, AlertCircle, CheckCircle, Loader2, Sparkles, FileUp, ArrowUpDown } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";
import { ObjectUploader } from "./ObjectUploader";
import { SimpleMenuReview } from "./SimpleMenuReview";
import { AIProcessingLoader } from "./AIProcessingLoader";

interface CompactMenuUploaderProps {
  onGetUploadParameters: () => Promise<{
    method: "PUT";
    url: string;
  }>;
  onComplete?: (result: any) => void;
  isProcessing?: boolean;
}

export function CompactMenuUploader({ 
  onGetUploadParameters, 
  onComplete, 
  isProcessing = false 
}: CompactMenuUploaderProps) {
  const [uploadStep, setUploadStep] = useState<'select' | 'uploading' | 'processing' | 'complete'>('select');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [showReviewDialog, setShowReviewDialog] = useState(false);
  const [parsedItems, setParsedItems] = useState<any[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);
  const [currentAiStage, setCurrentAiStage] = useState<string>('');
  const [itemCount, setItemCount] = useState(0);
  const { toast } = useToast();
  const { currentRestaurant } = useRestaurant();

  const handleUploadComplete = async (result: any) => {
    if (!result?.successful?.length) return;
    
    setUploadStep('processing');
    setUploadedFileName(`${result.successful.length} file(s)`);
    setAiProgress(0);
    setCurrentAiStage('extraction');
    
    // Show immediate notification about analysis starting
    toast({
      title: "Analyzing Menu",
      description: `Processing ${result.successful.length} image${result.successful.length > 1 ? 's' : ''} with AI...`,
    });

    // Enhanced progress simulation with stage transitions
    let progressUpdateCount = 0;
    let currentStageTime = 0;
    const progressInterval = setInterval(() => {
      progressUpdateCount++;
      currentStageTime++;
      
      setAiProgress(prev => {
        // Stage 1: Content Extraction (0-25%) - 10-15 seconds
        if (prev < 25) {
          setCurrentAiStage('extraction');
          return Math.min(25, prev + (currentStageTime < 12 ? 6 : 2));
        }
        // Stage 2: AI Parsing (25-60%) - 20-30 seconds
        else if (prev < 60) {
          if (currentStageTime === 12) setCurrentAiStage('parsing');
          return Math.min(60, prev + (currentStageTime < 30 ? 3 : 1));
        }
        // Stage 3: Quality Validation (60-85%) - 15-20 seconds
        else if (prev < 85) {
          if (currentStageTime === 30) setCurrentAiStage('validation');
          return Math.min(85, prev + (currentStageTime < 45 ? 2 : 1));
        }
        // Stage 4: Final Optimization (85-95%) - extends for longer processing
        else if (prev < 95) {
          if (currentStageTime === 45) setCurrentAiStage('optimization');
          return Math.min(95, prev + 0.5);
        }
        return prev;
      });
    }, 1000);
    
    try {
      // Parse multiple uploaded files
      const fileUrls = result.successful.map((file: any) => file.uploadURL);
      
      // Add timeout to prevent hanging
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout for complex processing
      
      const response = await fetch("/api/menu/parse-batch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a"
        },
        body: JSON.stringify({
          fileUrls: fileUrls,
          restaurantId: currentRestaurant?.id
        }),
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`Menu parsing failed: ${response.status}`);
      }
      
      const data = await response.json();
      
      clearInterval(progressInterval);
      
      if (data.items) {
        setAiProgress(100);
        setItemCount(data.items.length);
        setParsedItems(data.items);
        
        // Brief delay to show completion
        setTimeout(() => {
          setUploadStep('complete');
          setIsDialogOpen(false); // Close the upload dialog
          setShowReviewDialog(true); // Open review dialog
        }, 1000);
        
        toast({
          title: "Menu Analysis Complete",
          description: `Successfully extracted ${data.items.length} menu items from ${fileUrls.length} image${fileUrls.length > 1 ? 's' : ''}${data.duplicateCount > 0 ? ` (${data.duplicateCount} duplicates found)` : ''}.`,
        });
      }
    } catch (error) {
      clearInterval(progressInterval);
      console.error("Error parsing menu:", error);
      setAiProgress(0);
      
      let errorMessage = "Failed to analyze menu images. Please try again.";
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          errorMessage = "Menu processing timed out after 5 minutes. This usually means the files are very large or the AI is processing many items. Please try with smaller files or fewer images at once.";
        } else {
          errorMessage = error.message;
        }
      }
      
      toast({
        title: "Analysis Failed",
        description: errorMessage,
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
    onComplete?.(null);
  };

  const getStepIcon = () => {
    switch (uploadStep) {
      case 'uploading':
        return <Loader2 className="h-4 w-4 animate-spin" />;
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin" />;
      case 'complete':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      default:
        return <FileUp className="h-4 w-4" />;
    }
  };

  const getButtonText = () => {
    switch (uploadStep) {
      case 'uploading':
        return 'Uploading...';
      case 'processing':
        return 'Analyzing Menu...';
      case 'complete':
        return 'Analysis Complete';
      default:
        return 'Upload Menu Images';
    }
  };

  return (
    <>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          <Button 
            variant="outline" 
            disabled={isProcessing || uploadStep === 'processing'}
            className="flex items-center gap-2"
          >
            {getStepIcon()}
            {getButtonText()}
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-blue-600" />
              Upload Restaurant Menu
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-5">
            {/* Upload Area */}
            <div className="text-center">
              <ObjectUploader
                maxNumberOfFiles={5}
                maxFileSize={20971520} // 20MB
                onGetUploadParameters={onGetUploadParameters}
                onComplete={handleUploadComplete}
                buttonClassName="w-full h-36 border-2 border-dashed border-blue-300 hover:border-blue-500 bg-blue-50 hover:bg-blue-100 transition-colors rounded-lg"
              >
                <div className="flex flex-col items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Upload className="h-7 w-7 text-blue-600" />
                    <Sparkles className="h-6 w-6 text-blue-500" />
                  </div>
                  <div>
                    <div className="text-lg font-semibold text-blue-900">Upload Menu Images</div>
                    <div className="text-sm text-blue-700">Upload up to 5 images for complete menu processing</div>
                  </div>
                  <div className="text-xs text-blue-600">PNG, JPEG, GIF, WebP • Max 20MB each • Up to 5 files</div>
                </div>
              </ObjectUploader>
            </div>

            {/* Key Benefits */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-green-50 p-3 rounded-lg border border-green-100">
                <div className="flex items-center gap-2 text-green-700">
                  <FileText className="h-4 w-4" />
                  <span className="text-sm font-medium">PDF Ready</span>
                </div>
                <p className="text-xs text-green-600 mt-1">Perfect for restaurant menu PDFs</p>
              </div>
              <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                <div className="flex items-center gap-2 text-blue-700">
                  <Sparkles className="h-4 w-4" />
                  <span className="text-sm font-medium">Smart Parsing</span>
                </div>
                <p className="text-xs text-blue-600 mt-1">Extracts items, prices, descriptions</p>
              </div>
              <div className="bg-purple-50 p-3 rounded-lg border border-purple-100">
                <div className="flex items-center gap-2 text-purple-700">
                  <CheckCircle className="h-4 w-4" />
                  <span className="text-sm font-medium">Duplicate Detection</span>
                </div>
                <p className="text-xs text-purple-600 mt-1">Flags existing items automatically</p>
              </div>
              <div className="bg-orange-50 p-3 rounded-lg border border-orange-100">
                <div className="flex items-center gap-2 text-orange-700">
                  <ArrowUpDown className="h-4 w-4" />
                  <span className="text-sm font-medium">Auto Organization</span>
                </div>
                <p className="text-xs text-orange-600 mt-1">Categories suggested by AI</p>
              </div>
            </div>

            {/* Process Note */}
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-sm">
                <strong>Review Process:</strong> AI analyzes your upload and shows all parsed items for approval before they appear on your phone system.
              </AlertDescription>
            </Alert>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Processing Loader */}
      <AIProcessingLoader
        isProcessing={uploadStep === 'processing'}
        currentStage={currentAiStage}
        progress={aiProgress}
        itemCount={itemCount}
        onComplete={() => {}}
      />

      {/* Review Dialog */}
      <SimpleMenuReview
        open={showReviewDialog}
        onOpenChange={(open) => !open && handleReviewComplete()}
        parsedItems={parsedItems}
        onConfirm={handleReviewComplete}
      />
    </>
  );
}