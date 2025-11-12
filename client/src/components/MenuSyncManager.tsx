import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { AlertTriangle, CheckCircle, Trash2, RefreshCw, Database } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { getAuthHeadersOnly } from '@/lib/apiConfig';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface MenuAnalysis {
  totalItems: number;
  testItems: number;
  validation: {
    totalItems: number;
    issues: Array<{
      id: number;
      name: string;
      issue: string;
      severity: 'low' | 'medium' | 'high';
    }>;
    healthScore: number;
  };
  testItemDetails: Array<{
    id: number;
    name: string;
    description: string;
    price: string;
  }>;
  summary: {
    needsCleanup: boolean;
    healthScore: number;
    criticalIssues: number;
  };
}

interface MenuSyncManagerProps {
  restaurantId: string;
}

export function MenuSyncManager({ restaurantId }: MenuSyncManagerProps) {
  const [analysis, setAnalysis] = useState<MenuAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const { toast } = useToast();

  const runAnalysis = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/restaurants/${restaurantId}/menu-analysis`, {
        headers: getAuthHeadersOnly()
      });
      const data = await response.json();
      setAnalysis(data);
      
      toast({
        title: "Analysis Complete",
        description: `Found ${data.totalItems} items with ${data.validation.issues.length} issues`,
      });
    } catch (error) {
      console.error('Analysis error:', error instanceof Error ? error.message : String(error));
      // Silently fail analysis - this is a non-critical feature
      // Users can still use menu management without analysis
    } finally {
      setLoading(false);
    }
  };

  const cleanupTestItems = async () => {
    if (!analysis?.testItemDetails.length) return;
    
    setCleaning(true);
    try {
      const itemIds = analysis.testItemDetails.map(item => item.id);
      const response = await apiRequest('DELETE', `/api/restaurants/${restaurantId}/menu-bulk-delete`, {
        itemIds
      });
      const data = await response.json();
      
      toast({
        title: "Cleanup Complete",
        description: `Successfully deleted ${data.successful} test items`,
      });
      
      // Re-run analysis after cleanup
      await runAnalysis();
    } catch (error) {
      console.error('Cleanup error:', error);
      toast({
        title: "Cleanup Failed",
        description: "Could not clean up test items. Check console for details.",
        variant: "destructive",
      });
    } finally {
      setCleaning(false);
    }
  };

  const getHealthColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'default';
    }
  };

  useEffect(() => {
    // Auto-run analysis on component mount
    runAnalysis();
  }, [restaurantId]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Menu Data Sync Manager</h2>
        <div className="flex gap-2">
          <Button onClick={runAnalysis} disabled={loading} variant="outline">
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Analyzing...' : 'Refresh Analysis'}
          </Button>
        </div>
      </div>

      {analysis && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Menu Items</CardTitle>
              <Database className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{analysis.totalItems}</div>
              <p className="text-xs text-muted-foreground">
                Items in Supabase database
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Health Score</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${getHealthColor(analysis.summary?.healthScore || 0)}`}>
                {analysis.summary?.healthScore || 0}%
              </div>
              <p className="text-xs text-muted-foreground">
                Data quality rating
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Issues Found</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600">
                {analysis.validation?.issues?.length || 0}
              </div>
              <p className="text-xs text-muted-foreground">
                {analysis.summary?.criticalIssues || 0} critical
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {analysis && analysis.testItems > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="text-orange-800 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Test Items Found ({analysis.testItems})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-orange-700">
              Found {analysis.testItems} test/invalid items that should be cleaned up for production use.
            </p>
            
            <div className="space-y-2">
              {analysis.testItemDetails.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between p-2 bg-white rounded border">
                  <div>
                    <span className="font-medium">{item.name}</span>
                    <span className="text-sm text-gray-500 ml-2">
                      {item.description || 'No description'}
                    </span>
                  </div>
                  <Badge variant="destructive">ID: {item.id}</Badge>
                </div>
              ))}
              
              {analysis.testItemDetails.length > 5 && (
                <p className="text-sm text-gray-600">
                  And {analysis.testItemDetails.length - 5} more...
                </p>
              )}
            </div>

            <Button 
              onClick={cleanupTestItems} 
              disabled={cleaning}
              variant="destructive"
              className="w-full"
            >
              <Trash2 className={`w-4 h-4 mr-2 ${cleaning ? 'animate-pulse' : ''}`} />
              {cleaning ? 'Cleaning Up...' : `Delete All ${analysis.testItems} Test Items`}
            </Button>
          </CardContent>
        </Card>
      )}

      {analysis && analysis.validation?.issues && analysis.validation.issues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Data Quality Issues</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {analysis.validation.issues.slice(0, 10).map((issue, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                  <div>
                    <span className="font-medium">{issue.name}</span>
                    <span className="text-sm text-gray-500 ml-2">
                      {issue.issue.replace('_', ' ')}
                    </span>
                  </div>
                  <Badge variant={getSeverityColor(issue.severity)}>
                    {issue.severity}
                  </Badge>
                </div>
              ))}
              
              {analysis.validation.issues.length > 10 && (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="w-full">
                      View All {analysis.validation.issues.length} Issues
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>All Menu Data Issues</DialogTitle>
                      <DialogDescription>
                        Complete list of data quality issues found in your menu
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2">
                      {analysis.validation.issues.map((issue, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <div>
                            <span className="font-medium">ID {issue.id}: {issue.name}</span>
                            <br />
                            <span className="text-sm text-gray-500">
                              {issue.issue.replace('_', ' ')}
                            </span>
                          </div>
                          <Badge variant={getSeverityColor(issue.severity)}>
                            {issue.severity}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {analysis && (!analysis.validation?.issues || analysis.validation.issues.length === 0) && analysis.testItems === 0 && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-green-800">
              <CheckCircle className="w-5 h-5" />
              <span className="font-medium">Menu data is clean and ready for production!</span>
            </div>
            <p className="text-green-700 mt-2">
              All {analysis.totalItems} menu items are properly formatted with no issues detected.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}