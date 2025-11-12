// This file provides utilities for working with Supabase
// Currently using the in-memory storage but can be extended for real Supabase integration

export const getSupabaseUrl = () => {
  return process.env.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL;
};

export const getSupabaseAnonKey = () => {
  return process.env.SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
};

// For future Supabase real-time subscriptions
export const subscribeToTable = (table: string, callback: (payload: any) => void) => {
  // Implementation for real-time subscriptions would go here
  console.log(`Subscribing to ${table} changes...`);
  
  // Return unsubscribe function
  return () => {
    console.log(`Unsubscribed from ${table}`);
  };
};

// For future authentication
export const getCurrentUser = () => {
  // Mock user for development
  return {
    id: "demo-user",
    role: "admin",
    restaurant_ids: ["demo-restaurant"]
  };
};
