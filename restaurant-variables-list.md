# Complete Restaurant Variables for VAPI Templates

## Core Identity Variables
| Variable | Current Value | Purpose |
|----------|---------------|---------|
| `{{restaurant.receptionist_name}}` | "Sofia" | AI assistant's name in greetings |
| `{{restaurant.name}}` | "Rothschild's Italian Restaurant" | Restaurant name for all references |
| `{{restaurant.cuisine_type}}` | "Italian" | Cuisine type for hospitality style |

## Location & Contact Variables
| Variable | Current Value | Purpose |
|----------|---------------|---------|
| `{{restaurant.city}}` | "Corona del Mar" | City for location context |
| `{{restaurant.state}}` | "California" | State for location context |
| `{{restaurant.phone}}` | "(949) 555-0123" | Restaurant contact number |
| `{{restaurant.address}}` | "123 Main Street" | Street address |

## Business Logic Variables
| Variable | Current Value | Purpose |
|----------|---------------|---------|
| `{{restaurant.max_party_size}}` | 12 | Large party transfer logic |
| `{{restaurant.business_hours}}` | JSON object | Closed time responses |
| `{{restaurant.accepts_reservations}}` | true | Reservation capability |
| `{{restaurant.accepts_pickup}}` | true | Pickup order capability |

## Technical Integration Variables
| Variable | Current Value | Purpose |
|----------|---------------|---------|
| `{{restaurant.vapi_phone_id}}` | "03ebdbb0-6a1f-4891-9f59-c3a3a94a4d01" | VAPI phone system ID |

## AI Personality Variables (Optional)
| Variable | Current Value | Purpose |
|----------|---------------|---------|
| `{{restaurant.ai_voice}}` | "sophia" | Voice model selection |
| `{{restaurant.ai_tone}}` | "professional" | Conversation tone |
| `{{restaurant.ai_formality}}` | "professional" | Formality level |
| `{{restaurant.ai_humor_level}}` | 3 | Humor intensity (1-5) |

## Template Usage Examples

### Basic Greeting
```
"Hello, thank you for calling {{restaurant.name}}! This is {{restaurant.receptionist_name}}."
```
**Result:** "Hello, thank you for calling Rothschild's Italian Restaurant! This is Sofia."

### Location Context
```
"You are {{restaurant.receptionist_name}}, the warm receptionist at {{restaurant.name}} in {{restaurant.city}}, {{restaurant.state}}."
```
**Result:** "You are Sofia, the warm receptionist at Rothschild's Italian Restaurant in Corona del Mar, California."

### Hospitality Style
```
"You embody genuine {{restaurant.cuisine_type}} hospitality - warm, welcoming, and charming."
```
**Result:** "You embody genuine Italian hospitality - warm, welcoming, and charming."

### Large Party Logic
```
"For your group of [X], I'd love to connect you with our manager..."
```
**Triggers when:** Party size > {{restaurant.max_party_size}} (12)

### Business Capability Checks
```javascript
if ({{restaurant.accepts_reservations}}) {
  // Handle reservation requests
}
if ({{restaurant.accepts_pickup}}) {
  // Handle pickup orders
}
```

## Full Variable List for Template Replacement

Copy these variables for use in VAPI prompt templates:

```
{{restaurant.receptionist_name}}
{{restaurant.name}}
{{restaurant.cuisine_type}}
{{restaurant.city}}
{{restaurant.state}}
{{restaurant.phone}}
{{restaurant.address}}
{{restaurant.max_party_size}}
{{restaurant.business_hours}}
{{restaurant.accepts_reservations}}
{{restaurant.accepts_pickup}}
{{restaurant.vapi_phone_id}}
{{restaurant.ai_voice}}
{{restaurant.ai_tone}}
{{restaurant.ai_formality}}
{{restaurant.ai_humor_level}}
```

All these variables are automatically populated from the Supabase restaurant table, making VAPI prompts completely duplicatable across multiple restaurants.