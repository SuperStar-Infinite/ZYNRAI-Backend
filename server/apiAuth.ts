import type { Request, Response, NextFunction } from "express";

/**
 * Middleware to authenticate API requests using Bearer token
 * Checks for "Authorization: Bearer YOUR_API_KEY" header
 */
export function authenticateApiKey(req: Request, res: Response, next: NextFunction) {
  // Only apply to /api/* routes
  if (!req.path.startsWith('/api/')) {
    return next();
  }

  // Skip authentication for certain public endpoints if needed
  const publicEndpoints = [
    '/api/health',
    '/api/auth/user', // Already protected by session auth
    '/api/login',
    '/api/logout',
    '/api/callback'
  ];
  
  if (publicEndpoints.some(endpoint => req.path.startsWith(endpoint))) {
    return next();
  }

  const authHeader = req.headers.authorization;
  
  // Check if Authorization header exists and starts with "Bearer "
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing or invalid Authorization header. Expected format: Bearer YOUR_API_KEY'
    });
  }

  // Extract the token
  const token = authHeader.substring(7); // Remove "Bearer " prefix
  
  // Get the expected API key from environment
  const expectedApiKey = process.env.REPLIT_API;
  
  if (!expectedApiKey) {
    console.error('REPLIT_API environment variable not set');
    return res.status(500).json({
      error: 'Server Configuration Error',
      message: 'API authentication not properly configured'
    });
  }

  // Compare tokens securely (constant-time comparison to prevent timing attacks)
  if (!constantTimeCompare(token, expectedApiKey)) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid API key'
    });
  }

  // Authentication successful, proceed to next middleware
  next();
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
function constantTimeCompare(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  
  return result === 0;
}

/**
 * Optional: Middleware specifically for external API endpoints
 * Use this for endpoints that should ONLY be accessible via API key
 */
export function requireApiKey(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'API key required. Use Authorization: Bearer YOUR_API_KEY header'
    });
  }

  const token = authHeader.substring(7);
  const expectedApiKey = process.env.REPLIT_API;
  
  if (!expectedApiKey) {
    console.error('REPLIT_API environment variable not set');
    return res.status(500).json({
      error: 'Server Configuration Error',
      message: 'API authentication not properly configured'
    });
  }

  if (!constantTimeCompare(token, expectedApiKey)) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid API key'
    });
  }

  next();
}