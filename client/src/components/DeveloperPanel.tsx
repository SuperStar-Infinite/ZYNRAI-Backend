import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trash2, Database, AlertTriangle, Code, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getAuthHeadersOnly } from "@/lib/apiConfig";


interface DeveloperPanelProps {
  restaurantId: string;
}

export function DeveloperPanel({ restaurantId }: DeveloperPanelProps) {
  const [isClearing, setIsClearing] = useState(false);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [clearType, setClearType] = useState<'menu' | 'all' | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Only show in development mode
  if (import.meta.env.MODE !== 'development') {
    return null;
  }

  const handleClearData = async (type: 'menu' | 'all') => {
    setIsClearing(true);
    try {
      let endpoint = '';
      let description = '';
      
      if (type === 'menu') {
        endpoint = `/api/restaurants/${restaurantId}/menu/clear`;
        description = 'All menu items cleared';
      } else {
        endpoint = `/api/restaurants/${restaurantId}/clear-all`;
        description = 'All restaurant data cleared';
      }

      const response = await fetch(endpoint, {
        method: 'DELETE',
        headers: getAuthHeadersOnly()
      });

      if (!response.ok) {
        throw new Error(`Failed to clear data: ${response.status}`);
      }

      // Invalidate all relevant queries
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants"] });
      queryClient.invalidateQueries({ queryKey: ["/api/restaurants", restaurantId] });
      
      toast({
        title: "Data Cleared",
        description: description,
      });
      
    } catch (error) {
      console.error("Error clearing data:", error);
      toast({
        title: "Error",
        description: "Failed to clear data. Check console for details.",
        variant: "destructive",
      });
    } finally {
      setIsClearing(false);
      setConfirmDialogOpen(false);
      setClearType(null);
    }
  };

  const openConfirmDialog = (type: 'menu' | 'all') => {
    setClearType(type);
    setConfirmDialogOpen(true);
  };

  const refreshAnalysis = () => {
    // Force refresh analysis data
    queryClient.invalidateQueries({ queryKey: ["analysis"] });
    queryClient.invalidateQueries({ queryKey: ["category-recommendations"] });
    
    toast({
      title: "Analysis Refreshed",
      description: "Analysis data has been refreshed",
    });
  };

  return (
    <>
      <Card className="border-2 border-orange-200 bg-orange-50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Code className="h-5 w-5 text-orange-600" />
            <CardTitle className="text-orange-800">Developer Panel</CardTitle>
            <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-300">
              DEV ONLY
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2 text-sm text-orange-700 mb-4">
            <AlertTriangle className="h-4 w-4" />
            <span>This panel is only visible in development mode</span>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={() => openConfirmDialog('menu')}
              disabled={isClearing}
              className="flex items-center gap-2 text-red-600 border-red-300 hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" />
              Clear Menu Items
            </Button>

            <Button
              variant="outline"
              onClick={() => openConfirmDialog('all')}
              disabled={isClearing}
              className="flex items-center gap-2 text-red-600 border-red-300 hover:bg-red-50"
            >
              <Database className="h-4 w-4" />
              Clear All Data
            </Button>

            <Button
              variant="outline"
              onClick={refreshAnalysis}
              className="flex items-center gap-2 text-blue-600 border-blue-300 hover:bg-blue-50"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh Analysis
            </Button>
          </div>

          <div className="text-xs text-orange-600 mt-4">
            <p>• Clear Menu Items: Removes all menu items for testing</p>
            <p>• Clear All Data: Removes all restaurant data (use with caution)</p>
            <p>• Refresh Analysis: Clears analysis cache and re-runs calculations</p>
          </div>
        </CardContent>
      </Card>

      {confirmDialogOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <Card className="w-96 p-6">
            <CardHeader>
              <CardTitle className="text-red-600">
                {clearType === 'all' ? "Clear All Data?" : "Clear Menu Items?"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-gray-600">
                {clearType === 'all' 
                  ? "This will permanently delete ALL data for this restaurant. This action cannot be undone."
                  : "This will permanently delete all menu items for this restaurant. This action cannot be undone."
                }
              </p>
              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => setConfirmDialogOpen(false)}
                  disabled={isClearing}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => clearType && handleClearData(clearType)}
                  disabled={isClearing}
                >
                  {isClearing ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Clearing...
                    </>
                  ) : (
                    clearType === 'all' ? "Clear All Data" : "Clear Menu Items"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}