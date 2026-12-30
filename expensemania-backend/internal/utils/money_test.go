package utils

import (
	"math"
	"testing"
)

func TestValidateMoneyPrecision(t *testing.T) {
	for _, tc := range []struct {
		amount   float64
		currency string
		valid    bool
	}{
		{0.01, "INR", true}, {0.001, "INR", false}, {123.45, "USD", true},
		{0.1 + 0.2, "INR", true}, {10.25, "JPY", false}, {10, "JPY", true},
		{0.001, "KWD", true}, {1.2345, "KWD", false}, {1e9, "INR", true},
		{1e9 + 1, "INR", false}, {math.NaN(), "INR", false}, {math.Inf(1), "INR", false},
		{0, "INR", false}, {-1, "INR", false}, {1, "12X", false},
	} {
		if err := ValidateMoneyAmount(tc.amount, tc.currency); (err == nil) != tc.valid {
			t.Errorf("amount %v %s: valid=%v, got %v", tc.amount, tc.currency, tc.valid, err)
		}
	}
}
func TestRoundMoneyByCurrency(t *testing.T) {
	a, b := 0.1, 0.2
	if got := RoundMoney(a+b, "INR"); got != 0.3 {
		t.Errorf("0.1+0.2 = %v", got)
	}
	if got := RoundMoney(10.25, "JPY"); got != 10 {
		t.Errorf("JPY = %v", got)
	}
	if got := RoundMoney(1.23449, "KWD"); got != 1.234 {
		t.Errorf("KWD = %v", got)
	}
}
