/**
 * Shared utility functions for string operations and similarity calculations
 * Optimized with memoization to prevent redundant calculations
 */

// Memoization cache for similarity calculations
const similarityCache = new Map<string, number>();

/**
 * Calculate the Levenshtein distance between two strings
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
  
  for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
  for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;
  
  for (let j = 1; j <= str2.length; j++) {
    for (let i = 1; i <= str1.length; i++) {
      const substitutionCost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1,
        matrix[j - 1][i] + 1,
        matrix[j - 1][i - 1] + substitutionCost
      );
    }
  }
  
  return matrix[str2.length][str1.length];
}

/**
 * Calculate similarity between two strings with memoization
 * Returns a value between 0 and 1, where 1 is identical
 */
export function calculateSimilarity(str1: string, str2: string): number {
  // Normalize strings for comparison
  const normalizedStr1 = str1.toLowerCase().trim();
  const normalizedStr2 = str2.toLowerCase().trim();
  
  // Create cache key
  const cacheKey = `${normalizedStr1}|${normalizedStr2}`;
  
  // Check cache first
  if (similarityCache.has(cacheKey)) {
    return similarityCache.get(cacheKey)!;
  }
  
  // Handle edge cases
  if (normalizedStr1 === normalizedStr2) {
    similarityCache.set(cacheKey, 1.0);
    return 1.0;
  }
  
  const longer = normalizedStr1.length > normalizedStr2.length ? normalizedStr1 : normalizedStr2;
  const shorter = normalizedStr1.length > normalizedStr2.length ? normalizedStr2 : normalizedStr1;
  
  if (longer.length === 0) {
    similarityCache.set(cacheKey, 1.0);
    return 1.0;
  }
  
  const editDistance = levenshteinDistance(longer, shorter);
  const similarity = (longer.length - editDistance) / longer.length;
  
  // Cache the result
  similarityCache.set(cacheKey, similarity);
  
  // Prevent memory leaks by limiting cache size
  if (similarityCache.size > 1000) {
    const firstKey = similarityCache.keys().next().value;
    if (firstKey) {
      similarityCache.delete(firstKey);
    }
  }
  
  return similarity;
}

/**
 * Clear the similarity cache (useful for testing or memory management)
 */
export function clearSimilarityCache(): void {
  similarityCache.clear();
}

/**
 * Check if two menu items are potential duplicates
 */
export interface DuplicateCheckResult {
  isDuplicate: boolean;
  similarity: 'exact' | 'name_price' | 'similar' | 'none';
  reason: string;
  score: number;
}

export function checkForDuplicate(
  item1: { name: string; price: string | number },
  item2: { name: string; price: string | number }
): DuplicateCheckResult {
  const nameSimilarity = calculateSimilarity(item1.name, item2.name);
  const price1 = parseFloat(String(item1.price ?? 0));
  const price2 = parseFloat(String(item2.price ?? 0));
  const priceDiff = Math.abs(price1 - price2);
  
  // Exact match (name + price)
  if (
    item1.name.toLowerCase().trim() === item2.name.toLowerCase().trim() &&
    priceDiff < 0.01
  ) {
    return {
      isDuplicate: true,
      similarity: 'exact',
      reason: 'Identical name and price',
      score: 1.0
    };
  }
  
  // Name match with different price
  if (item1.name.toLowerCase().trim() === item2.name.toLowerCase().trim()) {
    return {
      isDuplicate: true,
      similarity: 'name_price',
      reason: 'Same name, different price',
      score: 0.9
    };
  }
  
  // Similar names (80% similarity threshold)
  if (nameSimilarity > 0.8) {
    return {
      isDuplicate: true,
      similarity: 'similar',
      reason: `Names are ${Math.round(nameSimilarity * 100)}% similar`,
      score: nameSimilarity
    };
  }
  
  return {
    isDuplicate: false,
    similarity: 'none',
    reason: 'No significant similarity detected',
    score: nameSimilarity
  };
}