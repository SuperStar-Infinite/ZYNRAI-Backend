import { db } from "./db";
import { menu_items } from "@shared/schema";
import { eq, desc, and, sql } from "drizzle-orm";

interface PopularItemsQuery {
  restaurantId: string;
  category?: string;
  dietary?: string[];
  limit?: number;
}

export interface PopularItem {
  id: number;
  name: string;
  description: string;
  price: string;
  category: string;
  popularity_score: number;
  order_count: number;
  is_recommended: boolean;
  dietary_tags: string[];
}

export class PopularItemsService {
  // Get popular items by category or overall
  async getPopularItems({
    restaurantId,
    category,
    dietary = [],
    limit = 5
  }: PopularItemsQuery): Promise<PopularItem[]> {
    let whereConditions = [
      eq(menu_items.restaurant_id, restaurantId),
      eq(menu_items.available, true)
    ];

    // Add category filter if specified
    if (category) {
      whereConditions.push(eq(menu_items.category, category));
    }

    // Add dietary filter if specified
    if (dietary.length > 0) {
      const dietaryConditions = dietary.map(tag => 
        sql`${menu_items.dietary_tags} @> ARRAY[${tag}]::text[]`
      );
      whereConditions.push(sql`(${dietaryConditions.join(' OR ')})`);
    }

    const items = await db
      .select()
      .from(menu_items)
      .where(and(...whereConditions))
      .orderBy(
        desc(menu_items.popularity_score),
        desc(menu_items.order_count),
        desc(menu_items.is_recommended)
      )
      .limit(limit);

    return items as PopularItem[];
  }

  // Get recommended items (staff picks/chef's specials)
  async getRecommendedItems(restaurantId: string, limit: number = 3): Promise<PopularItem[]> {
    const items = await db
      .select()
      .from(menu_items)
      .where(
        and(
          eq(menu_items.restaurant_id, restaurantId),
          eq(menu_items.available, true),
          eq(menu_items.is_recommended, true)
        )
      )
      .orderBy(desc(menu_items.popularity_score))
      .limit(limit);

    return items as PopularItem[];
  }

  // Get items by dietary preference with popularity sorting
  async getItemsByDietary(
    restaurantId: string, 
    dietaryTags: string[], 
    limit: number = 5
  ): Promise<PopularItem[]> {
    const dietaryConditions = dietaryTags.map(tag => 
      sql`${menu_items.dietary_tags} @> ARRAY[${tag}]::text[]`
    );

    const items = await db
      .select()
      .from(menu_items)
      .where(
        and(
          eq(menu_items.restaurant_id, restaurantId),
          eq(menu_items.available, true),
          sql`(${dietaryConditions.join(' OR ')})`
        )
      )
      .orderBy(
        desc(menu_items.popularity_score),
        desc(menu_items.order_count)
      )
      .limit(limit);

    return items as PopularItem[];
  }

  // Update popularity score for an item (when it gets ordered)
  async incrementOrderCount(itemId: number): Promise<void> {
    await db
      .update(menu_items)
      .set({
        order_count: sql`${menu_items.order_count} + 1`,
        popularity_score: sql`LEAST(100, ${menu_items.popularity_score} + 1)` // Cap at 100
      })
      .where(eq(menu_items.id, itemId));
  }

  // Set item as recommended by staff
  async setRecommended(itemId: number, recommended: boolean): Promise<void> {
    await db
      .update(menu_items)
      .set({ is_recommended: recommended })
      .where(eq(menu_items.id, itemId));
  }

  // Bulk update popularity scores (for admin use)
  async updatePopularityScores(restaurantId: string): Promise<void> {
    // Calculate popularity based on order count and recency
    await db.execute(sql`
      UPDATE menu_items 
      SET popularity_score = CASE 
        WHEN order_count > 50 THEN 100
        WHEN order_count > 30 THEN 80
        WHEN order_count > 20 THEN 60
        WHEN order_count > 10 THEN 40
        WHEN order_count > 5 THEN 20
        ELSE 0
      END
      WHERE restaurant_id = ${restaurantId}
    `);
  }

  // Generate AI-powered recommendations based on preferences
  async getSmartRecommendations(
    restaurantId: string,
    preferences: {
      dietary?: string[];
      category?: string;
      priceRange?: { min: number; max: number };
      description?: string; // "something sweet", "spicy", etc.
    }
  ): Promise<PopularItem[]> {
    let whereConditions = [
      eq(menu_items.restaurant_id, restaurantId),
      eq(menu_items.available, true)
    ];

    // Apply filters
    if (preferences.category) {
      whereConditions.push(eq(menu_items.category, preferences.category));
    }

    if (preferences.dietary && preferences.dietary.length > 0) {
      const dietaryConditions = preferences.dietary.map(tag => 
        sql`${menu_items.dietary_tags} @> ARRAY[${tag}]::text[]`
      );
      whereConditions.push(sql`(${dietaryConditions.join(' OR ')})`);
    }

    if (preferences.priceRange) {
      whereConditions.push(
        sql`CAST(${menu_items.price} AS DECIMAL) >= ${preferences.priceRange.min}`
      );
      whereConditions.push(
        sql`CAST(${menu_items.price} AS DECIMAL) <= ${preferences.priceRange.max}`
      );
    }

    // Handle text descriptions like "something sweet"
    if (preferences.description) {
      const desc = preferences.description.toLowerCase();
      if (desc.includes('sweet') || desc.includes('dessert')) {
        whereConditions.push(
          sql`LOWER(${menu_items.category}) LIKE '%dessert%' OR LOWER(${menu_items.description}) LIKE '%sweet%' OR LOWER(${menu_items.name}) LIKE '%sweet%'`
        );
      }
      if (desc.includes('spicy') || desc.includes('hot')) {
        whereConditions.push(
          sql`${menu_items.dietary_tags} @> ARRAY['Spicy']::text[] OR LOWER(${menu_items.description}) LIKE '%spicy%' OR LOWER(${menu_items.name}) LIKE '%spicy%'`
        );
      }
    }

    const items = await db
      .select()
      .from(menu_items)
      .where(and(...whereConditions))
      .orderBy(
        desc(menu_items.is_recommended),
        desc(menu_items.popularity_score),
        desc(menu_items.order_count)
      )
      .limit(5);

    return items as PopularItem[];
  }
}

export const popularItemsService = new PopularItemsService();