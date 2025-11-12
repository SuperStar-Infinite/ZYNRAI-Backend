import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Generate food types for menu items using OpenAI
async function generateFoodTypesForMenu() {
  try {
    console.log('🤖 Generating food types for all menu items...');
    
    // Get all menu items from local API
    const response = await fetch('http://localhost:5000/api/restaurants/rothschilds_main/menu', {
      headers: { 
        'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a'
      }
    });
    
    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }
    
    const menuItems = await response.json();
    console.log(`📋 Found ${menuItems.length} menu items to process`);
    
    // Process items in smaller batches to avoid rate limits
    const batchSize = 5;
    let totalUpdated = 0;
    
    for (let i = 0; i < menuItems.length; i += batchSize) {
      const batch = menuItems.slice(i, i + batchSize);
      console.log(`\nProcessing batch ${Math.floor(i/batchSize) + 1} (items ${i + 1}-${Math.min(i + batchSize, menuItems.length)})`);
      
      // Process each item in the batch
      for (const item of batch) {
        if (item.food_type && item.food_type.length > 0) {
          console.log(`- ${item.name}: Already has food types (${item.food_type.join(', ')})`);
          continue;
        }
        
        console.log(`- ${item.name}: Generating food types...`);
        
        try {
          // Generate food types using OpenAI with clearer prompt
          const prompt = `Analyze this restaurant menu item and categorize it with food types that customers might search for.

Menu Item: "${item.name}"
Description: "${item.description || ''}"
Category: "${item.category}"

Please return a JSON object with "food_types" as an array of 2-4 specific categories. 

Examples:
- For steak: {"food_types": ["beef", "steak", "grilled"]}
- For pasta: {"food_types": ["pasta", "italian"]}
- For fish: {"food_types": ["seafood", "fish"]}
- For dessert: {"food_types": ["dessert", "sweet"]}

Focus on: main ingredient, cooking method, cuisine type, dietary category.`;

          const aiResponse = await openai.chat.completions.create({
            model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
            max_tokens: 100,
            temperature: 0.2,
          });

          let result;
          try {
            result = JSON.parse(aiResponse.choices[0].message.content);
          } catch (parseError) {
            console.log(`  ⚠️ JSON parse error for ${item.name}: ${parseError.message}`);
            console.log(`  Raw response: ${aiResponse.choices[0].message.content}`);
            continue;
          }
          
          const foodTypes = result.food_types || [];
          
          if (foodTypes.length === 0) {
            console.log(`  ⚠️ No food types generated for ${item.name}`);
            continue;
          }
          
          console.log(`  ✅ Generated: ${foodTypes.join(', ')}`);
          
          // Update the menu item with food types
          const updateResponse = await fetch(`http://localhost:5000/api/menu/items/${item.id}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a'
            },
            body: JSON.stringify({ food_type: foodTypes })
          });
          
          if (updateResponse.ok) {
            totalUpdated++;
            console.log(`  💾 Updated ${item.name} successfully`);
          } else {
            console.log(`  ❌ Failed to update ${item.name}: ${updateResponse.status}`);
          }
          
          // Small delay to be nice to the API
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (error) {
          console.log(`  ❌ Error processing ${item.name}: ${error.message}`);
        }
      }
      
      // Delay between batches
      if (i + batchSize < menuItems.length) {
        console.log('⏳ Waiting 2 seconds before next batch...');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
    
    console.log(`\n🎉 Complete! Updated ${totalUpdated} menu items with food types`);
    
  } catch (error) {
    console.error('❌ Error generating food types:', error.message);
  }
}

generateFoodTypesForMenu();