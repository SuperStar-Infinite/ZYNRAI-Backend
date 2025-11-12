import { useState } from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";

interface DateRangePickerProps {
  value?: {
    from: Date | undefined;
    to: Date | undefined;
  };
  onChange: (range: { from: Date | undefined; to: Date | undefined }) => void;
  placeholder?: string;
  className?: string;
}

const presetRanges = [
  {
    label: "Today",
    getValue: () => ({
      from: new Date(),
      to: new Date(),
    }),
  },
  {
    label: "Yesterday",
    getValue: () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      return {
        from: yesterday,
        to: yesterday,
      };
    },
  },
  {
    label: "Last 7 days",
    getValue: () => ({
      from: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      to: new Date(),
    }),
  },
  {
    label: "Last 30 days",
    getValue: () => ({
      from: new Date(Date.now() - 29 * 24 * 60 * 60 * 1000),
      to: new Date(),
    }),
  },
  {
    label: "This month",
    getValue: () => {
      const now = new Date();
      return {
        from: new Date(now.getFullYear(), now.getMonth(), 1),
        to: new Date(now.getFullYear(), now.getMonth() + 1, 0),
      };
    },
  },
  {
    label: "Last month",
    getValue: () => {
      const now = new Date();
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDayOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      return {
        from: lastMonth,
        to: lastDayOfLastMonth,
      };
    },
  },
];

export function DateRangePicker({
  value,
  onChange,
  placeholder = "Select date range",
  className,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(false);

  const handlePresetSelect = (preset: string) => {
    if (preset === "custom") {
      setShowCustom(true);
      return;
    }

    const range = presetRanges.find((r) => r.label === preset);
    if (range) {
      onChange(range.getValue());
      setIsOpen(false);
      setShowCustom(false);
    }
  };

  const handleCustomDateSelect = (range: DateRange | undefined) => {
    if (!range) {
      onChange({ from: undefined, to: undefined });
      return;
    }
    
    const dateRange = {
      from: range.from,
      to: range.to
    };
    
    onChange(dateRange);
    
    // Only close the popover when both dates are selected
    if (range.from && range.to) {
      setIsOpen(false);
      setShowCustom(false);
    }
  };

  const formatDateRange = () => {
    if (!value?.from) return placeholder;
    
    if (value.from && value.to) {
      if (value.from.toDateString() === value.to.toDateString()) {
        return format(value.from, "MMM dd, yyyy");
      }
      return `${format(value.from, "MMM dd")} - ${format(value.to, "MMM dd, yyyy")}`;
    }
    
    return format(value.from, "MMM dd, yyyy");
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-[280px] justify-start text-left font-normal",
            !value?.from && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {formatDateRange()}
          <ChevronDown className="ml-auto h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        {!showCustom ? (
          <div className="p-4 space-y-2">
            <h4 className="font-medium leading-none mb-3">Select date range</h4>
            {presetRanges.map((preset) => (
              <Button
                key={preset.label}
                variant="ghost"
                className="w-full justify-start"
                onClick={() => handlePresetSelect(preset.label)}
              >
                {preset.label}
              </Button>
            ))}
            <Button
              variant="ghost"
              className="w-full justify-start"
              onClick={() => handlePresetSelect("custom")}
            >
              Custom range...
            </Button>
          </div>
        ) : (
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium leading-none">Custom date range</h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCustom(false)}
              >
                Back
              </Button>
            </div>
            <Calendar
              initialFocus
              mode="range"
              defaultMonth={value?.from}
              selected={value as DateRange | undefined}
              onSelect={handleCustomDateSelect}
              numberOfMonths={2}
            />
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}