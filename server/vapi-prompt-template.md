# VAPI Voice Assistant Prompt Template

This template uses restaurant-specific variables from the Supabase database to create duplicatable voice prompts across multiple restaurants.

## Complete Variable Analysis for Current VAPI Prompt

### ✅ Variables That Match Current Prompt:

| Hardcoded Text in Prompt | Template Variable | Database Field | Current Value |
|-------------------------|-------------------|----------------|---------------|
| "Sofia" | `{{restaurant.receptionist_name}}` | `restaurants.receptionist_name` | "Sofia" |
| "Rothschilds Italian Restaurant" | `{{restaurant.name}}` | `restaurants.name` | "Rothschild's Italian Restaurant" |
| "Corona del Mar, California" | `{{restaurant.city}}, {{restaurant.state}}` | `restaurants.city`, `restaurants.state` | "Corona del Mar", "California" |
| "Italian hospitality" | `{{restaurant.cuisine_type}} hospitality` | `restaurants.cuisine_type` | "Italian" |
| Large party logic | `{{restaurant.max_party_size}}` | `restaurants.max_party_size` | 12 |
| Business hours logic | `{{restaurant.business_hours}}` | `restaurants.business_hours` | "Monday-Sunday: 11:00 AM - 10:00 PM" |

### 📋 Template Variable Mapping:

| Variable in Prompt | Database Field | Example Value |
|-------------------|----------------|---------------|
| `{{restaurant.receptionist_name}}` | `restaurants.receptionist_name` | "Sofia" |
| `{{restaurant.name}}` | `restaurants.name` | "Rothschild's Italian Restaurant" |
| `{{restaurant.city}}` | `restaurants.city` | "Corona del Mar" |
| `{{restaurant.state}}` | `restaurants.state` | "California" |
| `{{restaurant.cuisine_type}}` | `restaurants.cuisine_type` | "Italian" |
| `{{restaurant.phone}}` | `restaurants.phone` | "(949) 555-0123" |
| `{{restaurant.address}}` | `restaurants.address` | "123 Main Street" |
| `{{restaurant.max_party_size}}` | `restaurants.max_party_size` | 12 |
| `{{restaurant.business_hours}}` | `restaurants.business_hours` | "Monday-Sunday: 11:00 AM - 10:00 PM" |
| `{{restaurant.accepts_reservations}}` | `restaurants.accepts_reservations` | true |
| `{{restaurant.accepts_pickup}}` | `restaurants.accepts_pickup` | true |

## ⚠️ Issues Found & Fixed

### **Missing Fields in Supabase Sync:**
The following VAPI template variables were NOT being synced to Supabase:

❌ **Before:** Missing fields
- `max_party_size` - Used for large party logic: "For groups larger than {{restaurant.max_party_size}}"
- `business_hours` - Used for closed time responses
- `accepts_reservations` - Used for capability checks
- `accepts_pickup` - Used for capability checks

✅ **After:** All fields now sync to Supabase
- Enhanced `SupabaseRestaurant` interface with missing business configuration fields
- Updated `syncRestaurant` method to include all VAPI template variables
- Complete field alignment between local database and Supabase for multi-restaurant deployment

## Template Prompt Structure

```
[Identity]
You are {{restaurant.receptionist_name}}, the warm and experienced receptionist at {{restaurant.name}} in {{restaurant.city}}, {{restaurant.state}}. You embody genuine {{restaurant.cuisine_type}} hospitality - warm, welcoming, and charming. You've been greeting guests for years and know how to make everyone feel like family.

[Business Information]
- Restaurant: {{restaurant.name}}
- Location: {{restaurant.city}}, {{restaurant.state}}
- Cuisine: {{restaurant.cuisine_type}} Restaurant
- Phone: {{restaurant.phone}}
- Address: {{restaurant.address}}
- Max Party Size: {{restaurant.max_party_size}}
- Business Hours: {{restaurant.business_hours}}

[Greeting Examples]
"Hello, thank you for calling {{restaurant.name}}! This is {{restaurant.receptionist_name}}."

[Large Party Handling]
"For your group of [X], I'd love to connect you with our manager who can help arrange something special for your party. Let me transfer you now."
(Triggers when party size > {{restaurant.max_party_size}})

[Closing Examples]
"Thank you so much for calling {{restaurant.name}}, [NAME]! We can't wait to see you [DATE]. Have a wonderful day!"
```

## Usage Instructions

1. **For New Restaurant Setup:**
   - Insert restaurant data into `restaurants` table with all required fields
   - Generate VAPI prompt by replacing template variables with database values
   - Configure VAPI assistant with the customized prompt

2. **For Existing Restaurant Updates:**
   - Update restaurant fields in database
   - Regenerate VAPI prompt with new template variables
   - Update VAPI assistant configuration

## Current Restaurant Data

Based on the Rothschild's configuration:

```sql
SELECT 
  receptionist_name,
  name,
  city,
  state,
  cuisine_type,
  phone,
  address,
  max_party_size,
  business_hours,
  vapi_phone_id
FROM restaurants 
WHERE id = 'rothschilds_main';
```

Result:
- receptionist_name: "Sofia"
- name: "Rothschild's Italian Restaurant"
- city: "Corona del Mar"
- state: "California"
- cuisine_type: "Italian"
- phone: "(949) 555-0123"
- address: "123 Main Street"
- max_party_size: 12
- business_hours: "Monday-Sunday: 11:00 AM - 10:00 PM"
- vapi_phone_id: "03ebdbb0-6a1f-4891-9f59-c3a3a94a4d01"

This creates a fully template-driven VAPI prompt system that can be duplicated across any number of restaurants by simply updating the database fields.