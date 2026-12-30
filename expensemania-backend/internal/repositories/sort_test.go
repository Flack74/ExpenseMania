package repositories

import (
	"testing"

	"go.mongodb.org/mongo-driver/bson"
)

func TestStableTransactionSort(t *testing.T) {
	for name, sorter := range map[string]func(string, string) bson.D{"expense": expenseSort, "income": incomeSort} {
		for _, tc := range []struct {
			field, order string
			direction    int
		}{
			{"date", "desc", -1},
			{"amount", "asc", 1},
		} {
			got := sorter(tc.field, tc.order)
			if len(got) != 2 || got[0].Key != tc.field || got[0].Value != tc.direction || got[1].Key != "_id" || got[1].Value != tc.direction {
				t.Errorf("%s sort = %v", name, got)
			}
		}
	}
}
