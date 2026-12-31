package services

import (
	"context"
	"errors"
	"strings"
	"time"

	"expensemania-backend/internal/config"
	"expensemania-backend/internal/models"
	"expensemania-backend/internal/repositories"
	"expensemania-backend/internal/types"
	"expensemania-backend/internal/utils"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

type RecurringService struct {
	recurring *repositories.RecurringRepository
	expenses  *repositories.ExpenseRepository
	cfg       config.Config
}

func NewRecurringService(recurring *repositories.RecurringRepository, expenses *repositories.ExpenseRepository, cfg config.Config) *RecurringService {
	return &RecurringService{recurring: recurring, expenses: expenses, cfg: cfg}
}

func (s *RecurringService) Create(ctx context.Context, userID primitive.ObjectID, req types.RecurringExpenseRequest) (models.RecurringExpense, error) {
	start, err := parseOptionalDate(req.StartDate)
	if err != nil {
		return models.RecurringExpense{}, utils.BadRequest("Invalid start date", nil)
	}
	start = start.Truncate(time.Millisecond)
	var end *time.Time
	if req.EndDate != nil && *req.EndDate != "" {
		parsed, err := utils.ParseTime(*req.EndDate)
		if err != nil {
			return models.RecurringExpense{}, utils.BadRequest("Invalid end date", nil)
		}
		if parsed.Before(start) {
			return models.RecurringExpense{}, utils.BadRequest("End date cannot precede start date", nil)
		}
		end = &parsed
	}
	interval := req.Interval
	if interval < 1 {
		interval = 1
	}
	currency := strings.ToUpper(strings.TrimSpace(req.Currency))
	if currency == "" {
		currency = s.cfg.DefaultCurrency
	}
	if err := utils.ValidateMoneyAmount(req.Amount, currency); err != nil {
		return models.RecurringExpense{}, utils.BadRequest(err.Error(), nil)
	}
	now := time.Now().UTC()
	active := true
	if req.Active != nil {
		active = *req.Active
	}
	recurring := models.RecurringExpense{
		UserID:        userID,
		Amount:        req.Amount,
		Category:      utils.CleanString(req.Category),
		Subcategory:   utils.CleanString(req.Subcategory),
		Note:          utils.CleanString(req.Note),
		Currency:      currency,
		PaymentMethod: utils.CleanString(req.PaymentMethod),
		Tags:          utils.CleanStringSlice(req.Tags, 20),
		Frequency:     req.Frequency,
		Interval:      interval,
		StartDate:     start,
		EndDate:       end,
		NextRunAt:     start,
		Active:        active,
		CreatedAt:     now,
		UpdatedAt:     now,
	}
	if err := s.recurring.Create(ctx, &recurring); err != nil {
		return models.RecurringExpense{}, err
	}
	return recurring, nil
}

func (s *RecurringService) List(ctx context.Context, userID primitive.ObjectID, activeOnly bool) ([]models.RecurringExpense, error) {
	return s.recurring.List(ctx, userID, activeOnly)
}

func (s *RecurringService) Update(ctx context.Context, userID, id primitive.ObjectID, req types.RecurringExpenseRequest) (models.RecurringExpense, error) {
	current, err := s.recurring.FindByID(ctx, userID, id)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return models.RecurringExpense{}, utils.NotFound("Recurring expense")
	}
	if err != nil {
		return models.RecurringExpense{}, err
	}
	currentCurrency := current.Currency
	if currentCurrency == "" {
		currentCurrency = s.cfg.DefaultCurrency
	}
	currency := currentCurrency
	if req.Currency != "" {
		currency = strings.ToUpper(strings.TrimSpace(req.Currency))
	}
	if req.Amount != current.Amount || currency != currentCurrency {
		if err := utils.ValidateMoneyAmount(req.Amount, currency); err != nil {
			return models.RecurringExpense{}, utils.BadRequest(err.Error(), nil)
		}
	}
	update := bson.M{
		"amount":        req.Amount,
		"category":      utils.CleanString(req.Category),
		"subcategory":   utils.CleanString(req.Subcategory),
		"note":          utils.CleanString(req.Note),
		"paymentMethod": utils.CleanString(req.PaymentMethod),
		"tags":          utils.CleanStringSlice(req.Tags, 20),
		"frequency":     req.Frequency,
	}
	if req.Active != nil {
		update["active"] = *req.Active
	}
	if req.Currency != "" {
		update["currency"] = strings.ToUpper(strings.TrimSpace(req.Currency))
	}
	if req.Interval > 0 {
		update["interval"] = req.Interval
	}
	if req.StartDate != "" {
		start, err := utils.ParseTime(req.StartDate)
		if err != nil {
			return models.RecurringExpense{}, utils.BadRequest("Invalid start date", nil)
		}
		start = start.Truncate(time.Millisecond)
		if !start.Equal(current.StartDate) {
			for _, paid := range current.PaidOccurrences {
				if !start.After(paid.DueAt) {
					return models.RecurringExpense{}, utils.BadRequest("New start date must be after all paid occurrences", nil)
				}
			}
			update["startDate"] = start
			update["nextRunAt"] = start
		}
	}
	if req.EndDate != nil {
		if *req.EndDate == "" {
			update["endDate"] = nil
		} else {
			end, err := utils.ParseTime(*req.EndDate)
			if err != nil {
				return models.RecurringExpense{}, utils.BadRequest("Invalid end date", nil)
			}
			update["endDate"] = end
		}
	}
	if len(update) == 0 {
		return models.RecurringExpense{}, utils.BadRequest("No recurring expense fields to update", nil)
	}
	recurring, err := s.recurring.Update(ctx, userID, id, update, current.UpdatedAt)
	if err != nil {
		if errors.Is(err, mongo.ErrNoDocuments) {
			return models.RecurringExpense{}, utils.Conflict("Bill changed; refresh and try again")
		}
		return models.RecurringExpense{}, err
	}
	return recurring, nil
}

func (s *RecurringService) Delete(ctx context.Context, userID, id primitive.ObjectID) (int64, error) {
	deleted, err := s.recurring.Delete(ctx, userID, id)
	if err != nil {
		return 0, err
	}
	if deleted == 0 {
		return 0, utils.NotFound("Recurring expense")
	}
	return deleted, nil
}

// A paid occurrence advances a reminder, not the financial ledger. A user may
// optionally link a transaction already recorded in Expenses.
func (s *RecurringService) MarkPaid(ctx context.Context, userID, id primitive.ObjectID, req types.MarkRecurringPaidRequest, loc *time.Location) (models.RecurringExpense, error) {
	due, err := utils.ParseTime(req.DueAt)
	due = due.Truncate(time.Millisecond)
	if err != nil || due.IsZero() {
		return models.RecurringExpense{}, utils.BadRequest("Invalid due date", nil)
	}
	record, err := s.recurring.FindByID(ctx, userID, id)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return models.RecurringExpense{}, utils.NotFound("Recurring expense")
	}
	if err != nil {
		return models.RecurringExpense{}, err
	}
	var expenseID *primitive.ObjectID
	if req.ExpenseID != "" {
		oid, err := primitive.ObjectIDFromHex(req.ExpenseID)
		if err != nil {
			return models.RecurringExpense{}, utils.BadRequest("Invalid expense ID", nil)
		}
		expense, err := s.expenses.FindByID(ctx, userID, oid)
		if errors.Is(err, mongo.ErrNoDocuments) {
			return models.RecurringExpense{}, utils.NotFound("Expense")
		}
		if err != nil {
			return models.RecurringExpense{}, err
		}
		if models.TransactionKind(expense.Kind, "expense") != "expense" || expense.Currency != record.Currency {
			return models.RecurringExpense{}, utils.BadRequest("Linked expense must be a payment in the same currency", nil)
		}
		expenseID = &oid
	}
	for _, paid := range record.PaidOccurrences {
		if paid.DueAt.Equal(due) {
			if (paid.ExpenseID == nil && expenseID == nil) || (paid.ExpenseID != nil && expenseID != nil && *paid.ExpenseID == *expenseID) {
				return record, nil
			}
			return models.RecurringExpense{}, utils.Conflict("Occurrence was already marked paid")
		}
		if expenseID != nil && paid.ExpenseID != nil && *paid.ExpenseID == *expenseID {
			return models.RecurringExpense{}, utils.Conflict("Expense already linked to this recurring bill")
		}
	}
	if !record.Active || !record.NextRunAt.Equal(due) {
		return models.RecurringExpense{}, utils.Conflict("Bill occurrence changed; refresh and try again")
	}
	next := nextBillRun(record.StartDate.In(loc), record.NextRunAt.In(loc), record.Frequency, record.Interval)
	active := record.EndDate == nil || !next.After(*record.EndDate)
	updated, err := s.recurring.MarkPaid(ctx, userID, id, record, models.PaidOccurrence{DueAt: due, PaidAt: time.Now().UTC(), ExpenseID: expenseID}, next, active)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return models.RecurringExpense{}, utils.Conflict("Bill occurrence changed; refresh and try again")
	}
	return updated, err
}

func nextBillRun(anchor, current time.Time, frequency string, interval int) time.Time {
	if interval < 1 {
		interval = 1
	}
	switch frequency {
	case "daily":
		return current.AddDate(0, 0, interval)
	case "weekly":
		return current.AddDate(0, 0, 7*interval)
	}
	months := interval
	if frequency == "yearly" {
		months *= 12
	}
	first := time.Date(current.Year(), current.Month()+time.Month(months), 1, anchor.Hour(), anchor.Minute(), anchor.Second(), anchor.Nanosecond(), current.Location())
	last := first.AddDate(0, 1, -1).Day()
	day := anchor.Day()
	if day > last {
		day = last
	}
	return first.AddDate(0, 0, day-1)
}
