import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Clock, Save, RotateCcw } from "lucide-react";

interface DayHours {
  open: number;
  close: number;
  kitchen_close: number;
  last_reservation: number;
}

interface BusinessHours {
  monday: DayHours;
  tuesday: DayHours;
  wednesday: DayHours;
  thursday: DayHours;
  friday: DayHours;
  saturday: DayHours;
  sunday: DayHours;
  timezone: string;
  notes: string;
}

interface BusinessHoursEditorProps {
  businessHours: string | object | null;
  onSave: (hours: string) => void;
  isLoading?: boolean;
}

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

const DAY_LABELS = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const TIMEZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Phoenix",
];

// Convert decimal hours to time string (e.g., 16.5 -> "4:30 PM")
const decimalToTime = (decimal: number): string => {
  const hours = Math.floor(decimal);
  const minutes = (decimal - hours) * 60;
  const period = hours >= 12 ? "PM" : "AM";
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  return `${displayHours}:${minutes.toString().padStart(2, "0")} ${period}`;
};

// Convert time string to decimal hours (e.g., "4:30 PM" -> 16.5)
const timeToDecimal = (timeStr: string): number => {
  const [time, period] = timeStr.split(" ");
  const [hours, minutes] = time.split(":").map(Number);
  let decimal = hours + minutes / 60;

  if (period === "PM" && hours !== 12) {
    decimal += 12;
  } else if (period === "AM" && hours === 12) {
    decimal = minutes / 60;
  }

  return decimal;
};

// Generate time options for dropdowns
const generateTimeOptions = () => {
  const options = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const decimal = hour + minute / 60;
      options.push({
        value: decimal,
        label: decimalToTime(decimal),
      });
    }
  }
  return options;
};

const DEFAULT_HOURS: BusinessHours = {
  monday: { open: 16, close: 21, kitchen_close: 20.5, last_reservation: 20 },
  tuesday: { open: 16, close: 22, kitchen_close: 21.5, last_reservation: 21 },
  wednesday: { open: 16, close: 22, kitchen_close: 21.5, last_reservation: 21 },
  thursday: { open: 16, close: 22, kitchen_close: 21.5, last_reservation: 21 },
  friday: { open: 16, close: 24, kitchen_close: 21.5, last_reservation: 21 },
  saturday: { open: 16, close: 24, kitchen_close: 21.5, last_reservation: 21 },
  sunday: { open: 16, close: 21, kitchen_close: 20.5, last_reservation: 20 },
  timezone: "America/Los_Angeles",
  notes: "Kitchen closes 30 minutes before closing time",
};

export function BusinessHoursEditor({
  businessHours,
  onSave,
  isLoading,
}: BusinessHoursEditorProps) {
  const [hours, setHours] = useState<BusinessHours>(DEFAULT_HOURS);
  const [hasChanges, setHasChanges] = useState(false);

  const timeOptions = generateTimeOptions();

  useEffect(() => {
    if (businessHours) {
      try {
        // Handle both string (JSON) and object inputs
        const parsed = typeof businessHours === 'string' ? JSON.parse(businessHours) : businessHours;
        
        // Merge parsed data with defaults to ensure all days are present
        const mergedHours = {
          ...DEFAULT_HOURS,
          ...parsed,
          // Ensure each day has all required fields
          monday: { ...DEFAULT_HOURS.monday, ...parsed.monday },
          tuesday: { ...DEFAULT_HOURS.tuesday, ...parsed.tuesday },
          wednesday: { ...DEFAULT_HOURS.wednesday, ...parsed.wednesday },
          thursday: { ...DEFAULT_HOURS.thursday, ...parsed.thursday },
          friday: { ...DEFAULT_HOURS.friday, ...parsed.friday },
          saturday: { ...DEFAULT_HOURS.saturday, ...parsed.saturday },
          sunday: { ...DEFAULT_HOURS.sunday, ...parsed.sunday },
        };
        
        setHours(mergedHours);
        setHasChanges(false);
      } catch (e) {
        console.error("Failed to parse business hours:", e);
        setHours(DEFAULT_HOURS);
      }
    }
  }, [businessHours]);

  const updateDayHours = (
    day: keyof BusinessHours,
    field: keyof DayHours,
    value: number,
  ) => {
    setHours((prev) => ({
      ...prev,
      [day]: {
        ...(prev[day] as DayHours),
        [field]: value,
      },
    }));
    setHasChanges(true);
  };

  const updateTimezone = (timezone: string) => {
    setHours((prev) => ({ ...prev, timezone }));
    setHasChanges(true);
  };

  const updateNotes = (notes: string) => {
    setHours((prev) => ({ ...prev, notes }));
    setHasChanges(true);
  };

  const handleSave = () => {
    onSave(JSON.stringify(hours));
    setHasChanges(false);
  };

  const handleReset = () => {
    if (businessHours) {
      try {
        // Handle both string (JSON) and object inputs
        const parsed = typeof businessHours === 'string' ? JSON.parse(businessHours) : businessHours;
        setHours(parsed);
        setHasChanges(false);
      } catch (e) {
        setHours(DEFAULT_HOURS);
      }
    }
  };

  const copyFromPreviousDay = (currentDay: string) => {
    const dayIndex = DAYS.indexOf(currentDay as any);
    if (dayIndex > 0) {
      const previousDay = DAYS[dayIndex - 1];
      const previousHours = hours[previousDay];
      setHours((prev) => ({
        ...prev,
        [currentDay]: { ...previousHours },
      }));
      setHasChanges(true);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-orange-600" />
            <span>Business Hours</span>
          </div>
          {hasChanges && (
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleReset}
                className="text-xs"
              >
                <RotateCcw className="w-3 h-3 mr-1" />
                Reset
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={isLoading}
                className="text-xs"
              >
                <Save className="w-3 h-3 mr-1" />
                {isLoading ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Timezone and Notes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Timezone</Label>
            <Select value={hours.timezone} onValueChange={updateTimezone}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Special Notes</Label>
            <Input
              value={hours.notes}
              onChange={(e) => updateNotes(e.target.value)}
              placeholder=""
            />
          </div>
        </div>

        {/* Daily Hours */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Weekly Schedule</h3>
            <Badge variant="outline" className="text-xs">
              Times in {hours.timezone.split("/")[1]?.replace("_", " ")}{" "}
              timezone
            </Badge>
          </div>

          <div className="space-y-3">
            {DAYS.map((day) => {
              const dayHours = hours[day] as DayHours;
              return (
                <div key={day} className="p-4 border rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-sm">{DAY_LABELS[day]}</h4>
                    {day !== "monday" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyFromPreviousDay(day)}
                        className="text-xs h-6"
                      >
                        Copy from {DAY_LABELS[DAYS[DAYS.indexOf(day) - 1]]}
                      </Button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="space-y-1">
                      <Label className="text-xs">Opens</Label>
                      <Select
                        value={String(dayHours.open)}
                        onValueChange={(value) =>
                          updateDayHours(day, "open", parseFloat(value))
                        }
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {timeOptions.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={String(option.value)}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Closes</Label>
                      <Select
                        value={String(dayHours.close)}
                        onValueChange={(value) =>
                          updateDayHours(day, "close", parseFloat(value))
                        }
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {timeOptions.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={String(option.value)}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Kitchen Closes</Label>
                      <Select
                        value={String(dayHours.kitchen_close)}
                        onValueChange={(value) =>
                          updateDayHours(
                            day,
                            "kitchen_close",
                            parseFloat(value),
                          )
                        }
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {timeOptions.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={String(option.value)}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Last Reservation</Label>
                      <Select
                        value={String(dayHours.last_reservation)}
                        onValueChange={(value) =>
                          updateDayHours(
                            day,
                            "last_reservation",
                            parseFloat(value),
                          )
                        }
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {timeOptions.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={String(option.value)}
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {hasChanges && (
          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-sm text-blue-700">
              You have unsaved changes. Click "Save Changes" to update your
              business hours and sync with VAPI.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
