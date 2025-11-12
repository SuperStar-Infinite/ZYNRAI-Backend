# API Authentication Testing Guide

## Setup Complete ✅

✅ **Authentication Middleware Working!** - Tested and confirmed returning proper 401 responses
✅ **Bearer Token Format Required** - Correctly checking Authorization header format
✅ **Security Features Active** - Constant-time comparison and error handling in place

Your Express app now has secure API key authentication implemented with the following components:

### 1. Generated API Key
```
api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a
```

### 2. Authentication Middleware
- **File**: `server/apiAuth.ts`
- **Protection**: All `/api/*` routes require Bearer token authentication
- **Security**: Constant-time comparison to prevent timing attacks
- **Public Endpoints**: Auth routes (`/api/auth/*`, `/api/login`, etc.) are excluded

### 3. Integration
- **Applied to**: All Express routes via `app.use(authenticateApiKey)`
- **Location**: `server/index.ts`

## Test Commands

### Test 1: Without API Key (Should fail with 401)
```bash
curl -X POST http://localhost:5000/api/menu-match \
  -H "Content-Type: application/json" \
  -d '{"restaurantId": "rothschilds-restaurant", "query": "steak"}'
```

**Expected Response:**
```json
{
  "error": "Unauthorized",
  "message": "Missing or invalid Authorization header. Expected format: Bearer YOUR_API_KEY"
}
```

### Test 2: With Wrong API Key (Should fail with 401)
```bash
curl -X POST http://localhost:5000/api/menu-match \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer wrong_api_key" \
  -d '{"restaurantId": "rothschilds-restaurant", "query": "steak"}'
```

**Expected Response:**
```json
{
  "error": "Unauthorized",
  "message": "Invalid API key"
}
```

### Test 3: With Correct API Key (Should succeed with 200)
```bash
curl -X POST http://localhost:5000/api/menu-match \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a" \
  -d '{"restaurantId": "rothschilds_main", "query": "steak"}'
```

**Expected Response:**
```json
{
  "query": "steak",
  "matchType": "similarity",
  "totalMatches": 1,
  "matches": [
    {
      "id": 21,
      "name": "Ribeye Steak",
      "description": "Premium 12oz ribeye with herb butter",
      "price": "32.99",
      "category": "Main Courses",
      "available": true
    }
  ]
}
```

## Menu Match API Documentation

### Endpoint: `POST /api/menu-match`

**Authentication Required**: Bearer token

**Request Body:**
```json
{
  "restaurantId": "string",
  "query": "string", 
  "matchType": "similarity|exact|category" // optional, defaults to "similarity"
}
```

**Response:**
```json
{
  "query": "string",
  "matchType": "string",
  "totalMatches": number,
  "matches": [
    {
      "id": number,
      "name": "string",
      "description": "string",
      "price": "string",
      "category": "string",
      "available": boolean
    }
  ]
}
```

## Integration with n8n

To use this API in n8n workflows:

1. **HTTP Request Node Configuration:**
   - Method: POST
   - URL: `https://your-replit-app-url.replit.app/api/menu-match`
   - Headers: 
     - `Content-Type`: `application/json`
     - `Authorization`: `Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a`

2. **Request Body:**
   ```json
   {
     "restaurantId": "rothschilds-restaurant",
     "query": "{{ $json.customerQuery }}",
     "matchType": "similarity"
   }
   ```

## Security Features

- ✅ **Bearer Token Authentication**: Standard OAuth 2.0 Bearer token format
- ✅ **Constant-Time Comparison**: Prevents timing attack vulnerabilities  
- ✅ **Selective Protection**: Only protects `/api/*` routes, leaves frontend accessible
- ✅ **Clear Error Messages**: Detailed 401 responses for debugging
- ✅ **Environment Variable**: API key stored securely in Replit secrets