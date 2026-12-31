package main

import (
	"github.com/gofiber/fiber/v2"
	"os"
	"path/filepath"
	"strings"
)

// mountSPA serves only the compiled public client, never database or user files.
// API health, errors and legacy API routes retain their normal JSON semantics.
func mountSPA(app *fiber.App, dir string) error {
	if dir == "" {
		return nil
	}
	index := filepath.Join(dir, "index.html")
	if _, err := os.Stat(index); err != nil {
		return err
	}
	html := func(c *fiber.Ctx) error {
		c.Set(fiber.HeaderCacheControl, "no-cache")
		c.Set("X-Robots-Tag", "noindex, nofollow")
		return c.SendFile(index)
	}
	app.Get("/", html)
	for _, route := range []string{"/login", "/register", "/forgot-password", "/reset-password", "/income", "/history", "/analytics", "/categories", "/settings"} {
		app.Get(route, html)
	}
	app.Static("/assets", filepath.Join(dir, "assets"), fiber.Static{Compress: true, MaxAge: 31536000, ModifyResponse: func(c *fiber.Ctx) error {
		c.Set(fiber.HeaderCacheControl, "public, max-age=31536000, immutable")
		return nil
	}})
	for _, name := range []string{"spending.png", "favicon.ico", "robots.txt"} {
		file := filepath.Join(dir, name)
		if _, err := os.Stat(file); err != nil {
			continue
		}
		app.Get("/"+name, func(c *fiber.Ctx) error {
			c.Set(fiber.HeaderCacheControl, "public, max-age=3600")
			return c.SendFile(filepath.Join(dir, strings.TrimPrefix(c.Path(), "/")))
		})
	}
	return nil
}
