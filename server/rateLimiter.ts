import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import { ml_usage } from "../shared/schema";
import { eq, and, sql } from "drizzle-orm";

const sqlConnection = neon(process.env.DATABASE_URL!);
const db = drizzle(sqlConnection);

// Rate limits for different ML operations
const RATE_LIMITS = {
  category_recommendation: {
    daily: 100,    // 100 recommendations per day
    monthly: 1000  // 1000 recommendations per month
  },
  restaurant_analysis: {
    daily: 10,     // 10 restaurant analyses per day
    monthly: 100   // 100 restaurant analyses per month
  },
  bulk_analysis: {
    daily: 5,      // 5 bulk analyses per day
    monthly: 50    // 50 bulk analyses per month
  }
};

// Cost tracking (in USD)
const OPERATION_COSTS = {
  category_recommendation: 0.002,  // ~$0.002 per recommendation
  restaurant_analysis: 0.01,       // ~$0.01 per analysis
  bulk_analysis: 0.025             // ~$0.025 per bulk analysis
};

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: Date;
  reason?: string;
}

export class MLRateLimiter {
  /**
   * Check if a restaurant can make an ML API call
   */
  async checkRateLimit(
    restaurantId: string, 
    usageType: keyof typeof RATE_LIMITS
  ): Promise<RateLimitResult> {
    const today = new Date().toISOString().split('T')[0];
    const thisMonth = new Date().toISOString().substring(0, 7); // YYYY-MM format
    
    try {
      // Get today's usage
      const todayUsage = await db
        .select()
        .from(ml_usage)
        .where(
          and(
            eq(ml_usage.restaurant_id, restaurantId),
            eq(ml_usage.usage_type, usageType),
            eq(ml_usage.usage_date, today)
          )
        );

      // Get this month's usage
      const monthlyUsage = await db
        .select({ 
          total: sql<number>`sum(${ml_usage.request_count})` 
        })
        .from(ml_usage)
        .where(
          and(
            eq(ml_usage.restaurant_id, restaurantId),
            eq(ml_usage.usage_type, usageType),
            sql`date_trunc('month', ${ml_usage.usage_date}) = date_trunc('month', current_date)`
          )
        );

      const dailyCount = todayUsage[0]?.request_count || 0;
      const monthlyCount = monthlyUsage[0]?.total || 0;
      
      const limits = RATE_LIMITS[usageType];
      
      // Check daily limit
      if (dailyCount >= limits.daily) {
        return {
          allowed: false,
          remaining: 0,
          resetTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
          reason: `Daily limit exceeded (${limits.daily} requests per day)`
        };
      }
      
      // Check monthly limit
      if (monthlyCount >= limits.monthly) {
        const nextMonth = new Date();
        nextMonth.setMonth(nextMonth.getMonth() + 1, 1);
        nextMonth.setHours(0, 0, 0, 0);
        
        return {
          allowed: false,
          remaining: 0,
          resetTime: nextMonth,
          reason: `Monthly limit exceeded (${limits.monthly} requests per month)`
        };
      }
      
      return {
        allowed: true,
        remaining: Math.min(limits.daily - dailyCount, limits.monthly - monthlyCount),
        resetTime: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow for daily reset
      };
      
    } catch (error) {
      console.error('Error checking rate limit:', error);
      // On error, allow the request but log it
      return {
        allowed: true,
        remaining: 1,
        resetTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
        reason: 'Rate limit check failed, allowing request'
      };
    }
  }

  /**
   * Record an ML API usage
   */
  async recordUsage(
    restaurantId: string,
    usageType: keyof typeof RATE_LIMITS,
    tokensUsed: number = 0
  ): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const cost = OPERATION_COSTS[usageType];
    
    try {
      // Check if there's already a record for today
      const existingRecord = await db
        .select()
        .from(ml_usage)
        .where(
          and(
            eq(ml_usage.restaurant_id, restaurantId),
            eq(ml_usage.usage_type, usageType),
            eq(ml_usage.usage_date, today)
          )
        );

      if (existingRecord.length > 0) {
        // Update existing record
        await db
          .update(ml_usage)
          .set({
            request_count: sql`${ml_usage.request_count} + 1`,
            tokens_used: sql`${ml_usage.tokens_used} + ${tokensUsed}`,
            cost_usd: sql`${ml_usage.cost_usd} + ${cost}`
          })
          .where(eq(ml_usage.id, existingRecord[0].id));
      } else {
        // Create new record
        await db.insert(ml_usage).values({
          restaurant_id: restaurantId,
          usage_type: usageType,
          usage_date: today,
          request_count: 1,
          tokens_used: tokensUsed,
          cost_usd: cost.toString()
        });
      }
    } catch (error) {
      console.error('Error recording ML usage:', error);
      // Don't throw - this shouldn't block the main operation
    }
  }

  /**
   * Get usage statistics for a restaurant
   */
  async getUsageStats(restaurantId: string): Promise<{
    daily: Record<string, number>;
    monthly: Record<string, number>;
    totalCost: number;
  }> {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // Get today's usage by type
      const dailyStats = await db
        .select({
          usage_type: ml_usage.usage_type,
          request_count: ml_usage.request_count
        })
        .from(ml_usage)
        .where(
          and(
            eq(ml_usage.restaurant_id, restaurantId),
            eq(ml_usage.usage_date, today)
          )
        );

      // Get monthly usage by type
      const monthlyStats = await db
        .select({
          usage_type: ml_usage.usage_type,
          total_requests: sql<number>`sum(${ml_usage.request_count})`,
          total_cost: sql<number>`sum(${ml_usage.cost_usd})`
        })
        .from(ml_usage)
        .where(
          and(
            eq(ml_usage.restaurant_id, restaurantId),
            sql`date_trunc('month', ${ml_usage.usage_date}) = date_trunc('month', current_date)`
          )
        )
        .groupBy(ml_usage.usage_type);

      const daily: Record<string, number> = {};
      const monthly: Record<string, number> = {};
      let totalCost = 0;

      dailyStats.forEach((stat: any) => {
        daily[stat.usage_type] = stat.request_count || 0;
      });

      monthlyStats.forEach((stat: any) => {
        monthly[stat.usage_type] = stat.total_requests || 0;
        totalCost += parseFloat(stat.total_cost?.toString() || '0');
      });

      return { daily, monthly, totalCost };
    } catch (error) {
      console.error('Error getting usage stats:', error);
      return { daily: {}, monthly: {}, totalCost: 0 };
    }
  }
}

export const mlRateLimiter = new MLRateLimiter();