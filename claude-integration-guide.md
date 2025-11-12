# Claude Project Integration Guide

## Available API Endpoints

Your Replit backend provides these authenticated endpoints that your Claude project can consume:

### Authentication
All API requests require this header:
```
Authorization: Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a
```

### Base URL
```
https://[your-replit-url].replit.dev
```

### Core Restaurant APIs

#### 1. Restaurant Information
- `GET /api/restaurants` - List all restaurants
- `GET /api/restaurants/{id}` - Get specific restaurant details
- `GET /api/restaurants/{id}/metrics` - Restaurant performance metrics

#### 2. Menu Management  
- `GET /api/restaurants/{id}/menu` - Get full menu with food types
- `POST /api/menu/match` - Search menu items by food type, name, or category
- `GET /api/menu/categories` - Get menu categories
- `PATCH /api/menu/items/{id}` - Update menu item

#### 3. Orders & Reservations
- `GET /api/restaurants/{id}/orders` - Get pickup orders
- `POST /api/restaurants/{id}/orders` - Create new order
- `GET /api/restaurants/{id}/reservations` - Get reservations
- `POST /api/restaurants/{id}/reservations` - Create reservation

#### 4. Voice AI & Analytics
- `GET /api/restaurants/{id}/activity` - Call activity data
- `GET /api/restaurants/{id}/conversation-stats` - Voice interaction stats

## Integration Options

### Option 1: API Consumer
Your Claude project can call these APIs to:
- Get menu data with food types for intelligent recommendations
- Access real-time reservation and order data
- Retrieve restaurant information and metrics

### Option 2: Add Claude to This Dashboard
We can integrate Claude API directly into this restaurant platform for:
- Enhanced customer service AI
- Menu recommendation engine
- Order assistance

### Option 3: Real-time Data Sharing
Set up webhooks or WebSocket connections for:
- Live order updates to your Claude project
- Real-time menu changes
- Customer interaction data

## Sample Integration Code

### JavaScript/Node.js Example
```javascript
const API_KEY = 'api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a';
const BASE_URL = 'https://your-replit-url.replit.dev';

// Get menu with food types
async function getMenu(restaurantId) {
  const response = await fetch(`${BASE_URL}/api/restaurants/${restaurantId}/menu`, {
    headers: { 'Authorization': `Bearer ${API_KEY}` }
  });
  return response.json();
}

// Search menu by food type
async function searchByFoodType(query) {
  const response = await fetch(`${BASE_URL}/api/menu/match`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      query: query,
      restaurantId: 'rothschilds_main',
      matchType: 'food_type'
    })
  });
  return response.json();
}
```

### Python Example
```python
import requests

API_KEY = 'api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a'
BASE_URL = 'https://your-replit-url.replit.dev'

headers = {'Authorization': f'Bearer {API_KEY}'}

# Get restaurant data
def get_restaurant_data(restaurant_id):
    response = requests.get(f'{BASE_URL}/api/restaurants/{restaurant_id}', headers=headers)
    return response.json()

# Create reservation via Claude
def create_reservation(restaurant_id, reservation_data):
    response = requests.post(
        f'{BASE_URL}/api/restaurants/{restaurant_id}/reservations',
        headers={**headers, 'Content-Type': 'application/json'},
        json=reservation_data
    )
    return response.json()
```

## What type of integration are you looking for?
1. **API Consumer**: Your Claude project calls these APIs
2. **Claude Integration**: Add Claude AI capabilities to this dashboard  
3. **Bidirectional**: Both projects share data in real-time
4. **Specific Use Case**: Tell me what you want your Claude project to do with this restaurant data