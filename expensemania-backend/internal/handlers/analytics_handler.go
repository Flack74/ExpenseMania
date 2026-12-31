package handlers

import (
	"regexp"
	"strconv"
	"strings"
	"time"

	"expensemania-backend/internal/services"
	"expensemania-backend/internal/utils"

	"github.com/gofiber/fiber/v2"
)

type AnalyticsHandler struct {
	service         *services.AnalyticsService
	defaultCurrency string
}

func NewAnalyticsHandler(service *services.AnalyticsService, defaultCurrency string) *AnalyticsHandler {
	return &AnalyticsHandler{service: service, defaultCurrency: defaultCurrency}
}

func (h *AnalyticsHandler) Dashboard(c *fiber.Ctx) error {
	scope, err := h.reportScope(c)
	if err != nil {
		return err
	}
	user, err := userID(c)
	if err != nil {
		return err
	}
	dashboard, err := h.service.Dashboard(c.UserContext(), user, utils.CalendarLocation(c), scope)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, dashboard)
}

func (h *AnalyticsHandler) Monthly(c *fiber.Ctx) error {
	scope, err := h.reportScope(c)
	if err != nil {
		return err
	}
	user, err := userID(c)
	if err != nil {
		return err
	}
	loc := utils.CalendarLocation(c)
	now := time.Now().In(loc)
	year := queryInt(c, "year", now.Year())
	month := queryInt(c, "month", int(now.Month()))
	if month < 1 || month > 12 {
		return utils.BadRequest("Invalid month", nil)
	}
	analytics, err := h.service.Monthly(c.UserContext(), user, year, time.Month(month), loc, scope)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, analytics)
}

func (h *AnalyticsHandler) Weekly(c *fiber.Ctx) error {
	scope, err := h.reportScope(c)
	if err != nil {
		return err
	}
	user, err := userID(c)
	if err != nil {
		return err
	}
	loc := utils.CalendarLocation(c)
	anchor := time.Now().In(loc)
	if raw := c.Query("date"); raw != "" {
		parsed, err := utils.ParseCalendarTime(raw, loc)
		if err != nil {
			return utils.BadRequest("Invalid date", nil)
		}
		anchor = parsed
	}
	analytics, err := h.service.Weekly(c.UserContext(), user, anchor, loc, scope)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, analytics)
}

func (h *AnalyticsHandler) Yearly(c *fiber.Ctx) error {
	scope, err := h.reportScope(c)
	if err != nil {
		return err
	}
	user, err := userID(c)
	if err != nil {
		return err
	}
	loc := utils.CalendarLocation(c)
	year := queryInt(c, "year", time.Now().In(loc).Year())
	analytics, err := h.service.Yearly(c.UserContext(), user, year, loc, scope)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, analytics)
}

func queryInt(c *fiber.Ctx, key string, fallback int) int {
	value, err := strconv.Atoi(c.Query(key))
	if err != nil {
		return fallback
	}
	return value
}

var currencyCodePattern = regexp.MustCompile("^[A-Z]{3}$")

func (h *AnalyticsHandler) reportScope(c *fiber.Ctx) (services.ReportScope, error) {
	currency := strings.ToUpper(strings.TrimSpace(c.Query("currency", h.defaultCurrency)))
	if !currencyCodePattern.MatchString(currency) {
		return services.ReportScope{}, utils.BadRequest("Invalid currency code", nil)
	}
	return services.ReportScope{Currency: currency, DefaultCurrency: h.defaultCurrency}, nil
}
