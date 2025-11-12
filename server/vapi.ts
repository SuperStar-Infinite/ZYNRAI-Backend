import { storage } from "./storage";

// VAPI webhook event types
export interface VapiCallEvent {
  message: {
    type: string;
    call: {
      id: string;
      phoneNumberId: string;
      status: string;
      startedAt?: string;
      endedAt?: string;
      cost?: number;
      costBreakdown?: any;
      transcript?: string;
      recordingUrl?: string;
      summary?: string;
      analysis?: {
        sentiment?: string;
        successEvaluation?: string;
        structuredData?: any;
      };
      customer?: {
        number: string;
      };
    };
  };
}

export interface ProcessedCallActivity {
  id: string;
  type: string;
  summary: string;
  details: string;
  phone: string;
  duration: string;
  status: string;
  time: string;
  customer_sentiment?: string;
  transcript?: string;
  vapi_call_id: string;
  restaurant_id: string;
  cost?: number;
  recording_url?: string;
}

// Map VAPI phone IDs to restaurant IDs (fallback for legacy support)
const PHONE_ID_TO_RESTAURANT: Record<string, string> = {
  '03ebdbb0-6a1f-4891-9f59-c3a3a94a4d01': 'rothschilds_main', // Actual VAPI phone ID from database
  'ph_rothschilds_actual_vapi_id': 'rothschilds_main',
  'rothschilds_main': 'rothschilds_main',
};

export class VapiService {
  
  /**
   * Process VAPI webhook events and store call activities
   */
  async processWebhookEvent(event: VapiCallEvent, restaurantId?: string | null): Promise<ProcessedCallActivity | null> {
    try {
      const { message } = event;
      const { call } = message;
      
      // Use provided restaurant ID or fall back to phone ID mapping
      const finalRestaurantId = restaurantId || PHONE_ID_TO_RESTAURANT[call.phoneNumberId];
      if (!finalRestaurantId) {
        console.warn(`Unknown phone ID: ${call.phoneNumberId}, no restaurant ID provided`);
        return null;
      }

      // Only process completed calls
      if (call.status !== 'ended' || !call.endedAt) {
        return null;
      }

      const duration = this.calculateDuration(call.startedAt, call.endedAt);
      const activity = this.extractActivityFromCall(call, finalRestaurantId, duration);
      
      // Store call activity
      await this.storeCallActivity(activity);
      
      // Create actual reservations/orders if call was successful
      await this.processSuccessfulCall(activity, call);
      
      return activity;
      
    } catch (error) {
      console.error('Error processing VAPI webhook:', error);
      return null;
    }
  }

  /**
   * Extract meaningful activity information from VAPI call data
   */
  private extractActivityFromCall(call: any, restaurantId: string, duration: string): ProcessedCallActivity {
    const structuredData = call.analysis?.structuredData || {};
    const transcript = call.transcript || '';
    
    // Determine call type and outcome from analysis
    let type = 'inquiry';
    let status = 'completed';
    let summary = 'General inquiry';
    let details = transcript ? transcript.substring(0, 200) + '...' : 'No transcript available';

    // Parse structured data to determine call type
    if (structuredData.intent) {
      switch (structuredData.intent.toLowerCase()) {
        case 'reservation':
        case 'booking':
          type = 'reservation';
          status = structuredData.outcome === 'successful' ? 'booked' : 'incomplete';
          summary = structuredData.outcome === 'successful' 
            ? `Reservation booked for ${structuredData.guests || 'unknown'} guests`
            : 'Reservation inquiry - incomplete';
          break;
        case 'order':
        case 'pickup':
        case 'takeout':
          type = 'pickup_order';
          status = structuredData.outcome === 'successful' ? 'successful' : 'incomplete';
          summary = structuredData.outcome === 'successful'
            ? `Pickup order placed - $${structuredData.total || 'unknown'}`
            : 'Pickup order inquiry - incomplete';
          break;
        case 'menu':
        case 'hours':
        case 'location':
        case 'info':
          type = 'inquiry';
          status = 'info_only';
          summary = `Information request - ${structuredData.topic || 'general'}`;
          break;
      }
    }

    return {
      id: `vapi_${call.id}`,
      type,
      summary,
      details,
      phone: call.customer?.number || 'Unknown',
      duration,
      status,
      time: call.endedAt,
      customer_sentiment: call.analysis?.sentiment,
      transcript: call.transcript,
      vapi_call_id: call.id,
      restaurant_id: restaurantId,
      cost: call.cost,
      recording_url: call.recordingUrl,
    };
  }

  /**
   * Calculate call duration in human-readable format
   */
  private calculateDuration(startedAt?: string, endedAt?: string): string {
    if (!startedAt || !endedAt) return '0:00';
    
    const start = new Date(startedAt);
    const end = new Date(endedAt);
    const durationMs = end.getTime() - start.getTime();
    const durationSeconds = Math.floor(durationMs / 1000);
    
    const minutes = Math.floor(durationSeconds / 60);
    const seconds = durationSeconds % 60;
    
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }

  /**
   * Store call activity in database
   */
  private async storeCallActivity(activity: ProcessedCallActivity): Promise<void> {
    try {
      const { storage } = await import('./storage');
      
      const insertData = {
        id: activity.id,
        restaurant_id: activity.restaurant_id,
        vapi_call_id: activity.vapi_call_id,
        type: activity.type,
        summary: activity.summary,
        details: activity.details,
        phone: activity.phone,
        duration: activity.duration,
        status: activity.status,
        customer_sentiment: activity.customer_sentiment,
        transcript: activity.transcript,
        cost: activity.cost?.toString(),
        recording_url: activity.recording_url,
      };
      
      await storage.createCallActivity(insertData);
      console.log('Successfully stored call activity:', activity.id);
    } catch (error) {
      console.error('Error storing call activity:', error);
      throw error;
    }
  }

  /**
   * Get VAPI configuration for making API calls
   */
  getVapiConfig() {
    return {
      apiKey: process.env.VAPI_API_KEY,
      baseUrl: 'https://api.vapi.ai',
    };
  }

  /**
   * Fetch call logs directly from VAPI API
   */
  async fetchCallLogsFromVapi(phoneNumberId: string, limit = 100): Promise<any[]> {
    try {
      const config = this.getVapiConfig();
      if (!config.apiKey) {
        console.warn('VAPI_API_KEY not configured');
        return [];
      }

      const response = await fetch(`${config.baseUrl}/call?assistantId=${phoneNumberId}&limit=${limit}`, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.error('Failed to fetch VAPI call logs:', response.status, response.statusText);
        return [];
      }

      const callLogs = await response.json();
      console.log(`Fetched ${callLogs.length} call logs from VAPI`);
      return callLogs;
    } catch (error) {
      console.error('Error fetching VAPI call logs:', error);
      return [];
    }
  }

  /**
   * Sync call logs from VAPI to local database
   */
  async syncCallLogsFromVapi(restaurantId: string, phoneNumberId: string): Promise<number> {
    try {
      const { storage } = await import('./storage');
      const vapiCallLogs = await this.fetchCallLogsFromVapi(phoneNumberId);
      
      let syncedCount = 0;
      
      for (const callLog of vapiCallLogs) {
        // Check if we already have this call
        const existingCall = await storage.getCallActivity(`vapi_${callLog.id}`);
        if (existingCall) {
          continue; // Skip if already exists
        }

        // Convert VAPI call log to our format
        const activity = this.convertVapiCallToActivity(callLog, restaurantId);
        if (activity) {
          await this.storeCallActivity(activity);
          syncedCount++;
        }
      }

      console.log(`Synced ${syncedCount} new call logs from VAPI`);
      return syncedCount;
    } catch (error) {
      console.error('Error syncing call logs from VAPI:', error);
      return 0;
    }
  }

  /**
   * Convert VAPI call log format to our internal format
   */
  private convertVapiCallToActivity(vapiCall: any, restaurantId: string): ProcessedCallActivity | null {
    try {
      if (vapiCall.status !== 'ended') {
        return null; // Only process completed calls
      }

      const duration = this.calculateDuration(vapiCall.startedAt, vapiCall.endedAt);
      
      // Extract call details from VAPI format
      let type = 'inquiry';
      let status = 'completed';
      let summary = 'Customer inquiry';
      
      // Analyze transcript or metadata to determine call type
      const transcript = vapiCall.transcript || '';
      const lowerTranscript = transcript.toLowerCase();
      
      if (lowerTranscript.includes('reservation') || lowerTranscript.includes('table') || lowerTranscript.includes('book')) {
        type = 'reservation';
        status = 'booked';
        summary = 'Reservation inquiry';
      } else if (lowerTranscript.includes('order') || lowerTranscript.includes('pickup') || lowerTranscript.includes('takeout')) {
        type = 'pickup_order';
        status = 'successful';
        summary = 'Pickup order placed';
      }

      return {
        id: `vapi_${vapiCall.id}`,
        type,
        summary,
        details: transcript ? transcript.substring(0, 200) + '...' : 'No transcript available',
        phone: vapiCall.customer?.number || 'Unknown',
        duration,
        status,
        time: vapiCall.endedAt,
        customer_sentiment: this.analyzeSentiment(transcript),
        transcript: vapiCall.transcript,
        vapi_call_id: vapiCall.id,
        restaurant_id: restaurantId,
        cost: vapiCall.cost,
        recording_url: vapiCall.recordingUrl,
      };
    } catch (error) {
      console.error('Error converting VAPI call to activity:', error);
      return null;
    }
  }

  /**
   * Simple sentiment analysis based on transcript content
   */
  private analyzeSentiment(transcript: string): string {
    if (!transcript) return 'unknown';
    
    const positive = ['thank', 'great', 'perfect', 'excellent', 'wonderful', 'love'];
    const negative = ['bad', 'terrible', 'awful', 'worst', 'hate', 'disappointed'];
    
    const lowerTranscript = transcript.toLowerCase();
    const positiveCount = positive.filter(word => lowerTranscript.includes(word)).length;
    const negativeCount = negative.filter(word => lowerTranscript.includes(word)).length;
    
    if (positiveCount > negativeCount && positiveCount > 0) return 'excellent';
    if (negativeCount > positiveCount && negativeCount > 0) return 'poor';
    return 'good';
  }

  /**
   * Process successful calls to create actual reservations/orders
   */
  private async processSuccessfulCall(activity: ProcessedCallActivity, call: any): Promise<void> {
    try {
      const { storage } = await import('./storage');
      const structuredData = call.analysis?.structuredData || {};

      if (activity.type === 'reservation' && activity.status === 'booked' && structuredData.outcome === 'successful') {
        // Create reservation from structured data
        const reservationData = {
          restaurant_id: activity.restaurant_id,
          name: structuredData.customerName || 'Phone Customer',
          phone: activity.phone,
          date_time: structuredData.dateTime ? new Date(structuredData.dateTime) : new Date(Date.now() + 2 * 60 * 60 * 1000), // Default to 2 hours from now
          guests: parseInt(structuredData.guests) || 2,
          notes: `Reservation booked via phone call. Call ID: ${activity.vapi_call_id}`,
          status: 'booked',
        };

        await storage.createReservation(reservationData);
        console.log('Created reservation from VAPI call:', activity.vapi_call_id);
      }

      if (activity.type === 'pickup_order' && activity.status === 'successful' && structuredData.outcome === 'successful') {
        // Create pickup order from structured data
        const orderData = {
          restaurant_id: activity.restaurant_id,
          name: structuredData.customerName || 'Phone Customer',
          phone: activity.phone,
          pickup_time: structuredData.pickupTime ? new Date(structuredData.pickupTime) : new Date(Date.now() + 30 * 60 * 1000), // Default to 30 mins from now
          items: structuredData.items || [],
          total_amount: structuredData.total ? structuredData.total.toString() : null,
          special_instructions: structuredData.specialInstructions || `Order placed via phone call. Call ID: ${activity.vapi_call_id}`,
          status: 'confirmed',
        };

        await storage.createPickupOrder(orderData);
        console.log('Created pickup order from VAPI call:', activity.vapi_call_id);
      }
    } catch (error) {
      console.error('Error processing successful call:', error);
      // Don't throw - we still want the call activity to be stored
    }
  }

  /**
   * Verify webhook signature (if VAPI provides one)
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    // TODO: Implement signature verification if VAPI provides webhook signatures
    return true;
  }
}