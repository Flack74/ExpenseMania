package services

import (
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
)

// Analytics is expressed in ONE selected currency. Historical exchangeRate
// values have no reliable quote currency metadata; never silently add or
// convert unlike currencies. Legacy empty currency is the application's
// original default only.
type ReportScope struct {
	Currency        string
	DefaultCurrency string
}

func (s ReportScope) includesCurrency(currency string) bool {
	if currency == "" {
		return s.Currency == s.DefaultCurrency
	}
	return currency == s.Currency
}

func (s ReportScope) match(userID primitive.ObjectID, kind string) bson.M {
	currencyValues := []any{s.Currency}
	if s.Currency == s.DefaultCurrency {
		currencyValues = append(currencyValues, "", nil)
	}
	kinds := []any{kind, "", nil}
	if kind == "refund" {
		kinds = []any{"refund", "reimbursement"}
	}
	return bson.M{"userId": userID, "currency": bson.M{"$in": currencyValues}, "kind": bson.M{"$in": kinds}}
}
