# Supabase Restaurant Table Verification

## Local Database vs Supabase Interface Comparison

### ✅ Local Database Fields (PostgreSQL)
```sql
-- All fields currently in local restaurants table:
id                  text PRIMARY KEY
name                text NOT NULL
vapi_phone_id       text NOT NULL UNIQUE
phone               text
address             text  
city                text
state               text
cuisine_type        text DEFAULT 'Italian'
receptionist_name   text DEFAULT 'Sofia'
accepts_reservations boolean DEFAULT true
accepts_pickup      boolean DEFAULT true
business_hours      jsonb
max_party_size      integer DEFAULT 12
-- ... (additional AI and config fields)
```

### ✅ Supabase Interface Fields (SupabaseRestaurant)
```typescript
interface SupabaseRestaurant {
  id: string;
  name: string;
  vapi_phone_id: string;  // Required field in Supabase
  
  // Location & Contact Information (for VAPI template variables)
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  cuisine_type?: string;
  
  // VAPI Voice Assistant Configuration
  receptionist_name?: string;
  
  created_at?: string;
  updated_at?: string;
}
```

## ✅ Field Alignment Analysis

| VAPI Template Variable | Local DB Field | Supabase Interface | Status |
|----------------------|----------------|-------------------|---------|
| `{{restaurant.receptionist_name}}` | `receptionist_name` | ✅ `receptionist_name?` | ✅ ALIGNED |
| `{{restaurant.name}}` | `name` | ✅ `name` | ✅ ALIGNED |
| `{{restaurant.phone}}` | `phone` | ✅ `phone?` | ✅ ALIGNED |
| `{{restaurant.address}}` | `address` | ✅ `address?` | ✅ ALIGNED |
| `{{restaurant.city}}` | `city` | ✅ `city?` | ✅ ALIGNED |
| `{{restaurant.state}}` | `state` | ✅ `state?` | ✅ ALIGNED |
| `{{restaurant.cuisine_type}}` | `cuisine_type` | ✅ `cuisine_type?` | ✅ ALIGNED |
| `{{restaurant.vapi_phone_id}}` | `vapi_phone_id` | ✅ `vapi_phone_id` | ✅ ALIGNED |

## ⚠️ Missing in Supabase Interface

These local database fields are NOT currently synced to Supabase:

| Local DB Field | Purpose | Should Add to Supabase? |
|----------------|---------|-------------------------|
| `max_party_size` | Large party logic in VAPI | ✅ **YES** - Used in template |
| `business_hours` | Hours logic in VAPI | ✅ **YES** - Used in template |
| `accepts_reservations` | Business capability | ✅ **YES** - Used in template |
| `accepts_pickup` | Business capability | ✅ **YES** - Used in template |

## Recommendation

Update the SupabaseRestaurant interface to include ALL VAPI template variables:

```typescript
export interface SupabaseRestaurant {
  id: string;
  name: string;
  vapi_phone_id: string;
  
  // Location & Contact Information
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  cuisine_type?: string;
  
  // VAPI Voice Assistant Configuration
  receptionist_name?: string;
  
  // Business Configuration (MISSING - SHOULD ADD)
  max_party_size?: number;
  business_hours?: any; // JSON object
  accepts_reservations?: boolean;
  accepts_pickup?: boolean;
  
  created_at?: string;
  updated_at?: string;
}
```

This ensures complete VAPI template variable availability in Supabase for multi-restaurant deployment.