package main

import (
	"github.com/gofiber/fiber/v2"
	"io"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestPublicSPA(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "index.html"), []byte("<html>ExpenseMania</html>"), 0600)
	app := fiber.New()
	if err := mountSPA(app, dir); err != nil {
		t.Fatal(err)
	}
	app.Get("/api/v1/health", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"status": "ok"}) })
	for _, p := range []string{"/", "/history", "/settings", "/register", "/reset-password"} {
		r, e := app.Test(httptest.NewRequest("GET", p, nil))
		if e != nil || r.StatusCode != 200 {
			t.Fatalf("%s %v", p, e)
		}
		b, _ := io.ReadAll(r.Body)
		if !strings.Contains(string(b), "ExpenseMania") {
			t.Fatalf("bad spa %s", p)
		}
	}
	r, _ := app.Test(httptest.NewRequest("GET", "/api/v1/nonexistent", nil))
	if r.StatusCode != 404 {
		t.Fatal("Unknown API route must stay 404")
	}
}
