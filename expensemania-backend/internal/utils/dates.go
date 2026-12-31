package utils

import (
	"time"

	"github.com/gofiber/fiber/v2"
)

func ParseTime(raw string) (time.Time, error) {
	if raw == "" {
		return time.Time{}, nil
	}
	if t, err := time.Parse(time.RFC3339, raw); err == nil {
		return t.UTC(), nil
	}
	if t, err := time.Parse("2006-01-02", raw); err == nil {
		return t.UTC(), nil
	}
	return time.Parse(time.RFC3339Nano, raw)
}

func MonthRange(year int, month time.Month) (time.Time, time.Time) {
	start := time.Date(year, month, 1, 0, 0, 0, 0, time.UTC)
	return start, start.AddDate(0, 1, 0)
}

func CurrentMonthRange() (time.Time, time.Time) {
	now := time.Now().UTC()
	return MonthRange(now.Year(), now.Month())
}

func WeekRange(t time.Time) (time.Time, time.Time) {
	utc := t.UTC()
	weekday := int(utc.Weekday())
	if weekday == 0 {
		weekday = 7
	}
	start := time.Date(utc.Year(), utc.Month(), utc.Day()-weekday+1, 0, 0, 0, 0, time.UTC)
	return start, start.AddDate(0, 0, 7)
}

func YearRange(year int) (time.Time, time.Time) {
	start := time.Date(year, 1, 1, 0, 0, 0, 0, time.UTC)
	return start, start.AddDate(1, 0, 0)
}

const CalendarLocationKey = "calendarLocation"

func LoadLocation(name string) *time.Location {
	if loc, err := time.LoadLocation(name); err == nil && name != "Local" {
		return loc
	}
	return time.UTC
}

func CalendarLocation(c *fiber.Ctx) *time.Location {
	if loc, ok := c.Locals(CalendarLocationKey).(*time.Location); ok {
		return loc
	}
	return time.UTC
}

// ParseCalendarTime treats a bare date as midnight in the reporting timezone.
// Explicitly offset timestamps retain the instant the caller supplied.
func ParseCalendarTime(raw string, loc *time.Location) (time.Time, error) {
	if len(raw) == len("2006-01-02") {
		t, err := time.ParseInLocation("2006-01-02", raw, loc)
		return t.UTC(), err
	}
	return ParseTime(raw)
}

func MonthRangeIn(year int, month time.Month, loc *time.Location) (time.Time, time.Time) {
	start := time.Date(year, month, 1, 0, 0, 0, 0, loc)
	return start, start.AddDate(0, 1, 0)
}

func WeekRangeIn(anchor time.Time, loc *time.Location) (time.Time, time.Time) {
	local := anchor.In(loc)
	weekday := (int(local.Weekday()) + 6) % 7
	start := time.Date(local.Year(), local.Month(), local.Day()-weekday, 0, 0, 0, 0, loc)
	return start, start.AddDate(0, 0, 7)
}

func YearRangeIn(year int, loc *time.Location) (time.Time, time.Time) {
	start := time.Date(year, 1, 1, 0, 0, 0, 0, loc)
	return start, start.AddDate(1, 0, 0)
}
