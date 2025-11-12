import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { VapiService, type VapiCallEvent } from "./vapi";
// Authentication middleware
function authenticateApiKey(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  const validApiKey =
    "api_44a79c6404b55c171e4207335cf85f53727f5a09bcd97e383c71578db3d0c95a";

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      error: "Unauthorized",
      message: "Missing or invalid authorization header",
    });
  }

  const token = authHeader.slice(7); // Remove 'Bearer ' prefix
  if (token !== validApiKey) {
    return res
      .status(401)
      .json({ error: "Unauthorized", message: "Invalid API key" });
  }

  next();
}

// Alias for backwards compatibility
const requireApiKey = authenticateApiKey;
import {
  insertCustomerSchema,
  insertReservationSchema,
  insertPickupOrderSchema,
  insertMenuItemSchema,
  insertMenuCategorySchema,
  insertUserSchema,
  insertUserRestaurantSchema,
  insertMemberSchema,
  insertInvitationSchema,
  // Recommendation system schemas
  insertPreferenceTagSchema,
  insertCustomerExplicitPreferenceSchema,
  insertOrderLineItemSchema,
  insertRecommendationFeedbackSchema,
} from "@shared/schema";
import { ObjectStorageService } from "./objectStorage";
import { popularItemsService } from "./popularItems";
import { supabaseSync } from "./supabaseSync";
import OpenAI from "openai";
import { ZodError } from "zod";
import { db } from "./db";
import { eq, and, sql } from "drizzle-orm";
import { menu_items } from "@shared/schema";

// Menu parsing function
async function parseMenuFile(fileUrl: string): Promise<
  Array<{
    name: string;
    description?: string;
    price: number;
    category?: string;
    dietary_tags?: string[];
  }>
> {
  try {
    // Extract file extension from URL
    const url = new URL(fileUrl);
    const extension = url.pathname.split(".").pop()?.toLowerCase();

    // For demo purposes, return sample parsed data
    // In production, you'd implement actual parsing based on file type
    const sampleItems = [
      {
        name: "Margherita Pizza",
        description: "Fresh mozzarella, tomato sauce, basil",
        price: 18.99,
        category: "Pizza",
        dietary_tags: ["vegetarian"],
      },
      {
        name: "Caesar Salad",
        description: "Romaine lettuce, parmesan, croutons, caesar dressing",
        price: 12.99,
        category: "Salads",
        dietary_tags: ["vegetarian"],
      },
      {
        name: "Grilled Salmon",
        description: "Atlantic salmon with lemon herbs",
        price: 26.99,
        category: "Main Courses",
        dietary_tags: ["gluten-free"],
      },
    ];

    console.log(`Parsing ${extension} file: ${fileUrl}`);

    // Return sample data for now
    // TODO: Implement actual file parsing based on extension
    return sampleItems;
  } catch (error) {
    console.error("Error parsing menu file:", error);
    throw new Error("Failed to parse menu file");
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // IMPORTANT: Place authentication-free endpoints BEFORE any other routes
  // Pronunciation generation endpoint (no auth required for internal use)
  app.post("/api/pronunciation/generate", async (req, res) => {
    try {
      const { itemName } = req.body;

      if (!itemName || typeof itemName !== "string") {
        return res.status(400).json({ error: "itemName is required" });
      }

      console.log(`Generating pronunciation for: ${itemName}`);

      const { default: OpenAI } = await import("openai");
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const prompt = `Generate a pronunciation guide for the restaurant menu item "${itemName}". 
      
      Return only the phonetic pronunciation using simple syllables separated by hyphens. 
      Use capital letters to indicate stressed syllables.
      
      Examples:
      - "Bruschetta" → "broo-SKET-ta"
      - "Gnocchi" → "NYOK-kee" 
      - "Quinoa" → "KEEN-wah"
      - "Pho" → "FUH"
      
      Provide just the pronunciation guide, nothing else.`;

      const response = await openai.chat.completions.create({
        // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 50,
        temperature: 0.3,
      });

      const pronunciation = response.choices[0].message.content?.trim() || "";

      if (!pronunciation) {
        throw new Error("Failed to generate pronunciation");
      }

      console.log(`Generated pronunciation: ${pronunciation}`);
      res.json({ pronunciation });
    } catch (error) {
      console.error("Error generating pronunciation:", error);
      res.status(500).json({ error: "Failed to generate pronunciation guide" });
    }
  });

  // Generate food types for voice AI recognition
  app.post("/api/openai/food-types", async (req, res) => {
    try {
      const { itemName, description, category } = req.body;

      if (!itemName || typeof itemName !== "string") {
        return res.status(400).json({ error: "itemName is required" });
      }

      console.log(`Generating food types for: ${itemName}`);

      const { default: OpenAI } = await import("openai");
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const prompt = `Analyze the restaurant menu item and classify it into food types that customers might ask about.

      Item Name: "${itemName}"
      Description: "${description || "No description"}"
      Category: "${category || "No category"}"

      Generate a JSON object with a "food_types" array of food types that customers might use when asking about this item. Use common terms customers would say like:
      
      Protein types: "beef", "chicken", "pork", "lamb", "duck", "turkey", "fish", "salmon", "tuna", "shrimp", "crab", "lobster", "scallops", "mussels", "seafood"
      
      Food categories: "pasta", "pizza", "soup", "salad", "sandwich", "burger", "steak", "ribs", "wings", "tacos", "sushi", "rice", "noodles", "bread", "cheese", "eggs"
      
      Cooking styles: "grilled", "fried", "roasted", "baked", "steamed", "raw", "smoked"
      
      Cuisine types: "italian", "asian", "mexican", "american", "mediterranean", "indian", "thai", "chinese", "japanese"

      Return only a JSON object with "food_types" array, maximum 5 items. Be specific and practical for voice AI recognition.

      Examples:
      - "Grilled Atlantic Salmon" → {"food_types": ["salmon", "fish", "seafood", "grilled"]}
      - "Margherita Pizza" → {"food_types": ["pizza", "italian", "cheese"]}
      - "BBQ Beef Ribs" → {"food_types": ["beef", "ribs", "bbq", "grilled"]}
      - "Chicken Caesar Salad" → {"food_types": ["chicken", "salad"]}
      - "Lobster Bisque" → {"food_types": ["lobster", "seafood", "soup"]}`;

      const response = await openai.chat.completions.create({
        // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 100,
        temperature: 0.3,
      });

      const result = JSON.parse(
        response.choices[0].message.content || '{"food_types": []}',
      );
      const foodTypes = Array.isArray(result.food_types)
        ? result.food_types
        : [];

      console.log(`Generated food types: ${JSON.stringify(foodTypes)}`);
      res.json({ food_types: foodTypes.slice(0, 5) }); // Limit to 5 types
    } catch (error) {
      console.error("Error generating food types:", error);
      res.status(500).json({ error: "Failed to generate food types" });
    }
  });

  const vapiService = new VapiService();

  // VAPI webhook endpoint
  app.post("/api/vapi/webhook", async (req, res) => {
    try {
      const event: VapiCallEvent = req.body;
      const vapiPhoneId = req.headers["x-vapi-phone-id"] as string;

      console.log("VAPI webhook received:", JSON.stringify(event, null, 2));
      console.log("VAPI Phone ID from header:", vapiPhoneId);

      // Find restaurant by vapi_phone_id
      let restaurantId = null;
      if (vapiPhoneId) {
        const restaurants = await storage.getAllRestaurants();
        const restaurant = restaurants.find(
          (r: any) => r.vapi_phone_id === vapiPhoneId,
        );
        if (restaurant) {
          restaurantId = restaurant.id;
          console.log("Matched restaurant:", restaurantId);
        } else {
          console.log("No restaurant found for VAPI phone ID:", vapiPhoneId);
        }
      }

      const processedActivity = await vapiService.processWebhookEvent(
        event,
        restaurantId,
      );

      if (processedActivity) {
        console.log("Successfully processed VAPI call:", processedActivity.id);
        res.json({ success: true, activity: processedActivity });
      } else {
        console.log("VAPI webhook processed but no activity created");
        res.json({
          success: true,
          message: "Event processed but no activity created",
        });
      }
    } catch (error) {
      console.error("VAPI webhook error:", error);
      res.status(500).json({ error: "Failed to process webhook" });
    }
  });

  // Test endpoint to simulate VAPI webhook calls for testing
  app.post("/api/vapi/test-webhook", async (req, res) => {
    try {
      // Create a realistic test VAPI event
      const testEvent: VapiCallEvent = {
        message: {
          type: "end-of-call-report",
          call: {
            id: `test_call_${Date.now()}`,
            phoneNumberId: "03ebdbb0-6a1f-4891-9f59-c3a3a94a4d01", // Rothschild's actual VAPI phone ID
            status: "ended",
            startedAt: new Date(Date.now() - 180000).toISOString(), // 3 minutes ago
            endedAt: new Date().toISOString(),
            cost: 0.45,
            transcript:
              "Hi, I'd like to make a reservation for tonight. Yes, party of 4 at 7:30 PM would be perfect. Thank you so much!",
            summary:
              "Customer successfully booked a reservation for 4 guests at 7:30 PM tonight",
            analysis: {
              sentiment: "excellent",
              successEvaluation: "successful",
              structuredData: {
                intent: "reservation",
                outcome: "successful",
                customerName: "John Smith",
                guests: "4",
                dateTime: new Date(
                  Date.now() + 3 * 60 * 60 * 1000,
                ).toISOString(), // 3 hours from now
                time: "7:30 PM",
                date: "tonight",
              },
            },
            customer: {
              number: "+1 555 123-4567",
            },
          },
        },
      };

      const processedActivity =
        await vapiService.processWebhookEvent(testEvent);

      if (processedActivity) {
        console.log(
          "Successfully processed test VAPI call:",
          processedActivity.id,
        );
        res.json({
          success: true,
          activity: processedActivity,
          message: "Test call logged successfully!",
        });
      } else {
        res.json({
          success: false,
          message: "Test call processed but no activity created",
        });
      }
    } catch (error) {
      console.error("Test webhook error:", error);
      res.status(500).json({ error: "Failed to process test webhook" });
    }
  });

  // VAPI Assistant Management Routes
  app.post(
    "/api/restaurants/:restaurantId/vapi/assistant",
    authenticateApiKey,
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const { vapiApi } = await import("./vapi-api-integration");

        const restaurant = await storage.getRestaurant(restaurantId);
        if (!restaurant) {
          return res.status(404).json({ message: "Restaurant not found" });
        }

        // Get settings from request body or use defaults
        const settings =
          req.body.settings || vapiApi.getDefaultSettings(restaurant);

        const assistant = await vapiApi.createAssistant(restaurantId, settings);
        if (!assistant) {
          return res
            .status(500)
            .json({ message: "Failed to create VAPI assistant" });
        }

        res.json({ assistant, message: "VAPI assistant created successfully" });
      } catch (error) {
        console.error("Error creating VAPI assistant:", error);
        res.status(500).json({
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  app.patch(
    "/api/restaurants/:restaurantId/vapi/assistant/:assistantId",
    authenticateApiKey,
    async (req, res) => {
      try {
        const { restaurantId, assistantId } = req.params;
        const { vapiApi } = await import("./vapi-api-integration");

        const settings = req.body.settings || {};

        const assistant = await vapiApi.updateAssistant(
          assistantId,
          restaurantId,
          settings,
        );
        if (!assistant) {
          return res
            .status(500)
            .json({ message: "Failed to update VAPI assistant" });
        }

        res.json({ assistant, message: "VAPI assistant updated successfully" });
      } catch (error) {
        console.error("Error updating VAPI assistant:", error);
        res.status(500).json({
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  app.get(
    "/api/restaurants/:restaurantId/vapi/assistant",
    authenticateApiKey,
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const { vapiApi } = await import("./vapi-api-integration");

        const restaurant = await storage.getRestaurant(restaurantId);
        if (!restaurant) {
          return res.status(404).json({ message: "Restaurant not found" });
        }

        if (!restaurant.vapi_assistant_id) {
          return res.json({ assistant: null, hasAssistant: false });
        }

        const assistant = await vapiApi.getAssistant(
          restaurant.vapi_assistant_id,
          restaurantId,
        );
        res.json({ assistant, hasAssistant: !!assistant });
      } catch (error) {
        console.error("Error getting VAPI assistant:", error);
        res.status(500).json({
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  app.delete(
    "/api/restaurants/:restaurantId/vapi/assistant/:assistantId",
    authenticateApiKey,
    async (req, res) => {
      try {
        const { restaurantId, assistantId } = req.params;
        const { vapiApi } = await import("./vapi-api-integration");

        const success = await vapiApi.deleteAssistant(
          assistantId,
          restaurantId,
        );
        if (!success) {
          return res
            .status(500)
            .json({ message: "Failed to delete VAPI assistant" });
        }

        res.json({ message: "VAPI assistant deleted successfully" });
      } catch (error) {
        console.error("Error deleting VAPI assistant:", error);
        res.status(500).json({
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  // VAPI Assistant Settings Routes
  app.get(
    "/api/restaurants/:restaurantId/vapi/settings",
    authenticateApiKey,
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const { vapiApi } = await import("./vapi-api-integration");

        const restaurant = await storage.getRestaurant(restaurantId);
        if (!restaurant) {
          return res.status(404).json({ message: "Restaurant not found" });
        }

        const defaultSettings = vapiApi.getDefaultSettings(restaurant);
        res.json({ settings: defaultSettings });
      } catch (error) {
        console.error("Error getting VAPI settings:", error);
        res.status(500).json({
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  // Get VAPI-compatible voices for voice selection
  app.get("/api/vapi/voices", authenticateApiKey, async (req, res) => {
    try {
      // Return VAPI-supported voices (full list matching VAPI interface)
      const vapiVoices = [
        { voice_id: "21m00Tcm4TlvDq8ikWAM", name: "Sarah", category: "premade", gender: "female", accent: "american", age: "young", description: "Professional Female", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "29vD33N1CtxCmqQRPOHJ", name: "Drew", category: "premade", gender: "male", accent: "american", age: "young", description: "Warm Male", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "LcfcDJNUP1GQjkzn1xUU", name: "Emily", category: "premade", gender: "female", accent: "american", age: "young", description: "Friendly Female", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", category: "premade", gender: "female", accent: "american", age: "young", description: "Professional Female", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "pqHfZKP75CvOlQylNhV4", name: "Bill", category: "premade", gender: "male", accent: "american", age: "middle", description: "Professional Male", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "EXAVITQu4vr4xnSDxMaL", name: "Bella", category: "premade", gender: "female", accent: "american", age: "young", description: "Friendly, warm", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "z9fAnlkpzviPz146aGWa", name: "Will", category: "premade", gender: "male", accent: "american", age: "young", description: "Friendly, upbeat", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "cgSgspJ2msm6clMCkdW9", name: "Jessica", category: "premade", gender: "female", accent: "american", age: "young", description: "Expressive, confident", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "bVMeCyTHy58xNoL34h3p", name: "Jeremy", category: "premade", gender: "male", accent: "american", age: "young", description: "Excited, energetic", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "FGY2WhTYpPnrIDTdsKH5", name: "Clyde", category: "premade", gender: "male", accent: "american", age: "middle", description: "War veteran", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "ThT5KcBeYPX3keUQqHPh", name: "Joseph", category: "premade", gender: "male", accent: "british", age: "middle", description: "British narrator", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "pFZP5JQG7iQjIQuC4Bku", name: "Serena", category: "premade", gender: "female", accent: "american", age: "middle", description: "Pleasant, friendly", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "MF3mGyEYCl7XYWbV9V6O", name: "Patrick", category: "premade", gender: "male", accent: "american", age: "middle", description: "News reporter", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "N2lVS1w4EtoT3dr4eOWO", name: "Callum", category: "premade", gender: "male", accent: "american", age: "middle", description: "Hoarse, intense", settings: { stability: 0.5, similarity_boost: 0.8 } },
        { voice_id: "9BWtsMINqrJLrRacOk9x", name: "Aria", category: "premade", gender: "female", accent: "american", age: "young", description: "Expressive, narration", settings: { stability: 0.5, similarity_boost: 0.8 } },
      ];
      
      res.json({ 
        message: "VAPI-compatible voices",
        voices: vapiVoices
      });
    } catch (error) {
      console.error("Error fetching VAPI voices:", error);
      res.status(500).json({ 
        message: "Internal server error",
        voices: []
      });
    }
  });

  // Get 11labs voices for voice selection
  app.get("/api/elevenlabs/voices", authenticateApiKey, async (req, res) => {
    try {
      // Check if 11labs API key is available
      const apiKey = process.env.ELEVENLABS_API_KEY;
      if (!apiKey) {
        // Return sample 11labs voices for demonstration when API key is not configured
        const sampleVoices = [
          { voice_id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel", category: "premade", gender: "female", accent: "american", age: "young", description: "Calm, confident", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "AZnzlk1XvdvUeBnXmlld", name: "Domi", category: "premade", gender: "female", accent: "american", age: "young", description: "Strong, assertive", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "EXAVITQu4vr4xnSDxMaL", name: "Bella", category: "premade", gender: "female", accent: "american", age: "young", description: "Friendly, warm", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "ErXwobaYiN019PkySvjV", name: "Antoni", category: "premade", gender: "male", accent: "american", age: "young", description: "Well-rounded, versatile", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "VR6AewLTigWG4xSOukaG", name: "Arnold", category: "premade", gender: "male", accent: "american", age: "middle", description: "Crisp, authoritative", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "pNInz6obpgDQGcFmaJgB", name: "Adam", category: "premade", gender: "male", accent: "american", age: "middle", description: "Deep, professional", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "yoZ06aMxZJJ28mfd3POQ", name: "Sam", category: "premade", gender: "male", accent: "american", age: "young", description: "Raspy, casual", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "TxGEqnHWrfWFTfGW9XjX", name: "Josh", category: "premade", gender: "male", accent: "american", age: "young", description: "Deep, serious", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "JBFqnCBsd6RMkjVDRZzb", name: "George", category: "premade", gender: "male", accent: "british", age: "middle", description: "Warm, British", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "N2lVS1w4EtoT3dr4eOWO", name: "Callum", category: "premade", gender: "male", accent: "american", age: "middle", description: "Hoarse, intense", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "IKne3meq5aSn9XLyUdCD", name: "Charlie", category: "premade", gender: "male", accent: "australian", age: "middle", description: "Casual, Australian", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "onwK4e9ZLuTAKqWW03F9", name: "Daniel", category: "premade", gender: "male", accent: "british", age: "middle", description: "Deep, British", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "CYw3kZ02Hs0563khs1Fj", name: "Emily", category: "premade", gender: "female", accent: "american", age: "young", description: "Calm, soft", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "D38z5RcWu1voky8WS1ja", name: "Ethan", category: "premade", gender: "male", accent: "american", age: "young", description: "Gentle, young", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "g5CIjZEefAph4nQFvHAz", name: "Freya", category: "premade", gender: "female", accent: "american", age: "young", description: "Expressive, young", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", category: "premade", gender: "female", accent: "american", age: "young", description: "Warm, friendly", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "jsCqWAovK2LkecY7zXl4", name: "Sarah", category: "premade", gender: "female", accent: "american", age: "young", description: "Soft, pleasant", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "z9fAnlkpzviPz146aGWa", name: "Will", category: "premade", gender: "male", accent: "american", age: "young", description: "Friendly, upbeat", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "cgSgspJ2msm6clMCkdW9", name: "Jessica", category: "premade", gender: "female", accent: "american", age: "young", description: "Expressive, confident", settings: { stability: 0.5, similarity_boost: 0.8 } },
          { voice_id: "bVMeCyTHy58xNoL34h3p", name: "Jeremy", category: "premade", gender: "male", accent: "american", age: "young", description: "Excited, energetic", settings: { stability: 0.5, similarity_boost: 0.8 } },
        ];
        
        return res.json({ 
          message: "Using sample voices (11labs API key not configured)",
          voices: sampleVoices
        });
      }

      const response = await fetch("https://api.elevenlabs.io/v1/voices", {
        headers: {
          "xi-api-key": apiKey,
        },
      });

      if (!response.ok) {
        console.error("11labs API error:", response.status, response.statusText);
        return res.status(response.status).json({ 
          message: "Failed to fetch voices from 11labs",
          voices: []
        });
      }

      const data = await response.json();
      
      // Transform the response to match our expected format
      const voices = data.voices?.map((voice: any) => ({
        voice_id: voice.voice_id,
        name: voice.name,
        category: voice.category || "premade",
        gender: voice.labels?.gender || "unknown",
        accent: voice.labels?.accent || "unknown",
        age: voice.labels?.age || "unknown",
        description: voice.labels?.description || "",
        settings: voice.settings || { stability: 0.5, similarity_boost: 0.8 },
      })) || [];

      res.json({ voices });
    } catch (error) {
      console.error("Error fetching 11labs voices:", error);
      res.status(500).json({ 
        message: "Internal server error",
        voices: []
      });
    }
  });

  // Test endpoint for pickup order simulation
  app.post("/api/vapi/test-pickup-order", async (req, res) => {
    try {
      const testEvent: VapiCallEvent = {
        message: {
          type: "end-of-call-report",
          call: {
            id: `test_pickup_${Date.now()}`,
            phoneNumberId: "03ebdbb0-6a1f-4891-9f59-c3a3a94a4d01",
            status: "ended",
            startedAt: new Date(Date.now() - 240000).toISOString(), // 4 minutes ago
            endedAt: new Date().toISOString(),
            cost: 0.32,
            transcript:
              "I'd like to order the Fettuccine Romano and Caesar Salad for pickup. Can I get it ready in 30 minutes? Great, thank you!",
            summary:
              "Customer successfully placed pickup order for Fettuccine Romano and Caesar Salad",
            analysis: {
              sentiment: "good",
              successEvaluation: "successful",
              structuredData: {
                intent: "order",
                outcome: "successful",
                customerName: "Sarah Johnson",
                items: [
                  { name: "Fettuccine Romano", quantity: 1, price: 21.0 },
                  { name: "Caesar Salad", quantity: 1, price: 12.99 },
                ],
                total: "33.99",
                pickupTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes from now
                specialInstructions: "Extra parmesan on the side",
              },
            },
            customer: {
              number: "+1 555 987-6543",
            },
          },
        },
      };

      const processedActivity =
        await vapiService.processWebhookEvent(testEvent);

      if (processedActivity) {
        console.log(
          "Successfully processed test pickup order:",
          processedActivity.id,
        );
        res.json({
          success: true,
          activity: processedActivity,
          message: "Test pickup order logged successfully!",
        });
      } else {
        res.json({
          success: false,
          message: "Test pickup order processed but no activity created",
        });
      }
    } catch (error) {
      console.error("Test pickup order error:", error);
      res.status(500).json({ error: "Failed to process test pickup order" });
    }
  });

  // Sync call logs from VAPI API
  app.post("/api/vapi/sync-calls/:restaurantId", async (req, res) => {
    try {
      const restaurantId = req.params.restaurantId;
      const phoneNumberId =
        req.body.phoneNumberId || "ph_rothschilds_actual_vapi_id";

      const syncedCount = await vapiService.syncCallLogsFromVapi(
        restaurantId,
        phoneNumberId,
      );

      res.json({
        success: true,
        syncedCount,
        message: `Successfully synced ${syncedCount} new call logs from VAPI`,
      });
    } catch (error) {
      console.error("Sync calls error:", error);
      res.status(500).json({ error: "Failed to sync call logs" });
    }
  });

  // Get restaurant settings
  app.get("/api/restaurants/:id/settings", async (req, res) => {
    try {
      const restaurantId = req.params.id;
      
      // Try to get data from Supabase first, fall back to local storage
      let restaurant;
      let supabaseRestaurant;
      
      try {
        // Attempt to get data from Supabase
        supabaseRestaurant = await supabaseSync.getRestaurant(restaurantId);
        console.log(`📥 Fetched restaurant data from Supabase:`, supabaseRestaurant ? 'Success' : 'Not found');
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.log(`⚠️ Supabase fetch failed, using local data:`, errorMessage);
      }
      
      // Get local data as fallback
      restaurant = await storage.getRestaurant(restaurantId);
      if (!restaurant) {
        return res.status(404).json({ message: "Restaurant not found" });
      }

      // Prioritize Supabase data for feature toggles and business hours, local for other settings
      const settings = {
        voice: {
          voice_id: restaurant.ai_voice || "sophia",
          speed: restaurant.ai_voice_speed || 1.0,
          pitch: restaurant.ai_voice_pitch || 0,
          volume: restaurant.ai_voice_volume || 100,
        },
        personality: {
          tone: restaurant.ai_tone || "professional",
          humor_level: restaurant.ai_humor_level || 3,
          formality: restaurant.ai_formality || "balanced",
          chattiness: restaurant.ai_chattiness || 5,
          system_prompt:
            restaurant.ai_system_prompt ||
            "You are a helpful restaurant receptionist. Be friendly, professional, and efficient when handling reservations and orders.",
        },
        // Prioritize Supabase data for these fields
        business_hours: supabaseRestaurant?.business_hours || restaurant.business_hours || "Monday-Sunday: 11:00 AM - 10:00 PM",
        business_hours_structured: supabaseRestaurant?.business_hours || restaurant.business_hours_structured || null,
        accepts_reservations: supabaseRestaurant?.accepts_reservations ?? restaurant.accepts_reservations ?? true,
        accepts_pickup: supabaseRestaurant?.accepts_pickup ?? restaurant.accepts_pickup ?? true,
        call_activity_enabled: restaurant.call_activity_enabled ?? true,
        vapi_phone_id: restaurant.vapi_phone_id || "ph_rothschilds_actual_vapi_id",
      };

      console.log(`📊 Settings response (Supabase priority for toggles):`, {
        source: supabaseRestaurant ? 'Supabase + Local' : 'Local only',
        accepts_reservations: settings.accepts_reservations,
        accepts_pickup: settings.accepts_pickup,
        business_hours_source: supabaseRestaurant?.business_hours ? 'Supabase' : 'Local'
      });

      res.json(settings);
    } catch (error) {
      console.error("Error fetching restaurant settings:", error);
      res.status(500).json({ message: "Failed to fetch settings" });
    }
  });

  // Update restaurant settings
  app.patch("/api/restaurants/:id/settings", async (req, res) => {
    try {
      const restaurantId = req.params.id;
      const updates = req.body;


      // Flatten the nested settings for database storage
      const dbUpdates: any = {};

      if (updates.voice) {
        if (updates.voice.voice_id) dbUpdates.ai_voice = updates.voice.voice_id;
        if (updates.voice.speed) dbUpdates.ai_voice_speed = updates.voice.speed;
        if (updates.voice.pitch) dbUpdates.ai_voice_pitch = updates.voice.pitch;
        if (updates.voice.volume)
          dbUpdates.ai_voice_volume = updates.voice.volume;
      }

      if (updates.personality) {
        if (updates.personality.tone)
          dbUpdates.ai_tone = updates.personality.tone;
        if (updates.personality.humor_level)
          dbUpdates.ai_humor_level = updates.personality.humor_level;
        if (updates.personality.formality)
          dbUpdates.ai_formality = updates.personality.formality;
        if (updates.personality.chattiness)
          dbUpdates.ai_chattiness = updates.personality.chattiness;
        if (updates.personality.system_prompt)
          dbUpdates.ai_system_prompt = updates.personality.system_prompt;
      }

      if (updates.business_hours_structured) {
        dbUpdates.business_hours_structured = updates.business_hours_structured;
        dbUpdates.business_hours = JSON.stringify(
          updates.business_hours_structured,
        );
      }
      if (updates.business_hours) {
        // Handle both string and object business_hours
        if (typeof updates.business_hours === 'string') {
          dbUpdates.business_hours = updates.business_hours;
          try {
            dbUpdates.business_hours_structured = JSON.parse(
              updates.business_hours,
            );
          } catch (error) {
            console.error('Failed to parse business_hours JSON:', error);
          }
        } else if (typeof updates.business_hours === 'object') {
          // business_hours is already an object
          dbUpdates.business_hours_structured = updates.business_hours;
          dbUpdates.business_hours = JSON.stringify(updates.business_hours);
        }
      }

      if (updates.vapi_phone_id)
        dbUpdates.vapi_phone_id = updates.vapi_phone_id;

      // Handle feature toggles
      if (updates.accepts_reservations !== undefined)
        dbUpdates.accepts_reservations = updates.accepts_reservations;
      if (updates.accepts_pickup !== undefined)
        dbUpdates.accepts_pickup = updates.accepts_pickup;
      if (updates.call_activity_enabled !== undefined)
        dbUpdates.call_activity_enabled = updates.call_activity_enabled;

      console.log(
        `🔄 Database updates to apply:`,
        JSON.stringify(dbUpdates, null, 2),
      );

      const updatedRestaurant = await storage.updateRestaurant(
        restaurantId,
        dbUpdates,
      );
      console.log(
        `✅ Restaurant updated successfully, triggering Supabase sync...`,
      );

      // Sync updated restaurant data to Supabase
      try {
        await supabaseSync.syncRestaurant(updatedRestaurant);
        console.log(`✅ Restaurant synced to Supabase successfully`);
      } catch (error) {
        console.error(`❌ Failed to sync restaurant to Supabase:`, error);
      }

      res.json(updatedRestaurant);
    } catch (error) {
      console.error("Error updating restaurant settings:", error);
      res.status(500).json({ message: "Failed to update settings" });
    }
  });

  // Restaurant routes
  app.get("/api/restaurants", async (req, res) => {
    try {
      const userId = (req.query.userId as string) || "demo-user";
      const restaurants = await storage.getRestaurantsByUserId(userId);
      res.json(restaurants);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch restaurants" });
    }
  });

  app.get("/api/restaurants/:id", async (req, res) => {
    try {
      const restaurant = await storage.getRestaurant(req.params.id);
      if (!restaurant) {
        return res.status(404).json({ message: "Restaurant not found" });
      }
      res.json(restaurant);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch restaurant" });
    }
  });

  // Dashboard metrics
  app.get("/api/restaurants/:id/metrics", async (req, res) => {
    try {
      const metrics = await storage.getDashboardMetrics(req.params.id);
      res.json(metrics);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch metrics" });
    }
  });

  app.get("/api/restaurants/:id/activity", async (req, res) => {
    try {
      const restaurantId = req.params.id;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;

      // Get real VAPI call activities from database
      const activities = await storage.getCallActivities(restaurantId, limit);

      // Transform database format to expected frontend format
      const formattedActivities = activities.map((activity) => ({
        id: activity.id,
        type: activity.type,
        summary: activity.summary,
        details: activity.details || "",
        phone: activity.phone || "Unknown",
        duration: activity.duration || "0:00",
        status: activity.status || "completed",
        time: activity.created_at?.toISOString() || new Date().toISOString(),
        customer_sentiment: activity.customer_sentiment,
        transcript: activity.transcript,
        vapi_call_id: activity.vapi_call_id,
        cost: activity.cost,
        recording_url: activity.recording_url,
      }));

      res.json(formattedActivities);
    } catch (error) {
      console.error("Error fetching call activities:", error);
      res.status(500).json({ message: "Failed to fetch activity" });
    }
  });

  app.get("/api/restaurants/:id/conversation-stats", async (req, res) => {
    try {
      const period = (req.query.period as string) || "weekly";
      const stats = await storage.getConversationStats(req.params.id, period);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch conversation stats" });
    }
  });

  // Menu reorder endpoint
  app.put("/api/restaurants/:id/menu/reorder", async (req, res) => {
    try {
      const restaurantId = req.params.id;
      const { updates } = req.body; // Array of { id: number, display_order: number }

      if (!Array.isArray(updates)) {
        return res.status(400).json({ message: "Updates must be an array" });
      }

      // Update each menu item's display order
      for (const update of updates) {
        await storage.updateMenuItem(update.id, {
          display_order: update.display_order,
        });
      }

      res.json({ message: "Menu order updated successfully" });
    } catch (error) {
      console.error("Error updating menu order:", error);
      res.status(500).json({ message: "Failed to update menu order" });
    }
  });

  // Object storage upload endpoint
  app.post("/api/objects/upload", async (req, res) => {
    try {
      const { ObjectStorageService } = await import("./objectStorage");
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error generating upload URL:", error);
      res.status(500).json({ error: "Failed to generate upload URL" });
    }
  });

  // Supabase health check endpoint (public)
  app.get("/api/supabase/health", async (req, res) => {
    try {
      const { supabaseSync } = await import("./supabaseSync");
      const testData = await supabaseSync.getAllRestaurants();
      res.json({
        status: "connected",
        restaurantCount: testData.length,
        message: "Supabase connection successful",
      });
    } catch (error) {
      console.error("Supabase health check failed:", error);
      res.status(500).json({
        status: "error",
        message:
          error instanceof Error ? error.message : "Supabase connection failed",
      });
    }
  });

  // Delete menu categories from Supabase
  app.delete(
    "/api/supabase/categories/:restaurantId",
    authenticateApiKey,
    async (req, res) => {
      try {
        const restaurantId = req.params.restaurantId;
        const { supabaseSync } = await import("./supabaseSync");

        await supabaseSync.deleteMenuCategories(restaurantId);

        res.json({
          success: true,
          message: `Successfully deleted menu categories from Supabase for restaurant: ${restaurantId}`,
        });
      } catch (error) {
        console.error("Error deleting categories from Supabase:", error);
        res.status(500).json({
          error: "Failed to delete categories from Supabase",
          message: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  // Push data TO Supabase from local database
  app.post(
    "/api/supabase/push/:restaurantId",
    authenticateApiKey,
    async (req, res) => {
      try {
        const restaurantId = req.params.restaurantId;
        const { supabaseSync } = await import("./supabaseSync");

        // Get local restaurant data
        const restaurant = await storage.getRestaurant(restaurantId);
        if (!restaurant) {
          return res.status(404).json({ error: "Restaurant not found" });
        }

        // Get local menu items
        const menuItems = await storage.getMenuItems(restaurantId);

        // Sync restaurant data to Supabase
        await supabaseSync.syncRestaurant(restaurant);

        // Sync menu items to Supabase
        await supabaseSync.syncMenuItems(restaurantId, menuItems);

        res.json({
          success: true,
          message: `Successfully pushed ${menuItems.length} menu items to Supabase`,
          restaurantId: restaurantId,
          menuItemCount: menuItems.length,
        });
      } catch (error) {
        console.error("Error pushing data to Supabase:", error);
        res.status(500).json({
          error: "Failed to push data to Supabase",
          details: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  // Pull data FROM Supabase to local database
  app.post(
    "/api/supabase/pull/:restaurantId",
    authenticateApiKey,
    async (req, res) => {
      try {
        const restaurantId = req.params.restaurantId;
        const { supabaseSync } = await import("./supabaseSync");

        // Pull restaurant data
        const restaurantData = await supabaseSync.pullRestaurant(restaurantId);
        if (restaurantData) {
          // Update or create local restaurant
          try {
            await storage.updateRestaurant(restaurantId, {
              name: restaurantData.name,
              vapi_assistant_id: restaurantData.vapi_assistant_id,
            });
          } catch (error) {
            // Restaurant might not exist locally, create it
            await storage.createRestaurant({
              id: restaurantId,
              name: restaurantData.name || "Unknown Restaurant",
              vapi_phone_id:
                restaurantData.vapi_assistant_id || "default-phone-id",
              vapi_assistant_id: restaurantData.vapi_assistant_id,
            });
          }
        }

        // Pull menu items
        const menuItems = await supabaseSync.pullMenuItems(restaurantId);
        let importedCount = 0;

        for (const item of menuItems) {
          try {
            await storage.createMenuItem({
              restaurant_id: restaurantId,
              name: item.name,
              description: item.description || "",
              price: item.price?.toString() || "0",
              category: item.category || "Uncategorized",
              dietary_tags: item.dietary_tags || [],
              pronunciation_guide: item.pronunciation_guide || "",
              available: item.available !== false,
              image_url: item.image_url || "",
              display_order: 0,
              category_id: null,
            });
            importedCount++;
          } catch (error) {
            console.warn(`Failed to import menu item: ${item.name}`, error);
          }
        }

        res.json({
          message: "Data pulled from Supabase successfully",
          restaurant: restaurantData ? "updated" : "not found",
          menuItemsImported: importedCount,
          totalMenuItems: menuItems.length,
        });
      } catch (error) {
        console.error("Error pulling data from Supabase:", error);
        res.status(500).json({
          error: "Failed to pull data from Supabase",
          details: error instanceof Error ? error.message : "Unknown error",
        });
      }
    },
  );

  // Duplicate pronunciation endpoint removed - using the one at the top

  // Menu parsing endpoint with AI
  // Parse uploaded menu file (returns items for review, doesn't save them yet)
  app.post("/api/menu/parse", async (req, res) => {
    try {
      const { fileUrl, restaurantId } = req.body;

      if (!fileUrl || !restaurantId) {
        return res
          .status(400)
          .json({ error: "fileUrl and restaurantId are required" });
      }

      console.log(
        `Starting menu parse for restaurant: ${restaurantId}, file: ${fileUrl}`,
      );

      // Parse the menu file using AI without saving to database
      const { MenuParser } = await import("./menuParser");
      const parser = new MenuParser();
      const parsedItems = await parser.parseMenuForReview(fileUrl);

      // Get existing menu items for duplicate detection
      const existingItems = await storage.getMenuItems(restaurantId);

      // Check for duplicates and mark them
      const itemsWithDuplicateInfo = parsedItems.map((parsedItem: any) => {
        // Check for exact matches (name + price)
        const exactMatch = existingItems.find(
          (existing) =>
            existing.name.toLowerCase().trim() ===
              parsedItem.name.toLowerCase().trim() &&
            Math.abs(parseFloat(existing.price || "0") - parsedItem.price) <
              0.01,
        );

        if (exactMatch) {
          return {
            ...parsedItem,
            isDuplicate: true,
            existingItemId: exactMatch.id,
            conflictType: "exact" as const,
          };
        }

        // Check for name matches with different prices
        const nameMatch = existingItems.find(
          (existing) =>
            existing.name.toLowerCase().trim() ===
            parsedItem.name.toLowerCase().trim(),
        );

        if (nameMatch) {
          return {
            ...parsedItem,
            isDuplicate: true,
            existingItemId: nameMatch.id,
            conflictType: "name_price" as const,
          };
        }

        // Check for similar names (fuzzy matching)
        const similarMatch = existingItems.find((existing) => {
          const similarity = calculateSimilarity(
            existing.name.toLowerCase(),
            parsedItem.name.toLowerCase(),
          );
          return similarity > 0.8; // 80% similarity threshold
        });

        if (similarMatch) {
          return {
            ...parsedItem,
            isDuplicate: true,
            existingItemId: similarMatch.id,
            conflictType: "name" as const,
          };
        }

        return parsedItem;
      });

      res.json({
        items: itemsWithDuplicateInfo,
        duplicateCount: itemsWithDuplicateInfo.filter(
          (item: any) => item.isDuplicate,
        ).length,
        newItemCount: itemsWithDuplicateInfo.filter(
          (item: any) => !item.isDuplicate,
        ).length,
      });
    } catch (error) {
      console.error("Error parsing menu:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      // Provide user-friendly error messages
      if (errorMessage.includes("Unsupported file format")) {
        res.status(400).json({
          error: "Unsupported file format",
          details: errorMessage,
          supportedFormats: "Please upload PNG, JPEG, GIF, or WebP image files",
        });
      } else {
        res.status(500).json({
          error: "Failed to parse menu file",
          details: errorMessage,
        });
      }
    }
  });

  // Batch menu parsing endpoint (multiple files)
  app.post("/api/menu/parse-batch", async (req, res) => {
    try {
      const { fileUrls, restaurantId } = req.body;

      if (
        !fileUrls ||
        !Array.isArray(fileUrls) ||
        fileUrls.length === 0 ||
        !restaurantId
      ) {
        return res
          .status(400)
          .json({ error: "fileUrls array and restaurantId are required" });
      }

      console.log(
        `Starting batch menu parse for restaurant: ${restaurantId}, files: ${fileUrls.length}`,
      );

      // Set longer timeout for complex processing
      req.setTimeout(300000); // 5 minutes
      res.setTimeout(300000); // 5 minutes

      // Parse multiple menu files using AI without saving to database
      const { MenuParser } = await import("./menuParser");
      const parser = new MenuParser();

      // Process all files and combine results
      let allParsedItems: any[] = [];

      for (let i = 0; i < fileUrls.length; i++) {
        console.log(
          `Processing file ${i + 1} of ${fileUrls.length}: ${fileUrls[i]}`,
        );
        const fileResults = await parser.parseMenuForReview(fileUrls[i]);
        allParsedItems = allParsedItems.concat(fileResults);
      }

      // Get existing menu items for duplicate detection
      const existingItems = await storage.getMenuItems(restaurantId);

      // Check for duplicates and mark them
      const itemsWithDuplicateInfo = allParsedItems.map((parsedItem: any) => {
        // Check for exact matches (name + price)
        const exactMatch = existingItems.find(
          (existing) =>
            existing.name.toLowerCase().trim() ===
              parsedItem.name.toLowerCase().trim() &&
            Math.abs(parseFloat(existing.price || "0") - parsedItem.price) <
              0.01,
        );

        if (exactMatch) {
          return {
            ...parsedItem,
            isDuplicate: true,
            existingItemId: exactMatch.id,
            conflictType: "exact" as const,
          };
        }

        // Check for name matches with different prices
        const nameMatch = existingItems.find(
          (existing) =>
            existing.name.toLowerCase().trim() ===
            parsedItem.name.toLowerCase().trim(),
        );

        if (nameMatch) {
          return {
            ...parsedItem,
            isDuplicate: true,
            existingItemId: nameMatch.id,
            conflictType: "name_price" as const,
          };
        }

        // Check for similar names (fuzzy matching)
        const similarMatch = existingItems.find((existing) => {
          const similarity = calculateSimilarity(
            existing.name.toLowerCase(),
            parsedItem.name.toLowerCase(),
          );
          return similarity > 0.8; // 80% similarity threshold
        });

        if (similarMatch) {
          return {
            ...parsedItem,
            isDuplicate: true,
            existingItemId: similarMatch.id,
            conflictType: "similar" as const,
          };
        }

        return parsedItem;
      });

      res.json({
        items: itemsWithDuplicateInfo,
        duplicateCount: itemsWithDuplicateInfo.filter(
          (item: any) => item.isDuplicate,
        ).length,
        newItemCount: itemsWithDuplicateInfo.filter(
          (item: any) => !item.isDuplicate,
        ).length,
        filesProcessed: fileUrls.length,
      });
    } catch (error) {
      console.error("Error parsing batch menu:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";

      // Provide user-friendly error messages
      if (errorMessage.includes("Unsupported file format")) {
        res.status(400).json({
          error: "Unsupported file format",
          details: errorMessage,
          supportedFormats: "Please upload PNG, JPEG, GIF, or WebP image files",
        });
      } else {
        res.status(500).json({
          error: "Failed to parse menu files",
          details: errorMessage,
        });
      }
    }
  });

  // Single menu item parsing endpoint
  app.post("/api/menu/parse-single", async (req, res) => {
    try {
      const { fileUrl } = req.body;

      if (!fileUrl) {
        return res.status(400).json({ error: "fileUrl is required" });
      }

      console.log(`Parsing single menu item from: ${fileUrl}`);

      // Parse single menu file using AI
      const { MenuParser } = await import("./menuParser");
      const parser = new MenuParser();

      const parsedItems = await parser.parseMenuForReview(fileUrl);

      res.json({
        items: parsedItems,
        count: parsedItems.length,
      });
    } catch (error) {
      console.error("Error parsing single menu item:", error);
      res.status(500).json({
        error: "Failed to parse menu item",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Object storage upload URL endpoint
  app.post("/api/objects/upload", async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error getting upload URL:", error);
      res.status(500).json({
        error: "Failed to get upload URL",
        details: error instanceof Error ? error.message : "Unknown error",
      });
    }
  });

  // Helper function for fuzzy string matching
  function calculateSimilarity(str1: string, str2: string): number {
    const longer = str1.length > str2.length ? str1 : str2;
    const shorter = str1.length > str2.length ? str2 : str1;

    if (longer.length === 0) return 1.0;

    const editDistance = levenshteinDistance(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  function levenshteinDistance(str1: string, str2: string): number {
    const matrix = Array(str2.length + 1)
      .fill(null)
      .map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const substitutionCost = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1,
          matrix[j - 1][i - 1] + substitutionCost,
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  // Customer routes
  app.get("/api/restaurants/:id/customers", async (req, res) => {
    try {
      const customers = await storage.getCustomers(req.params.id);
      res.json(customers);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch customers" });
    }
  });

  app.post("/api/customers", async (req, res) => {
    try {
      const validatedData = insertCustomerSchema.parse(req.body);
      const customer = await storage.createCustomer(validatedData);
      res.status(201).json(customer);
    } catch (error) {
      res.status(400).json({ message: "Invalid customer data" });
    }
  });

  app.patch("/api/customers/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      const customer = await storage.updateCustomer(id, updates);
      res.json(customer);
    } catch (error) {
      res.status(500).json({ message: "Failed to update customer" });
    }
  });

  // Reservation routes
  app.get("/api/restaurants/:id/reservations", async (req, res) => {
    try {
      const date = req.query.date as string;
      const reservations = await storage.getReservations(req.params.id, date);
      res.json(reservations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch reservations" });
    }
  });

  app.post("/api/reservations", async (req, res) => {
    try {
      const validatedData = insertReservationSchema.parse(req.body);
      const reservation = await storage.createReservation(validatedData);
      res.status(201).json(reservation);
    } catch (error) {
      res.status(400).json({ message: "Invalid reservation data" });
    }
  });

  app.patch("/api/reservations/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      const reservation = await storage.updateReservation(id, updates);
      res.json(reservation);
    } catch (error) {
      res.status(500).json({ message: "Failed to update reservation" });
    }
  });

  app.delete("/api/reservations/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteReservation(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete reservation" });
    }
  });

  // Pickup order routes
  app.get("/api/restaurants/:id/orders", async (req, res) => {
    try {
      const date = req.query.date as string;

      // Get orders from both local database and Supabase
      console.log(`Fetching orders for restaurant: ${req.params.id}`);
      const localOrders = await storage.getPickupOrders(req.params.id, date);
      console.log(`Got ${localOrders.length} local orders`);

      const supabaseOrders = await supabaseSync.getPickupOrders(req.params.id);
      console.log(`Got ${supabaseOrders.length} Supabase orders`);

      // Merge orders and remove duplicates (prefer Supabase if same order exists in both)
      const orderMap = new Map();

      // Add local orders first
      localOrders.forEach((order) => {
        orderMap.set(order.id, { ...order, source: "local" });
      });

      // Add Supabase orders (will overwrite local ones with same ID)
      supabaseOrders.forEach((order) => {
        orderMap.set(order.id, { ...order, source: "supabase" });
      });

      const mergedOrders = Array.from(orderMap.values()).sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );

      console.log(
        `✅ Successfully merged pickup orders: ${localOrders.length} local + ${supabaseOrders.length} Supabase = ${mergedOrders.length} total`,
      );
      res.json(mergedOrders);
    } catch (error) {
      console.error("Error fetching orders:", error);
      res.status(500).json({ message: "Failed to fetch orders" });
    }
  });

  app.post("/api/orders", async (req, res) => {
    try {
      const validatedData = insertPickupOrderSchema.parse(req.body);
      const order = await storage.createPickupOrder(validatedData);
      res.status(201).json(order);
    } catch (error) {
      res.status(400).json({ message: "Invalid order data" });
    }
  });

  app.patch("/api/orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      const order = await storage.updatePickupOrder(id, updates);
      res.json(order);
    } catch (error) {
      res.status(500).json({ message: "Failed to update order" });
    }
  });

  app.delete("/api/orders/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);

      // Try to delete from local database first
      let deletedLocally = false;
      try {
        await storage.deletePickupOrder(id);
        deletedLocally = true;
        console.log(`✅ Successfully deleted order ${id} from local database`);
      } catch (localError) {
        console.log(
          `Order ${id} not found in local database, checking Supabase...`,
        );
      }

      // Try to delete from Supabase as well
      let deletedFromSupabase = false;
      try {
        await supabaseSync.deletePickupOrder(id);
        deletedFromSupabase = true;
        console.log(`✅ Successfully deleted order ${id} from Supabase`);
      } catch (supabaseError) {
        console.log(
          `Order ${id} not found in Supabase or error occurred:`,
          supabaseError,
        );
      }

      if (deletedLocally || deletedFromSupabase) {
        res.status(204).send();
      } else {
        res
          .status(404)
          .json({ message: "Order not found in local database or Supabase" });
      }
    } catch (error) {
      console.error("Error deleting order:", error);
      res.status(500).json({ message: "Failed to delete order" });
    }
  });

  // Menu routes
  app.get("/api/restaurants/:id/menu", async (req, res) => {
    try {
      console.log(`Fetching menu items for restaurant: ${req.params.id}`);
      const items = await storage.getMenuItems(req.params.id);
      console.log(`Found ${items.length} menu items`);
      res.json(items);
    } catch (error) {
      console.error("Error fetching menu items:", error);
      res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  app.get("/api/restaurants/:id/menu/categories", async (req, res) => {
    try {
      const categories = await storage.getMenuCategories(req.params.id);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch menu categories" });
    }
  });

  app.get("/api/restaurants/:id/menu/items", async (req, res) => {
    try {
      const categoryId = req.query.categoryId
        ? parseInt(req.query.categoryId as string)
        : undefined;
      const items = await storage.getMenuItems(req.params.id, categoryId);
      res.json(items);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch menu items" });
    }
  });

  app.patch("/api/menu/items/:id/image", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { image_url } = req.body;

      // Normalize the image URL to object storage path format
      const objectStorageService = new ObjectStorageService();
      const normalizedPath =
        objectStorageService.normalizeObjectEntityPath(image_url);

      const updatedItem = await storage.updateMenuItem(id, {
        image_url: normalizedPath,
      });
      res.json(updatedItem);
    } catch (error) {
      console.error("Error updating menu item image:", error);
      res.status(500).json({ message: "Failed to update menu item image" });
    }
  });

  app.post("/api/menu/categories", async (req, res) => {
    try {
      const validatedData = insertMenuCategorySchema.parse(req.body);
      const category = await storage.createMenuCategory(validatedData);
      res.status(201).json(category);
    } catch (error) {
      res.status(400).json({ message: "Invalid category data" });
    }
  });

  app.post("/api/menu/items", authenticateApiKey, async (req, res) => {
    try {
      console.log(
        "Received menu item data:",
        JSON.stringify(req.body, null, 2),
      );
      const validatedData = insertMenuItemSchema.parse(req.body);
      console.log(
        "Validated menu item data:",
        JSON.stringify(validatedData, null, 2),
      );
      const item = await storage.createMenuItem(validatedData);
      res.status(201).json(item);
    } catch (error) {
      console.error("Menu item validation error:", error);
      if (error instanceof Error) {
        res
          .status(400)
          .json({ message: "Invalid menu item data", details: error.message });
      } else {
        res.status(400).json({ message: "Invalid menu item data" });
      }
    }
  });

  app.patch("/api/menu/items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      const item = await storage.updateMenuItem(id, updates);

      // Sync the updated item to Supabase for VAPI voice assistant
      try {
        if (item.restaurant_id) {
          const menuItems = await storage.getMenuItems(item.restaurant_id);
          await supabaseSync.syncMenuItems(item.restaurant_id, menuItems);
          console.log(
            `Successfully synced updated menu item ${id} to Supabase`,
          );
        }
      } catch (syncError) {
        console.error(
          "Failed to sync updated menu item to Supabase:",
          syncError,
        );
        // Continue execution - don't fail the entire request if sync fails
      }

      res.json(item);
    } catch (error) {
      res.status(500).json({ message: "Failed to update menu item" });
    }
  });

  app.delete("/api/menu/items/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteMenuItem(id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete menu item" });
    }
  });

  // Get menu categories for a restaurant
  app.get("/api/restaurants/:restaurantId/categories", async (req, res) => {
    try {
      const { restaurantId } = req.params;
      const categories = await storage.getMenuCategories(restaurantId);
      res.json(categories);
    } catch (error) {
      console.error("Error fetching menu categories:", error);
      res.status(500).json({ message: "Failed to fetch menu categories" });
    }
  });

  // Get category suggestions for a restaurant
  app.get(
    "/api/restaurants/:restaurantId/category-suggestions",
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const suggestions = await storage.getCategorySuggestions(restaurantId);
        res.json({ suggestions });
      } catch (error) {
        console.error("Error fetching category suggestions:", error);
        res
          .status(500)
          .json({ message: "Failed to fetch category suggestions" });
      }
    },
  );

  // Create a new menu category
  app.post("/api/restaurants/:restaurantId/categories", async (req, res) => {
    try {
      const { restaurantId } = req.params;
      const { name, display_order } = req.body;

      const category = await storage.createMenuCategory({
        restaurant_id: restaurantId,
        name: name.trim(),
        display_order: display_order || 0,
        is_active: true,
      });

      // Sync category to Supabase
      try {
        await supabaseSync.syncMenuCategory(restaurantId, category);
        console.log(
          `Successfully synced new category "${category.name}" to Supabase`,
        );
      } catch (syncError) {
        console.error("Failed to sync category to Supabase:", syncError);
        // Don't fail the request if Supabase sync fails
      }

      res.status(201).json(category);
    } catch (error) {
      console.error("Error creating menu category:", error);
      res.status(500).json({ message: "Failed to create menu category" });
    }
  });

  // Sync all menu categories to Supabase
  app.post(
    "/api/restaurants/:restaurantId/categories/sync",
    async (req, res) => {
      try {
        const { restaurantId } = req.params;

        // Get all categories for this restaurant
        const categories = await storage.getMenuCategories(restaurantId);

        // Sync them to Supabase
        await supabaseSync.syncMenuCategories(restaurantId, categories);

        res.json({
          message: `Successfully synced ${categories.length} categories to Supabase`,
          categoriesSynced: categories.length,
        });
      } catch (error) {
        console.error("Error syncing menu categories:", error);
        res.status(500).json({ message: "Failed to sync menu categories" });
      }
    },
  );

  // Update restaurant features
  app.patch("/api/restaurants/:id/features", authenticateApiKey, async (req, res) => {
    try {
      const { id } = req.params;
      const { accepts_reservations, accepts_pickup, call_activity_enabled } =
        req.body;


      // Update the specific boolean fields instead of features_enabled JSON
      const updateData: any = {};
      if (typeof accepts_reservations === "boolean") {
        updateData.accepts_reservations = accepts_reservations;
      }
      if (typeof accepts_pickup === "boolean") {
        updateData.accepts_pickup = accepts_pickup;
      }
      if (typeof call_activity_enabled === "boolean") {
        updateData.call_activity_enabled = call_activity_enabled;
      }

      const updatedRestaurant = await storage.updateRestaurant(id, updateData);
      res.json(updatedRestaurant);
    } catch (error) {
      console.error("Error updating restaurant features:", error);
      res.status(500).json({ error: "Failed to update restaurant features" });
    }
  });

  // Object storage endpoints for menu upload
  app.post("/api/objects/upload", async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error getting upload URL:", error);
      res.status(500).json({ error: "Failed to get upload URL" });
    }
  });

  // Serve private objects (for menu item images)
  app.get("/objects/:objectPath(*)", async (req, res) => {
    const objectStorageService = new ObjectStorageService();
    try {
      const objectFile = await objectStorageService.getObjectEntityFile(
        req.path,
      );
      objectStorageService.downloadObject(objectFile, res);
    } catch (error) {
      console.error("Error serving object:", error);
      return res.sendStatus(404);
    }
  });

  // OpenAI pronunciation generation endpoint
  app.post("/api/openai/pronunciation", async (req, res) => {
    try {
      const { itemName } = req.body;

      if (!itemName) {
        return res.status(400).json({ error: "itemName is required" });
      }

      // Use OpenAI client
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content:
              "You are a pronunciation guide expert. Given a food item name, provide a simple phonetic pronunciation guide that restaurant staff can easily understand and use. Use common pronunciation patterns and hyphens to separate syllables. Keep it concise and practical.",
          },
          {
            role: "user",
            content: `Provide a pronunciation guide for this food item: "${itemName}"`,
          },
        ],
        max_tokens: 100,
        temperature: 0.3,
      });

      const pronunciation = response.choices[0].message.content?.trim();

      res.json({ pronunciation });
    } catch (error) {
      console.error("Error generating pronunciation:", error);
      res.status(500).json({ error: "Failed to generate pronunciation guide" });
    }
  });

  // Parse uploaded menu file
  app.post("/api/menu/parse", async (req, res) => {
    try {
      const { fileUrl, restaurantId } = req.body;

      if (!fileUrl || !restaurantId) {
        return res
          .status(400)
          .json({ error: "fileUrl and restaurantId are required" });
      }

      // Parse menu from uploaded file
      const parsedItems = await parseMenuFile(fileUrl);

      // Add parsed items to the restaurant's menu
      const menuItems = [];
      for (const item of parsedItems) {
        const menuItem = await storage.createMenuItem({
          restaurant_id: restaurantId,
          name: item.name,
          description: item.description || null,
          price: item.price.toString(),
          category: item.category || "Other",
          available: true,
          dietary_tags: item.dietary_tags || [],
          display_order: 0,
          category_id: null,
        });
        menuItems.push(menuItem);
      }

      res.json({
        message: `Successfully parsed and added ${menuItems.length} menu items`,
        items: menuItems,
      });
    } catch (error) {
      console.error("Error parsing menu file:", error);
      res.status(500).json({ error: "Failed to parse menu file" });
    }
  });

  // Admin routes for user management
  app.get("/api/admin/users", async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.post("/api/admin/users", async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      const newUser = await storage.createUser(userData);
      res.json(newUser);
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({ message: "Failed to create user" });
    }
  });

  app.patch("/api/admin/users/:userId/toggle", async (req, res) => {
    try {
      const { userId } = req.params;
      const { is_active } = req.body;
      const updatedUser = await storage.toggleUserStatus(userId, is_active);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error toggling user status:", error);
      res.status(500).json({ message: "Failed to update user status" });
    }
  });

  app.get("/api/admin/user-access", async (req, res) => {
    try {
      const userAccess = await storage.getAllUserAccess();
      res.json(userAccess);
    } catch (error) {
      console.error("Error fetching user access:", error);
      res.status(500).json({ message: "Failed to fetch user access" });
    }
  });

  app.post("/api/admin/invite-user", async (req, res) => {
    try {
      const inviteData = {
        user_id: req.body.user_id,
        restaurant_id: req.body.restaurant_id,
        role: req.body.role,
        invited_by: "admin",
        invited_at: new Date(),
      };
      const invite = await storage.inviteUserToRestaurant(inviteData);
      res.json(invite);
    } catch (error) {
      console.error("Error inviting user:", error);
      res.status(500).json({ message: "Failed to invite user" });
    }
  });

  app.delete("/api/admin/user-access/:accessId", async (req, res) => {
    try {
      const { accessId } = req.params;
      await storage.revokeUserAccess(parseInt(accessId));
      res.json({ message: "Access revoked successfully" });
    } catch (error) {
      console.error("Error revoking access:", error);
      res.status(500).json({ message: "Failed to revoke access" });
    }
  });

  // SUPABASE-INTEGRATED ADMIN ROUTES (Primary data source for admin panel)
  
  // Get all users from Supabase (with fallback to local)
  app.get("/api/admin/supabase/users", async (req, res) => {
    try {
      const users = await storage.getAllUsersFromSupabase();
      res.json(users);
    } catch (error) {
      console.error("Error fetching users from Supabase:", error);
      res.status(500).json({ message: "Failed to fetch users from Supabase" });
    }
  });

  // Create user in Supabase (with local sync)
  app.post("/api/admin/supabase/users", async (req, res) => {
    try {
      const userData = {
        email: req.body.email,
        first_name: req.body.first_name,
        last_name: req.body.last_name,
        role: req.body.role,
        is_active: req.body.is_active ?? true,
      };
      
      const user = await storage.createUserInSupabase(userData);
      res.json(user);
    } catch (error) {
      console.error("Error creating user in Supabase:", error);
      res.status(500).json({ message: "Failed to create user in Supabase" });
    }
  });

  // Update user status in Supabase (with local sync)
  app.patch("/api/admin/supabase/users/:userId/toggle", async (req, res) => {
    try {
      const { userId } = req.params;
      const { is_active } = req.body;
      
      const user = await storage.updateUserStatusInSupabase(userId, is_active);
      res.json(user);
    } catch (error) {
      console.error("Error updating user status in Supabase:", error);
      res.status(500).json({ message: "Failed to update user status in Supabase" });
    }
  });

  // Get all user access from Supabase (with fallback to local)
  app.get("/api/admin/supabase/user-access", async (req, res) => {
    try {
      const userAccess = await storage.getAllUserAccessFromSupabase();
      res.json(userAccess);
    } catch (error) {
      console.error("Error fetching user access from Supabase:", error);
      res.status(500).json({ message: "Failed to fetch user access from Supabase" });
    }
  });

  // Create user-restaurant access in Supabase (with local sync)
  app.post("/api/admin/supabase/user-access", async (req, res) => {
    try {
      const accessData = {
        user_id: req.body.user_id,
        restaurant_id: req.body.restaurant_id,
        role: req.body.role || 'manager',
        permissions: req.body.permissions || null,
        invited_by: req.body.invited_by || null,
      };
      
      const access = await storage.createUserRestaurantAccessInSupabase(accessData);
      res.json(access);
    } catch (error) {
      console.error("Error creating user access in Supabase:", error);
      res.status(500).json({ message: "Failed to create user access in Supabase" });
    }
  });

  // Revoke user access in Supabase (with local sync)
  app.delete("/api/admin/supabase/user-access/:accessId", async (req, res) => {
    try {
      const { accessId } = req.params;
      await storage.revokeUserAccessInSupabase(parseInt(accessId));
      res.json({ message: "Access revoked successfully in Supabase" });
    } catch (error) {
      console.error("Error revoking access in Supabase:", error);
      res.status(500).json({ message: "Failed to revoke access in Supabase" });
    }
  });

  // Team management routes
  app.get("/api/restaurants/:restaurantId/team", async (req, res) => {
    try {
      const { restaurantId } = req.params;
      const team = await storage.getRestaurantTeam(restaurantId);
      res.json(team);
    } catch (error) {
      console.error("Error fetching team:", error);
      res.status(500).json({ message: "Failed to fetch team members" });
    }
  });

  app.post("/api/restaurants/:restaurantId/invite", async (req, res) => {
    try {
      const { restaurantId } = req.params;
      const { email, first_name, last_name, role } = req.body;

      // First check if user exists
      let user = await storage.getUserByEmail(email);

      // If user doesn't exist, create them
      if (!user) {
        user = await storage.createUser({
          email,
          password_hash: "temporary-hash", // This should be replaced with proper password handling
          first_name,
          last_name,
          role: "manager",
          is_active: true,
        });
      }

      // Create the restaurant access
      const invite = await storage.inviteUserToRestaurant({
        user_id: user.id,
        restaurant_id: restaurantId,
        role,
        invited_by: "current-user", // TODO: get from auth context
        invited_at: new Date(),
      });

      res.json(invite);
    } catch (error) {
      console.error("Error inviting team member:", error);
      res.status(500).json({ message: "Failed to invite team member" });
    }
  });

  app.patch(
    "/api/restaurants/:restaurantId/team/:userId/role",
    async (req, res) => {
      try {
        const { restaurantId, userId } = req.params;
        const { role } = req.body;
        const updatedAccess = await storage.updateUserRole(
          restaurantId,
          userId,
          role,
        );
        res.json(updatedAccess);
      } catch (error) {
        console.error("Error updating user role:", error);
        res.status(500).json({ message: "Failed to update user role" });
      }
    },
  );

  app.delete(
    "/api/restaurants/:restaurantId/team/:userId",
    async (req, res) => {
      try {
        const { restaurantId, userId } = req.params;
        await storage.removeUserFromRestaurant(restaurantId, userId);
        res.json({ message: "User removed from restaurant successfully" });
      } catch (error) {
        console.error("Error removing user from restaurant:", error);
        res
          .status(500)
          .json({ message: "Failed to remove user from restaurant" });
      }
    },
  );

  // Popular items endpoints
  app.get("/api/restaurants/:restaurantId/popular-items", async (req, res) => {
    try {
      const { restaurantId } = req.params;
      const { category, dietary, limit } = req.query;

      const items = await popularItemsService.getPopularItems({
        restaurantId,
        category: category as string,
        dietary: dietary ? (dietary as string).split(",") : [],
        limit: limit ? parseInt(limit as string) : 5,
      });

      res.json(items);
    } catch (error) {
      console.error("Error fetching popular items:", error);
      res.status(500).json({ message: "Failed to fetch popular items" });
    }
  });

  app.get(
    "/api/restaurants/:restaurantId/recommended-items",
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const { limit } = req.query;

        const items = await popularItemsService.getRecommendedItems(
          restaurantId,
          limit ? parseInt(limit as string) : 3,
        );

        res.json(items);
      } catch (error) {
        console.error("Error fetching recommended items:", error);
        res.status(500).json({ message: "Failed to fetch recommended items" });
      }
    },
  );

  app.post(
    "/api/restaurants/:restaurantId/smart-recommendations",
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const preferences = req.body;

        const items = await popularItemsService.getSmartRecommendations(
          restaurantId,
          preferences,
        );

        res.json(items);
      } catch (error) {
        console.error("Error getting smart recommendations:", error);
        res
          .status(500)
          .json({ message: "Failed to get smart recommendations" });
      }
    },
  );

  app.patch("/api/menu/items/:itemId/recommended", async (req, res) => {
    try {
      const { itemId } = req.params;
      const { recommended } = req.body;

      await popularItemsService.setRecommended(parseInt(itemId), recommended);
      res.json({ message: "Item recommendation status updated" });
    } catch (error) {
      console.error("Error updating recommendation status:", error);
      res
        .status(500)
        .json({ message: "Failed to update recommendation status" });
    }
  });

  app.patch("/api/menu/items/:itemId/increment-order", async (req, res) => {
    try {
      const { itemId } = req.params;

      await popularItemsService.incrementOrderCount(parseInt(itemId));
      res.json({ message: "Order count incremented" });
    } catch (error) {
      console.error("Error incrementing order count:", error);
      res.status(500).json({ message: "Failed to increment order count" });
    }
  });

  // ML-powered category recommendation
  app.post("/api/menu/recommend-category", async (req, res) => {
    try {
      const { itemName, itemDescription, itemPrice, restaurantId } = req.body;

      if (!itemName || !restaurantId) {
        return res
          .status(400)
          .json({ error: "itemName and restaurantId are required" });
      }

      // Check rate limit
      const { mlRateLimiter } = await import("./rateLimiter");
      const rateLimitResult = await mlRateLimiter.checkRateLimit(
        restaurantId,
        "category_recommendation",
      );

      if (!rateLimitResult.allowed) {
        return res.status(429).json({
          error: "Rate limit exceeded",
          message: rateLimitResult.reason,
          remaining: rateLimitResult.remaining,
          resetTime: rateLimitResult.resetTime,
        });
      }

      const { categoryRecommendationEngine } = await import(
        "./categoryRecommendationEngine"
      );

      const recommendation =
        await categoryRecommendationEngine.recommendCategory(
          itemName,
          itemDescription || "",
          parseFloat(itemPrice) || 0,
          restaurantId,
        );

      // Record the usage
      await mlRateLimiter.recordUsage(
        restaurantId,
        "category_recommendation",
        600,
      ); // ~600 tokens estimated

      res.json({
        ...recommendation,
        rateLimitInfo: {
          remaining: rateLimitResult.remaining - 1,
          resetTime: rateLimitResult.resetTime,
        },
      });
    } catch (error) {
      console.error("Error recommending category:", error);
      res.status(500).json({ error: "Failed to recommend category" });
    }
  });

  // Analyze restaurant menu and get category suggestions
  app.post("/api/menu/analyze-categories", async (req, res) => {
    try {
      const { restaurantId } = req.body;

      if (!restaurantId) {
        return res.status(400).json({ error: "restaurantId is required" });
      }

      // Check rate limit
      const { mlRateLimiter } = await import("./rateLimiter");
      const rateLimitResult = await mlRateLimiter.checkRateLimit(
        restaurantId,
        "restaurant_analysis",
      );

      if (!rateLimitResult.allowed) {
        return res.status(429).json({
          error: "Rate limit exceeded",
          message: rateLimitResult.reason,
          remaining: rateLimitResult.remaining,
          resetTime: rateLimitResult.resetTime,
        });
      }

      const { categoryRecommendationEngine } = await import(
        "./categoryRecommendationEngine"
      );

      const profile =
        await categoryRecommendationEngine.analyzeRestaurantMenu(restaurantId);

      // Record the usage
      await mlRateLimiter.recordUsage(
        restaurantId,
        "restaurant_analysis",
        2500,
      );

      res.json({
        profile,
        message: `Analyzed ${profile.menuItemCount} menu items`,
        rateLimitInfo: {
          remaining: rateLimitResult.remaining - 1,
          resetTime: rateLimitResult.resetTime,
        },
      });
    } catch (error) {
      console.error("Error analyzing menu categories:", error);
      res.status(500).json({ error: "Failed to analyze menu categories" });
    }
  });

  // Get category suggestions for multiple items (for menu uploads)
  app.post("/api/menu/suggest-categories", async (req, res) => {
    try {
      const { menuItems, restaurantId } = req.body;

      if (!menuItems || !Array.isArray(menuItems)) {
        return res.status(400).json({ error: "menuItems array is required" });
      }

      const { categoryRecommendationEngine } = await import(
        "./categoryRecommendationEngine"
      );

      const suggestions =
        await categoryRecommendationEngine.suggestCategoriesForRestaurant(
          menuItems,
          restaurantId,
        );

      res.json({
        suggestedCategories: suggestions,
        totalItems: menuItems.length,
      });
    } catch (error) {
      console.error("Error suggesting categories:", error);
      res.status(500).json({ error: "Failed to suggest categories" });
    }
  });

  // Get ML usage statistics for a restaurant
  app.get("/api/restaurants/:restaurantId/ml-usage", async (req, res) => {
    try {
      const { restaurantId } = req.params;

      const { mlRateLimiter } = await import("./rateLimiter");
      const stats = await mlRateLimiter.getUsageStats(restaurantId);

      res.json(stats);
    } catch (error) {
      console.error("Error getting ML usage stats:", error);
      res.status(500).json({ error: "Failed to get ML usage statistics" });
    }
  });

  // Menu matching endpoint - protected API endpoint for external services (n8n integration)
  app.post("/api/menu-match", requireApiKey, async (req, res) => {
    try {
      const { restaurantId, query, matchType = "similarity" } = req.body;

      if (!restaurantId || !query) {
        return res.status(400).json({
          error: "Missing required fields",
          message: "restaurantId and query are required",
        });
      }

      console.log(
        `Menu matching for restaurant: ${restaurantId}, query: "${query}"`,
      );

      // Get menu items for the restaurant
      const menuItems = await storage.getMenuItems(restaurantId);
      console.log(`Found ${menuItems.length} menu items`);

      if (menuItems.length === 0) {
        return res.json({
          query,
          matchType,
          totalMatches: 0,
          matches: [],
        });
      }

      const queryLower = query.toLowerCase().trim();
      const matches: Array<{
        id: number;
        name: string;
        description: string | null;
        price: string | null;
        category: string;
        confidence: number;
        matchType: "exact" | "alias" | "fuzzy" | "category";
        pronunciation_guide?: string | null;
      }> = [];

      // Define common aliases for menu items
      const aliases: Record<string, string[]> = {
        steak: ["ribeye", "filet", "beef", "sirloin"],
        pasta: ["ravioli", "primavera", "noodles", "spaghetti", "penne"],
        fish: ["salmon", "scallops", "seafood", "tuna"],
        dessert: ["cake", "chocolate", "sweet", "lava"],
        lobster: ["ravioli", "pasta with lobster"],
      };

      for (const item of menuItems) {
        const itemName = item.name.toLowerCase();
        const itemCategory = item.category.toLowerCase();
        const itemDescription = (item.description || "").toLowerCase();

        let confidence = 0;
        let matchTypeFinal: "exact" | "alias" | "fuzzy" | "category" = "fuzzy";

        // Exact match
        if (itemName.includes(queryLower) || queryLower.includes(itemName)) {
          confidence = 0.95;
          matchTypeFinal = "exact";
        }
        // Alias matching
        else if (
          aliases[queryLower]?.some(
            (alias) =>
              itemName.includes(alias) ||
              itemCategory.includes(alias) ||
              itemDescription.includes(alias),
          )
        ) {
          confidence = 0.85;
          matchTypeFinal = "alias";
        }
        // Category match
        else if (
          itemCategory.includes(queryLower) ||
          queryLower.includes(itemCategory)
        ) {
          confidence = 0.75;
          matchTypeFinal = "category";
        }
        // Fuzzy string matching
        else {
          const nameScore = calculateSimilarity(queryLower, itemName);
          const descScore = calculateSimilarity(queryLower, itemDescription);
          const categoryScore = calculateSimilarity(queryLower, itemCategory);

          confidence = Math.max(nameScore, descScore, categoryScore);
          if (confidence < 0.4) continue; // Skip poor matches
        }

        matches.push({
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          category: item.category,
          confidence,
          matchType: matchTypeFinal,
          pronunciation_guide: item.pronunciation_guide,
        });
      }

      // Sort by confidence descending
      matches.sort((a, b) => b.confidence - a.confidence);

      const response = {
        query,
        matchType,
        totalMatches: matches.length,
        matches: matches.slice(0, 5), // Return top 5 matches
      };

      console.log(`Menu match results: ${matches.length} matches found`);
      res.json(response);
    } catch (error) {
      console.error("Menu match error:", error);
      res.status(500).json({
        error: "Internal Server Error",
        message: "Failed to process menu match request",
      });
    }
  });

  // Smart recommendations API endpoint (protected with API key)
  app.post("/api/smart-recommendations", requireApiKey, async (req, res) => {
    try {
      const { restaurantId, customerPhone, dietaryFilter, occasion } = req.body;

      if (!restaurantId) {
        return res.status(400).json({
          error: "Missing required fields",
          message: "restaurantId is required",
        });
      }

      console.log(`Getting recommendations for restaurant: ${restaurantId}`);

      // Get menu items for the restaurant
      const menuItems = await storage.getMenuItems(restaurantId);

      if (menuItems.length === 0) {
        return res.json({
          restaurantId,
          recommendations: [],
          totalItems: 0,
        });
      }

      let filteredItems = [...menuItems];

      // Apply dietary filters
      if (dietaryFilter) {
        const filterLower = dietaryFilter.toLowerCase();
        filteredItems = filteredItems.filter(
          (item) =>
            item.dietary_tags?.some((tag) =>
              tag.toLowerCase().includes(filterLower),
            ) || (item.description || "").toLowerCase().includes(filterLower),
        );
      }

      // Get customer order history if phone provided
      let customerHistory: any[] = [];
      if (customerPhone) {
        try {
          // For now, simulate empty customer history - real implementation would query pickup_orders table
          customerHistory = [];
        } catch (error) {
          console.log("No customer history found for phone:", customerPhone);
        }
      }

      // Score items based on popularity, customer history, and occasion
      const scoredItems = filteredItems.map((item) => {
        let score = item.popularity_score || 0;

        // Boost if customer has ordered before
        if (customerHistory.some((order) => order.items?.includes(item.name))) {
          score += 20;
        }

        // Boost staff recommendations
        if (item.is_recommended) {
          score += 15;
        }

        // Occasion-based scoring
        if (occasion) {
          const occasionLower = occasion.toLowerCase();
          if (occasionLower.includes("special") && item.category === "Steaks")
            score += 10;
          if (
            occasionLower.includes("romantic") &&
            item.category === "Desserts"
          )
            score += 10;
          if (occasionLower.includes("quick") && item.category === "Salads")
            score += 10;
        }

        return { ...item, finalScore: score };
      });

      // Sort by final score and return top 3
      const topRecommendations = scoredItems
        .sort((a, b) => b.finalScore - a.finalScore)
        .slice(0, 3)
        .map((item) => ({
          id: item.id,
          name: item.name,
          price: item.price,
          category: item.category,
          is_recommended: item.is_recommended,
          popularity_score: item.popularity_score,
          pronunciation_guide: item.pronunciation_guide,
        }));

      const response = {
        restaurantId,
        recommendations: topRecommendations,
        totalItems: filteredItems.length,
        customerPhone: customerPhone || null,
        appliedFilters: {
          dietary: dietaryFilter || null,
          occasion: occasion || null,
        },
      };

      res.json(response);
    } catch (error) {
      console.error("Smart recommendations error:", error);
      res.status(500).json({
        error: "Internal Server Error",
        message: "Failed to get recommendations",
      });
    }
  });

  // Supabase Sync and Management Endpoints

  // Get Supabase menu items for AI VAPI voice workflow
  app.get(
    "/api/restaurants/:restaurantId/supabase-menu",
    requireApiKey,
    async (req, res) => {
      try {
        const { restaurantId } = req.params;

        const menuItems = await supabaseSync.getMenuItemsForVapi(restaurantId);
        const restaurant =
          await supabaseSync.getRestaurantForVapi(restaurantId);

        res.json({
          restaurant,
          menuItems,
          totalItems: menuItems.length,
          categories: Array.from(
            new Set(menuItems.map((item) => item.category)),
          ),
          hasVapiIntegration: !!restaurant?.vapi_assistant_id,
        });
      } catch (error) {
        console.error("Error fetching Supabase menu:", error);
        res.status(500).json({
          error:
            error instanceof Error ? error.message : "Internal server error",
        });
      }
    },
  );

  // Bulk delete menu items
  app.delete(
    "/api/restaurants/:restaurantId/menu-bulk-delete",
    requireApiKey,
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const { itemIds } = req.body;

        if (!Array.isArray(itemIds)) {
          return res.status(400).json({ error: "itemIds must be an array" });
        }

        let successful = 0;
        let failed = 0;

        for (const itemId of itemIds) {
          try {
            await db
              .delete(menu_items)
              .where(
                and(
                  eq(menu_items.id, itemId),
                  eq(menu_items.restaurant_id, restaurantId),
                ),
              );
            successful++;
          } catch (error) {
            console.error(`Failed to delete item ${itemId}:`, error);
            failed++;
          }
        }

        res.json({
          successful,
          failed,
          message: `Deleted ${successful} items${failed > 0 ? `, failed to delete ${failed} items` : ""}`,
        });
      } catch (error) {
        console.error("Error in bulk delete:", error);
        res.status(500).json({
          error:
            error instanceof Error ? error.message : "Internal server error",
        });
      }
    },
  );

  // Delete specific menu item by name (for testing)
  app.delete(
    "/api/restaurants/:restaurantId/menu-item-by-name/:itemName",
    requireApiKey,
    async (req, res) => {
      try {
        const { restaurantId, itemName } = req.params;

        // Find the item first
        const item = await db
          .select()
          .from(menu_items)
          .where(
            and(
              eq(menu_items.restaurant_id, restaurantId),
              sql`${menu_items.name} ILIKE ${`%${itemName}%`}`,
            ),
          )
          .limit(1);

        if (item.length === 0) {
          return res
            .status(404)
            .json({ error: `Item containing "${itemName}" not found` });
        }

        // Delete the item
        await db.delete(menu_items).where(eq(menu_items.id, item[0].id));

        res.json({
          success: true,
          deleted: item[0],
          message: `Successfully deleted "${item[0].name}"`,
        });
      } catch (error) {
        console.error("Error deleting item by name:", error);
        res.status(500).json({
          error:
            error instanceof Error ? error.message : "Internal server error",
        });
      }
    },
  );

  // Sync pronunciation guides to Supabase for AI VAPI
  app.post(
    "/api/restaurants/:restaurantId/sync-pronunciations",
    requireApiKey,
    async (req, res) => {
      try {
        const { restaurantId } = req.params;
        const { pronunciationUpdates } = req.body;

        if (!Array.isArray(pronunciationUpdates)) {
          return res
            .status(400)
            .json({ error: "pronunciationUpdates must be an array" });
        }

        await supabaseSync.syncPronunciationGuides(
          restaurantId,
          pronunciationUpdates,
        );

        res.json({
          message: "Pronunciation guides synced successfully",
          totalUpdates: pronunciationUpdates.length,
        });
      } catch (error) {
        console.error("Error syncing pronunciations:", error);
        res.status(500).json({
          error:
            error instanceof Error ? error.message : "Internal server error",
        });
      }
    },
  );

  // Supabase health check endpoint
  app.get("/api/supabase/health", requireApiKey, async (req, res) => {
    try {
      const isHealthy = await supabaseSync.healthCheck();

      res.json({
        supabaseStatus: isHealthy ? "connected" : "disconnected",
        timestamp: new Date().toISOString(),
        message: isHealthy
          ? "Supabase connection is healthy"
          : "Supabase connection failed",
      });
    } catch (error) {
      console.error("Error checking Supabase health:", error);
      res.status(500).json({
        error: error instanceof Error ? error.message : "Internal server error",
      });
    }
  });

  // Developer endpoints for clearing data (only in development)
  app.delete(
    "/api/restaurants/:id/menu/clear",
    requireApiKey,
    async (req, res) => {
      try {
        const restaurantId = req.params.id;

        // Delete all menu items for this restaurant
        await db
          .delete(menu_items)
          .where(eq(menu_items.restaurant_id, restaurantId));

        res.json({
          message: "All menu items cleared successfully",
          restaurantId,
        });
      } catch (error) {
        console.error("Error clearing menu items:", error);
        res.status(500).json({ error: "Failed to clear menu items" });
      }
    },
  );

  app.delete(
    "/api/restaurants/:id/clear-all",
    requireApiKey,
    async (req, res) => {
      try {
        const restaurantId = req.params.id;

        // Clear all data for this restaurant (menu items only for now)
        await db
          .delete(menu_items)
          .where(eq(menu_items.restaurant_id, restaurantId));

        res.json({
          message: "All restaurant data cleared successfully",
          restaurantId,
        });
      } catch (error) {
        console.error("Error clearing all data:", error);
        res.status(500).json({ error: "Failed to clear all data" });
      }
    },
  );

  // Emergency Sync Endpoint to restore menu items to Supabase
  app.post("/api/emergency-sync/:restaurantId", async (req, res) => {
    try {
      const { restaurantId } = req.params;
      console.log(
        `🚨 Emergency sync requested for restaurant: ${restaurantId}`,
      );

      // Get all menu items from local database
      const menuItems = await storage.getMenuItems(restaurantId);
      console.log(`Found ${menuItems.length} menu items in local database`);

      if (menuItems.length === 0) {
        return res
          .status(404)
          .json({ error: "No menu items found in local database" });
      }

      // Manually sync to Supabase WITHOUT food_type field
      await supabaseSync.syncMenuItems(restaurantId, menuItems);

      res.json({
        success: true,
        message: `Successfully synced ${menuItems.length} menu items to Supabase`,
        itemCount: menuItems.length,
      });
    } catch (error) {
      console.error("Emergency sync failed:", error);
      res.status(500).json({
        error: "Emergency sync failed",
        details: (error as Error).message,
      });
    }
  });

  // ===== RECOMMENDATION SYSTEM API ENDPOINTS =====

  // Preference Tags Management
  app.get("/api/restaurants/:restaurantId/preference-tags", requireApiKey, async (req, res) => {
    try {
      const { restaurantId } = req.params;
      const { tagType } = req.query;
      
      const tags = await storage.getPreferenceTags(restaurantId, tagType as string);
      res.json(tags);
    } catch (error) {
      console.error("Error fetching preference tags:", error);
      res.status(500).json({ error: "Failed to fetch preference tags" });
    }
  });

  app.post("/api/restaurants/:restaurantId/preference-tags", requireApiKey, async (req, res) => {
    try {
      const { restaurantId } = req.params;
      const tagData = insertPreferenceTagSchema.omit({ restaurant_id: true }).parse(req.body);
      
      const tag = await storage.createPreferenceTag({
        ...tagData,
        restaurant_id: restaurantId
      });
      
      res.status(201).json(tag);
    } catch (error) {
      console.error("Error creating preference tag:", error);
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.issues });
      }
      res.status(500).json({ error: "Failed to create preference tag" });
    }
  });

  // Customer Preferences Management  
  app.get("/api/customers/:customerId/preferences", requireApiKey, async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      if (isNaN(customerId)) {
        return res.status(400).json({ error: "Invalid customer ID" });
      }
      
      const preferences = await storage.getCustomerPreferences(customerId);
      res.json(preferences);
    } catch (error) {
      console.error("Error fetching customer preferences:", error);
      res.status(500).json({ error: "Failed to fetch customer preferences" });
    }
  });

  app.post("/api/customers/:customerId/preferences", requireApiKey, async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      if (isNaN(customerId)) {
        return res.status(400).json({ error: "Invalid customer ID" });
      }
      
      const preferenceData = insertCustomerExplicitPreferenceSchema.omit({ customer_id: true }).parse(req.body);
      
      const preference = await storage.addCustomerPreference({
        ...preferenceData,
        customer_id: customerId
      });
      
      res.status(201).json(preference);
    } catch (error) {
      console.error("Error adding customer preference:", error);
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.issues });
      }
      res.status(500).json({ error: "Failed to add customer preference" });
    }
  });

  app.delete("/api/customers/:customerId/preferences/:tagId", requireApiKey, async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      const tagId = parseInt(req.params.tagId);
      
      if (isNaN(customerId) || isNaN(tagId)) {
        return res.status(400).json({ error: "Invalid customer ID or tag ID" });
      }
      
      await storage.removeCustomerPreference(customerId, tagId);
      res.json({ message: "Customer preference removed successfully" });
    } catch (error) {
      console.error("Error removing customer preference:", error);
      res.status(500).json({ error: "Failed to remove customer preference" });
    }
  });

  // Personalized Recommendations (Main Feature)
  app.get("/api/customers/:customerId/recommendations", requireApiKey, async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      const { restaurantId } = req.query;
      
      if (isNaN(customerId)) {
        return res.status(400).json({ error: "Invalid customer ID" });
      }
      
      if (!restaurantId || typeof restaurantId !== "string") {
        return res.status(400).json({ error: "Restaurant ID is required" });
      }

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
        excludeRecentlyOrdered: req.query.excludeRecentlyOrdered !== "false",
        preferenceBoost: req.query.preferenceBoost ? parseFloat(req.query.preferenceBoost as string) : undefined
      };

      const recommendations = await storage.getPersonalizedRecommendations(customerId, restaurantId, options);
      res.json(recommendations);
    } catch (error) {
      console.error("Error generating personalized recommendations:", error);
      res.status(500).json({ error: "Failed to generate personalized recommendations" });
    }
  });

  // Recommendation Feedback
  app.post("/api/recommendations/:sessionId/feedback", requireApiKey, async (req, res) => {
    try {
      const { sessionId } = req.params;
      const feedbackData = insertRecommendationFeedbackSchema.omit({ session_id: true }).parse(req.body);
      
      const feedback = await storage.addRecommendationFeedback({
        ...feedbackData,
        session_id: sessionId
      });
      
      res.status(201).json(feedback);
    } catch (error) {
      console.error("Error adding recommendation feedback:", error);
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.issues });
      }
      res.status(500).json({ error: "Failed to add recommendation feedback" });
    }
  });

  // Update Recommendation Response (for tracking customer interactions)
  app.patch("/api/recommendation-items/:itemId/response", requireApiKey, async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const { response, notes } = req.body;
      
      if (isNaN(itemId)) {
        return res.status(400).json({ error: "Invalid recommendation item ID" });
      }
      
      if (!response || typeof response !== "string") {
        return res.status(400).json({ error: "Response is required" });
      }
      
      const updatedItem = await storage.updateRecommendationResponse(itemId, response, notes);
      res.json(updatedItem);
    } catch (error) {
      console.error("Error updating recommendation response:", error);
      res.status(500).json({ error: "Failed to update recommendation response" });
    }
  });

  // Order Line Items (for building recommendation data)
  app.post("/api/pickup-orders/:orderId/line-items", requireApiKey, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId);
      if (isNaN(orderId)) {
        return res.status(400).json({ error: "Invalid order ID" });
      }
      
      const itemData = insertOrderLineItemSchema.omit({ pickup_order_id: true }).parse(req.body);
      
      const lineItem = await storage.createOrderLineItem({
        ...itemData,
        pickup_order_id: orderId
      });
      
      res.status(201).json(lineItem);
    } catch (error) {
      console.error("Error creating order line item:", error);
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.issues });
      }
      res.status(500).json({ error: "Failed to create order line item" });
    }
  });

  // Customer Statistics (for analytics)
  app.get("/api/customers/:customerId/stats", requireApiKey, async (req, res) => {
    try {
      const customerId = parseInt(req.params.customerId);
      if (isNaN(customerId)) {
        return res.status(400).json({ error: "Invalid customer ID" });
      }
      
      const [menuItemStats, tagAffinities] = await Promise.all([
        storage.getCustomerMenuItemStats(customerId),
        storage.getCustomerTagAffinities(customerId)
      ]);
      
      res.json({
        menuItemStats,
        tagAffinities,
        totalOrders: menuItemStats.reduce((sum, stat) => sum + (stat.times_ordered || 0), 0),
        totalSpent: menuItemStats.reduce((sum, stat) => sum + parseFloat(stat.total_spend || "0"), 0)
      });
    } catch (error) {
      console.error("Error fetching customer stats:", error);
      res.status(500).json({ error: "Failed to fetch customer statistics" });
    }
  });

  // Members API endpoints
  app.get("/api/members", requireApiKey, async (req, res) => {
    try {
      const members = await storage.getMembers();
      res.json(members);
    } catch (error) {
      console.error("Error fetching members:", error);
      res.status(500).json({ error: "Failed to fetch members" });
    }
  });

  app.get("/api/members/:id", requireApiKey, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid member ID" });
      }
      
      const member = await storage.getMember(id);
      if (!member) {
        return res.status(404).json({ error: "Member not found" });
      }
      
      res.json(member);
    } catch (error) {
      console.error("Error fetching member:", error);
      res.status(500).json({ error: "Failed to fetch member" });
    }
  });

  app.post("/api/members", requireApiKey, async (req, res) => {
    try {
      const memberData = insertMemberSchema.parse(req.body);
      const member = await storage.createMember(memberData);
      res.status(201).json(member);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid member data", details: error.errors });
      }
      console.error("Error creating member:", error);
      res.status(500).json({ error: "Failed to create member" });
    }
  });

  app.patch("/api/members/:id", requireApiKey, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid member ID" });
      }
      
      // Check if member exists
      const existingMember = await storage.getMember(id);
      if (!existingMember) {
        return res.status(404).json({ error: "Member not found" });
      }
      
      // Validate partial update data
      const updateData = insertMemberSchema.partial().parse(req.body);
      const updatedMember = await storage.updateMember(id, updateData);
      
      res.json(updatedMember);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid update data", details: error.errors });
      }
      console.error("Error updating member:", error);
      res.status(500).json({ error: "Failed to update member" });
    }
  });

  app.delete("/api/members/:id", requireApiKey, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ error: "Invalid member ID" });
      }
      
      // Check if member exists
      const existingMember = await storage.getMember(id);
      if (!existingMember) {
        return res.status(404).json({ error: "Member not found" });
      }
      
      await storage.deleteMember(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting member:", error);
      res.status(500).json({ error: "Failed to delete member" });
    }
  });

  // Team invitation API endpoints
  app.get("/api/invitations/:restaurantId", requireApiKey, async (req, res) => {
    try {
      const restaurantId = req.params.restaurantId;
      const status = req.query.status as string;
      
      const invitations = await storage.getInvitations(restaurantId, status);
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  app.post("/api/invitations", requireApiKey, async (req, res) => {
    try {
      const { createInvitation } = await import("./invitationService");
      
      // Validate invitation data
      const invitationData = insertInvitationSchema.parse(req.body);
      
      // Get additional required data from headers or body
      const restaurantId = req.body.restaurant_id; // Extract restaurant_id from request body
      const inviterName = req.body.inviterName || "Team Administrator";
      const restaurantName = req.body.restaurantName || "Restaurant";
      
      // Fix invited_by to use a valid user ID or null
      let invitedBy = null;
      if (req.body.invited_by && req.body.invited_by !== "current-user-id") {
        // Check if the invited_by user actually exists
        try {
          const existingUsers = await storage.getAllUsers();
          const inviterExists = existingUsers.find(u => u.id === req.body.invited_by);
          if (inviterExists) {
            invitedBy = req.body.invited_by;
          }
        } catch (error) {
          console.warn('Could not verify inviter user ID, using null');
        }
      }

      const result = await createInvitation({
        restaurantId: invitationData.restaurant_id, // Map restaurant_id to restaurantId
        email: invitationData.email,
        first_name: invitationData.first_name,
        last_name: invitationData.last_name,
        role: invitationData.role,
        invited_by: invitedBy,
        restaurantName,
        inviterName
      });

      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      res.status(201).json({
        success: true,
        invitation: result.invitation,
        message: "Invitation sent successfully"
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid invitation data", details: error.errors });
      }
      console.error("Error creating invitation:", error);
      res.status(500).json({ error: "Failed to create invitation" });
    }
  });

  app.post("/api/invitations/:id/resend", requireApiKey, async (req, res) => {
    try {
      const { resendInvitation } = await import("./invitationService");
      const invitationId = parseInt(req.params.id);
      const inviterName = req.body.inviterName || "Team Administrator";
      
      if (isNaN(invitationId)) {
        return res.status(400).json({ error: "Invalid invitation ID" });
      }

      const result = await resendInvitation(invitationId, inviterName);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      res.json({ success: true, message: "Invitation resent successfully" });
    } catch (error) {
      console.error("Error resending invitation:", error);
      res.status(500).json({ error: "Failed to resend invitation" });
    }
  });

  app.delete("/api/invitations/:id", requireApiKey, async (req, res) => {
    try {
      const invitationId = parseInt(req.params.id);
      
      if (isNaN(invitationId)) {
        return res.status(400).json({ error: "Invalid invitation ID" });
      }
      
      await storage.deleteInvitation(invitationId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting invitation:", error);
      res.status(500).json({ error: "Failed to delete invitation" });
    }
  });

  // Public invitation acceptance endpoints (no auth required)
  app.get("/api/invite/validate/:token", async (req, res) => {
    try {
      const { hashToken } = await import("./invitationService");
      
      const token = req.params.token;
      const tokenHash = hashToken(token);
      
      const invitation = await storage.getInvitationByToken(tokenHash);
      
      if (!invitation) {
        return res.status(404).json({ error: "Invalid invitation token" });
      }
      
      if (invitation.status !== 'pending') {
        return res.status(400).json({ error: "This invitation has already been processed" });
      }
      
      if (new Date() > new Date(invitation.expires_at)) {
        await storage.updateInvitationStatus(invitation.id, 'expired');
        return res.status(400).json({ error: "This invitation has expired" });
      }
      
      // Return invitation details (without sensitive info)
      res.json({
        valid: true,
        invitation: {
          email: invitation.email,
          first_name: invitation.first_name,
          last_name: invitation.last_name,
          role: invitation.role,
          restaurant_id: invitation.restaurant_id,
          expires_at: invitation.expires_at
        }
      });
    } catch (error) {
      console.error("Error validating invitation:", error);
      res.status(500).json({ error: "Failed to validate invitation" });
    }
  });

  app.post("/api/invite/accept/:token", async (req, res) => {
    try {
      const { acceptInvitation } = await import("./invitationService");
      
      const token = req.params.token;
      const userData = req.body;
      
      // Basic validation
      if (!userData.password || userData.password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters long" });
      }
      
      const result = await acceptInvitation(token, userData);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      res.json({
        success: true,
        user: {
          id: result.user?.id,
          email: result.user?.email,
          first_name: result.user?.first_name,
          last_name: result.user?.last_name
        },
        message: "Invitation accepted successfully"
      });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ error: "Failed to accept invitation" });
    }
  });

  app.post("/api/invite/reject/:token", async (req, res) => {
    try {
      const { rejectInvitation } = await import("./invitationService");
      
      const token = req.params.token;
      const reason = req.body.reason;
      
      const result = await rejectInvitation(token, reason);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      res.json({ success: true, message: "Invitation rejected" });
    } catch (error) {
      console.error("Error rejecting invitation:", error);
      res.status(500).json({ error: "Failed to reject invitation" });
    }
  });

  // Resend invitation endpoint
  app.post("/api/invitations/:invitationId/resend", requireApiKey, async (req, res) => {
    try {
      const { createInvitation } = await import("./invitationService");
      const invitationId = parseInt(req.params.invitationId);
      
      // Get the original invitation details
      const originalInvitation = await storage.getInvitationById(invitationId);
      if (!originalInvitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }
      
      if (originalInvitation.status !== 'pending') {
        return res.status(400).json({ error: "Only pending invitations can be resent" });
      }
      
      // Get restaurant details
      const restaurant = await storage.getRestaurant(originalInvitation.restaurant_id);
      if (!restaurant) {
        return res.status(404).json({ error: "Restaurant not found" });
      }
      
      // Create a new invitation (this will invalidate the old token and create a new one)
      const result = await createInvitation({
        restaurantId: originalInvitation.restaurant_id,
        email: originalInvitation.email,
        first_name: originalInvitation.first_name || undefined,
        last_name: originalInvitation.last_name || undefined,
        role: originalInvitation.role,
        invited_by: originalInvitation.invited_by || "current-user-id",
        restaurantName: restaurant.name,
        inviterName: "Administrator" // TODO: Get from auth context
      });
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      // Mark the old invitation as expired since we created a new one
      await storage.updateInvitationStatus(invitationId, 'expired');
      
      res.json({
        success: true,
        message: "Invitation resent successfully",
        newInvitation: result.invitation
      });
    } catch (error) {
      console.error("Error resending invitation:", error);
      res.status(500).json({ error: "Failed to resend invitation" });
    }
  });

  // Cancel invitation endpoint
  app.post("/api/invitations/:id/cancel", async (req, res) => {
    try {
      const invitationId = parseInt(req.params.id);
      
      if (isNaN(invitationId)) {
        return res.status(400).json({ error: "Invalid invitation ID" });
      }
      
      // Get the original invitation
      const originalInvitation = await storage.getInvitationById(invitationId);
      if (!originalInvitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }
      
      // Only allow canceling pending invitations
      if (originalInvitation.status !== 'pending') {
        return res.status(400).json({ error: "Only pending invitations can be cancelled" });
      }
      
      // Delete the invitation completely instead of just marking as cancelled
      console.log(`Deleting invitation with ID: ${invitationId}`);
      await storage.deleteInvitation(invitationId);
      console.log(`Successfully deleted invitation ${invitationId}`);
      
      res.json({
        success: true,
        message: "Invitation cancelled and removed successfully"
      });
    } catch (error) {
      console.error("Error cancelling invitation:", error);
      res.status(500).json({ error: "Failed to cancel invitation" });
    }
  });

  // Test endpoint for email configuration debugging
  app.get("/api/test/email", (req, res) => {
    const apiKey = process.env.SENDGRID_API_KEY;
    
    res.json({
      emailConfigured: !!apiKey,
      apiKeyExists: !!apiKey,
      apiKeyFormat: apiKey ? {
        startsWithSG: apiKey.startsWith('SG.'),
        length: apiKey.length,
        firstChars: apiKey.substring(0, 10) + '...'
      } : null,
      timestamp: new Date().toISOString()
    });
  });

  // Test endpoint for sending a simple email
  app.post("/api/test/email/send", async (req, res) => {
    try {
      const { sendEmail } = await import("./emailService");
      const { to = "test@example.com" } = req.body;
      
      const success = await sendEmail({
        to: to,
        from: "noreply@rothschilds-restaurant.com",
        subject: "Test Email from Restaurant System",
        text: "This is a test email to verify SendGrid configuration.",
        html: "<p>This is a test email to verify SendGrid configuration.</p>"
      });
      
      res.json({
        success: success,
        message: success ? "Email sent successfully" : "Email failed to send",
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      console.error("Test email error:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString()
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
