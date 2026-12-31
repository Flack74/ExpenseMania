package main

import (
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"

	"expensemania-backend/internal/config"
)

func TestProductionOriginsAreExplicit(t *testing.T) {
	cfg := config.Config{
		AppEnv:             "production",
		FrontendURL:        "https://expense.example",
		CORSAllowedOrigins: []string{"https://allowed.example", "https://*.vercel.app", "*"},
	}
	for _, tc := range []struct {
		origin  string
		allowed bool
	}{
		{"https://expense.example", true},
		{"https://allowed.example", true},
		{"https://malicious.vercel.app", false},
		{"https://expense.example.attacker.test", false},
		{"null", false},
		{"https://other.example", false},
	} {
		if got := originAllowed(tc.origin, cfg); got != tc.allowed {
			t.Errorf("originAllowed(%q) = %v, want %v", tc.origin, got, tc.allowed)
		}
	}
}

func TestBrowserRequestSecurity(t *testing.T) {
	cfg := config.Config{
		AppEnv:      "production",
		FrontendURL: "https://expense.example",
	}
	app := fiber.New()
	app.Use(secureBrowserRequests(cfg))
	app.Post("/api/v1/expenses", func(c *fiber.Ctx) error { return c.SendStatus(fiber.StatusCreated) })
	app.Get("/api/v1/expenses", func(c *fiber.Ctx) error { return c.SendStatus(fiber.StatusOK) })
	for _, tc := range []struct {
		method string
		origin string
		want   int
	}{
		{"POST", "https://evil.vercel.app", 403},
		{"POST", "null", 403},
		{"POST", "https://expense.example", 201},
		{"POST", "", 201},
		{"GET", "https://expense.example", 200},
	} {
		req := httptest.NewRequest(tc.method, "/api/v1/expenses", nil)
		if tc.origin != "" {
			req.Header.Set("Origin", tc.origin)
		}
		res, err := app.Test(req)
		if err != nil {
			t.Fatal(err)
		}
		res.Body.Close()
		if res.StatusCode != tc.want {
			t.Errorf("%s from %q = %d, want %d", tc.method, tc.origin, res.StatusCode, tc.want)
		}
		if res.Header.Get("Cache-Control") != "no-store" {
			t.Errorf("%s from %q missing Cache-Control: no-store", tc.method, tc.origin)
		}
	}
}
