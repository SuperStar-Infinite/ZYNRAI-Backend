import { createClient } from '@supabase/supabase-js';

// Supabase configuration for AI VAPI voice workflow integration
const supabaseUrl = process.env.SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey = process.env.SUPABASE_ANON_KEY || 'placeholder-key';

// Only initialize if both credentials are provided
export const supabase = (supabaseUrl !== 'https://placeholder.supabase.co' && supabaseKey !== 'placeholder-key') 
  ? createClient(supabaseUrl, supabaseKey)
  : null;

// Define the schema for menu items in Supabase (for AI VAPI voice integration)
export interface SupabaseMenuItem {
  id?: number;
  restaurant_id: string;
  name: string;
  description?: string;
  price: number;
  category: string;
  pronunciation_guide?: string;
  dietary_tags?: string[];
  food_types?: string[]; // Re-enabled for Supabase sync
  available: boolean;
  image_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseRestaurant {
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
  
  // Business Configuration (for VAPI template variables)
  max_party_size?: number;
  business_hours?: any; // JSON object for hours logic 
  accepts_reservations?: boolean;
  accepts_pickup?: boolean;
  
  // VAPI Assistant Integration
  vapi_assistant_id?: string;
  
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseMenuCategory {
  id?: number;
  restaurant_id: string;
  name: string;
  display_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

// Interface for user_restaurants table in Supabase (for admin user management)
export interface SupabaseUserRestaurant {
  id?: number;
  user_id: string;
  restaurant_id: string;
  role: string; // owner, manager, staff
  permissions?: any; // JSON object for permissions
  invited_by?: string;
  invited_at?: string;
  accepted_at?: string;
  created_at?: string;
  updated_at?: string;
}

// Interface for users table in Supabase
export interface SupabaseUser {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  role?: string; // admin, manager, staff
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export class SupabaseSync {
  private isConfigured(): boolean {
    return supabase !== null;
  }

  // Pull existing data FROM Supabase
  async pullMenuItems(restaurantId: string): Promise<SupabaseMenuItem[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - cannot pull menu items');
      return [];
    }

    try {
      const { data, error } = await supabase!
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', restaurantId);

      if (error) {
        console.error('Error pulling menu items from Supabase:', error);
        return [];
      }

      console.log(`Pulled ${data?.length || 0} menu items from Supabase for restaurant: ${restaurantId}`);
      return data || [];
    } catch (error) {
      console.error('Error connecting to Supabase:', error);
      return [];
    }
  }

  async pullRestaurant(restaurantId: string): Promise<SupabaseRestaurant | null> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - cannot pull restaurant');
      return null;
    }

    try {
      const { data, error } = await supabase!
        .from('restaurants')
        .select('*')
        .eq('id', restaurantId)
        .single();

      if (error) {
        console.error('Error pulling restaurant from Supabase:', error);
        return null;
      }

      console.log(`Pulled restaurant data from Supabase: ${restaurantId}`);
      return data;
    } catch (error) {
      console.error('Error connecting to Supabase:', error);
      return null;
    }
  }

  async getAllRestaurants(): Promise<SupabaseRestaurant[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - cannot pull restaurants');
      return [];
    }

    try {
      const { data, error } = await supabase!
        .from('restaurants')
        .select('*');

      if (error) {
        console.error('Error pulling restaurants from Supabase:', error);
        return [];
      }

      console.log(`Pulled ${data?.length || 0} restaurants from Supabase`);
      return data || [];
    } catch (error) {
      console.error('Error connecting to Supabase:', error);
      return [];
    }
  }

  // Sync menu items to Supabase for AI VAPI voice workflow
  async syncMenuItems(restaurantId: string, menuItems: any[]): Promise<void> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - skipping sync');
      return;
    }

    console.log(`Syncing ${menuItems.length} menu items to Supabase for restaurant: ${restaurantId}`);
    
    try {
      // First, delete existing menu items for this restaurant
      const { error: deleteError } = await supabase!
        .from('menu_items')
        .delete()
        .eq('restaurant_id', restaurantId);

      if (deleteError) {
        console.error('Error deleting existing menu items from Supabase:', deleteError);
      }

      // Insert new menu items
      const supabaseItems: SupabaseMenuItem[] = menuItems.map(item => ({
        restaurant_id: restaurantId,
        name: item.name,
        description: item.description || '',
        price: parseFloat(item.price || '0'),
        category: item.category || 'Uncategorized',
        pronunciation_guide: item.pronunciation_guide || '',
        dietary_tags: item.dietary_tags || [],
        food_types: item.food_type || [], // Map food_type to food_types for Supabase
        available: Boolean(item.available),
        image_url: item.image_url || ''
      }));

      const { data, error } = await supabase!
        .from('menu_items')
        .insert(supabaseItems);

      if (error) {
        console.error('Error syncing menu items to Supabase:', error);
        throw new Error(`Failed to sync menu items to Supabase: ${error.message}`);
      }

      console.log(`Successfully synced ${menuItems.length} menu items to Supabase`);
    } catch (error) {
      console.error('Error in syncMenuItems:', error);
      throw error;
    }
  }

  // Sync menu categories to Supabase
  async syncMenuCategories(restaurantId: string, categories: any[]): Promise<void> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - skipping category sync');
      return;
    }

    console.log(`Syncing ${categories.length} menu categories to Supabase for restaurant: ${restaurantId}`);
    
    try {
      // First, delete existing categories for this restaurant
      const { error: deleteError } = await supabase!
        .from('menu_categories')
        .delete()
        .eq('restaurant_id', restaurantId);

      if (deleteError) {
        console.error('Error deleting existing menu categories from Supabase:', deleteError);
      }

      // Insert new menu categories
      const supabaseCategories: SupabaseMenuCategory[] = categories.map(category => ({
        restaurant_id: restaurantId,
        name: category.name,
        display_order: category.display_order || 0,
        is_active: Boolean(category.is_active !== false)
      }));

      if (supabaseCategories.length > 0) {
        const { data, error } = await supabase!
          .from('menu_categories')
          .insert(supabaseCategories);

        if (error) {
          console.error('Error syncing menu categories to Supabase:', error);
          throw new Error(`Failed to sync menu categories to Supabase: ${error.message}`);
        }
      }

      console.log(`Successfully synced ${categories.length} menu categories to Supabase`);
    } catch (error) {
      console.error('Error in syncMenuCategories:', error);
      throw error;
    }
  }

  // Sync a single menu category to Supabase
  async syncMenuCategory(restaurantId: string, category: any): Promise<void> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - skipping category sync');
      return;
    }

    console.log(`Syncing menu category "${category.name}" to Supabase for restaurant: ${restaurantId}`);
    
    try {
      const supabaseCategory: SupabaseMenuCategory = {
        restaurant_id: restaurantId,
        name: category.name,
        display_order: category.display_order || 0,
        is_active: Boolean(category.is_active !== false)
      };

      const { data, error } = await supabase!
        .from('menu_categories')
        .upsert(supabaseCategory, {
          onConflict: 'restaurant_id,name'
        });

      if (error) {
        console.error('Error syncing menu category to Supabase:', error);
        throw new Error(`Failed to sync menu category to Supabase: ${error.message}`);
      }

      console.log(`Successfully synced menu category "${category.name}" to Supabase`);
    } catch (error) {
      console.error('Error in syncMenuCategory:', error);
      throw error;
    }
  }

  // Delete all menu categories for a restaurant from Supabase
  async deleteMenuCategories(restaurantId: string): Promise<void> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - skipping category deletion');
      return;
    }

    console.log(`Deleting menu categories from Supabase for restaurant: ${restaurantId}`);
    
    try {
      const { error } = await supabase!
        .from('menu_categories')
        .delete()
        .eq('restaurant_id', restaurantId);

      if (error) {
        console.error('Error deleting menu categories from Supabase:', error);
        throw new Error(`Failed to delete menu categories from Supabase: ${error.message}`);
      }

      console.log(`Successfully deleted menu categories from Supabase for restaurant: ${restaurantId}`);
    } catch (error) {
      console.error('Error in deleteMenuCategories:', error);
      throw error;
    }
  }

  // Sync restaurant data to Supabase (core fields only)
  async syncRestaurant(restaurantData: any): Promise<void> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - skipping restaurant sync');
      return;
    }

    console.log(`Syncing restaurant data to Supabase: ${restaurantData.id}`);
    
    try {
      // Only sync core fields that definitely exist in Supabase
      const coreFields: any = {
        id: restaurantData.id,
        name: restaurantData.name || 'Rothschild\'s Italian Restaurant',
        vapi_phone_id: restaurantData.vapi_phone_id || '03ebdbb0-6a1f-4891-9f59-c3a3a94a4d01'
      };

      // Add business configuration fields if they exist
      if (restaurantData.business_hours_structured !== undefined) {
        coreFields.business_hours = restaurantData.business_hours_structured;
      } else if (restaurantData.business_hours !== undefined) {
        coreFields.business_hours = restaurantData.business_hours;
      }

      if (restaurantData.accepts_reservations !== undefined) {
        coreFields.accepts_reservations = restaurantData.accepts_reservations;
      }

      if (restaurantData.accepts_pickup !== undefined) {
        coreFields.accepts_pickup = restaurantData.accepts_pickup;
      }

      console.log('🔄 Syncing core fields to Supabase:', Object.keys(coreFields));

      const { data, error } = await supabase!
        .from('restaurants')
        .upsert(coreFields);

      if (error) {
        console.error('Error syncing restaurant to Supabase:', error);
        throw new Error(`Failed to sync restaurant to Supabase: ${error.message}`);
      }

      console.log(`✅ Restaurant synced to Supabase successfully: ${restaurantData.id}`);
    } catch (error) {
      console.error('Error in syncRestaurant:', error);
      throw error;
    }
  }

  // Get pickup orders from Supabase 
  async getPickupOrders(restaurantId: string): Promise<any[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning empty pickup orders');
      return [];
    }

    try {
      const { data, error } = await supabase!
        .from('pickup_orders')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching pickup orders from Supabase:', error);
        return [];
      }

      console.log(`Fetched ${data?.length || 0} pickup orders from Supabase for restaurant: ${restaurantId}`);
      
      // Parse items field from string to JSON for each order
      const parsedData = data.map(order => ({
        ...order,
        items: typeof order.items === 'string' ? JSON.parse(order.items) : order.items,
        total_amount: order.total_amount?.toString() // Ensure consistent string format
      }));
      
      return parsedData || [];
    } catch (error) {
      console.error('Error connecting to Supabase for pickup orders:', error);
      return [];
    }
  }

  // Delete pickup order from Supabase
  async deletePickupOrder(orderId: number): Promise<void> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - skipping order deletion');
      return;
    }

    try {
      const { error } = await supabase!
        .from('pickup_orders')
        .delete()
        .eq('id', orderId);

      if (error) {
        console.error('Error deleting pickup order from Supabase:', error);
        throw new Error(`Failed to delete pickup order from Supabase: ${error.message}`);
      }

      console.log(`Successfully deleted pickup order ${orderId} from Supabase`);
    } catch (error) {
      console.error('Error in deletePickupOrder:', error);
      throw error;
    }
  }

  // Get menu items from Supabase for AI VAPI voice assistant
  async getMenuItemsForVapi(restaurantId: string): Promise<SupabaseMenuItem[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning empty menu items');
      return [];
    }

    try {
      const { data, error } = await supabase!
        .from('menu_items')
        .select('*')
        .eq('restaurant_id', restaurantId)
        .eq('available', true)
        .order('category', { ascending: true })
        .order('name', { ascending: true });

      if (error) {
        console.error('Error fetching menu items from Supabase:', error);
        throw new Error(`Failed to fetch menu items from Supabase: ${error.message}`);
      }

      return data || [];
    } catch (error) {
      console.error('Error in getMenuItemsForVapi:', error);
      throw error;
    }
  }

  // Get restaurant data from Supabase (general purpose)
  async getRestaurant(restaurantId: string): Promise<SupabaseRestaurant | null> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning null restaurant');
      return null;
    }

    try {
      const { data, error } = await supabase!
        .from('restaurants')
        .select('*')
        .eq('id', restaurantId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') { // No rows returned
          return null;
        }
        console.error('Error fetching restaurant from Supabase:', error);
        throw new Error(`Failed to fetch restaurant from Supabase: ${error.message}`);
      }

      return data;
    } catch (error) {
      console.error('Error in getRestaurant:', error);
      throw error;
    }
  }

  // Get restaurant data from Supabase for AI VAPI voice assistant
  async getRestaurantForVapi(restaurantId: string): Promise<SupabaseRestaurant | null> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning null restaurant');
      return null;
    }

    try {
      const { data, error } = await supabase!
        .from('restaurants')
        .select('*')
        .eq('id', restaurantId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') { // No rows returned
          return null;
        }
        console.error('Error fetching restaurant from Supabase:', error);
        throw new Error(`Failed to fetch restaurant from Supabase: ${error.message}`);
      }

      return data;
    } catch (error) {
      console.error('Error in getRestaurantForVapi:', error);
      throw error;
    }
  }

  // Sync pronunciation guides specifically for AI VAPI voice workflow
  async syncPronunciationGuides(restaurantId: string, pronunciationUpdates: { itemId: number; pronunciation: string }[]): Promise<void> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - skipping pronunciation sync');
      return;
    }

    console.log(`Syncing ${pronunciationUpdates.length} pronunciation guides to Supabase`);
    
    try {
      for (const update of pronunciationUpdates) {
        const { error } = await supabase!
          .from('menu_items')
          .update({ pronunciation_guide: update.pronunciation })
          .eq('id', update.itemId)
          .eq('restaurant_id', restaurantId);

        if (error) {
          console.error(`Error updating pronunciation for item ${update.itemId}:`, error);
        }
      }

      console.log('Successfully synced pronunciation guides to Supabase');
    } catch (error) {
      console.error('Error in syncPronunciationGuides:', error);
      throw error;
    }
  }

  // USER RESTAURANTS CRUD OPERATIONS FOR ADMIN PANEL
  
  // Get all users from Supabase (try profiles table if users doesn't exist)
  async getUsers(): Promise<SupabaseUser[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning empty users list');
      return [];
    }

    try {
      // Try 'profiles' table first (common in Supabase auth setups)
      let { data, error } = await supabase!
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error && error.code === '42P01') {
        // If profiles table doesn't exist, try 'users' table
        console.log('Profiles table not found, trying users table...');
        const result = await supabase!
          .from('users')
          .select('*')
          .order('created_at', { ascending: false });
        data = result.data;
        error = result.error;
      }

      if (error) {
        console.error('Error fetching users from Supabase:', error);
        throw new Error(`Failed to fetch users from Supabase: ${error.message}`);
      }

      console.log(`Fetched ${data?.length || 0} users from Supabase`);
      return data || [];
    } catch (error) {
      console.error('Error in getUsers:', error);
      throw error;
    }
  }

  // Create user in Supabase - determine correct table and columns first
  async createUser(user: Omit<SupabaseUser, 'id' | 'created_at' | 'updated_at'>): Promise<SupabaseUser> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot create user');
    }

    try {
      // First, let's check what tables and columns exist by trying a simple select
      console.log('Checking available tables and columns for user creation...');
      
      // Try profiles table first (check what columns it has)
      let { data: sampleData, error: profilesError } = await supabase!
        .from('profiles')
        .select('*')
        .limit(1);

      let targetTable = 'profiles';
      let targetData = { ...user };

      if (profilesError && profilesError.code === '42P01') {
        // Profiles table doesn't exist, try users table
        console.log('Profiles table not found, checking users table...');
        const { data: usersData, error: usersError } = await supabase!
          .from('users')
          .select('*')
          .limit(1);
        
        if (usersError && usersError.code === '42P01') {
          throw new Error('Neither profiles nor users table exists in Supabase');
        }
        targetTable = 'users';
      } else if (profilesError) {
        console.warn('Error checking profiles table, falling back to users:', profilesError);
        targetTable = 'users';
      } else {
        // Profiles table exists, check what columns it has
        console.log('Profiles table exists, checking schema...');
        if (sampleData && sampleData.length > 0) {
          const availableColumns = Object.keys(sampleData[0]);
          console.log('Available columns in profiles:', availableColumns);
          
          // If email column doesn't exist, map it or skip it
          if (!availableColumns.includes('email')) {
            console.log('Email column not found in profiles table, mapping to fallback or skipping...');
            // You might need to map to a different column or handle this differently
            // For now, let's try users table instead
            targetTable = 'users';
          }
        }
      }

      console.log(`Creating user in table: ${targetTable}`);

      // Create the user in the determined table
      const { data, error } = await supabase!
        .from(targetTable)
        .insert({
          ...targetData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        console.error(`Error creating user in Supabase ${targetTable} table:`, error);
        throw new Error(`Failed to create user in Supabase: ${error.message}`);
      }

      console.log(`Successfully created user in Supabase ${targetTable} table:`, data?.email || data?.id || 'unknown');
      return data;
    } catch (error) {
      console.error('Error in createUser:', error);
      throw error;
    }
  }

  // Update user status in Supabase (try profiles table first)
  async updateUserStatus(userId: string, isActive: boolean): Promise<SupabaseUser> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot update user');
    }

    try {
      // Try 'profiles' table first
      let { data, error } = await supabase!
        .from('profiles')
        .update({ 
          is_active: isActive,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId)
        .select()
        .single();

      if (error && error.code === '42P01') {
        // If profiles table doesn't exist, try 'users' table
        console.log('Profiles table not found for update, trying users table...');
        const result = await supabase!
          .from('users')
          .update({ 
            is_active: isActive,
            updated_at: new Date().toISOString()
          })
          .eq('id', userId)
          .select()
          .single();
        data = result.data;
        error = result.error;
      }

      if (error) {
        console.error('Error updating user status in Supabase:', error);
        throw new Error(`Failed to update user status in Supabase: ${error.message}`);
      }

      console.log(`Successfully updated user status in Supabase: ${userId} -> ${isActive}`);
      return data;
    } catch (error) {
      console.error('Error in updateUserStatus:', error);
      throw error;
    }
  }

  // Get all user-restaurant relationships with joined data
  async getAllUserAccess(): Promise<(SupabaseUserRestaurant & { user?: SupabaseUser; restaurant?: SupabaseRestaurant })[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning empty user access list');
      return [];
    }

    try {
      // First get the basic user_restaurants data
      const { data: userRestaurants, error: urError } = await supabase!
        .from('user_restaurants')
        .select('*')
        .order('created_at', { ascending: false });

      if (urError) {
        console.error('Error fetching user_restaurants from Supabase:', urError);
        throw new Error(`Failed to fetch user_restaurants from Supabase: ${urError.message}`);
      }

      if (!userRestaurants || userRestaurants.length === 0) {
        console.log('No user_restaurants found in Supabase');
        return [];
      }

      // Get restaurants data separately
      const { data: restaurants, error: restError } = await supabase!
        .from('restaurants')
        .select('id, name, vapi_phone_id');

      if (restError) {
        console.warn('Error fetching restaurants from Supabase:', restError);
      }

      // Try to get users from profiles table first, then users table
      let users: any[] = [];
      try {
        const { data: profilesData, error: profilesError } = await supabase!
          .from('profiles')
          .select('id, email, first_name, last_name, role, is_active');
        
        if (profilesError && profilesError.code === '42P01') {
          // Profiles table doesn't exist, try users table
          const { data: usersData, error: usersError } = await supabase!
            .from('users')
            .select('id, email, first_name, last_name, role, is_active');
          
          if (!usersError) {
            users = usersData || [];
          }
        } else if (!profilesError) {
          users = profilesData || [];
        }
      } catch (userError) {
        console.warn('Could not fetch user data for JOIN:', userError);
      }

      // Manually join the data
      const transformedData = userRestaurants.map((ur: any) => {
        const user = users.find((u: any) => u.id === ur.user_id);
        const restaurant = restaurants?.find((r: any) => r.id === ur.restaurant_id);
        
        return {
          ...ur,
          user: user || null,
          restaurant: restaurant || null
        };
      });

      console.log(`Fetched ${transformedData.length} user access records from Supabase (manual JOIN)`);
      return transformedData;
    } catch (error) {
      console.error('Error in getAllUserAccess:', error);
      throw error;
    }
  }

  // Create user-restaurant relationship in Supabase
  async createUserRestaurantAccess(userRestaurant: Omit<SupabaseUserRestaurant, 'id' | 'created_at' | 'updated_at'>): Promise<SupabaseUserRestaurant> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot create user access');
    }

    try {
      const { data, error } = await supabase!
        .from('user_restaurants')
        .insert({
          ...userRestaurant,
          invited_at: userRestaurant.invited_at || new Date().toISOString(),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating user access in Supabase:', error);
        throw new Error(`Failed to create user access in Supabase: ${error.message}`);
      }

      console.log(`Successfully created user access in Supabase: ${userRestaurant.user_id} -> ${userRestaurant.restaurant_id}`);
      return data;
    } catch (error) {
      console.error('Error in createUserRestaurantAccess:', error);
      throw error;
    }
  }

  // Update user role in restaurant
  async updateUserRole(accessId: number, role: string): Promise<SupabaseUserRestaurant> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot update user role');
    }

    try {
      const { data, error } = await supabase!
        .from('user_restaurants')
        .update({ 
          role,
          updated_at: new Date().toISOString()
        })
        .eq('id', accessId)
        .select()
        .single();

      if (error) {
        console.error('Error updating user role in Supabase:', error);
        throw new Error(`Failed to update user role in Supabase: ${error.message}`);
      }

      console.log(`Successfully updated user role in Supabase: ${accessId} -> ${role}`);
      return data;
    } catch (error) {
      console.error('Error in updateUserRole:', error);
      throw error;
    }
  }

  // Revoke user access (delete user-restaurant relationship)
  async revokeUserAccess(accessId: number): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot revoke user access');
    }

    try {
      const { error } = await supabase!
        .from('user_restaurants')
        .delete()
        .eq('id', accessId);

      if (error) {
        console.error('Error revoking user access in Supabase:', error);
        throw new Error(`Failed to revoke user access in Supabase: ${error.message}`);
      }

      console.log(`Successfully revoked user access in Supabase: ${accessId}`);
    } catch (error) {
      console.error('Error in revokeUserAccess:', error);
      throw error;
    }
  }

  // Get users for a specific restaurant
  async getRestaurantUsers(restaurantId: string): Promise<(SupabaseUserRestaurant & { user?: SupabaseUser })[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning empty restaurant users');
      return [];
    }

    try {
      const { data, error } = await supabase!
        .from('user_restaurants')
        .select(`
          *,
          users:user_id(id, email, first_name, last_name, role, is_active)
        `)
        .eq('restaurant_id', restaurantId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching restaurant users from Supabase:', error);
        throw new Error(`Failed to fetch restaurant users from Supabase: ${error.message}`);
      }

      // Transform the data to match expected structure
      const transformedData = data?.map((item: any) => ({
        ...item,
        user: item.users
      })) || [];

      console.log(`Fetched ${transformedData.length} users for restaurant ${restaurantId} from Supabase`);
      return transformedData;
    } catch (error) {
      console.error('Error in getRestaurantUsers:', error);
      throw error;
    }
  }

  // Health check for Supabase connection
  async healthCheck(): Promise<boolean> {
    if (!this.isConfigured()) {
      return false;
    }

    try {
      const { data, error } = await supabase!
        .from('restaurants')
        .select('id')
        .limit(1);

      return !error;
    } catch (error) {
      console.error('Supabase health check failed:', error);
      return false;
    }
  }

  // MEMBERS CRUD OPERATIONS FOR SUPABASE INTEGRATION

  // Get all members from Supabase
  async getMembers(): Promise<any[]> {
    if (!this.isConfigured()) {
      console.warn('Supabase not configured - returning empty members list');
      return [];
    }

    try {
      const { data, error } = await supabase!
        .from('members')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching members from Supabase:', error);
        throw new Error(`Failed to fetch members from Supabase: ${error.message}`);
      }

      console.log(`Fetched ${data?.length || 0} members from Supabase`);
      return data || [];
    } catch (error) {
      console.error('Error in getMembers:', error);
      throw error;
    }
  }

  // Create member in Supabase
  async createMember(member: any): Promise<any> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot create member');
    }

    try {
      const { data, error } = await supabase!
        .from('members')
        .insert({
          ...member,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .select()
        .single();

      if (error) {
        console.error('Error creating member in Supabase:', error);
        throw new Error(`Failed to create member in Supabase: ${error.message}`);
      }

      console.log(`Successfully created member in Supabase:`, data?.email || data?.id || 'unknown');
      return data;
    } catch (error) {
      console.error('Error in createMember:', error);
      throw error;
    }
  }

  // Update member in Supabase
  async updateMember(memberId: number, updates: any): Promise<any> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot update member');
    }

    try {
      const { data, error } = await supabase!
        .from('members')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', memberId)
        .select()
        .single();

      if (error) {
        console.error('Error updating member in Supabase:', error);
        throw new Error(`Failed to update member in Supabase: ${error.message}`);
      }

      console.log(`Successfully updated member in Supabase: ${memberId}`);
      return data;
    } catch (error) {
      console.error('Error in updateMember:', error);
      throw error;
    }
  }

  // Delete member from Supabase
  async deleteMember(memberId: number): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error('Supabase not configured - cannot delete member');
    }

    try {
      const { error } = await supabase!
        .from('members')
        .delete()
        .eq('id', memberId);

      if (error) {
        console.error('Error deleting member from Supabase:', error);
        throw new Error(`Failed to delete member from Supabase: ${error.message}`);
      }

      console.log(`Successfully deleted member from Supabase: ${memberId}`);
    } catch (error) {
      console.error('Error in deleteMember:', error);
      throw error;
    }
  }
}

export const supabaseSync = new SupabaseSync();