package utils

import (
	"testing"
	"time"
)

func TestMonthRangeIndia(t *testing.T) {
	loc, err := time.LoadLocation("Asia/Kolkata")
	if err != nil {
		t.Fatal(err)
	}
	start, end := MonthRangeIn(2027, time.January, loc)
	if got := start.UTC().Format(time.RFC3339); got != "2026-12-31T18:30:00Z" {
		t.Errorf("start = %s", got)
	}
	if got := end.UTC().Format(time.RFC3339); got != "2027-01-31T18:30:00Z" {
		t.Errorf("end = %s", got)
	}
	first, err := ParseCalendarTime("2027-01-01", loc)
	if err != nil || !first.Equal(start) {
		t.Errorf("date start = %s, err %v", first, err)
	}
	timestamp, err := ParseCalendarTime("2026-12-31T20:00:00Z", loc)
	if err != nil || timestamp.Before(start) || !timestamp.Before(end) {
		t.Errorf("Jan 1 local transaction excluded: %s, err %v", timestamp, err)
	}
}

func TestCalendarRangeUsesDST(t *testing.T) {
	loc, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatal(err)
	}
	anchor, err := ParseCalendarTime("2027-03-14", loc)
	if err != nil {
		t.Fatal(err)
	}
	start, end := WeekRangeIn(anchor, loc)
	if got := start.Format("2006-01-02"); got != "2027-03-08" {
		t.Errorf("start = %s", got)
	}
	if got := end.Format("2006-01-02"); got != "2027-03-15" {
		t.Errorf("end = %s", got)
	}
	if got := end.Sub(start); got != 167*time.Hour {
		t.Errorf("duration = %v", got)
	}
}
