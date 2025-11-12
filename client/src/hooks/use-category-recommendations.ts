import { useState, useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useRestaurant } from "./use-restaurant";

interface CategoryRecommendation {
  category: string;
  confidence: number;
  reasoning: string;
  alternativeCategories?: string[];
}

interface RestaurantProfile {
  cuisineType?: string;
  categories: string[];
  averagePrice: number;
  menuItemCount: number;
  commonKeywords: string[];
}

export function useCategoryRecommendations() {
  const { currentRestaurant } = useRestaurant();

  // Get category recommendation for a single item
  const getRecommendationMutation = useMutation({
    mutationFn: async ({
      itemName,
      itemDescription,
      itemPrice
    }: {
      itemName: string;
      itemDescription: string;
      itemPrice: number;
    }): Promise<CategoryRecommendation> => {
      if (!currentRestaurant?.id) {
        throw new Error("No restaurant selected");
      }

      const response = await apiRequest("POST", "/api/menu/recommend-category", {
        itemName,
        itemDescription,
        itemPrice,
        restaurantId: currentRestaurant.id
      });

      if (!response.ok) {
        throw new Error("Failed to get category recommendation");
      }

      return await response.json();
    }
  });

  // Analyze restaurant menu for patterns and insights
  const analyzeMenuMutation = useMutation({
    mutationFn: async (): Promise<{ profile: RestaurantProfile; message: string }> => {
      if (!currentRestaurant?.id) {
        throw new Error("No restaurant selected");
      }

      const response = await apiRequest("POST", "/api/menu/analyze-categories", {
        restaurantId: currentRestaurant.id
      });

      if (!response.ok) {
        throw new Error("Failed to analyze menu");
      }

      return await response.json();
    }
  });

  // Get category suggestions for multiple menu items (bulk upload)
  const getSuggestionsMutation = useMutation({
    mutationFn: async (menuItems: Array<{
      name: string;
      description: string;
      price: number;
    }>): Promise<{ suggestedCategories: string[]; totalItems: number }> => {
      if (!currentRestaurant?.id) {
        throw new Error("No restaurant selected");
      }

      const response = await apiRequest("POST", "/api/menu/suggest-categories", {
        menuItems,
        restaurantId: currentRestaurant.id
      });

      if (!response.ok) {
        throw new Error("Failed to get category suggestions");
      }

      return await response.json();
    }
  });

  // Convenience function to get a single recommendation
  const getRecommendation = useCallback(async (
    itemName: string,
    itemDescription: string = "",
    itemPrice: number = 0
  ) => {
    return getRecommendationMutation.mutateAsync({
      itemName,
      itemDescription,
      itemPrice
    });
  }, [getRecommendationMutation]);

  // Convenience function to analyze current menu
  const analyzeMenu = useCallback(async () => {
    return analyzeMenuMutation.mutateAsync();
  }, [analyzeMenuMutation]);

  // Convenience function to get bulk suggestions
  const getSuggestions = useCallback(async (
    menuItems: Array<{ name: string; description: string; price: number }>
  ) => {
    return getSuggestionsMutation.mutateAsync(menuItems);
  }, [getSuggestionsMutation]);

  return {
    // Individual recommendation
    getRecommendation,
    isGettingRecommendation: getRecommendationMutation.isPending,
    recommendationError: getRecommendationMutation.error,

    // Menu analysis
    analyzeMenu,
    isAnalyzing: analyzeMenuMutation.isPending,
    analysisResult: analyzeMenuMutation.data,
    analysisError: analyzeMenuMutation.error,

    // Bulk suggestions
    getSuggestions,
    isGettingSuggestions: getSuggestionsMutation.isPending,
    suggestionsResult: getSuggestionsMutation.data,
    suggestionsError: getSuggestionsMutation.error,

    // Reset functions
    resetAnalysis: analyzeMenuMutation.reset,
    resetSuggestions: getSuggestionsMutation.reset,
    resetRecommendation: getRecommendationMutation.reset
  };
}