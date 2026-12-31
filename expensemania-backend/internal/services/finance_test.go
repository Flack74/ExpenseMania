package services

import (
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

func TestReportScopeExcludesTransfersAndMixedCurrencies(t *testing.T) {
	id := primitive.NewObjectID()
	scope := ReportScope{Currency: "INR", DefaultCurrency: "INR"}
	m := scope.match(id, "expense")
	if m["userId"] != id {
		t.Fatal("missing account owner")
	}
	for _, pair := range []struct {
		field     string
		forbidden any
	}{{"kind", "transfer"}, {"currency", "USD"}} {
		for _, v := range m[pair.field].(bson.M)["$in"].([]any) {
			if v == pair.forbidden {
				t.Fatalf("unexpected %s value %v", pair.field, v)
			}
		}
	}
	foreign := ReportScope{Currency: "USD", DefaultCurrency: "INR"}
	values := foreign.match(id, "income")["currency"].(bson.M)["$in"].([]any)
	if len(values) != 1 || values[0] != "USD" {
		t.Errorf("foreign scope mixes currency: %v", values)
	}
	refunds := scope.match(id, "refund")["kind"].(bson.M)["$in"].([]any)
	if len(refunds) != 2 || refunds[0] != "refund" || refunds[1] != "reimbursement" {
		t.Errorf("refund scope=%v", refunds)
	}
}

func TestNetCategoryBreakdown(t *testing.T) {
	got := netBreakdown([]groupRow{{ID: "food", Total: 100, Count: 2}, {ID: "travel", Total: 50, Count: 1}}, []groupRow{{ID: "food", Total: 20}, {ID: "books", Total: 10}}, "INR")
	if len(got) != 3 || got[0].Category != "food" || got[0].Total != 80 || got[0].Count != 2 || got[2].Category != "books" || got[2].Total != -10 || got[2].Percent != 0 {
		t.Fatalf("bad breakdown: %+v", got)
	}
}

func TestRecurringMonthEndAndLeapYear(t *testing.T) {
	anchor := time.Date(2027, time.January, 31, 0, 0, 0, 0, time.UTC)
	feb := nextBillRun(anchor, anchor, "monthly", 1)
	mar := nextBillRun(anchor, feb, "monthly", 1)
	if feb.Format("2006-01-02") != "2027-02-28" || mar.Format("2006-01-02") != "2027-03-31" {
		t.Fatalf("calendar drift: %s %s", feb, mar)
	}
	leap := time.Date(2028, time.February, 29, 0, 0, 0, 0, time.UTC)
	if next := nextBillRun(leap, leap, "yearly", 1); next.Format("2006-01-02") != "2029-02-28" {
		t.Errorf("leap drift: %v", next)
	}
}
