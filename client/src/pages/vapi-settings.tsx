import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Separator } from '@/components/ui/separator';
import { Phone, Bot, Settings, Volume2, Mic, Clock, Shield } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';

interface VapiAssistant {
  id: string;
  name: string;
  model: any;
  voice: any;
  transcriber: any;
  firstMessage: string;
  endCallMessage?: string;
  recordingEnabled: boolean;
  hipaaEnabled: boolean;
}

interface VapiSettings {
  name: string;
  systemPrompt: string;
  firstMessage: string;
  voice: {
    provider: string;
    voiceId: string;
    speed?: number;
    pitch?: number;
    volume?: number;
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

const restaurantId = 'rothschilds_main';

export default function VapiSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [settings, setSettings] = useState<VapiSettings | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Get current assistant
  const { data: assistantData, isLoading: loadingAssistant } = useQuery({
    queryKey: ['/api/restaurants', restaurantId, 'vapi', 'assistant'],
    queryFn: async () => {
      const response = await fetch(`/api/restaurants/${restaurantId}/vapi/assistant`, {
        headers: { 'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a' }
      });
      if (!response.ok) throw new Error('Failed to fetch assistant');
      return response.json();
    }
  });

  // Get default settings
  const { data: defaultSettingsData, isLoading: loadingSettings } = useQuery({
    queryKey: ['/api/restaurants', restaurantId, 'vapi', 'settings'],
    queryFn: async () => {
      const response = await fetch(`/api/restaurants/${restaurantId}/vapi/settings`, {
        headers: { 'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a' }
      });
      if (!response.ok) throw new Error('Failed to fetch settings');
      return response.json();
    }
  });

  // Initialize settings - use existing assistant data or defaults
  useEffect(() => {
    if (assistantData?.hasAssistant && assistantData?.assistant && !settings) {
      // Load existing assistant settings
      const assistant = assistantData.assistant;
      setSettings({
        name: assistant.name,
        systemPrompt: assistant.model?.messages?.[0]?.content || assistant.systemPrompt || defaultSettingsData?.settings?.systemPrompt || '',
        firstMessage: assistant.firstMessage || '',
        voice: {
          provider: assistant.voice?.provider || 'elevenlabs',
          voiceId: assistant.voice?.voiceId || '21m00Tcm4TlvDq8ikWAM',
          speed: assistant.voice?.speed || 1.0,
          pitch: assistant.voice?.pitch || 1.0,
          volume: assistant.voice?.volume || 1.0,
        },
        model: {
          provider: assistant.model?.provider || 'openai',
          model: (assistant.model?.model === 'gpt-4o-mini-cluster' || assistant.model?.model === 'gpt-4o-mini') ? 'gpt-4o' : (assistant.model?.model || 'gpt-4o'),
          temperature: assistant.model?.temperature || 0.7,
          maxTokens: assistant.model?.maxTokens || 300,
        },
        transcriber: {
          provider: assistant.transcriber?.provider || 'deepgram',
          model: assistant.transcriber?.model || 'nova-2',
          language: assistant.transcriber?.language || 'en',
        },
        endCallMessage: assistant.endCallMessage || '',
        endCallPhrases: assistant.endCallPhrases || ['goodbye', 'thank you', 'bye'],
        recordingEnabled: assistant.recordingEnabled !== false,
        hipaaEnabled: assistant.hipaaEnabled || false,
        silenceTimeoutSeconds: 30,
        responseDelaySeconds: 0.4,
        maxDurationSeconds: 1800,
      });
    } else if (defaultSettingsData?.settings && !settings && !assistantData?.hasAssistant) {
      // Use defaults for new assistant
      setSettings(defaultSettingsData.settings);
    }
  }, [assistantData, defaultSettingsData, settings]);

  // Create assistant mutation
  const createAssistantMutation = useMutation({
    mutationFn: async (settings: VapiSettings) => {
      const response = await fetch(`/api/restaurants/${restaurantId}/vapi/assistant`, {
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
      toast({ title: 'Success', description: 'VAPI assistant created successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/restaurants', restaurantId, 'vapi', 'assistant'] });
      setHasChanges(false);
    },
    onError: (error) => {
      toast({ title: 'Error', description: `Failed to create assistant: ${error.message}`, variant: 'destructive' });
    }
  });

  // Update assistant mutation
  const updateAssistantMutation = useMutation({
    mutationFn: async (settings: Partial<VapiSettings>) => {
      const assistantId = assistantData?.assistant?.id;
      const response = await fetch(`/api/restaurants/${restaurantId}/vapi/assistant/${assistantId}`, {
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
      toast({ title: 'Success', description: 'VAPI assistant updated successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/restaurants', restaurantId, 'vapi', 'assistant'] });
      setHasChanges(false);
    },
    onError: (error) => {
      toast({ title: 'Error', description: `Failed to update assistant: ${error.message}`, variant: 'destructive' });
    }
  });

  // Delete assistant mutation
  const deleteAssistantMutation = useMutation({
    mutationFn: async () => {
      const assistantId = assistantData?.assistant?.id;
      const response = await fetch(`/api/restaurants/${restaurantId}/vapi/assistant/${assistantId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a'
        }
      });
      if (!response.ok) throw new Error('Failed to delete assistant');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'VAPI assistant deleted successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/restaurants', restaurantId, 'vapi', 'assistant'] });
    },
    onError: (error) => {
      toast({ title: 'Error', description: `Failed to delete assistant: ${error.message}`, variant: 'destructive' });
    }
  });

  const handleSettingChange = (path: string, value: any) => {
    if (!settings) return;
    
    setSettings(prev => {
      if (!prev) return prev;
      const newSettings = { ...prev };
      const keys = path.split('.');
      let current = newSettings as any;
      
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      
      current[keys[keys.length - 1]] = value;
      return newSettings;
    });
    
    setHasChanges(true);
  };

  const handleSave = () => {
    if (!settings) return;
    
    if (assistantData?.hasAssistant) {
      updateAssistantMutation.mutate(settings);
    } else {
      createAssistantMutation.mutate(settings);
    }
  };

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this VAPI assistant? This action cannot be undone.')) {
      deleteAssistantMutation.mutate();
    }
  };

  if (loadingAssistant || loadingSettings) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-300 rounded mb-4"></div>
          <div className="h-4 bg-gray-300 rounded mb-2"></div>
          <div className="h-4 bg-gray-300 rounded mb-2"></div>
        </div>
      </div>
    );
  }

  if (!settings) {
    return <div className="container mx-auto p-6">Failed to load settings</div>;
  }

  const assistant = assistantData?.assistant;
  const hasAssistant = assistantData?.hasAssistant;

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex items-center gap-3 mb-6">
        <Bot className="w-8 h-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold">VAPI Voice Assistant Settings</h1>
          <p className="text-muted-foreground">Configure your restaurant's AI voice assistant</p>
        </div>
      </div>

      {/* Status Card */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="w-5 h-5" />
            Assistant Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              {hasAssistant ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="default" className="bg-green-100 text-green-800">Active</Badge>
                    <span className="font-medium">{assistant?.name}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">Assistant ID: {assistant?.id}</p>
                  <p className="text-sm text-muted-foreground">
                    Voice: {assistant?.voice?.provider} - {assistant?.voice?.voiceId}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Badge variant="secondary">Not Created</Badge>
                  <p className="text-sm text-muted-foreground">No VAPI assistant configured</p>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              {hasAssistant && (
                <Button 
                  variant="destructive" 
                  size="sm" 
                  onClick={handleDelete}
                  disabled={deleteAssistantMutation.isPending}
                >
                  Delete Assistant
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Settings Tabs */}
      <Tabs defaultValue="basic" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="basic">Basic Settings</TabsTrigger>
          <TabsTrigger value="voice">Voice & Speech</TabsTrigger>
          <TabsTrigger value="prompts">Prompts & Messages</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </TabsList>

        {/* Basic Settings */}
        <TabsContent value="basic">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Basic Configuration
              </CardTitle>
              <CardDescription>
                Core assistant settings and identity
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="name">Assistant Name</Label>
                  <Input
                    id="name"
                    value={settings.name}
                    onChange={(e) => handleSettingChange('name', e.target.value)}
                    placeholder="Rothschild's Voice Assistant"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="model">AI Model</Label>
                  <Select value={settings.model.model} onValueChange={(value) => handleSettingChange('model.model', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="gpt-4o">GPT-4o (Recommended)</SelectItem>
                      <SelectItem value="gpt-4">GPT-4</SelectItem>
                      <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="temperature">Creativity Level</Label>
                  <Input
                    id="temperature"
                    type="number"
                    min="0"
                    max="2"
                    step="0.1"
                    value={settings.model.temperature || 0.7}
                    onChange={(e) => handleSettingChange('model.temperature', parseFloat(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">0 = Focused, 1 = Balanced, 2 = Creative</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maxTokens">Max Response Length</Label>
                  <Input
                    id="maxTokens"
                    type="number"
                    min="50"
                    max="1000"
                    value={settings.model.maxTokens || 300}
                    onChange={(e) => handleSettingChange('model.maxTokens', parseInt(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">Shorter responses work better for voice</p>
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="recording"
                    checked={settings.recordingEnabled !== false}
                    onCheckedChange={(checked) => handleSettingChange('recordingEnabled', checked)}
                  />
                  <Label htmlFor="recording">Enable Call Recording</Label>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="hipaa"
                    checked={settings.hipaaEnabled || false}
                    onCheckedChange={(checked) => handleSettingChange('hipaaEnabled', checked)}
                  />
                  <Label htmlFor="hipaa">HIPAA Compliant</Label>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Voice & Speech */}
        <TabsContent value="voice">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Volume2 className="w-5 h-5" />
                Voice & Speech Settings
              </CardTitle>
              <CardDescription>
                Configure basic voice options for your assistant
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="voiceType">Voice Type</Label>
                  <Select value={settings.voice.voiceId} onValueChange={(value) => handleSettingChange('voice.voiceId', value)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="21m00Tcm4TlvDq8ikWAM">Sophia - Professional Female</SelectItem>
                      <SelectItem value="29vD33N1CtxCmqQRPOHJ">Drew - Warm Male</SelectItem>
                      <SelectItem value="LcfcDJNUP1GQjkzn1xUU">Emily - Friendly Female</SelectItem>
                      <SelectItem value="XrExE9yKIg1WjnnlVkGX">Matilda - Professional Female</SelectItem>
                      <SelectItem value="pqHfZKP75CvOlQylNhV4">Bill - Professional Male</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Choose from pre-selected professional voices</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="speed">Speaking Speed</Label>
                  <Select value={String(settings.voice.speed || 1.0)} onValueChange={(value) => handleSettingChange('voice.speed', parseFloat(value))}>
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
                  <p className="text-xs text-muted-foreground">How fast the AI speaks to customers</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="volume">Volume Level</Label>
                  <Select value={String(settings.voice.volume || 1.0)} onValueChange={(value) => handleSettingChange('voice.volume', parseFloat(value))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0.7">Quiet</SelectItem>
                      <SelectItem value="0.85">Low</SelectItem>
                      <SelectItem value="1.0">Normal</SelectItem>
                      <SelectItem value="1.15">Loud</SelectItem>
                      <SelectItem value="1.3">Very Loud</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Adjust the assistant's speaking volume</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="pitch">Voice Pitch</Label>
                  <Select value={String(settings.voice.pitch || 1.0)} onValueChange={(value) => handleSettingChange('voice.pitch', parseFloat(value))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0.8">Lower Pitch</SelectItem>
                      <SelectItem value="0.9">Slightly Lower</SelectItem>
                      <SelectItem value="1.0">Normal Pitch</SelectItem>
                      <SelectItem value="1.1">Slightly Higher</SelectItem>
                      <SelectItem value="1.2">Higher Pitch</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">Adjust voice tone (higher/lower)</p>
                </div>
              </div>

              <div className="space-y-4">
                <Separator />
                <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg">
                  <h4 className="font-medium text-blue-900 dark:text-blue-100 mb-2">Voice Settings Preview</h4>
                  <div className="text-sm text-blue-700 dark:text-blue-200 space-y-1">
                    <p>Voice: {settings.voice.voiceId === '21m00Tcm4TlvDq8ikWAM' ? 'Sophia - Professional Female' : 
                             settings.voice.voiceId === '29vD33N1CtxCmqQRPOHJ' ? 'Drew - Warm Male' :
                             settings.voice.voiceId === 'LcfcDJNUP1GQjkzn1xUU' ? 'Emily - Friendly Female' :
                             settings.voice.voiceId === 'XrExE9yKIg1WjnnlVkGX' ? 'Matilda - Professional Female' :
                             settings.voice.voiceId === 'pqHfZKP75CvOlQylNhV4' ? 'Bill - Professional Male' : 'Custom Voice'}</p>
                    <p>Speed: {settings.voice.speed === 0.8 ? 'Slow (0.8x)' :
                             settings.voice.speed === 0.9 ? 'Slightly Slow (0.9x)' :
                             settings.voice.speed === 1.0 ? 'Normal (1.0x)' :
                             settings.voice.speed === 1.1 ? 'Slightly Fast (1.1x)' :
                             settings.voice.speed === 1.2 ? 'Fast (1.2x)' :
                             `${settings.voice.speed}x`} | Volume: {Math.round((settings.voice.volume || 1.0) * 100)}% | Pitch: {settings.voice.pitch || 1.0}</p>
                  </div>
                </div>
              </div>

            </CardContent>
          </Card>
        </TabsContent>

        {/* Prompts & Messages */}
        <TabsContent value="prompts">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot className="w-5 h-5" />
                Messages & Greetings
              </CardTitle>
              <CardDescription>
                Configure basic messages (system prompts are managed automatically)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="firstMessage">First Message</Label>
                <Textarea
                  id="firstMessage"
                  value={settings.firstMessage}
                  onChange={(e) => handleSettingChange('firstMessage', e.target.value)}
                  placeholder="Hello! Thank you for calling {{restaurant.name}}. This is {{restaurant.receptionist_name}}. How may I help you today?"
                  rows={3}
                />
                <p className="text-xs text-muted-foreground">
                  Use {`{{restaurant.name}}`} and {`{{restaurant.receptionist_name}}`} for personalization
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="endCallMessage">End Call Message</Label>
                <Textarea
                  id="endCallMessage"
                  value={settings.endCallMessage || ''}
                  onChange={(e) => handleSettingChange('endCallMessage', e.target.value)}
                  placeholder="Thank you for calling {{restaurant.name}}. Have a wonderful day!"
                  rows={2}
                />
              </div>

              <div className="bg-amber-50 dark:bg-amber-950 p-4 rounded-lg">
                <h4 className="font-medium text-amber-900 dark:text-amber-100 mb-2">Note about System Prompts</h4>
                <p className="text-sm text-amber-700 dark:text-amber-200">
                  The AI's personality and instructions are automatically generated based on your restaurant's information. 
                  You can only customize the greeting and farewell messages here.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Advanced Settings */}
        <TabsContent value="advanced">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                Advanced Configuration
              </CardTitle>
              <CardDescription>
                Additional settings for experienced users
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="maxDuration">Max Call Duration (seconds)</Label>
                  <Input
                    id="maxDuration"
                    type="number"
                    min="300"
                    max="3600"
                    value={settings.maxDurationSeconds || 1800}
                    onChange={(e) => handleSettingChange('maxDurationSeconds', parseInt(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">Maximum time per call (5-60 minutes)</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="silenceTimeout">Silence Timeout (seconds)</Label>
                  <Input
                    id="silenceTimeout"
                    type="number"
                    min="10"
                    max="60"
                    value={settings.silenceTimeoutSeconds || 30}
                    onChange={(e) => handleSettingChange('silenceTimeoutSeconds', parseInt(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">How long to wait for customer response</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label htmlFor="responseDelay">Response Delay (seconds)</Label>
                  <Input
                    id="responseDelay"
                    type="number"
                    min="0.1"
                    max="2.0"
                    step="0.1"
                    value={settings.responseDelaySeconds || 0.4}
                    onChange={(e) => handleSettingChange('responseDelaySeconds', parseFloat(e.target.value))}
                  />
                  <p className="text-xs text-muted-foreground">Pause before AI responds</p>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-medium flex items-center gap-2">
                  <Mic className="w-4 h-4" />
                  Speech Recognition
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="transcriberProvider">Transcriber Provider</Label>
                    <Select value={settings.transcriber.provider} onValueChange={(value) => handleSettingChange('transcriber.provider', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="deepgram">Deepgram (Recommended)</SelectItem>
                        <SelectItem value="openai">OpenAI Whisper</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="language">Language</Label>
                    <Select value={settings.transcriber.language} onValueChange={(value) => handleSettingChange('transcriber.language', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="it">Italian</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Actions */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {hasChanges && (
                <Badge variant="outline" className="text-orange-600">
                  Unsaved Changes
                </Badge>
              )}
            </div>
            <div className="flex gap-2">
              <Button 
                onClick={handleSave}
                disabled={!hasChanges || createAssistantMutation.isPending || updateAssistantMutation.isPending}
                className="min-w-32"
              >
                {createAssistantMutation.isPending || updateAssistantMutation.isPending ? 'Saving Changes...' : 
                 hasAssistant ? 'Save Changes' : 'Create New Assistant'}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}