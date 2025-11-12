import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Download, Upload, CheckCircle, AlertCircle } from "lucide-react";

interface SupabaseSyncProps {
  restaurantId: string;
  onSyncComplete?: () => void;
}

export function SupabaseSync({ restaurantId, onSyncComplete }: SupabaseSyncProps) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [isPushing, setIsPushing] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'error'>('unknown');
  const [lastSyncData, setLastSyncData] = useState<any>(null);

  const checkConnection = async () => {
    setIsConnecting(true);
    try {
      const response = await apiRequest("GET", "/api/supabase/health", undefined);
      const data = await response.json();
      
      if (response.ok && data.status === 'connected') {
        setConnectionStatus('connected');
        toast({
          title: "Supabase Connected",
          description: `Found ${data.restaurantCount} restaurants in Supabase`
        });
      } else {
        setConnectionStatus('error');
        toast({
          variant: "destructive",
          title: "Connection Failed",
          description: data.message || "Unable to connect to Supabase"
        });
      }
    } catch (error) {
      setConnectionStatus('error');
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: "Failed to check Supabase connection"
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const pullFromSupabase = async () => {
    setIsPulling(true);
    try {
      const response = await apiRequest(
        "POST",
        `/api/supabase/pull/${restaurantId}`,
        {}
      );
      
      const data = await response.json();
      setLastSyncData(data);
      
      toast({
        title: "Data Imported Successfully",
        description: `Imported ${data.menuItemsImported} menu items from Supabase`
      });
      
      onSyncComplete?.();
    } catch (error) {
      console.error("Error pulling from Supabase:", error);
      toast({
        variant: "destructive",
        title: "Import Failed",
        description: "Failed to import data from Supabase"
      });
    } finally {
      setIsPulling(false);
    }
  };

  const pushToSupabase = async () => {
    setIsPushing(true);
    try {
      const response = await apiRequest(
        "POST",
        `/api/supabase/push/${restaurantId}`,
        {}
      );
      
      const data = await response.json();
      
      toast({
        title: "Data Exported",
        description: `Synced ${data.menuItemsSynced} menu items and ${data.categoriesSynced || 0} categories to Supabase`
      });
      
      onSyncComplete?.();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: "Failed to sync data to Supabase"
      });
    } finally {
      setIsPushing(false);
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span>Supabase Integration</span>
          {connectionStatus === 'connected' && (
            <Badge variant="default" className="bg-green-100 text-green-800">
              <CheckCircle className="w-3 h-3 mr-1" />
              Connected
            </Badge>
          )}
          {connectionStatus === 'error' && (
            <Badge variant="destructive">
              <AlertCircle className="w-3 h-3 mr-1" />
              Error
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          Sync menu data and pronunciation guides with your Supabase database for AI voice integration
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={checkConnection}
            disabled={isConnecting}
            variant="outline"
          >
            {isConnecting ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle className="w-4 h-4 mr-2" />
            )}
            Test Connection
          </Button>
          
          <Button
            onClick={pullFromSupabase}
            disabled={isPulling || connectionStatus !== 'connected'}
          >
            {isPulling ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            Import from Supabase
          </Button>
          
          <Button
            onClick={pushToSupabase}
            disabled={isPushing || connectionStatus !== 'connected'}
            variant="secondary"
          >
            {isPushing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Upload className="w-4 h-4 mr-2" />
            )}
            Export to Supabase
          </Button>
        </div>
        
        {lastSyncData && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium mb-2">Last Import Results:</h4>
            <ul className="text-sm space-y-1">
              <li>• Restaurant: {lastSyncData.restaurant || 'Not found'}</li>
              <li>• Menu Items: {lastSyncData.menuItemsImported}/{lastSyncData.totalMenuItems} imported</li>
              <li>• Status: {lastSyncData.message}</li>
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}