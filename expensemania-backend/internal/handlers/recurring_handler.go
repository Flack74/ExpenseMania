package handlers

import (
	"expensemania-backend/internal/services"
	"expensemania-backend/internal/types"
	"expensemania-backend/internal/utils"
	"expensemania-backend/internal/validators"
	"time"

	"github.com/gofiber/fiber/v2"
)

type RecurringHandler struct {
	service   *services.RecurringService
	validator *validators.Validator
}

func NewRecurringHandler(service *services.RecurringService, validator *validators.Validator) *RecurringHandler {
	return &RecurringHandler{service: service, validator: validator}
}

func (h *RecurringHandler) List(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	recurring, err := h.service.List(c.UserContext(), user, c.QueryBool("activeOnly", false))
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"recurringExpenses": recurring})
}

func (h *RecurringHandler) Create(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	var req types.RecurringExpenseRequest
	if err := parseBody(c, h.validator, &req); err != nil {
		return err
	}
	req.StartDate, err = normalizeCalendarDate(c, req.StartDate)
	if err != nil {
		return err
	}
	if req.EndDate != nil {
		normalized, err := normalizeCalendarDate(c, *req.EndDate)
		if err == nil && len(*req.EndDate) == len("2006-01-02") {
			end, e := utils.ParseTime(normalized)
			if e == nil {
				normalized = end.In(utils.CalendarLocation(c)).AddDate(0, 0, 1).Add(-time.Millisecond).Format(time.RFC3339Nano)
			}
		}
		if err != nil {
			return err
		}
		req.EndDate = &normalized
	}
	recurring, err := h.service.Create(c.UserContext(), user, req)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusCreated, fiber.Map{"recurringExpense": recurring})
}

func (h *RecurringHandler) Update(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	id, err := objectIDParam(c)
	if err != nil {
		return err
	}
	var req types.RecurringExpenseRequest
	if err := parseBody(c, h.validator, &req); err != nil {
		return err
	}
	req.StartDate, err = normalizeCalendarDate(c, req.StartDate)
	if err != nil {
		return err
	}
	if req.EndDate != nil {
		normalized, err := normalizeCalendarDate(c, *req.EndDate)
		if err == nil && len(*req.EndDate) == len("2006-01-02") {
			end, e := utils.ParseTime(normalized)
			if e == nil {
				normalized = end.In(utils.CalendarLocation(c)).AddDate(0, 0, 1).Add(-time.Millisecond).Format(time.RFC3339Nano)
			}
		}
		if err != nil {
			return err
		}
		req.EndDate = &normalized
	}
	recurring, err := h.service.Update(c.UserContext(), user, id, req)
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"recurringExpense": recurring})
}

func (h *RecurringHandler) Delete(c *fiber.Ctx) error {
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

func (h *RecurringHandler) MarkPaid(c *fiber.Ctx) error {
	user, err := userID(c)
	if err != nil {
		return err
	}
	id, err := objectIDParam(c)
	if err != nil {
		return err
	}
	var req types.MarkRecurringPaidRequest
	if err := parseBody(c, h.validator, &req); err != nil {
		return err
	}
	recurring, err := h.service.MarkPaid(c.UserContext(), user, id, req, utils.CalendarLocation(c))
	if err != nil {
		return err
	}
	return utils.JSON(c, fiber.StatusOK, fiber.Map{"recurringExpense": recurring})
}
