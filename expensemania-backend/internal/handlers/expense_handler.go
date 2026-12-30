package handlers

import (
	"expensemania-backend/internal/services"
	"expensemania-backend/internal/types"
	"expensemania-backend/internal/utils"
	"expensemania-backend/internal/validators"
	"math"
	"strconv"
	"strings"
	"time"

	"github.com/gofiber/fiber/v2"
)

type ExpenseHandler struct {
	service   *services.ExpenseService
	validator *validators.Validator
}

func NewExpenseHandler(service *services.ExpenseService, validator *validators.Validator) *ExpenseHandler {
	return &ExpenseHandler{service: service, validator: validator}
}

func (h *ExpenseHandler) List(c *fiber.Ctx) error {
	id, err := userID(c)
	if err != nil {
		return err
	}
	filter, err := expenseFilterFromQuery(c)
	if err != nil {
		return err
	}
	expenses, pagination, err := h.service.List(c.UserContext(), id, filter)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"expenses": expenses, "pagination": pagination})
}

func (h *ExpenseHandler) Create(c *fiber.Ctx) error {
	id, err := userID(c)
	if err != nil {
		return err
	}
	var req types.ExpenseRequest
	if err := parseBody(c, h.validator, &req); err != nil {
		return err
	}
	req.Date, err = normalizeCalendarDate(c, req.Date)
	if err != nil {
		return err
	}
	expense, err := h.service.Create(c.UserContext(), id, req)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusCreated, fiber.Map{"expense": expense})
}

func (h *ExpenseHandler) Get(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	id, err := objectIDParam(c)
	if err != nil {
		return err
	}
	expense, err := h.service.Get(c.UserContext(), user, id)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"expense": expense})
}

func (h *ExpenseHandler) Update(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	id, err := objectIDParam(c)
	if err != nil {
		return err
	}
	var req types.ExpenseUpdateRequest
	if err := parseBody(c, h.validator, &req); err != nil {
		return err
	}
	if req.Date != nil {
		normalized, err := normalizeCalendarDate(c, *req.Date)
		if err != nil {
			return err
		}
		req.Date = &normalized
	}
	expense, err := h.service.Update(c.UserContext(), user, id, req)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"expense": expense})
}

func (h *ExpenseHandler) Delete(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	id, err := objectIDParam(c)
	if err != nil {
		return err
	}
	deleted, err := h.service.Delete(c.UserContext(), user, id)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"deleted": deleted})
}

func (h *ExpenseHandler) Export(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	filter, err := expenseFilterFromQuery(c)
	if err != nil {
		return err
	}
	body, contentType, filename, err := h.service.Export(c.UserContext(), user, filter, c.Query("format", "csv"))
	if err != nil {
		return err
	}
	c.Set(fiber.HeaderContentType, contentType)
	c.Set(fiber.HeaderContentDisposition, `attachment; filename="`+filename+`"`)
	return c.Status(fiber.StatusOK).Send(body)
}

func (h *ExpenseHandler) Merchants(c *fiber.Ctx) error {
	id, err := userID(c)
	if err != nil {
		return err
	}
	search := strings.TrimSpace(c.Query("search"))
	if len(search) > 120 {
		return utils.BadRequest("Search too long", nil)
	}
	rows, err := h.service.Merchants(c.UserContext(), id, search)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"merchants": rows})
}

func (h *ExpenseHandler) Duplicates(c *fiber.Ctx) error {
	id, err := userID(c)
	if err != nil {
		return err
	}
	amount, err := strconv.ParseFloat(c.Query("amount"), 64)
	if err != nil || math.IsNaN(amount) || math.IsInf(amount, 0) || amount <= 0 || amount > 1000000000 {
		return utils.BadRequest("Invalid amount", nil)
	}
	loc := utils.CalendarLocation(c)
	date, err := utils.ParseCalendarTime(c.Query("date"), loc)
	if err != nil || date.IsZero() {
		return utils.BadRequest("Invalid date", nil)
	}
	local := date.In(loc)
	start := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, loc)
	end := start.AddDate(0, 0, 1).Add(-time.Nanosecond)
	currency := strings.ToUpper(strings.TrimSpace(c.Query("currency")))
	if !currencyCodePattern.MatchString(currency) {
		return utils.BadRequest("Currency is required", nil)
	}
	merchant := strings.TrimSpace(c.Query("merchant"))
	if len(merchant) > 120 {
		return utils.BadRequest("Invalid merchant", nil)
	}
	rows, err := h.service.Duplicates(c.UserContext(), id, amount, start, end, currency, merchant, c.Query("excludeId"))
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"matches": rows})
}
