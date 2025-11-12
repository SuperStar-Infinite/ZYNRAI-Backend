import { createClient } from '@supabase/supabase-js';

// Use the same configuration as the main app
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.log('Supabase credentials not found');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function addFoodTypesColumn() {
  try {
    console.log('🍽️ Adding food_types column to Supabase menu_items table...');
    
    // Test if column already exists by trying to insert with food_types
    const testItem = {
      restaurant_id: 'test_food_types',
      name: 'test',
      description: 'test',
      price: 0,
      category: 'test',
      pronunciation_guide: '',
      dietary_tags: [],
      food_types: ['italian', 'pasta'], // Note: food_types with 's'
      available: true,
      image_url: ''
    };
    
    const { data, error } = await supabase
      .from('menu_items')
      .insert([testItem])
      .select();
    
    if (error && error.message.includes('food_types')) {
      console.log('✨ food_types column missing - this is expected');
      console.log('Creating food_types column...');
      
      // Note: Supabase doesn't allow direct DDL operations through the client
      // But we can try to create the column via a database function if available
      console.log('⚠️  Manual database schema update required:');
      console.log('Please add this column to your Supabase menu_items table:');
      console.log('ALTER TABLE menu_items ADD COLUMN food_types text[];');
      
    } else if (error) {
      console.log('❌ Insert failed for other reason:', error.message);
    } else {
      console.log('✅ food_types column already exists!');
      
      // Clean up test data
      await supabase.from('menu_items').delete().eq('restaurant_id', 'test_food_types');
    }
    
    // Check current menu items count
    const { data: realItems, error: countError } = await supabase
      .from('menu_items')
      .select('count', { count: 'exact', head: true })
      .eq('restaurant_id', 'rothschilds_main');
      
    console.log(`📊 Current menu items in Supabase: ${realItems || 0}`);
    
  } catch (e) {
    console.log('Exception:', e.message);
  }
}

checkAndAddColumn();