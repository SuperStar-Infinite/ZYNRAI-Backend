import OpenAI from "openai";
import { storage } from "./storage";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

interface CategoryRecommendation {
  category: string;
  confidence: number; // 0-1 score
  reasoning: string;
  alternativeCategories?: string[];
}

interface CategoryPattern {
  category: string;
  keywords: string[];
  ingredients: string[];
  priceRange: { min: number; max: number };
  commonDescriptions: string[];
  frequency: number;
}

interface RestaurantProfile {
  cuisineType?: string;
  categories: string[];
  averagePrice: number;
  menuItemCount: number;
  commonKeywords: string[];
  priceRange?: { min: number; max: number };
  popularityAnalysis?: {
    averagePopularity: number;
    totalOrders: number;
    recommendedCount: number;
    popularityDistribution: Record<string, number>;
    topItems?: Array<{ name: string; score: number }>;
  };
  categoryAnalysis?: Record<string, {
    itemCount: number;
    averagePrice: number;
    priceRange: { min: number; max: number };
    averagePopularity: number;
    recommendedItems: number;
  }>;
  dietaryAnalysis?: {
    vegetarianCount: number;
    veganCount: number;
    glutenFreeCount: number;
    dietaryDistribution: Record<string, number>;
    dietaryPercentage: {
      vegetarian: number;
      vegan: number;
      glutenFree: number;
    };
  };
  priceAnalysis?: {
    mostExpensive: { name: string; price: number; category: string } | null;
    cheapest: { name: string; price: number; category: string } | null;
    priceByCategory: Record<string, { average: number; min: number; max: number }>;
  };
}

export class CategoryRecommendationEngine {
  private categoryPatterns: Map<string, CategoryPattern> = new Map();
  private restaurantProfiles: Map<string, RestaurantProfile> = new Map();

  constructor() {
    this.initializeBaseCategoryPatterns();
  }

  // Initialize with common restaurant category patterns
  private initializeBaseCategoryPatterns() {
    const basePatterns: CategoryPattern[] = [
      {
        category: "Appetizers",
        keywords: ["starter", "appetizer", "small plate", "share", "bite", "sampler"],
        ingredients: ["dip", "sauce", "wing", "chip", "bread", "cheese", "bruschetta"],
        priceRange: { min: 5, max: 18 },
        commonDescriptions: ["perfect for sharing", "to start", "crispy", "fresh"],
        frequency: 0
      },
      {
        category: "Soups & Salads", 
        keywords: ["soup", "salad", "greens", "bowl", "broth", "lettuce", "mixed"],
        ingredients: ["lettuce", "tomato", "cucumber", "dressing", "crouton", "bean", "broth"],
        priceRange: { min: 8, max: 16 },
        commonDescriptions: ["fresh", "crisp", "healthy", "light", "seasonal"],
        frequency: 0
      },
      {
        category: "Pasta",
        keywords: ["pasta", "spaghetti", "penne", "linguine", "ravioli", "fettuccine", "gnocchi"],
        ingredients: ["pasta", "sauce", "cheese", "cream", "tomato", "basil", "garlic"],
        priceRange: { min: 12, max: 24 },
        commonDescriptions: ["homemade", "al dente", "traditional", "creamy", "rich"],
        frequency: 0
      },
      {
        category: "Pizza",
        keywords: ["pizza", "flatbread", "margherita", "pepperoni", "cheese", "crust"],
        ingredients: ["dough", "sauce", "mozzarella", "pepperoni", "mushroom", "olive"],
        priceRange: { min: 10, max: 22 },
        commonDescriptions: ["wood-fired", "thin crust", "crispy", "melted", "fresh"],
        frequency: 0
      },
      {
        category: "Entrees",
        keywords: ["entree", "main", "dish", "served", "grilled", "roasted", "braised"],
        ingredients: ["chicken", "beef", "fish", "pork", "vegetable", "potato", "rice"],
        priceRange: { min: 18, max: 35 },
        commonDescriptions: ["served with", "perfectly cooked", "tender", "flavorful"],
        frequency: 0
      },
      {
        category: "Seafood",
        keywords: ["fish", "salmon", "shrimp", "lobster", "crab", "scallop", "tuna"],
        ingredients: ["fish", "seafood", "lemon", "butter", "herb", "wine", "garlic"],
        priceRange: { min: 16, max: 40 },
        commonDescriptions: ["fresh", "catch", "grilled", "pan-seared", "seasonal"],
        frequency: 0
      },
      {
        category: "Desserts",
        keywords: ["dessert", "cake", "ice cream", "chocolate", "sweet", "pie", "tart"],
        ingredients: ["chocolate", "vanilla", "cream", "fruit", "sugar", "butter"],
        priceRange: { min: 6, max: 14 },
        commonDescriptions: ["decadent", "sweet", "rich", "homemade", "perfect finish"],
        frequency: 0
      },
      {
        category: "Beverages",
        keywords: ["drink", "beverage", "coffee", "tea", "juice", "soda", "water"],
        ingredients: ["coffee", "milk", "sugar", "fruit", "herb", "ice"],
        priceRange: { min: 2, max: 8 },
        commonDescriptions: ["refreshing", "hot", "cold", "fresh", "specialty"],
        frequency: 0
      }
    ];

    basePatterns.forEach(pattern => {
      this.categoryPatterns.set(pattern.category, pattern);
    });
  }

  // Analyze existing menu to build comprehensive restaurant profile
  async analyzeRestaurantMenu(restaurantId: string): Promise<RestaurantProfile> {
    try {
      const existingItems = await storage.getMenuItems(restaurantId);
      
      if (existingItems.length === 0) {
        return {
          categories: [],
          averagePrice: 15,
          menuItemCount: 0,
          commonKeywords: [],
          priceRange: { min: 0, max: 0 },
          popularityAnalysis: {
            averagePopularity: 0,
            totalOrders: 0,
            recommendedCount: 0,
            popularityDistribution: {}
          },
          categoryAnalysis: {},
          dietaryAnalysis: {
            vegetarianCount: 0,
            veganCount: 0,
            glutenFreeCount: 0,
            dietaryDistribution: {},
            dietaryPercentage: { vegetarian: 0, vegan: 0, glutenFree: 0 }
          },
          priceAnalysis: {
            mostExpensive: null,
            cheapest: null,
            priceByCategory: {}
          }
        };
      }

      // Extract restaurant profile data
      const categories = Array.from(new Set(existingItems.map(item => item.category)));
      const prices = existingItems.map(item => parseFloat(item.price || "0"));
      const averagePrice = prices.reduce((sum, price) => sum + price, 0) / prices.length;
      const priceRange = {
        min: Math.min(...prices),
        max: Math.max(...prices)
      };

      // Analyze common keywords and patterns
      const allText = existingItems
        .map(item => `${item.name} ${item.description || ''}`)
        .join(' ')
        .toLowerCase();

      const commonKeywords = this.extractKeywords(allText);

      // Comprehensive analysis
      const popularityAnalysis = this.analyzePopularity(existingItems);
      const categoryAnalysis = this.analyzeCategoriesDetailed(existingItems);
      const dietaryAnalysis = this.analyzeDietaryOptions(existingItems);
      const priceAnalysis = this.analyzePricing(existingItems);

      // Update category patterns based on existing items
      this.updateCategoryPatterns(existingItems);

      const profile: RestaurantProfile = {
        categories,
        averagePrice,
        menuItemCount: existingItems.length,
        commonKeywords,
        priceRange,
        popularityAnalysis,
        categoryAnalysis,
        dietaryAnalysis,
        priceAnalysis
      };

      // Use AI to determine cuisine type
      const cuisineType = await this.detectCuisineType(existingItems);
      if (cuisineType) {
        profile.cuisineType = cuisineType;
      }

      this.restaurantProfiles.set(restaurantId, profile);
      return profile;
    } catch (error) {
      console.error("Error analyzing restaurant menu:", error);
      throw error;
    }
  }

  // Extract keywords from text using frequency analysis
  private extractKeywords(text: string): string[] {
    const words = text
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 3)
      .map(word => word.toLowerCase());

    const frequency: Record<string, number> = {};
    words.forEach(word => {
      frequency[word] = (frequency[word] || 0) + 1;
    });

    // Return top 20 most frequent words
    return Object.entries(frequency)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 20)
      .map(([word]) => word);
  }

  // Update category patterns based on existing menu items
  private updateCategoryPatterns(menuItems: any[]) {
    const categoryGroups: Record<string, any[]> = {};
    
    menuItems.forEach(item => {
      if (!categoryGroups[item.category]) {
        categoryGroups[item.category] = [];
      }
      categoryGroups[item.category].push(item);
    });

    Object.entries(categoryGroups).forEach(([category, items]) => {
      const pattern = this.categoryPatterns.get(category) || {
        category,
        keywords: [],
        ingredients: [],
        priceRange: { min: 0, max: 0 },
        commonDescriptions: [],
        frequency: 0
      };

      // Update price range
      const prices = items.map(item => parseFloat(item.price));
      pattern.priceRange = {
        min: Math.min(...prices),
        max: Math.max(...prices)
      };

      // Extract keywords from names and descriptions
      const text = items
        .map(item => `${item.name} ${item.description || ''}`)
        .join(' ')
        .toLowerCase();
      
      const keywords = this.extractKeywords(text);
      pattern.keywords = Array.from(new Set([...pattern.keywords, ...keywords.slice(0, 10)]));
      
      pattern.frequency = items.length;
      this.categoryPatterns.set(category, pattern);
    });
  }

  // Use AI to detect cuisine type
  private async detectCuisineType(menuItems: any[]): Promise<string | null> {
    try {
      const sampleItems = menuItems.slice(0, 10).map(item => ({
        name: item.name,
        description: item.description
      }));

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{
          role: "system", 
          content: "Analyze the menu items and determine the primary cuisine type. Respond with just the cuisine type (e.g., 'Italian', 'American', 'Mexican', 'Asian', 'Mediterranean', etc.)"
        }, {
          role: "user",
          content: `Menu items: ${JSON.stringify(sampleItems)}`
        }],
        max_tokens: 50
      });

      return response.choices[0].message.content?.trim() || null;
    } catch (error) {
      console.error("Error detecting cuisine type:", error);
      return null;
    }
  }

  // Main recommendation function
  async recommendCategory(
    itemName: string, 
    itemDescription: string, 
    itemPrice: number,
    restaurantId: string
  ): Promise<CategoryRecommendation> {
    try {
      // Ensure we have restaurant profile
      let profile = this.restaurantProfiles.get(restaurantId);
      if (!profile) {
        profile = await this.analyzeRestaurantMenu(restaurantId);
      }

      // Use AI for intelligent categorization
      const aiRecommendation = await this.getAIRecommendation(
        itemName, 
        itemDescription, 
        itemPrice, 
        profile
      );

      // Use pattern matching as backup/validation
      const patternRecommendation = this.getPatternBasedRecommendation(
        itemName, 
        itemDescription, 
        itemPrice
      );

      // Combine AI and pattern-based recommendations
      const finalRecommendation = this.combineRecommendations(
        aiRecommendation,
        patternRecommendation,
        profile
      );

      return finalRecommendation;
    } catch (error) {
      console.error("Error recommending category:", error);
      
      // Fallback to pattern-based recommendation
      return this.getPatternBasedRecommendation(itemName, itemDescription, itemPrice);
    }
  }

  // AI-powered recommendation
  private async getAIRecommendation(
    itemName: string,
    itemDescription: string,
    itemPrice: number,
    profile: RestaurantProfile
  ): Promise<CategoryRecommendation> {
    const prompt = `
You are a restaurant menu categorization expert. Based on the item details and restaurant profile, recommend the best category.

Restaurant Profile:
- Cuisine Type: ${profile.cuisineType || 'Unknown'}
- Existing Categories: ${profile.categories.join(', ')}
- Average Price: $${profile.averagePrice.toFixed(2)}
- Common Keywords: ${profile.commonKeywords.slice(0, 10).join(', ')}

Item to Categorize:
- Name: ${itemName}
- Description: ${itemDescription}
- Price: $${itemPrice}

Please recommend a category that:
1. Fits the restaurant's existing structure
2. Makes sense for the item type and price
3. Follows standard restaurant categorization

Respond in JSON format:
{
  "category": "recommended category name",
  "confidence": 0.95,
  "reasoning": "explanation of why this category fits",
  "alternativeCategories": ["alternative1", "alternative2"]
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        max_tokens: 300
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        category: result.category || 'Other',
        confidence: Math.min(result.confidence || 0.8, 1),
        reasoning: result.reasoning || 'AI categorization based on item details',
        alternativeCategories: result.alternativeCategories || []
      };
    } catch (error) {
      console.error("Error getting AI recommendation:", error);
      throw error;
    }
  }

  // Pattern-based recommendation (fallback)
  private getPatternBasedRecommendation(
    itemName: string,
    itemDescription: string,
    itemPrice: number
  ): CategoryRecommendation {
    const text = `${itemName} ${itemDescription}`.toLowerCase();
    let bestMatch: CategoryRecommendation = {
      category: 'Other',
      confidence: 0.3,
      reasoning: 'Default category - no strong pattern match found'
    };

    for (const [category, pattern] of Array.from(this.categoryPatterns)) {
      let score = 0;
      let matchReasons: string[] = [];

      // Check keyword matches
      const keywordMatches = pattern.keywords.filter((keyword: string) => 
        text.includes(keyword)
      ).length;
      if (keywordMatches > 0) {
        score += keywordMatches * 0.3;
        matchReasons.push(`${keywordMatches} keyword matches`);
      }

      // Check price range
      if (itemPrice >= pattern.priceRange.min && itemPrice <= pattern.priceRange.max) {
        score += 0.2;
        matchReasons.push('price fits range');
      }

      // Check ingredient matches
      const ingredientMatches = pattern.ingredients.filter((ingredient: string) => 
        text.includes(ingredient)
      ).length;
      if (ingredientMatches > 0) {
        score += ingredientMatches * 0.2;
        matchReasons.push(`${ingredientMatches} ingredient matches`);
      }

      // Normalize score
      const confidence = Math.min(score, 1);

      if (confidence > bestMatch.confidence) {
        bestMatch = {
          category,
          confidence,
          reasoning: `Pattern match: ${matchReasons.join(', ')}`,
          alternativeCategories: []
        };
      }
    }

    return bestMatch;
  }

  // Combine AI and pattern recommendations
  private combineRecommendations(
    aiRec: CategoryRecommendation,
    patternRec: CategoryRecommendation,
    profile: RestaurantProfile
  ): CategoryRecommendation {
    // If AI and pattern agree, high confidence
    if (aiRec.category === patternRec.category) {
      return {
        ...aiRec,
        confidence: Math.min((aiRec.confidence + patternRec.confidence) / 2 + 0.1, 1),
        reasoning: `${aiRec.reasoning} (confirmed by pattern matching)`
      };
    }

    // If AI confidence is high, prefer AI
    if (aiRec.confidence > 0.8) {
      return aiRec;
    }

    // If restaurant has the pattern category, prefer it
    if (profile.categories.includes(patternRec.category)) {
      return {
        ...patternRec,
        confidence: Math.min(patternRec.confidence + 0.2, 1),
        reasoning: `${patternRec.reasoning} (matches existing restaurant categories)`
      };
    }

    // Otherwise, prefer AI recommendation
    return aiRec;
  }

  // Get category suggestions for new restaurants
  async suggestCategoriesForRestaurant(
    menuItems: Array<{name: string, description: string, price: number}>,
    restaurantId?: string
  ): Promise<string[]> {
    const recommendations = await Promise.all(
      menuItems.map(item => 
        this.recommendCategory(item.name, item.description, item.price, restaurantId || '')
      )
    );

    // Count category frequencies
    const categoryFreq: Record<string, number> = {};
    recommendations.forEach(rec => {
      categoryFreq[rec.category] = (categoryFreq[rec.category] || 0) + 1;
    });

    // Return categories sorted by frequency
    return Object.entries(categoryFreq)
      .sort(([,a], [,b]) => b - a)
      .map(([category]) => category);
  }

  // Analyze popularity trends and metrics
  private analyzePopularity(menuItems: any[]) {
    const popularityScores = menuItems.map(item => item.popularity_score || 0);
    const orderCounts = menuItems.map(item => item.order_count || 0);
    const recommendedItems = menuItems.filter(item => item.is_recommended);

    const averagePopularity = popularityScores.reduce((sum, score) => sum + score, 0) / popularityScores.length;
    const totalOrders = orderCounts.reduce((sum, count) => sum + count, 0);

    // Distribution analysis
    const popularityDistribution = {
      'High (80-100)': menuItems.filter(item => (item.popularity_score || 0) >= 80).length,
      'Medium (50-79)': menuItems.filter(item => (item.popularity_score || 0) >= 50 && (item.popularity_score || 0) < 80).length,
      'Low (0-49)': menuItems.filter(item => (item.popularity_score || 0) < 50).length
    };

    return {
      averagePopularity: Math.round(averagePopularity),
      totalOrders,
      recommendedCount: recommendedItems.length,
      popularityDistribution,
      topItems: menuItems
        .sort((a, b) => (b.popularity_score || 0) - (a.popularity_score || 0))
        .slice(0, 3)
        .map(item => ({ name: item.name, score: item.popularity_score || 0 }))
    };
  }

  // Detailed category analysis
  private analyzeCategoriesDetailed(menuItems: any[]) {
    const categoryGroups: Record<string, any[]> = {};
    
    menuItems.forEach(item => {
      if (!categoryGroups[item.category]) {
        categoryGroups[item.category] = [];
      }
      categoryGroups[item.category].push(item);
    });

    const analysis: Record<string, any> = {};
    
    Object.entries(categoryGroups).forEach(([category, items]) => {
      const prices = items.map(item => parseFloat(item.price));
      const popularityScores = items.map(item => item.popularity_score || 0);
      
      analysis[category] = {
        itemCount: items.length,
        averagePrice: Math.round((prices.reduce((sum, price) => sum + price, 0) / prices.length) * 100) / 100,
        priceRange: {
          min: Math.min(...prices),
          max: Math.max(...prices)
        },
        averagePopularity: Math.round(popularityScores.reduce((sum, score) => sum + score, 0) / popularityScores.length),
        recommendedItems: items.filter(item => item.is_recommended).length
      };
    });

    return analysis;
  }

  // Analyze dietary options and tags
  private analyzeDietaryOptions(menuItems: any[]) {
    const allDietaryTags = menuItems.flatMap(item => item.dietary_tags || []);
    const tagCounts: Record<string, number> = {};
    
    allDietaryTags.forEach(tag => {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });

    return {
      vegetarianCount: menuItems.filter(item => 
        (item.dietary_tags || []).some((tag: string) => tag.toLowerCase().includes('vegetarian'))
      ).length,
      veganCount: menuItems.filter(item => 
        (item.dietary_tags || []).some((tag: string) => tag.toLowerCase().includes('vegan'))
      ).length,
      glutenFreeCount: menuItems.filter(item => 
        (item.dietary_tags || []).some((tag: string) => tag.toLowerCase().includes('gluten'))
      ).length,
      dietaryDistribution: tagCounts,
      dietaryPercentage: {
        vegetarian: Math.round((menuItems.filter(item => 
          (item.dietary_tags || []).some((tag: string) => tag.toLowerCase().includes('vegetarian'))
        ).length / menuItems.length) * 100),
        vegan: Math.round((menuItems.filter(item => 
          (item.dietary_tags || []).some((tag: string) => tag.toLowerCase().includes('vegan'))
        ).length / menuItems.length) * 100),
        glutenFree: Math.round((menuItems.filter(item => 
          (item.dietary_tags || []).some((tag: string) => tag.toLowerCase().includes('gluten'))
        ).length / menuItems.length) * 100)
      }
    };
  }

  // Detailed pricing analysis
  private analyzePricing(menuItems: any[]) {
    const sortedByPrice = [...menuItems].sort((a, b) => parseFloat(b.price) - parseFloat(a.price));
    
    // Price by category
    const categoryGroups: Record<string, number[]> = {};
    menuItems.forEach(item => {
      if (!categoryGroups[item.category]) {
        categoryGroups[item.category] = [];
      }
      categoryGroups[item.category].push(parseFloat(item.price));
    });

    const priceByCategory: Record<string, any> = {};
    Object.entries(categoryGroups).forEach(([category, prices]) => {
      priceByCategory[category] = {
        average: Math.round((prices.reduce((sum, price) => sum + price, 0) / prices.length) * 100) / 100,
        min: Math.min(...prices),
        max: Math.max(...prices)
      };
    });

    return {
      mostExpensive: {
        name: sortedByPrice[0]?.name,
        price: parseFloat(sortedByPrice[0]?.price || '0'),
        category: sortedByPrice[0]?.category
      },
      cheapest: {
        name: sortedByPrice[sortedByPrice.length - 1]?.name,
        price: parseFloat(sortedByPrice[sortedByPrice.length - 1]?.price || '0'),
        category: sortedByPrice[sortedByPrice.length - 1]?.category
      },
      priceByCategory
    };
  }
}

// Export singleton instance
export const categoryRecommendationEngine = new CategoryRecommendationEngine();