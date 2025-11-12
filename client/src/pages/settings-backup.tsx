import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TopBar } from "@/components/layout/topbar";
import { FeatureToggles } from "@/components/settings/feature-toggles";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/hooks/use-restaurant";
import { apiRequest } from "@/lib/queryClient";
import { 
  Volume2, 
  MessageCircle, 
  Settings as SettingsIcon, 
  Mic,
  Brain,
  Clock,
  Phone,
  Save
} from "lucide-react";

interface VoiceSettings {
  voice_id: string;
  speed: number;
  pitch: number;
  volume: number;
}

interface PersonalitySettings {
  tone: string;
  humor_level: number;
  formality: string;
  chattiness: number;
  system_prompt: string;
}

interface VapiSettings {
  name: string;
  systemPrompt: string;
  firstMessage: string;
  voice: {
    provider: string;
    voiceId: string;
    speed?: number;
  };
  model: {
    provider: string;
    model: string;
    temperature?: number;
    maxTokens?: number;
  };
  transcriber: {
    provider: string;
    model?: string;
    language?: string;
  };
  endCallMessage?: string;
  endCallPhrases?: string[];
  recordingEnabled?: boolean;
  hipaaEnabled?: boolean;
  silenceTimeoutSeconds?: number;
  responseDelaySeconds?: number;
  maxDurationSeconds?: number;
}

interface RestaurantSettings {
  voice: VoiceSettings;
  personality: PersonalitySettings;
  business_hours: string;
  vapi_phone_id: string;
}

export default function Settings() {
  const { currentRestaurant } = useRestaurant();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [vapiSettings, setVapiSettings] = useState<VapiSettings | null>(null);
  const [hasVapiChanges, setHasVapiChanges] = useState(false);
  
  const { data: settings, isLoading } = useQuery<RestaurantSettings>({
    queryKey: ["/api/restaurants", currentRestaurant?.id, "settings"],
    enabled: !!currentRestaurant?.id,
  });

  // Get current VAPI assistant
  const { data: assistantData, isLoading: loadingAssistant } = useQuery({
    queryKey: ['/api/restaurants', currentRestaurant?.id, 'vapi', 'assistant'],
    queryFn: async () => {
      const response = await fetch(`/api/restaurants/${currentRestaurant?.id}/vapi/assistant`, {
        headers: { 'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a' }
      });
      if (!response.ok) throw new Error('Failed to fetch assistant');
      return response.json();
    },
    enabled: !!currentRestaurant?.id,
  });

  // Get default VAPI settings
  const { data: defaultVapiSettingsData } = useQuery({
    queryKey: ['/api/restaurants', currentRestaurant?.id, 'vapi', 'settings'],
    queryFn: async () => {
      const response = await fetch(`/api/restaurants/${currentRestaurant?.id}/vapi/settings`, {
        headers: { 'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a' }
      });
      if (!response.ok) throw new Error('Failed to fetch settings');
      return response.json();
    },
    enabled: !!currentRestaurant?.id,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (updates: Partial<RestaurantSettings>) => {
      const response = await fetch(`/api/restaurants/${currentRestaurant?.id}/settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(updates),
      });
      
      if (!response.ok) {
        throw new Error(`Failed to update settings: ${response.statusText}`);
      }
      
      return await response.json();
    },
    onSuccess: () => {
      toast({
        title: "Settings Updated",
        description: "Your AI receptionist settings have been saved successfully.",
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/restaurants", currentRestaurant?.id, "settings"],
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Failed to update settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Create VAPI assistant mutation
  const createVapiAssistantMutation = useMutation({
    mutationFn: async (settings: VapiSettings) => {
      const response = await fetch(`/api/restaurants/${currentRestaurant?.id}/vapi/assistant`, {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ settings })
      });
      if (!response.ok) throw new Error('Failed to create assistant');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Voice AI assistant created successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/restaurants', currentRestaurant?.id, 'vapi', 'assistant'] });
      setHasVapiChanges(false);
    },
    onError: (error) => {
      toast({ title: 'Error', description: `Failed to create assistant: ${error.message}`, variant: 'destructive' });
    }
  });

  // Update VAPI assistant mutation
  const updateVapiAssistantMutation = useMutation({
    mutationFn: async (settings: Partial<VapiSettings>) => {
      const assistantId = assistantData?.assistant?.id;
      const response = await fetch(`/api/restaurants/${currentRestaurant?.id}/vapi/assistant/${assistantId}`, {
        method: 'PATCH',
        headers: {
          'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ settings })
      });
      if (!response.ok) throw new Error('Failed to update assistant');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Voice AI assistant updated successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/restaurants', currentRestaurant?.id, 'vapi', 'assistant'] });
      setHasVapiChanges(false);
    },
    onError: (error) => {
      toast({ title: 'Error', description: `Failed to update assistant: ${error.message}`, variant: 'destructive' });
    }
  });

  const syncCallsMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/vapi/sync-calls/${currentRestaurant?.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          phoneNumberId: settings?.vapi_phone_id || 'ph_rothschilds_actual_vapi_id',
        }),
      });
      
      if (!response.ok) {
        throw new Error(`Failed to sync calls: ${response.statusText}`);
      }
      
      return await response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "VAPI Sync Complete",
        description: `Successfully synced ${data.syncedCount} new call logs from your VAPI account.`,
      });
      // Refresh call activity data
      queryClient.invalidateQueries({
        queryKey: ["/api/restaurants", currentRestaurant?.id, "activity"],
      });
    },
    onError: (error: any) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync VAPI calls. Check your API key.",
        variant: "destructive",
      });
    },
  });

  // Initialize VAPI settings when data is available
  useEffect(() => {
    if (assistantData?.assistant || defaultVapiSettingsData) {
      const currentSettings = assistantData?.assistant;
      const defaultSettings = defaultVapiSettingsData?.settings;
      
      setVapiSettings(currentSettings || defaultSettings);
      setHasVapiChanges(false);
    }
  }, [assistantData, defaultVapiSettingsData]);

  const handleVapiSettingChange = (field: string, value: any) => {
    if (!vapiSettings) return;
    
    const updatedSettings = { ...vapiSettings };
    
    // Handle nested field updates
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      updatedSettings[parent] = { ...updatedSettings[parent], [child]: value };
    } else {
      updatedSettings[field] = value;
    }
    
    setVapiSettings(updatedSettings);
    setHasVapiChanges(true);
  };

  const handleSaveVapiSettings = () => {
    if (!vapiSettings) return;
    
    if (assistantData?.assistant) {
      updateVapiAssistantMutation.mutate(vapiSettings);
    } else {
      createVapiAssistantMutation.mutate(vapiSettings);
    }
  };

  const handleVoiceChange = (field: keyof VoiceSettings, value: any) => {
    if (!settings) return;
    const updatedSettings = {
      ...settings,
      voice: {
        ...settings.voice,
        [field]: value,
      },
    };
    updateSettingsMutation.mutate(updatedSettings);
  };

  const handlePersonalityChange = (field: keyof PersonalitySettings, value: any) => {
    if (!settings) return;
    const updatedSettings = {
      ...settings,
      personality: {
        ...settings.personality,
        [field]: value,
      },
    };
    updateSettingsMutation.mutate(updatedSettings);
  };

  if (isLoading) {
    return (
      <div className="flex-1 overflow-auto">
        <TopBar title="Settings" subtitle="Loading settings..." />
        <div className="p-6">
          <div className="animate-pulse space-y-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-40 bg-gray-200 rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-auto">
      <TopBar 
        title="Restaurant Settings" 
        subtitle="Configure your restaurant and AI receptionist settings"
      />
      
      <div className="p-6">
        <Tabs defaultValue="general" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-6">
            <TabsTrigger value="general" className="flex items-center space-x-2">
              <SettingsIcon className="w-4 h-4" />
              <span>General</span>
            </TabsTrigger>
            <TabsTrigger value="voice-ai" className="flex items-center space-x-2">
              <Phone className="w-4 h-4" />
              <span>Voice AI</span>
            </TabsTrigger>
            <TabsTrigger value="personality" className="flex items-center space-x-2">
              <Brain className="w-4 h-4" />
              <span>Personality</span>
            </TabsTrigger>
            <TabsTrigger value="advanced" className="flex items-center space-x-2">
              <SettingsIcon className="w-4 h-4" />
              <span>Advanced</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="space-y-6">
            <FeatureToggles />
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Clock className="w-5 h-5 text-orange-600" />
                  <span>Business Configuration</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="business-hours">Business Hours</Label>
                  <Textarea
                    id="business-hours"
                    value={settings?.business_hours || ''}
                    onChange={(e) => updateSettingsMutation.mutate({ business_hours: e.target.value })}
                    placeholder="Monday-Friday: 11:00 AM - 10:00 PM&#10;Saturday-Sunday: 12:00 PM - 11:00 PM&#10;Closed on major holidays"
                    rows={3}
                    className="w-full"
                  />
                  <p className="text-sm text-gray-500">
                    Your AI receptionist will use these hours to inform customers about availability.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="voice-ai" className="space-y-6">
            {loadingAssistant ? (
              <Card>
                <CardContent className="p-6">
                  <div className="animate-pulse space-y-4">
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Volume2 className="w-5 h-5 text-blue-600" />
                      <span>Voice Configuration</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <Label>Voice Selection</Label>
                        <Select
                          value={vapiSettings?.voice?.voiceId || ''}
                          onValueChange={(value) => handleVapiSettingChange('voice.voiceId', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Choose a voice" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="sophia">Sophia (Professional Female)</SelectItem>
                            <SelectItem value="drew">Drew (Professional Male)</SelectItem>
                            <SelectItem value="emily">Emily (Friendly Female)</SelectItem>
                            <SelectItem value="matilda">Matilda (Warm Female)</SelectItem>
                            <SelectItem value="bill">Bill (Authoritative Male)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label>Speaking Speed: {vapiSettings?.voice?.speed || 1.0}x</Label>
                        <Select
                          value={String(vapiSettings?.voice?.speed || 1.0)}
                          onValueChange={(value) => handleVapiSettingChange('voice.speed', parseFloat(value))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0.8">Slow (0.8x)</SelectItem>
                            <SelectItem value="0.9">Slightly Slow (0.9x)</SelectItem>
                            <SelectItem value="1.0">Normal (1.0x)</SelectItem>
                            <SelectItem value="1.1">Slightly Fast (1.1x)</SelectItem>
                            <SelectItem value="1.2">Fast (1.2x)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <Mic className="w-4 h-4 text-blue-600" />
                          <span className="text-sm font-medium">Voice Preview</span>
                        </div>
                        <Badge variant="outline" className="text-blue-600">
                          {vapiSettings?.voice?.voiceId || 'No voice selected'}
                        </Badge>
                      </div>
                      <p className="text-sm text-gray-500">
                        Your customers will hear this voice when they call your restaurant. The AI will speak at {vapiSettings?.voice?.speed || 1.0}x speed using the {vapiSettings?.voice?.voiceId || 'default'} voice.
                      </p>
                    </div>

                    {hasVapiChanges && (
                      <div className="flex justify-end">
                        <Button 
                          onClick={handleSaveVapiSettings}
                          disabled={createVapiAssistantMutation.isPending || updateVapiAssistantMutation.isPending}
                          className="flex items-center space-x-2"
                        >
                          <Save className="w-4 h-4" />
                          <span>
                            {createVapiAssistantMutation.isPending || updateVapiAssistantMutation.isPending 
                              ? 'Saving...' 
                              : 'Save Voice Settings'
                            }
                          </span>
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Phone className="w-5 h-5 text-green-600" />
                      <span>Phone Integration Status</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>VAPI Phone Number</Label>
                      <div className="flex items-center space-x-2">
                        <code className="flex-1 p-2 bg-gray-100 rounded text-sm">
                          {settings?.vapi_phone_id || 'ph_rothschilds_actual_vapi_id'}
                        </code>
                        <Badge variant="outline" className="text-green-600">Active</Badge>
                      </div>
                      <p className="text-sm text-gray-500">
                        This phone number is connected to your VAPI account for AI call handling.
                      </p>
                    </div>
                    
                    <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <Phone className="w-4 h-4 text-green-600" />
                          <span className="text-sm font-medium text-green-800">Integration Status</span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => syncCallsMutation.mutate()}
                          disabled={syncCallsMutation.isPending}
                          className="text-xs"
                        >
                          {syncCallsMutation.isPending ? "Syncing..." : "Sync VAPI Calls"}
                        </Button>
                      </div>
                      <p className="text-sm text-green-700">
                        Successfully connected to VAPI. Real-time call logging is active and processing customer interactions.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="personality" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Brain className="w-5 h-5 text-purple-600" />
                  <span>AI Personality</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="tone-select">Conversational Tone</Label>
                    <Select
                      value={settings?.personality?.tone}
                      onValueChange={(value) => handlePersonalityChange('tone', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select tone" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="professional">Professional</SelectItem>
                        <SelectItem value="friendly">Friendly</SelectItem>
                        <SelectItem value="casual">Casual</SelectItem>
                        <SelectItem value="warm">Warm & Welcoming</SelectItem>
                        <SelectItem value="efficient">Efficient</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="formality-select">Formality Level</Label>
                    <Select
                      value={settings?.personality?.formality}
                      onValueChange={(value) => handlePersonalityChange('formality', value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select formality" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="very-formal">Very Formal</SelectItem>
                        <SelectItem value="formal">Formal</SelectItem>
                        <SelectItem value="balanced">Balanced</SelectItem>
                        <SelectItem value="casual">Casual</SelectItem>
                        <SelectItem value="very-casual">Very Casual</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Humor Level: {settings?.personality?.humor_level || 3}/5</Label>
                    <Slider
                      value={[settings?.personality?.humor_level || 3]}
                      onValueChange={([value]) => handlePersonalityChange('humor_level', value)}
                      min={1}
                      max={5}
                      step={1}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>Serious</span>
                      <span>Playful</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Chattiness Level: {settings?.personality?.chattiness || 3}/5</Label>
                    <Slider
                      value={[settings?.personality?.chattiness || 3]}
                      onValueChange={([value]) => handlePersonalityChange('chattiness', value)}
                      min={1}
                      max={5}
                      step={1}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>Concise</span>
                      <span>Conversational</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="advanced" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <SettingsIcon className="w-5 h-5 text-gray-600" />
                  <span>Advanced Settings</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="system-prompt">System Prompt (Read-only)</Label>
                  <Textarea
                    id="system-prompt"
                    value={settings?.personality?.system_prompt || ''}
                    readOnly
                    rows={8}
                    className="w-full bg-gray-50 text-gray-600"
                  />
                  <p className="text-sm text-gray-500">
                    This system prompt is automatically generated and cannot be edited. It defines how your AI receptionist behaves and responds to customers.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
        
        {/* Voice Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Volume2 className="w-5 h-5 text-blue-600" />
              <span>Voice Settings</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="voice-select">Voice Selection</Label>
                <Select
                  value={settings?.voice?.voice_id}
                  onValueChange={(value) => handleVoiceChange('voice_id', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a voice" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sophia">Sophia (Professional Female)</SelectItem>
                    <SelectItem value="james">James (Professional Male)</SelectItem>
                    <SelectItem value="emily">Emily (Friendly Female)</SelectItem>
                    <SelectItem value="alex">Alex (Casual Male)</SelectItem>
                    <SelectItem value="maya">Maya (Warm Female)</SelectItem>
                    <SelectItem value="david">David (Authoritative Male)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Speaking Speed: {settings?.voice?.speed || 1.0}x</Label>
                <Slider
                  value={[settings?.voice?.speed || 1.0]}
                  onValueChange={([value]) => handleVoiceChange('speed', value)}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <Label>Pitch: {settings?.voice?.pitch || 0}</Label>
                <Slider
                  value={[settings?.voice?.pitch || 0]}
                  onValueChange={([value]) => handleVoiceChange('pitch', value)}
                  min={-20}
                  max={20}
                  step={1}
                  className="w-full"
                />
              </div>

              <div className="space-y-2">
                <Label>Volume: {settings?.voice?.volume || 100}%</Label>
                <Slider
                  value={[settings?.voice?.volume || 100]}
                  onValueChange={([value]) => handleVoiceChange('volume', value)}
                  min={50}
                  max={150}
                  step={5}
                  className="w-full"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* AI Personality Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Brain className="w-5 h-5 text-purple-600" />
              <span>AI Personality</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="tone-select">Conversational Tone</Label>
                <Select
                  value={settings?.personality?.tone}
                  onValueChange={(value) => handlePersonalityChange('tone', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select tone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="friendly">Friendly</SelectItem>
                    <SelectItem value="casual">Casual</SelectItem>
                    <SelectItem value="warm">Warm & Welcoming</SelectItem>
                    <SelectItem value="efficient">Efficient</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="formality-select">Formality Level</Label>
                <Select
                  value={settings?.personality?.formality}
                  onValueChange={(value) => handlePersonalityChange('formality', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select formality" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="very-formal">Very Formal</SelectItem>
                    <SelectItem value="formal">Formal</SelectItem>
                    <SelectItem value="balanced">Balanced</SelectItem>
                    <SelectItem value="casual">Casual</SelectItem>
                    <SelectItem value="very-casual">Very Casual</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Humor Level: {settings?.personality?.humor_level || 3}/10</Label>
                <Slider
                  value={[settings?.personality?.humor_level || 3]}
                  onValueChange={([value]) => handlePersonalityChange('humor_level', value)}
                  min={0}
                  max={10}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Serious</span>
                  <span>Playful</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Chattiness: {settings?.personality?.chattiness || 5}/10</Label>
                <Slider
                  value={[settings?.personality?.chattiness || 5]}
                  onValueChange={([value]) => handlePersonalityChange('chattiness', value)}
                  min={1}
                  max={10}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Brief</span>
                  <span>Conversational</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="system-prompt">Custom System Prompt</Label>
              <Textarea
                id="system-prompt"
                value={settings?.personality?.system_prompt || ''}
                onChange={(e) => handlePersonalityChange('system_prompt', e.target.value)}
                placeholder="Enter custom instructions for your AI receptionist's behavior and responses..."
                rows={4}
                className="w-full"
              />
              <p className="text-sm text-gray-500">
                Customize how your AI receptionist interacts with customers. Be specific about your restaurant's style and service approach.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* VAPI Integration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Phone className="w-5 h-5 text-green-600" />
              <span>VAPI Integration</span>
              <Badge variant="outline" className="ml-2">Connected</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="phone-id">VAPI Phone ID</Label>
              <div className="flex items-center space-x-2">
                <code className="flex-1 p-2 bg-gray-100 rounded text-sm">
                  {settings?.vapi_phone_id || 'ph_rothschilds_actual_vapi_id'}
                </code>
                <Badge variant="outline" className="text-green-600">Active</Badge>
              </div>
              <p className="text-sm text-gray-500">
                This phone number is connected to your VAPI account for AI call handling.
              </p>
            </div>
            
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-green-600" />
                  <span className="text-sm font-medium text-green-800">Integration Status</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => syncCallsMutation.mutate()}
                  disabled={syncCallsMutation.isPending}
                  className="text-xs"
                >
                  {syncCallsMutation.isPending ? "Syncing..." : "Sync VAPI Calls"}
                </Button>
              </div>
              <p className="text-sm text-green-700">
                Successfully connected to VAPI. Real-time call logging is active and processing customer interactions.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Business Configuration */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Clock className="w-5 h-5 text-orange-600" />
              <span>Business Configuration</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="business-hours">Business Hours</Label>
              <Textarea
                id="business-hours"
                value={settings?.business_hours || ''}
                onChange={(e) => updateSettingsMutation.mutate({ business_hours: e.target.value })}
                placeholder="Monday-Friday: 11:00 AM - 10:00 PM&#10;Saturday-Sunday: 12:00 PM - 11:00 PM&#10;Closed on major holidays"
                rows={3}
                className="w-full"
              />
              <p className="text-sm text-gray-500">
                Your AI receptionist will use these hours to inform customers about availability.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
