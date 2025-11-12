/**
 * Centralized API configuration
 * Handles authentication headers and request configuration
 */

const API_KEY = 'api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a';

export const getAuthHeaders = () => ({
  'Authorization': `Bearer ${API_KEY}`,
  'Content-Type': 'application/json'
});

export const getAuthHeadersOnly = () => ({
  'Authorization': `Bearer ${API_KEY}`
});

/**
 * Creates fetch options with authentication headers
 */
export const createAuthenticatedRequest = (options: RequestInit = {}) => ({
  ...options,
  headers: {
    ...getAuthHeaders(),
    ...options.headers
  }
});

/**
 * Wrapper for authenticated fetch requests
 */
export const authenticatedFetch = async (url: string, options: RequestInit = {}) => {
  const response = await fetch(url, createAuthenticatedRequest(options));
  
  if (!response.ok) {
    // Handle authentication errors specifically
    if (response.status === 401) {
      throw new Error('Authentication failed. Please check your API key.');
    }
    
    // Try to get error message from response
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const errorData = await response.json();
      if (errorData.message) {
        errorMessage = errorData.message;
      }
    } catch {
      // If response isn't JSON, use the status text
      errorMessage = response.statusText || errorMessage;
    }
    
    throw new Error(errorMessage);
  }
  
  return response;
};