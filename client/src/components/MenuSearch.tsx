import React, { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Search, X, Filter } from 'lucide-react';
import { debounce } from '@/utils/debounce';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MenuSearchProps {
  menuItems: any[];
  onFilteredItemsChange: (items: any[]) => void;
  onSearchChange?: (query: string) => void;
}

export function MenuSearch({ menuItems, onFilteredItemsChange, onSearchChange }: MenuSearchProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [priceRange, setPriceRange] = useState<string>('');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('');

  // Extract unique categories from menu items
  const categories = useMemo(() => {
    const cats = new Set<string>();
    menuItems.forEach(item => {
      if (item.category) cats.add(item.category);
    });
    return Array.from(cats).sort();
  }, [menuItems]);

  // Debounced search to avoid excessive filtering
  const debouncedSearch = useMemo(
    () => debounce((query: string) => {
      onSearchChange?.(query);
    }, 300),
    [onSearchChange]
  );

  // Filter menu items based on all criteria
  const filteredItems = useMemo(() => {
    let filtered = menuItems;

    // Text search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(query) ||
        (item.description && item.description.toLowerCase().includes(query)) ||
        (item.category && item.category.toLowerCase().includes(query))
      );
    }

    // Category filter
    if (selectedCategory && selectedCategory !== 'all') {
      filtered = filtered.filter(item => item.category === selectedCategory);
    }

    // Price range filter
    if (priceRange && priceRange !== 'all') {
      filtered = filtered.filter(item => {
        const price = parseFloat(String(item.price || 0));
        switch (priceRange) {
          case 'under-10':
            return price < 10;
          case '10-20':
            return price >= 10 && price <= 20;
          case '20-30':
            return price >= 20 && price <= 30;
          case 'over-30':
            return price > 30;
          default:
            return true;
        }
      });
    }

    // Availability filter
    if (availabilityFilter && availabilityFilter !== 'all') {
      filtered = filtered.filter(item => {
        switch (availabilityFilter) {
          case 'available':
            return item.available !== false;
          case 'unavailable':
            return item.available === false;
          default:
            return true;
        }
      });
    }

    return filtered;
  }, [menuItems, searchQuery, selectedCategory, priceRange, availabilityFilter]);

  // Update parent component when filtered items change
  React.useEffect(() => {
    onFilteredItemsChange(filteredItems);
  }, [filteredItems, onFilteredItemsChange]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    debouncedSearch(value);
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('');
    setPriceRange('');
    setAvailabilityFilter('');
  };

  const hasActiveFilters = searchQuery || selectedCategory || priceRange || availabilityFilter;
  const totalFiltered = filteredItems.length;
  const totalItems = menuItems.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search menu items..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="pl-10"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="sm"
              className="absolute right-2 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0"
              onClick={() => handleSearchChange('')}
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="flex gap-2">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.filter(category => category && category.trim()).map(category => (
                <SelectItem key={category} value={category}>
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={priceRange} onValueChange={setPriceRange}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Price" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Prices</SelectItem>
              <SelectItem value="under-10">Under $10</SelectItem>
              <SelectItem value="10-20">$10 - $20</SelectItem>
              <SelectItem value="20-30">$20 - $30</SelectItem>
              <SelectItem value="over-30">Over $30</SelectItem>
            </SelectContent>
          </Select>

          <Select value={availabilityFilter} onValueChange={setAvailabilityFilter}>
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Items</SelectItem>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="unavailable">Unavailable</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button
              variant="outline"
              size="sm"
              onClick={clearAllFilters}
              className="whitespace-nowrap"
            >
              <X className="h-4 w-4 mr-1" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Results Summary */}
      {hasActiveFilters && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Filter className="h-4 w-4" />
          <span>
            Showing {totalFiltered} of {totalItems} items
          </span>
          {searchQuery && (
            <Badge variant="secondary">
              Search: "{searchQuery}"
            </Badge>
          )}
          {selectedCategory && (
            <Badge variant="secondary">
              Category: {selectedCategory}
            </Badge>
          )}
          {priceRange && (
            <Badge variant="secondary">
              Price: {priceRange}
            </Badge>
          )}
          {availabilityFilter && (
            <Badge variant="secondary">
              Status: {availabilityFilter}
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}