# VAPI Integration Setup Guide

## What I've Built

Your restaurant management platform now has complete VAPI integration for real-time call logging! Here's what's been implemented:

### 1. Database Schema
- ✅ `call_activities` table created to store all VAPI call data
- ✅ Links to restaurants via `restaurant_id` 
- ✅ Stores transcripts, sentiment, cost, duration, and call outcomes

### 2. VAPI Service Layer
- ✅ `server/vapi.ts` - Processes VAPI webhook events
- ✅ Maps phone IDs to restaurants (Rothschild's: `ph_rothschilds_actual_vapi_id`)
- ✅ Extracts call intent (reservation, pickup order, inquiry)
- ✅ Analyzes success/failure and sentiment
- ✅ Stores structured call data in database

### 3. Webhook Endpoints
- ✅ `POST /api/vapi/webhook` - Production webhook for VAPI
- ✅ `POST /api/vapi/test-webhook` - Test endpoint for simulation
- ✅ Real-time call activity updates

### 4. Updated Frontend
- ✅ Call Activity page now shows real database data
- ✅ No more mock data - everything comes from VAPI calls
- ✅ Displays transcripts, sentiment, duration, and call costs

## Quick Test

To see it working immediately:

1. **Simulate a Call**: 
   ```bash
   curl -X POST http://localhost:5000/api/vapi/test-webhook
   ```

2. **View Results**: Go to Rothschild's → Call Activity page
   - You'll see the test call appear in real-time
   - Complete with transcript, sentiment, and details

## VAPI Configuration Steps

To connect your real VAPI account:

### Step 1: Get Your VAPI API Key
1. Log into your VAPI dashboard
2. Go to Settings → API Keys
3. Copy your API key

### Step 2: Set Environment Variable
Add to your environment (or `.env` file):
```
VAPI_API_KEY=your_vapi_api_key_here
```

### Step 3: Configure Webhook in VAPI
1. In your VAPI dashboard, go to Phone Numbers
2. Find your Rothschild's phone number
3. Set webhook URL to: `https://your-replit-url.replit.app/api/vapi/webhook`
4. Enable "End of Call Report" events

### Step 4: Verify Phone ID Mapping
The system expects your VAPI phone ID to be `ph_rothschilds_actual_vapi_id`. If it's different:

1. Check your phone ID in VAPI dashboard
2. Update the mapping in `server/vapi.ts`:
   ```typescript
   const PHONE_ID_TO_RESTAURANT: Record<string, string> = {
     'your_actual_phone_id_here': 'rothschilds-restaurant',
   };
   ```

## How It Works

1. **Customer calls** your restaurant number (managed by VAPI)
2. **VAPI AI handles** the conversation (reservations, orders, inquiries)
3. **When call ends**, VAPI sends webhook to your platform
4. **System processes** the call data:
   - Determines call type (reservation/order/inquiry)
   - Extracts outcome (successful/incomplete)
   - Analyzes customer sentiment
   - Stores everything in database
5. **Call Activity page** updates in real-time with new calls

## Call Types Detected

- **Reservations**: Table bookings, party size, date/time
- **Pickup Orders**: Food orders, totals, pickup times  
- **Inquiries**: Menu questions, hours, location info
- **General**: Any other customer interactions

## Data Captured

- Complete conversation transcript
- Call duration and cost
- Customer phone number
- Sentiment analysis (excellent/good/fair/poor)
- Structured data (party size, order total, etc.)
- Success/failure outcomes
- Recording URLs (if enabled)

Your system is now ready for live VAPI integration! Test with the simulation endpoint first, then configure your real VAPI webhook.