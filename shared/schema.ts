import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, numeric, boolean, timestamp, date, jsonb, uuid, serial, uniqueIndex, index } from "drizzle-orm/pg-core";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";

// Restaurants table
export const restaurants = pgTable("restaurants", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  vapi_phone_id: text("vapi_phone_id").notNull().unique(),
  
  // Location & Contact Information (for VAPI template variables)
  phone: text("phone"), // Restaurant's contact phone
  address: text("address"), // Full address for location context
  city: text("city"), // City for location context (e.g., "Corona del Mar")
  state: text("state"), // State for location context (e.g., "California")
  cuisine_type: text("cuisine_type").default("Italian"), // Type of cuisine
  
  // VAPI Voice Assistant Configuration
  receptionist_name: text("receptionist_name").default("Sofia"), // AI receptionist name
  
  // Business Configuration
  accepts_reservations: boolean("accepts_reservations").default(true),
  accepts_pickup: boolean("accepts_pickup").default(true),
  call_activity_enabled: boolean("call_activity_enabled").default(true),
  business_hours: text("business_hours").default("Monday-Sunday: 11:00 AM - 10:00 PM"),
  business_hours_structured: jsonb("business_hours_structured"), // Structured JSON for detailed scheduling
  max_party_size: integer("max_party_size").default(12),
  personality_config: jsonb("personality_config").default(sql`'{"tone": "warm_professional", "humor_level": "light"}'::jsonb`),
  rate_limit_per_minute: integer("rate_limit_per_minute").default(20),
  features_enabled: jsonb("features_enabled").default(sql`'{"reservations": true, "pickup_orders": true, "call_activity": true}'::jsonb`),
  
  // AI Voice Settings
  ai_voice: text("ai_voice").default("sophia"),
  ai_voice_speed: numeric("ai_voice_speed").default("1.0"),
  ai_voice_pitch: integer("ai_voice_pitch").default(0),
  ai_voice_volume: integer("ai_voice_volume").default(100),
  
  // AI Personality Settings
  ai_tone: text("ai_tone").default("professional"),
  ai_humor_level: integer("ai_humor_level").default(3),
  ai_formality: text("ai_formality").default("balanced"),
  ai_chattiness: integer("ai_chattiness").default(5),
  ai_system_prompt: text("ai_system_prompt"),
  
  // VAPI Assistant ID (optional field for linking to VAPI assistant)
  vapi_assistant_id: text("vapi_assistant_id"),
  
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// ML Usage tracking table for rate limiting
export const ml_usage = pgTable("ml_usage", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
  usage_type: text("usage_type").notNull(), // 'category_recommendation', 'restaurant_analysis', 'bulk_analysis'
  usage_date: date("usage_date").notNull().default(sql`CURRENT_DATE`),
  request_count: integer("request_count").default(1),
  tokens_used: integer("tokens_used").default(0),
  cost_usd: numeric("cost_usd", { precision: 10, scale: 6 }).default("0"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Users table for authentication and management
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  password_hash: varchar("password_hash").notNull(),
  first_name: varchar("first_name"),
  last_name: varchar("last_name"),
  role: varchar("role").notNull().default("manager"), // admin = System Administrator, manager = Restaurant Staff
  is_active: boolean("is_active").default(true),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// User restaurants junction table with permissions
export const user_restaurants = pgTable("user_restaurants", {
  id: serial("id").primaryKey(),
  user_id: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
  role: varchar("role").notNull().default("manager"), // owner = Restaurant Owner, manager = Restaurant Manager
  permissions: jsonb("permissions").default(sql`'{"view": true, "edit": false, "admin": false}'::jsonb`),
  invited_by: varchar("invited_by").references(() => users.id),
  invited_at: timestamp("invited_at", { withTimezone: true }).defaultNow(),
  accepted_at: timestamp("accepted_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Session storage table for authentication
export const sessions = pgTable("sessions", {
  sid: varchar("sid").primaryKey(),
  sess: jsonb("sess").notNull(),
  expire: timestamp("expire").notNull(),
});

// Invitations table for team member invitations
export const invitations = pgTable("invitations", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }).notNull(),
  email: varchar("email").notNull(),
  first_name: varchar("first_name"),
  last_name: varchar("last_name"), 
  role: varchar("role").notNull().default("staff"),
  invited_by: varchar("invited_by").references(() => users.id),
  token_hash: varchar("token_hash").notNull().unique(),
  status: varchar("status", { enum: ["pending", "accepted", "rejected", "expired", "cancelled"] }).notNull().default("pending"),
  expires_at: timestamp("expires_at", { withTimezone: true }).notNull(),
  accepted_at: timestamp("accepted_at", { withTimezone: true }),
  rejected_at: timestamp("rejected_at", { withTimezone: true }),
  rejection_reason: text("rejection_reason"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  // Indexes for efficient lookups
  tokenHashIdx: index("invitations_token_hash_idx").on(table.token_hash),
  emailIdx: index("invitations_email_idx").on(table.email),
  restaurantIdx: index("invitations_restaurant_id_idx").on(table.restaurant_id),
  statusIdx: index("invitations_status_idx").on(table.status),
  expiresIdx: index("invitations_expires_at_idx").on(table.expires_at),
  // Prevent duplicate pending invitations for same email+restaurant
  uniquePendingInvite: uniqueIndex("unique_pending_invitation").on(table.restaurant_id, table.email, table.status),
}));

// Customers table
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id),
  name: text("name"),
  phone: text("phone").notNull(),
  birthday: date("birthday"),
  customer_notes: text("customer_notes"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Menu categories
export const menu_categories = pgTable("menu_categories", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id),
  name: text("name").notNull(),
  display_order: integer("display_order").default(0),
  is_active: boolean("is_active").default(true),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Menu items
export const menu_items = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id),
  category_id: integer("category_id").references(() => menu_categories.id),
  category: text("category").notNull().default("Other"),
  name: text("name").notNull(),
  description: text("description"),
  price: numeric("price"),
  dietary_tags: text("dietary_tags").array().default(sql`'{}'::text[]`),
  food_type: text("food_type").array().default(sql`'{}'::text[]`), // AI-generated food types like "steak", "seafood", "pasta"
  available: boolean("available").default(true),
  image_url: text("image_url"),
  pronunciation_guide: text("pronunciation_guide"),
  display_order: integer("display_order").default(0),
  popularity_score: integer("popularity_score").default(0), // 0-100 scale for popularity
  order_count: integer("order_count").default(0), // Number of times ordered
  is_recommended: boolean("is_recommended").default(false), // Staff pick/chef's special
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Reservations table
export const reservations = pgTable("reservations", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id),
  customer_id: integer("customer_id").references(() => customers.id),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  date_time: timestamp("date_time", { withTimezone: true }).notNull(),
  guests: integer("guests").notNull(),
  notes: text("notes"),
  status: text("status").default("booked"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Pickup orders table
export const pickup_orders = pgTable("pickup_orders", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id),
  customer_id: integer("customer_id").references(() => customers.id),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  pickup_time: timestamp("pickup_time", { withTimezone: true }).notNull(),
  items: jsonb("items"),
  total_amount: numeric("total_amount"),
  special_instructions: text("special_instructions"),
  estimated_ready_time: timestamp("estimated_ready_time", { withTimezone: true }),
  status: text("status").default("confirmed"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Rate limits table
export const rate_limits = pgTable("rate_limits", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id),
  current_count: integer("current_count").default(0),
  reset_time: timestamp("reset_time", { withTimezone: true }).notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Call activities table for VAPI integration
export const call_activities = pgTable("call_activities", {
  id: text("id").primaryKey(), // Use VAPI call ID with prefix
  restaurant_id: text("restaurant_id").references(() => restaurants.id),
  vapi_call_id: text("vapi_call_id").notNull(),
  type: text("type").notNull(), // reservation, pickup_order, inquiry, etc.
  summary: text("summary").notNull(),
  details: text("details"),
  phone: text("phone"),
  duration: text("duration"),
  status: text("status"), // successful, booked, info_only, incomplete
  customer_sentiment: text("customer_sentiment"), // excellent, good, fair, poor
  transcript: text("transcript"),
  cost: numeric("cost"),
  recording_url: text("recording_url"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Schema exports
export const insertRestaurantSchema = createInsertSchema(restaurants);
export const selectRestaurantSchema = createSelectSchema(restaurants);
export const insertCustomerSchema = createInsertSchema(customers).omit({ id: true, created_at: true });
export const selectCustomerSchema = createSelectSchema(customers);
export const insertReservationSchema = createInsertSchema(reservations).omit({ id: true, created_at: true });
export const selectReservationSchema = createSelectSchema(reservations);
export const insertPickupOrderSchema = createInsertSchema(pickup_orders).omit({ id: true, created_at: true });
export const selectPickupOrderSchema = createSelectSchema(pickup_orders);
export const insertMenuItemSchema = createInsertSchema(menu_items).omit({ id: true, created_at: true }).extend({
  price: z.union([z.string(), z.number()]).transform((val) => typeof val === 'string' ? val : val.toString()),
  display_order: z.union([z.string(), z.number(), z.undefined()]).transform((val) => 
    val === undefined ? 0 : (typeof val === 'string' ? parseInt(val) : val)
  ),
  category_id: z.union([z.string(), z.number(), z.null(), z.undefined()]).transform((val) => 
    val === null || val === undefined ? null : (typeof val === 'string' ? parseInt(val) : val)
  ),
});
export const selectMenuItemSchema = createSelectSchema(menu_items);
export const insertMenuCategorySchema = createInsertSchema(menu_categories).omit({ id: true, created_at: true });
export const selectMenuCategorySchema = createSelectSchema(menu_categories);
export const insertUserSchema = createInsertSchema(users).omit({ id: true, created_at: true, updated_at: true });
export const selectUserSchema = createSelectSchema(users);
export const insertUserRestaurantSchema = createInsertSchema(user_restaurants).omit({ id: true, created_at: true });
export const selectUserRestaurantSchema = createSelectSchema(user_restaurants);
export const insertCallActivitySchema = createInsertSchema(call_activities).omit({ created_at: true });
export const selectCallActivitySchema = createSelectSchema(call_activities);
export const insertMlUsageSchema = createInsertSchema(ml_usage).omit({ id: true, created_at: true });
export const selectMlUsageSchema = createSelectSchema(ml_usage);

// Billing and subscription tables
export const subscription_plans = pgTable("subscription_plans", {
  id: text("id").primaryKey(), // basic, pro, enterprise
  name: text("name").notNull(),
  description: text("description"),
  monthly_price_cents: integer("monthly_price_cents").notNull(),
  features: jsonb("features").default(sql`'{}'::jsonb`),
  limits: jsonb("limits").default(sql`'{}'::jsonb`), // phone_calls, ai_requests, etc.
  active: boolean("active").default(true),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const restaurant_subscriptions = pgTable("restaurant_subscriptions", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
  plan_id: text("plan_id").references(() => subscription_plans.id),
  stripe_customer_id: text("stripe_customer_id"),
  stripe_subscription_id: text("stripe_subscription_id"),
  status: text("status").notNull(), // active, canceled, past_due, etc.
  current_period_start: timestamp("current_period_start", { withTimezone: true }),
  current_period_end: timestamp("current_period_end", { withTimezone: true }),
  cancel_at_period_end: boolean("cancel_at_period_end").default(false),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const usage_charges = pgTable("usage_charges", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
  subscription_id: integer("subscription_id").references(() => restaurant_subscriptions.id),
  charge_type: text("charge_type").notNull(), // phone_calls, ai_requests
  quantity: integer("quantity").notNull(),
  unit_price_cents: integer("unit_price_cents").notNull(),
  total_amount_cents: integer("total_amount_cents").notNull(),
  billing_period_start: timestamp("billing_period_start", { withTimezone: true }),
  billing_period_end: timestamp("billing_period_end", { withTimezone: true }),
  stripe_invoice_id: text("stripe_invoice_id"),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Customer Preferences and Recommendation System Tables

// Reusable preference tags (dietary, allergy, cuisine, etc.)
export const preference_tags = pgTable("preference_tags", {
  id: serial("id").primaryKey(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }),
  tag_key: text("tag_key").notNull(), // "vegetarian", "gluten_free", "italian", "nuts", etc.
  tag_type: text("tag_type").notNull(), // "dietary", "allergy", "cuisine", "ingredient", "dislike"
  display_name: text("display_name").notNull(), // "Vegetarian", "Gluten Free", "Italian Cuisine"
  metadata: jsonb("metadata"), // Additional tag information
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Customer explicit preferences (customer stated or staff noted)
export const customer_explicit_preferences = pgTable("customer_explicit_preferences", {
  id: serial("id").primaryKey(),
  customer_id: integer("customer_id").references(() => customers.id, { onDelete: "cascade" }).notNull(),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }).notNull(),
  tag_id: integer("tag_id").references(() => preference_tags.id, { onDelete: "cascade" }).notNull(),
  preference_strength: text("preference_strength").default("explicit"), // "explicit", "strong", "moderate", "weak"
  source: text("source").notNull(), // "staff", "self", "ai", "voice_call"
  noted_by: text("noted_by"), // staff member or system identifier
  noted_at: timestamp("noted_at", { withTimezone: true }).defaultNow(),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  // Unique constraint to prevent duplicate preferences
  unique_customer_tag_idx: uniqueIndex("unique_customer_tag_idx").on(table.customer_id, table.tag_id),
}));

// Normalized order line items (breaking down pickup_orders.items jsonb)
export const order_line_items = pgTable("order_line_items", {
  id: serial("id").primaryKey(),
  pickup_order_id: integer("pickup_order_id").references(() => pickup_orders.id, { onDelete: "cascade" }).notNull(),
  menu_item_id: integer("menu_item_id").references(() => menu_items.id, { onDelete: "set null" }), // nullable for legacy/deleted items
  item_name: text("item_name").notNull(), // Store name even if menu_item is deleted
  quantity: integer("quantity").notNull().default(1),
  unit_price: numeric("unit_price").notNull(),
  modifiers: jsonb("modifiers"), // Special instructions, add-ons, etc.
  satisfaction_rating: integer("satisfaction_rating"), // 1-5 scale, nullable
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Pre-computed customer menu item statistics for fast recommendations
export const customer_menu_item_stats = pgTable("customer_menu_item_stats", {
  id: serial("id").primaryKey(),
  customer_id: integer("customer_id").references(() => customers.id, { onDelete: "cascade" }).notNull(),
  menu_item_id: integer("menu_item_id").references(() => menu_items.id, { onDelete: "cascade" }).notNull(),
  times_ordered: integer("times_ordered").default(0),
  last_ordered_at: timestamp("last_ordered_at", { withTimezone: true }),
  total_spend: numeric("total_spend").default("0"),
  avg_rating: numeric("avg_rating", { precision: 3, scale: 2 }), // Average satisfaction rating
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  // Unique constraint for customer-menu item pair
  unique_customer_menu_item_idx: uniqueIndex("unique_customer_menu_item_idx").on(table.customer_id, table.menu_item_id),
}));

// Customer tag affinities (implicit preferences based on behavior)
export const customer_tag_affinities = pgTable("customer_tag_affinities", {
  id: serial("id").primaryKey(),
  customer_id: integer("customer_id").references(() => customers.id, { onDelete: "cascade" }).notNull(),
  tag_id: integer("tag_id").references(() => preference_tags.id, { onDelete: "cascade" }).notNull(),
  order_count: integer("order_count").default(0), // How many times they ordered items with this tag
  last_seen_at: timestamp("last_seen_at", { withTimezone: true }),
  weight: numeric("weight", { precision: 5, scale: 3 }).default("0"), // Computed affinity score 0-1
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
}, (table) => ({
  // Unique constraint for customer-tag pair
  unique_customer_tag_affinity_idx: uniqueIndex("unique_customer_tag_affinity_idx").on(table.customer_id, table.tag_id),
}));

// Recommendation sessions (when recommendations were made)
export const recommendation_sessions = pgTable("recommendation_sessions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  restaurant_id: text("restaurant_id").references(() => restaurants.id, { onDelete: "cascade" }).notNull(),
  customer_id: integer("customer_id").references(() => customers.id, { onDelete: "cascade" }).notNull(),
  channel: text("channel").notNull(), // "voice_ai", "web", "staff", "phone"
  context: jsonb("context"), // Additional context about the recommendation request
  call_activity_id: text("call_activity_id").references(() => call_activities.id, { onDelete: "set null" }), // Link to voice call
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Individual recommendation items within a session
export const recommendation_items = pgTable("recommendation_items", {
  id: serial("id").primaryKey(),
  session_id: uuid("session_id").references(() => recommendation_sessions.id, { onDelete: "cascade" }).notNull(),
  menu_item_id: integer("menu_item_id").references(() => menu_items.id, { onDelete: "cascade" }).notNull(),
  tag_id: integer("tag_id").references(() => preference_tags.id, { onDelete: "set null" }), // Tag that triggered this recommendation
  rank: integer("rank").notNull(), // Order of recommendation (1 = first recommended)
  score: numeric("score", { precision: 5, scale: 3 }).notNull(), // Recommendation confidence score
  rationale: text("rationale"), // Why this was recommended
  was_suggested: boolean("was_suggested").default(true), // Actually suggested to customer
  customer_response: text("customer_response"), // "accepted", "declined", "ignored", "requested_alt"
  response_notes: text("response_notes"), // Additional notes about customer response
  responded_at: timestamp("responded_at", { withTimezone: true }),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Overall recommendation feedback
export const recommendation_feedback = pgTable("recommendation_feedback", {
  id: serial("id").primaryKey(),
  session_id: uuid("session_id").references(() => recommendation_sessions.id, { onDelete: "cascade" }).notNull(),
  satisfaction_score: integer("satisfaction_score"), // 1-5 scale for overall session satisfaction
  feedback_text: text("feedback_text"), // Customer comments about recommendations
  collected_by: text("collected_by").notNull(), // "voice_ai", "staff", "web_form"
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

// Members table for team invitations
export const members = pgTable("members", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  first_name: text("first_name").notNull(),
  last_name: text("last_name").notNull(),
  role: text("role").notNull(),
  created_at: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updated_at: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// Recommendation system schemas
export const insertPreferenceTagSchema = createInsertSchema(preference_tags).omit({ id: true, created_at: true });
export const selectPreferenceTagSchema = createSelectSchema(preference_tags);
export const insertCustomerExplicitPreferenceSchema = createInsertSchema(customer_explicit_preferences).omit({ id: true, created_at: true });
export const selectCustomerExplicitPreferenceSchema = createSelectSchema(customer_explicit_preferences);
export const insertOrderLineItemSchema = createInsertSchema(order_line_items).omit({ id: true, created_at: true }).extend({
  unit_price: z.union([z.string(), z.number()]).transform((val) => typeof val === 'string' ? val : val.toString()),
});
export const selectOrderLineItemSchema = createSelectSchema(order_line_items);
export const insertCustomerMenuItemStatsSchema = createInsertSchema(customer_menu_item_stats).omit({ id: true, created_at: true, updated_at: true });
export const selectCustomerMenuItemStatsSchema = createSelectSchema(customer_menu_item_stats);
export const insertCustomerTagAffinitySchema = createInsertSchema(customer_tag_affinities).omit({ id: true, created_at: true, updated_at: true });
export const selectCustomerTagAffinitySchema = createSelectSchema(customer_tag_affinities);
export const insertRecommendationSessionSchema = createInsertSchema(recommendation_sessions).omit({ id: true, created_at: true });
export const selectRecommendationSessionSchema = createSelectSchema(recommendation_sessions);
export const insertRecommendationItemSchema = createInsertSchema(recommendation_items).omit({ id: true, created_at: true });
export const selectRecommendationItemSchema = createSelectSchema(recommendation_items);
export const insertRecommendationFeedbackSchema = createInsertSchema(recommendation_feedback).omit({ id: true, created_at: true });
export const selectRecommendationFeedbackSchema = createSelectSchema(recommendation_feedback);
export const insertMemberSchema = createInsertSchema(members).omit({ id: true, created_at: true, updated_at: true });
export const selectMemberSchema = createSelectSchema(members);

export const insertInvitationSchema = createInsertSchema(invitations, {
  email: z.string().email("Please enter a valid email address"),
  first_name: z.string().min(1, "First name is required"),
  last_name: z.string().min(1, "Last name is required"),
  role: z.enum(["staff", "manager", "admin"]).default("staff"),
}).omit({ 
  id: true, 
  created_at: true, 
  updated_at: true, 
  token_hash: true,
  expires_at: true,
  status: true,
  accepted_at: true,
  rejected_at: true,
  rejection_reason: true
});
export const selectInvitationSchema = createSelectSchema(invitations);

// Type exports
export type Restaurant = typeof restaurants.$inferSelect;
export type InsertRestaurant = z.infer<typeof insertRestaurantSchema>;
export type Customer = typeof customers.$inferSelect;
export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Reservation = typeof reservations.$inferSelect;
export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type PickupOrder = typeof pickup_orders.$inferSelect;
export type InsertPickupOrder = z.infer<typeof insertPickupOrderSchema>;
export type MenuItem = typeof menu_items.$inferSelect;
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;
export type MenuCategory = typeof menu_categories.$inferSelect;
export type InsertMenuCategory = z.infer<typeof insertMenuCategorySchema>;
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type UserRestaurant = typeof user_restaurants.$inferSelect;
export type InsertUserRestaurant = z.infer<typeof insertUserRestaurantSchema>;
export type CallActivity = typeof call_activities.$inferSelect;
export type InsertCallActivity = z.infer<typeof insertCallActivitySchema>;
export type MlUsage = typeof ml_usage.$inferSelect;
export type InsertMlUsage = z.infer<typeof insertMlUsageSchema>;
export type SubscriptionPlan = typeof subscription_plans.$inferSelect;
export type RestaurantSubscription = typeof restaurant_subscriptions.$inferSelect;
export type UsageCharge = typeof usage_charges.$inferSelect;

// New recommendation system types
export type PreferenceTag = typeof preference_tags.$inferSelect;
export type InsertPreferenceTag = z.infer<typeof insertPreferenceTagSchema>;
export type CustomerExplicitPreference = typeof customer_explicit_preferences.$inferSelect;
export type InsertCustomerExplicitPreference = z.infer<typeof insertCustomerExplicitPreferenceSchema>;
export type OrderLineItem = typeof order_line_items.$inferSelect;
export type InsertOrderLineItem = z.infer<typeof insertOrderLineItemSchema>;
export type CustomerMenuItemStats = typeof customer_menu_item_stats.$inferSelect;
export type InsertCustomerMenuItemStats = z.infer<typeof insertCustomerMenuItemStatsSchema>;
export type CustomerTagAffinity = typeof customer_tag_affinities.$inferSelect;
export type InsertCustomerTagAffinity = z.infer<typeof insertCustomerTagAffinitySchema>;
export type RecommendationSession = typeof recommendation_sessions.$inferSelect;
export type InsertRecommendationSession = z.infer<typeof insertRecommendationSessionSchema>;
export type RecommendationItem = typeof recommendation_items.$inferSelect;
export type InsertRecommendationItem = z.infer<typeof insertRecommendationItemSchema>;
export type RecommendationFeedback = typeof recommendation_feedback.$inferSelect;
export type InsertRecommendationFeedback = z.infer<typeof insertRecommendationFeedbackSchema>;
export type Member = typeof members.$inferSelect;
export type InsertMember = z.infer<typeof insertMemberSchema>;

export type InsertInvitation = z.infer<typeof insertInvitationSchema>;
export type Invitation = typeof invitations.$inferSelect;
