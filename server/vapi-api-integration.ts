import { storage } from "./storage";

/**
 * VAPI API Integration Service
 * Direct API integration to update VAPI assistant settings from restaurant dashboard
 */

export interface VapiAssistantSettings {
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
  clientMessages?: string[];
  serverMessages?: string[];
  silenceTimeoutSeconds?: number;
  responseDelaySeconds?: number;
  llmRequestDelaySeconds?: number;
  numWordsToInterruptAssistant?: number;
  maxDurationSeconds?: number;
  backgroundSound?: string;
  backgroundDenoisingEnabled?: boolean;
  modelOutputInMessagesEnabled?: boolean;
}

export interface VapiAssistantResponse {
  id: string;
  orgId: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  model: any;
  voice: any;
  transcriber: any;
  firstMessage: string;
  voicemailMessage?: string;
  endCallMessage?: string;
  endCallPhrases?: string[];
  recordingEnabled: boolean;
  hipaaEnabled: boolean;
}

export class VapiApiService {
  private baseUrl = 'https://api.vapi.ai';

  constructor() {
  }

  private getHeaders(apiKey: string) {
    return {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    };
  }

  private getApiKey(restaurantId: string): string {
    // Get restaurant-specific VAPI API key from environment
    const envKey = `VAPI_API_KEY_${restaurantId.toUpperCase()}`;
    return process.env[envKey] || '';
  }

  private isConfigured(restaurantId: string): boolean {
    return !!this.getApiKey(restaurantId);
  }

  /**
   * Create a new VAPI assistant for a restaurant
   */
  async createAssistant(restaurantId: string, settings: VapiAssistantSettings): Promise<VapiAssistantResponse | null> {
    if (!this.isConfigured(restaurantId)) {
      console.warn(`VAPI API not configured for restaurant: ${restaurantId}`);
      return null;
    }

    const apiKey = this.getApiKey(restaurantId);

    try {
      const restaurant = await storage.getRestaurant(restaurantId);
      if (!restaurant) {
        throw new Error(`Restaurant ${restaurantId} not found`);
      }

      // Create assistant payload with restaurant-specific data
      const assistantData = {
        name: settings.name,
        model: {
          provider: "openai", // VAPI requires exact provider name
          model: settings.model.model === "gpt-4o" ? "gpt-4o" : "gpt-4o-mini",
          temperature: settings.model.temperature || 0.7,
          maxTokens: settings.model.maxTokens || 500,
          messages: [
            {
              role: "system",
              content: this.generateSystemPrompt(restaurant, settings.systemPrompt)
            }
          ]
        },
        voice: {
          provider: settings.voice.provider === "11labs" ? "11labs" : "11labs",
          voiceId: settings.voice.voiceId,
          speed: settings.voice.speed || 1.0,
          // Note: VAPI API doesn't support pitch parameter, removing it
          // pitch: settings.voice.pitch || 1.0,
          // Note: VAPI API doesn't support volume parameter, removing it  
          // volume: settings.voice.volume || 1.0,
        },
        firstMessage: this.generateFirstMessage(restaurant, settings.firstMessage),
        transcriber: {
          provider: settings.transcriber.provider,
          model: settings.transcriber.model || "nova-2",
          language: settings.transcriber.language || "en"
        },
        endCallMessage: settings.endCallMessage,
        endCallPhrases: settings.endCallPhrases || ["goodbye", "thank you", "bye"],
        recordingEnabled: settings.recordingEnabled !== false,
        hipaaEnabled: settings.hipaaEnabled || false,
        clientMessages: settings.clientMessages || [],
        serverMessages: settings.serverMessages || [],
        silenceTimeoutSeconds: settings.silenceTimeoutSeconds || 30,
        responseDelaySeconds: settings.responseDelaySeconds || 0.4,
        llmRequestDelaySeconds: settings.llmRequestDelaySeconds || 0.1,
        numWordsToInterruptAssistant: settings.numWordsToInterruptAssistant || 2,
        maxDurationSeconds: settings.maxDurationSeconds || 1800, // 30 minutes
        backgroundSound: settings.backgroundSound || "off",
        backgroundDenoisingEnabled: settings.backgroundDenoisingEnabled !== false,
        modelOutputInMessagesEnabled: settings.modelOutputInMessagesEnabled || false
      };

      const response = await fetch(`${this.baseUrl}/assistant`, {
        method: 'POST',
        headers: this.getHeaders(apiKey),
        body: JSON.stringify(assistantData),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`VAPI API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const assistant = await response.json();
      
      // Update restaurant with new assistant ID
      await storage.updateRestaurant(restaurantId, {
        vapi_assistant_id: assistant.id
      });

      console.log(`✅ Created VAPI assistant ${assistant.id} for restaurant ${restaurantId}`);
      return assistant;

    } catch (error) {
      console.error('Error creating VAPI assistant:', error);
      throw error;
    }
  }

  /**
   * Update an existing VAPI assistant
   */
  async updateAssistant(assistantId: string, restaurantId: string, settings: Partial<VapiAssistantSettings>): Promise<VapiAssistantResponse | null> {
    if (!this.isConfigured(restaurantId)) {
      console.warn(`VAPI API not configured for restaurant: ${restaurantId}`);
      return null;
    }

    const apiKey = this.getApiKey(restaurantId);

    try {
      const restaurant = await storage.getRestaurant(restaurantId);
      if (!restaurant) {
        throw new Error(`Restaurant ${restaurantId} not found`);
      }

      const updateData: any = {};

      // Update system prompt if provided
      if (settings.systemPrompt) {
        updateData.model = {
          messages: [
            {
              role: "system",
              content: this.generateSystemPrompt(restaurant, settings.systemPrompt)
            }
          ]
        };
      }

      // Update first message if provided
      if (settings.firstMessage) {
        updateData.firstMessage = this.generateFirstMessage(restaurant, settings.firstMessage);
      }

      // Update voice settings if provided
      if (settings.voice) {
        updateData.voice = {
          provider: settings.voice.provider === "11labs" ? "11labs" : "11labs",
          voiceId: settings.voice.voiceId,
          speed: settings.voice.speed || 1.0,
          // Note: VAPI API doesn't support pitch and volume parameters
        };
      }

      // Update other settings
      if (settings.name) updateData.name = settings.name;
      if (settings.endCallMessage) updateData.endCallMessage = settings.endCallMessage;
      if (settings.endCallPhrases) updateData.endCallPhrases = settings.endCallPhrases;
      if (settings.recordingEnabled !== undefined) updateData.recordingEnabled = settings.recordingEnabled;
      if (settings.hipaaEnabled !== undefined) updateData.hipaaEnabled = settings.hipaaEnabled;
      if (settings.silenceTimeoutSeconds) updateData.silenceTimeoutSeconds = settings.silenceTimeoutSeconds;
      if (settings.responseDelaySeconds) updateData.responseDelaySeconds = settings.responseDelaySeconds;
      if (settings.maxDurationSeconds) updateData.maxDurationSeconds = settings.maxDurationSeconds;

      const response = await fetch(`${this.baseUrl}/assistant/${assistantId}`, {
        method: 'PATCH',
        headers: this.getHeaders(apiKey),
        body: JSON.stringify(updateData),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`VAPI API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const assistant = await response.json();
      console.log(`✅ Updated VAPI assistant ${assistantId} for restaurant ${restaurantId}`);
      return assistant;

    } catch (error) {
      console.error('Error updating VAPI assistant:', error);
      throw error;
    }
  }

  /**
   * Get assistant details from VAPI
   */
  async getAssistant(assistantId: string, restaurantId: string): Promise<VapiAssistantResponse | null> {
    if (!this.isConfigured(restaurantId)) {
      return null;
    }

    const apiKey = this.getApiKey(restaurantId);

    try {
      const response = await fetch(`${this.baseUrl}/assistant/${assistantId}`, {
        method: 'GET',
        headers: this.getHeaders(apiKey),
      });

      if (!response.ok) {
        if (response.status === 404) {
          return null; // Assistant not found
        }
        const errorText = await response.text();
        throw new Error(`VAPI API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error getting VAPI assistant:', error);
      return null;
    }
  }

  /**
   * Delete a VAPI assistant
   */
  async deleteAssistant(assistantId: string, restaurantId: string): Promise<boolean> {
    if (!this.isConfigured(restaurantId)) {
      return false;
    }

    const apiKey = this.getApiKey(restaurantId);

    try {
      const response = await fetch(`${this.baseUrl}/assistant/${assistantId}`, {
        method: 'DELETE',
        headers: this.getHeaders(apiKey),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`VAPI API error: ${response.status} ${response.statusText} - ${errorText}`);
      }

      // Clear assistant ID from restaurant
      await storage.updateRestaurant(restaurantId, {
        vapi_assistant_id: null
      });

      console.log(`✅ Deleted VAPI assistant ${assistantId} for restaurant ${restaurantId}`);
      return true;

    } catch (error) {
      console.error('Error deleting VAPI assistant:', error);
      return false;
    }
  }

  /**
   * Generate system prompt with restaurant-specific data
   */
  private generateSystemPrompt(restaurant: any, basePrompt: string): string {
    const businessHours = restaurant.business_hours || {};
    const formatHours = (day: any) => {
      if (!day || !day.open || !day.close) return 'Closed';
      const openTime = this.formatTime(day.open);
      const closeTime = this.formatTime(day.close);
      return `${openTime} - ${closeTime}`;
    };

    const hoursText = `
Monday: ${formatHours(businessHours.monday)}
Tuesday: ${formatHours(businessHours.tuesday)}
Wednesday: ${formatHours(businessHours.wednesday)}
Thursday: ${formatHours(businessHours.thursday)}
Friday: ${formatHours(businessHours.friday)}
Saturday: ${formatHours(businessHours.saturday)}
Sunday: ${formatHours(businessHours.sunday)}`;

    // Replace template variables with actual restaurant data
    return basePrompt
      .replace(/\{\{restaurant\.receptionist_name\}\}/g, restaurant.receptionist_name || 'Sofia')
      .replace(/\{\{restaurant\.name\}\}/g, restaurant.name || 'Restaurant')
      .replace(/\{\{restaurant\.cuisine_type\}\}/g, restaurant.cuisine_type || 'Italian')
      .replace(/\{\{restaurant\.city\}\}/g, restaurant.city || 'City')
      .replace(/\{\{restaurant\.state\}\}/g, restaurant.state || 'State')
      .replace(/\{\{restaurant\.phone\}\}/g, restaurant.phone || 'Phone')
      .replace(/\{\{restaurant\.address\}\}/g, restaurant.address || 'Address')
      .replace(/\{\{restaurant\.max_party_size\}\}/g, String(restaurant.max_party_size || 12))
      .replace(/\{\{restaurant\.business_hours\}\}/g, hoursText)
      .replace(/\{\{restaurant\.accepts_reservations\}\}/g, restaurant.accepts_reservations ? 'true' : 'false')
      .replace(/\{\{restaurant\.accepts_pickup\}\}/g, restaurant.accepts_pickup ? 'true' : 'false');
  }

  /**
   * Generate first message with restaurant-specific data
   */
  private generateFirstMessage(restaurant: any, baseMessage: string): string {
    return baseMessage
      .replace(/\{\{restaurant\.receptionist_name\}\}/g, restaurant.receptionist_name || 'Sofia')
      .replace(/\{\{restaurant\.name\}\}/g, restaurant.name || 'Restaurant')
      .replace(/\{\{restaurant\.cuisine_type\}\}/g, restaurant.cuisine_type || 'Italian')
      .replace(/\{\{restaurant\.city\}\}/g, restaurant.city || 'City')
      .replace(/\{\{restaurant\.state\}\}/g, restaurant.state || 'State');
  }

  /**
   * Format time from 24-hour to 12-hour format
   */
  private formatTime(time: number): string {
    if (time === 24) return '12:00 AM';
    if (time === 0) return '12:00 AM';
    if (time === 12) return '12:00 PM';
    if (time < 12) return `${Math.floor(time)}:${time % 1 === 0.5 ? '30' : '00'} AM`;
    return `${Math.floor(time) - 12}:${time % 1 === 0.5 ? '30' : '00'} PM`;
  }

  /**
   * Get default assistant settings for a restaurant
   */
  getDefaultSettings(restaurant: any): VapiAssistantSettings {
    return {
      name: `${restaurant.name} Voice Assistant`,
      systemPrompt: `You are {{restaurant.receptionist_name}}, the warm and experienced receptionist at {{restaurant.name}} in {{restaurant.city}}, {{restaurant.state}}.

# Your Role
- Provide excellent customer service with genuine {{restaurant.cuisine_type}} hospitality
- Handle reservations, pickup orders, and general inquiries
- Be warm, welcoming, and charming in every interaction

# Restaurant Information
- Name: {{restaurant.name}}
- Location: {{restaurant.city}}, {{restaurant.state}}
- Phone: {{restaurant.phone}}
- Cuisine: {{restaurant.cuisine_type}}
- Max Party Size: {{restaurant.max_party_size}} (transfer to manager for larger groups)
- Accepts Reservations: {{restaurant.accepts_reservations}}
- Accepts Pickup Orders: {{restaurant.accepts_pickup}}

# Business Hours
{{restaurant.business_hours}}

# Guidelines
- Always greet warmly with your name and restaurant name
- Confirm details carefully for reservations and orders
- For large parties (over {{restaurant.max_party_size}}), connect with manager
- Keep responses natural and conversational
- If unsure about anything, politely ask for clarification`,

      firstMessage: "Hello! Thank you for calling {{restaurant.name}}. This is {{restaurant.receptionist_name}}. How may I help you today?",

      voice: {
        provider: "11labs",
        voiceId: "XrExE9yKIg1WjnnlVkGX", // Matilda - Professional Female (eleven_multilingual_v2 model)
        speed: 1.0,
        // Note: VAPI API doesn't support pitch and volume parameters
      },

      model: {
        provider: "openai",
        model: "gpt-4o",
        temperature: 0.7,
        maxTokens: 300,
      },

      transcriber: {
        provider: "deepgram",
        model: "nova-2",
        language: "en",
      },

      endCallMessage: "Thank you for calling {{restaurant.name}}. Have a wonderful day!",
      endCallPhrases: ["goodbye", "thank you", "bye", "have a good day"],
      recordingEnabled: true,
      hipaaEnabled: false,
      silenceTimeoutSeconds: 30,
      responseDelaySeconds: 0.4,
      maxDurationSeconds: 1800, // 30 minutes
    };
  }
}

export const vapiApi = new VapiApiService();