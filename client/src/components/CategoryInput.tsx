import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Check, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useRestaurant } from "@/hooks/use-restaurant";

interface CategoryInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function CategoryInput({ value, onChange, placeholder = "Enter category", className }: CategoryInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState(value);
  const { currentRestaurant } = useRestaurant();

  // Fetch category suggestions
  const { data: suggestionsData, isLoading } = useQuery({
    queryKey: [`/api/restaurants/${currentRestaurant?.id}/category-suggestions`],
    enabled: !!currentRestaurant?.id,
  });

  const suggestions = (suggestionsData as { suggestions?: string[] })?.suggestions || [];

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  const handleInputChange = (newValue: string) => {
    setInputValue(newValue);
    onChange(newValue);
    setIsOpen(newValue.length > 0);
  };

  const handleSuggestionClick = (suggestion: string) => {
    setInputValue(suggestion);
    onChange(suggestion);
    setIsOpen(false);
  };

  const filteredSuggestions = suggestions.filter((suggestion: string) =>
    suggestion.toLowerCase().includes(inputValue.toLowerCase()) &&
    suggestion.toLowerCase() !== inputValue.toLowerCase()
  );

  const isNewCategory = inputValue.trim() && 
    !suggestions.some((s: string) => s.toLowerCase() === inputValue.toLowerCase());

  return (
    <div className="relative">
      <Input
        value={inputValue}
        onChange={(e) => handleInputChange(e.target.value)}
        onFocus={() => setIsOpen(true)}
        onBlur={() => {
          // Delay closing to allow clicking on suggestions
          setTimeout(() => setIsOpen(false), 200);
        }}
        placeholder={placeholder}
        className={className}
      />

      {isOpen && (filteredSuggestions.length > 0 || isNewCategory) && (
        <Card className="absolute top-full left-0 right-0 z-50 mt-1 max-h-60 overflow-y-auto">
          <CardContent className="p-2">
            {/* Existing category suggestions */}
            {filteredSuggestions.map((suggestion: string) => (
              <Button
                key={suggestion}
                variant="ghost"
                className="w-full justify-start h-auto p-2 mb-1"
                onClick={() => handleSuggestionClick(suggestion)}
              >
                <Check className="h-4 w-4 mr-2 text-green-600" />
                <span>{suggestion}</span>
              </Button>
            ))}

            {/* New category indicator */}
            {isNewCategory && (
              <div className="border-t pt-2 mt-2">
                <Button
                  variant="ghost"
                  className="w-full justify-start h-auto p-2"
                  onClick={() => {
                    onChange(inputValue);
                    setIsOpen(false);
                  }}
                >
                  <Plus className="h-4 w-4 mr-2 text-blue-600" />
                  <span className="text-blue-600">Create new category:</span>
                  <Badge variant="outline" className="ml-2">
                    {inputValue}
                  </Badge>
                </Button>
              </div>
            )}

            {filteredSuggestions.length === 0 && !isNewCategory && (
              <div className="text-sm text-gray-500 p-2">
                No matching categories found
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}