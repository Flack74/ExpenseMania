package utils

import (
	"fmt"
	"math"
	"strings"
)

// ISO-style minor-unit precision for currencies supported by the app.
// Most use two decimals; these well-established exceptions have zero,
// three, or four. Unknown three-letter codes retain legacy two decimals.
func CurrencyDecimals(currency string) int {
	switch strings.ToUpper(currency) {
	case "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF":
		return 0
	case "BHD", "IQD", "JOD", "KWD", "LYD", "OMR", "TND":
		return 3
	case "CLF", "UYW":
		return 4
	default:
		return 2
	}
}

func ValidateCurrency(currency string) error {
	if len(currency) != 3 {
		return fmt.Errorf("Currency must be a three-letter code")
	}
	for _, r := range currency {
		if r < 'A' || r > 'Z' {
			return fmt.Errorf("Currency must be a three-letter code")
		}
	}
	return nil
}

// Validate only new/changed amounts. Existing records may contain historical
// fractions; reading or editing their metadata must not alter them.
func ValidateMoneyAmount(amount float64, currency string) error {
	if err := ValidateCurrency(currency); err != nil {
		return err
	}
	if math.IsNaN(amount) || math.IsInf(amount, 0) || amount <= 0 || amount > 1000000000 {
		return fmt.Errorf("Amount must be greater than zero and at most 1,000,000,000")
	}
	scale := math.Pow10(CurrencyDecimals(currency))
	scaled := amount * scale
	rounded := math.Round(scaled)
	tolerance := math.Max(1e-8, math.Abs(scaled)*4*(math.Nextafter(1, 2)-1))
	if rounded <= 0 || math.Abs(scaled-rounded) > tolerance {
		return fmt.Errorf("Amount supports %d decimal places in %s", CurrencyDecimals(currency), currency)
	}
	return nil
}

// Reports round their numeric output to the selected currency scale, without
// writing or silently migrating historical BSON double values.
func RoundMoney(amount float64, currency string) float64 {
	scale := math.Pow10(CurrencyDecimals(currency))
	rounded := math.Round(amount*scale) / scale
	if rounded == 0 {
		return 0
	}
	return rounded
}
