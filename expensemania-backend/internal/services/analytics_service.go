package services

import (
	"context"
	"fmt"
	"sort"
	"time"

	"expensemania-backend/internal/models"
	"expensemania-backend/internal/repositories"
	"expensemania-backend/internal/utils"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
)

type AnalyticsService struct {
	expenses *repositories.ExpenseRepository
	income   *repositories.IncomeRepository
	budgets  *repositories.BudgetRepository
}

type DashboardResponse struct {
	MerchantBreakdown  []MerchantBreakdown `json:"merchantBreakdown,omitempty"`
	Currency           string              `json:"currency"`
	MonthlyRefunds     float64             `json:"monthlyRefunds"`
	TotalBalance       float64             `json:"totalBalance"`
	RemainingBalance   float64             `json:"remainingBalance"`
	TotalExpenses      float64             `json:"totalExpenses"`
	MonthlySpending    float64             `json:"monthlySpending"`
	MonthlyIncome      float64             `json:"monthlyIncome"`
	TotalIncome        float64             `json:"totalIncome"`
	Savings            float64             `json:"savings"`
	SavingsPercentage  float64             `json:"savingsPercentage"`
	RecentTransactions []TransactionItem   `json:"recentTransactions"`
	SpendingChart      []TrendPoint        `json:"spendingChart"`
	MonthlyNetSavings  []TrendPoint        `json:"monthlyNetSavings"`
	CategoryBreakdown  []CategoryBreakdown `json:"categoryBreakdown"`
	IncomeDistribution []CategoryBreakdown `json:"incomeDistribution"`
	BudgetAlerts       []BudgetAlert       `json:"budgetAlerts"`
	Insights           []string            `json:"insights"`
}

type AnalyticsResponse struct {
	MerchantBreakdown  []MerchantBreakdown `json:"merchantBreakdown,omitempty"`
	Currency           string              `json:"currency"`
	RefundTotal        float64             `json:"refundTotal"`
	Period             string              `json:"period"`
	Start              time.Time           `json:"start"`
	End                time.Time           `json:"end"`
	ExpenseTotal       float64             `json:"expenseTotal"`
	IncomeTotal        float64             `json:"incomeTotal"`
	NetSavings         float64             `json:"netSavings"`
	SavingsPercentage  float64             `json:"savingsPercentage"`
	ExpenseCount       int                 `json:"expenseCount"`
	IncomeCount        int                 `json:"incomeCount"`
	CategoryBreakdown  []CategoryBreakdown `json:"categoryBreakdown"`
	IncomeDistribution []CategoryBreakdown `json:"incomeDistribution"`
	Trend              []TrendPoint        `json:"trend"`
	Insights           []string            `json:"insights"`
}

type TransactionItem struct {
	ID       string    `json:"id"`
	Type     string    `json:"type"`
	Kind     string    `json:"kind"`
	Title    string    `json:"title"`
	Category string    `json:"category"`
	Amount   float64   `json:"amount"`
	Currency string    `json:"currency"`
	Date     time.Time `json:"date"`
}

type TrendPoint struct {
	Period  string  `json:"period"`
	Expense float64 `json:"expense"`
	Income  float64 `json:"income"`
	Net     float64 `json:"net"`
}

type CategoryBreakdown struct {
	Category string  `json:"category"`
	Total    float64 `json:"total"`
	Count    int     `json:"count"`
	Percent  float64 `json:"percent"`
}

type MerchantBreakdown struct {
	Merchant string  `json:"merchant"`
	Total    float64 `json:"total"`
	Count    int     `json:"count"`
}

type BudgetAlert struct {
	BudgetID  string  `json:"budgetId"`
	Category  string  `json:"category"`
	Limit     float64 `json:"limit"`
	Spent     float64 `json:"spent"`
	Remaining float64 `json:"remaining"`
	Percent   float64 `json:"percent"`
	Status    string  `json:"status"`
	Threshold float64 `json:"threshold"`
}

func NewAnalyticsService(expenses *repositories.ExpenseRepository, income *repositories.IncomeRepository, budgets *repositories.BudgetRepository) *AnalyticsService {
	return &AnalyticsService{expenses: expenses, income: income, budgets: budgets}
}

func (s *AnalyticsService) Dashboard(ctx context.Context, userID primitive.ObjectID, loc *time.Location, scope ReportScope) (DashboardResponse, error) {
	now := time.Now().In(loc)
	monthStart, monthEnd := utils.MonthRangeIn(now.Year(), now.Month(), loc)

	allExpenses, _, err := s.sum(ctx, s.expenses.Collection(), userID, nil, nil, scope, "expense")
	if err != nil {
		return DashboardResponse{}, err
	}
	allIncome, _, err := s.sum(ctx, s.income.Collection(), userID, nil, nil, scope, "income")
	if err != nil {
		return DashboardResponse{}, err
	}
	monthlyExpense, monthlyExpenseCount, err := s.sum(ctx, s.expenses.Collection(), userID, &monthStart, &monthEnd, scope, "expense")
	if err != nil {
		return DashboardResponse{}, err
	}
	monthlyIncome, _, err := s.sum(ctx, s.income.Collection(), userID, &monthStart, &monthEnd, scope, "income")
	if err != nil {
		return DashboardResponse{}, err
	}
	allRefunds, _, err := s.sum(ctx, s.income.Collection(), userID, nil, nil, scope, "refund")
	if err != nil {
		return DashboardResponse{}, err
	}
	monthlyRefunds, _, err := s.sum(ctx, s.income.Collection(), userID, &monthStart, &monthEnd, scope, "refund")
	if err != nil {
		return DashboardResponse{}, err
	}
	allExpenses = utils.RoundMoney(allExpenses-allRefunds, scope.Currency)
	monthlyExpense = utils.RoundMoney(monthlyExpense-monthlyRefunds, scope.Currency)
	breakdown, err := s.categoryBreakdown(ctx, userID, monthStart, monthEnd, scope)
	if err != nil {
		return DashboardResponse{}, err
	}
	incomeDistribution, err := s.incomeDistribution(ctx, userID, monthStart, monthEnd, scope)
	if err != nil {
		return DashboardResponse{}, err
	}
	trend, err := s.trend(ctx, userID, monthStart, monthEnd, "%Y-%m-%d", scope)
	if err != nil {
		return DashboardResponse{}, err
	}
	recent, err := s.recentTransactions(ctx, userID)
	if err != nil {
		return DashboardResponse{}, err
	}
	alerts, err := s.budgetAlerts(ctx, userID, now.Format("2006-01"), monthlyExpense, breakdown, scope)
	if err != nil {
		return DashboardResponse{}, err
	}
	merchants, err := s.merchantBreakdown(ctx, userID, monthStart, monthEnd, scope)
	if err != nil {
		return DashboardResponse{}, err
	}
	remaining := utils.RoundMoney(allIncome-allExpenses, scope.Currency)
	monthlySavings := utils.RoundMoney(monthlyIncome-monthlyExpense, scope.Currency)
	return DashboardResponse{
		MerchantBreakdown:  merchants,
		Currency:           scope.Currency,
		MonthlyRefunds:     monthlyRefunds,
		TotalBalance:       remaining,
		RemainingBalance:   remaining,
		TotalExpenses:      allExpenses,
		MonthlySpending:    monthlyExpense,
		MonthlyIncome:      monthlyIncome,
		TotalIncome:        allIncome,
		Savings:            monthlySavings,
		SavingsPercentage:  savingsPercentage(monthlyIncome, monthlyExpense),
		RecentTransactions: recent,
		SpendingChart:      trend,
		MonthlyNetSavings:  trend,
		CategoryBreakdown:  breakdown,
		IncomeDistribution: incomeDistribution,
		BudgetAlerts:       alerts,
		Insights:           buildInsights(monthlyExpense, monthlyIncome, monthlyExpenseCount, alerts),
	}, nil
}

func (s *AnalyticsService) Monthly(ctx context.Context, userID primitive.ObjectID, year int, month time.Month, loc *time.Location, scope ReportScope) (AnalyticsResponse, error) {
	start, end := utils.MonthRangeIn(year, month, loc)
	return s.period(ctx, userID, "monthly", start, end, "%Y-%m-%d", scope)
}

func (s *AnalyticsService) Weekly(ctx context.Context, userID primitive.ObjectID, anchor time.Time, loc *time.Location, scope ReportScope) (AnalyticsResponse, error) {
	start, end := utils.WeekRangeIn(anchor, loc)
	return s.period(ctx, userID, "weekly", start, end, "%Y-%m-%d", scope)
}

func (s *AnalyticsService) Yearly(ctx context.Context, userID primitive.ObjectID, year int, loc *time.Location, scope ReportScope) (AnalyticsResponse, error) {
	start, end := utils.YearRangeIn(year, loc)
	return s.period(ctx, userID, "yearly", start, end, "%Y-%m", scope)
}

func (s *AnalyticsService) period(ctx context.Context, userID primitive.ObjectID, name string, start, end time.Time, format string, scope ReportScope) (AnalyticsResponse, error) {
	expenseTotal, expenseCount, err := s.sum(ctx, s.expenses.Collection(), userID, &start, &end, scope, "expense")
	if err != nil {
		return AnalyticsResponse{}, err
	}
	incomeTotal, incomeCount, err := s.sum(ctx, s.income.Collection(), userID, &start, &end, scope, "income")
	if err != nil {
		return AnalyticsResponse{}, err
	}
	refunds, _, err := s.sum(ctx, s.income.Collection(), userID, &start, &end, scope, "refund")
	if err != nil {
		return AnalyticsResponse{}, err
	}
	expenseTotal = utils.RoundMoney(expenseTotal-refunds, scope.Currency)
	breakdown, err := s.categoryBreakdown(ctx, userID, start, end, scope)
	if err != nil {
		return AnalyticsResponse{}, err
	}
	incomeDistribution, err := s.incomeDistribution(ctx, userID, start, end, scope)
	if err != nil {
		return AnalyticsResponse{}, err
	}
	trend, err := s.trend(ctx, userID, start, end, format, scope)
	if err != nil {
		return AnalyticsResponse{}, err
	}
	merchants, err := s.merchantBreakdown(ctx, userID, start, end, scope)
	if err != nil {
		return AnalyticsResponse{}, err
	}
	return AnalyticsResponse{
		MerchantBreakdown:  merchants,
		Currency:           scope.Currency,
		RefundTotal:        refunds,
		Period:             name,
		Start:              start,
		End:                end,
		ExpenseTotal:       expenseTotal,
		IncomeTotal:        incomeTotal,
		NetSavings:         utils.RoundMoney(incomeTotal-expenseTotal, scope.Currency),
		SavingsPercentage:  savingsPercentage(incomeTotal, expenseTotal),
		ExpenseCount:       expenseCount,
		IncomeCount:        incomeCount,
		CategoryBreakdown:  breakdown,
		IncomeDistribution: incomeDistribution,
		Trend:              trend,
		Insights:           buildInsights(expenseTotal, incomeTotal, expenseCount, nil),
	}, nil
}

func (s *AnalyticsService) sum(ctx context.Context, col *mongo.Collection, userID primitive.ObjectID, start, end *time.Time, scope ReportScope, kind string) (float64, int, error) {
	match := scope.match(userID, kind)
	if start != nil || end != nil {
		date := bson.M{}
		if start != nil {
			date["$gte"] = *start
		}
		if end != nil {
			date["$lt"] = *end
		}
		match["date"] = date
	}
	cursor, err := col.Aggregate(ctx, mongo.Pipeline{
		{{Key: "$match", Value: match}},
		{{Key: "$group", Value: bson.M{"_id": nil, "total": bson.M{"$sum": "$amount"}, "count": bson.M{"$sum": 1}}}},
	})
	if err != nil {
		return 0, 0, err
	}
	defer cursor.Close(ctx)
	var rows []struct {
		Total float64 `bson:"total"`
		Count int     `bson:"count"`
	}
	if err := cursor.All(ctx, &rows); err != nil {
		return 0, 0, err
	}
	if len(rows) == 0 {
		return 0, 0, nil
	}
	return utils.RoundMoney(rows[0].Total, scope.Currency), rows[0].Count, nil
}

func (s *AnalyticsService) categoryBreakdown(ctx context.Context, userID primitive.ObjectID, start, end time.Time, scope ReportScope) ([]CategoryBreakdown, error) {
	expenses, err := groupedTotals(ctx, s.expenses.Collection(), userID, start, end, scope, "expense", "$category")
	if err != nil {
		return nil, err
	}
	refunds, err := groupedTotals(ctx, s.income.Collection(), userID, start, end, scope, "refund", "$category")
	if err != nil {
		return nil, err
	}
	return netBreakdown(expenses, refunds, scope.Currency), nil
}

type groupRow struct {
	ID    string  `bson:"_id"`
	Total float64 `bson:"total"`
	Count int     `bson:"count"`
}

func groupedTotals(ctx context.Context, col *mongo.Collection, userID primitive.ObjectID, start, end time.Time, scope ReportScope, kind, field string) ([]groupRow, error) {
	match := scope.match(userID, kind)
	match["date"] = bson.M{"$gte": start, "$lt": end}
	cursor, err := col.Aggregate(ctx, mongo.Pipeline{
		{{Key: "$match", Value: match}},
		{{Key: "$group", Value: bson.M{"_id": bson.M{"$ifNull": []any{field, "Other"}}, "total": bson.M{"$sum": "$amount"}, "count": bson.M{"$sum": 1}}}},
	})
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)
	var rows []groupRow
	if err := cursor.All(ctx, &rows); err != nil {
		return nil, err
	}
	return rows, nil
}

func netBreakdown(expenses, refunds []groupRow, currency string) []CategoryBreakdown {
	byCategory := make(map[string]CategoryBreakdown)
	for _, row := range expenses {
		item := byCategory[row.ID]
		item.Category = row.ID
		item.Total = utils.RoundMoney(item.Total+row.Total, currency)
		item.Count += row.Count
		byCategory[row.ID] = item
	}
	for _, row := range refunds {
		item := byCategory[row.ID]
		item.Category = row.ID
		item.Total = utils.RoundMoney(item.Total-row.Total, currency)
		byCategory[row.ID] = item
	}
	// Fractions of positive net categories only; refund-only categories remain
	// visible with a signed net amount, but never make a negative pie slice.
	total := 0.0
	for _, item := range byCategory {
		if item.Total > 0 {
			total += item.Total
		}
	}
	out := make([]CategoryBreakdown, 0, len(byCategory))
	for _, item := range byCategory {
		if total > 0 && item.Total > 0 {
			item.Percent = item.Total / total
		}
		out = append(out, item)
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Total == out[j].Total {
			return out[i].Category < out[j].Category
		}
		return out[i].Total > out[j].Total
	})
	return out
}

func (s *AnalyticsService) trend(ctx context.Context, userID primitive.ObjectID, start, end time.Time, format string, scope ReportScope) ([]TrendPoint, error) {
	expenses, err := bucketTotals(ctx, s.expenses.Collection(), userID, start, end, format, scope, "expense")
	if err != nil {
		return nil, err
	}
	income, err := bucketTotals(ctx, s.income.Collection(), userID, start, end, format, scope, "income")
	if err != nil {
		return nil, err
	}
	refunds, err := bucketTotals(ctx, s.income.Collection(), userID, start, end, format, scope, "refund")
	if err != nil {
		return nil, err
	}
	for key, amount := range refunds {
		expenses[key] = utils.RoundMoney(expenses[key]-amount, scope.Currency)
	}
	keys := make(map[string]struct{})
	for key := range expenses {
		keys[key] = struct{}{}
	}
	for key := range income {
		keys[key] = struct{}{}
	}
	periods := make([]string, 0, len(keys))
	for key := range keys {
		periods = append(periods, key)
	}
	sort.Strings(periods)
	points := make([]TrendPoint, 0, len(periods))
	for _, period := range periods {
		points = append(points, TrendPoint{Period: period, Expense: expenses[period], Income: income[period], Net: utils.RoundMoney(income[period]-expenses[period], scope.Currency)})
	}
	return points, nil
}

func (s *AnalyticsService) incomeDistribution(ctx context.Context, userID primitive.ObjectID, start, end time.Time, scope ReportScope) ([]CategoryBreakdown, error) {
	rows, err := groupedTotals(ctx, s.income.Collection(), userID, start, end, scope, "income", "$source")
	if err != nil {
		return nil, err
	}
	for i := range rows {
		if rows[i].ID == "" {
			rows[i].ID = "Other"
		}
	}
	return netBreakdown(rows, nil, scope.Currency), nil
}

func bucketTotals(ctx context.Context, col *mongo.Collection, userID primitive.ObjectID, start, end time.Time, format string, scope ReportScope, kind string) (map[string]float64, error) {
	match := scope.match(userID, kind)
	match["date"] = bson.M{"$gte": start, "$lt": end}
	cursor, err := col.Aggregate(ctx, mongo.Pipeline{
		{{Key: "$match", Value: match}},
		{{Key: "$group", Value: bson.M{
			"_id":   bson.M{"$dateToString": bson.M{"format": format, "date": "$date", "timezone": start.Location().String()}},
			"total": bson.M{"$sum": "$amount"},
		}}},
		{{Key: "$sort", Value: bson.M{"_id": 1}}},
	})
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)
	var rows []struct {
		ID    string  `bson:"_id"`
		Total float64 `bson:"total"`
	}
	if err := cursor.All(ctx, &rows); err != nil {
		return nil, err
	}
	out := make(map[string]float64, len(rows))
	for _, row := range rows {
		out[row.ID] = utils.RoundMoney(row.Total, scope.Currency)
	}
	return out, nil
}

func (s *AnalyticsService) recentTransactions(ctx context.Context, userID primitive.ObjectID) ([]TransactionItem, error) {
	expenses, _, err := s.expenses.List(ctx, userID, repositories.ExpenseFilter{Page: 1, Limit: 10, SortBy: "date", SortOrder: "desc"})
	if err != nil {
		return nil, err
	}
	incomes, _, err := s.income.List(ctx, userID, repositories.IncomeFilter{Page: 1, Limit: 10})
	if err != nil {
		return nil, err
	}
	items := make([]TransactionItem, 0, len(expenses)+len(incomes))
	for _, expense := range expenses {
		title := expense.Note
		if title == "" {
			title = expense.Category
		}
		items = append(items, TransactionItem{
			ID:   expense.ID.Hex(),
			Type: "expense", Kind: models.TransactionKind(expense.Kind, "expense"),
			Title:    title,
			Category: expense.Category,
			Amount:   expense.Amount,
			Currency: expense.Currency,
			Date:     expense.Date,
		})
	}
	for _, income := range incomes {
		title := income.Source
		if title == "" {
			title = income.Category
		}
		items = append(items, TransactionItem{
			ID:   income.ID.Hex(),
			Type: "income", Kind: models.TransactionKind(income.Kind, "income"),
			Title:    title,
			Category: income.Category,
			Amount:   income.Amount,
			Currency: income.Currency,
			Date:     income.Date,
		})
	}
	sort.Slice(items, func(i, j int) bool {
		if items[i].Date.Equal(items[j].Date) {
			return items[i].ID > items[j].ID
		}
		return items[i].Date.After(items[j].Date)
	})
	if len(items) > 10 {
		items = items[:10]
	}
	return items, nil
}

func (s *AnalyticsService) budgetAlerts(ctx context.Context, userID primitive.ObjectID, monthKey string, monthlyTotal float64, breakdown []CategoryBreakdown, scope ReportScope) ([]BudgetAlert, error) {
	budgets, err := s.budgets.ListActiveForMonth(ctx, userID, monthKey)
	if err != nil {
		return nil, err
	}
	spentByCategory := make(map[string]float64, len(breakdown))
	for _, item := range breakdown {
		spentByCategory[item.Category] = item.Total
	}
	alerts := make([]BudgetAlert, 0, len(budgets))
	for _, budget := range budgets {
		if !scope.includesCurrency(budget.Currency) {
			continue
		}
		spent := spentByCategory[budget.Category]
		if budget.Category == "__total__" {
			spent = monthlyTotal
		}
		percent := 0.0
		if budget.Amount > 0 {
			percent = spent / budget.Amount
		}
		status := "ok"
		if percent >= 1 {
			status = "over"
		} else if percent >= budget.AlertThreshold {
			status = "warn"
		}
		if status == "ok" {
			continue
		}
		alerts = append(alerts, BudgetAlert{
			BudgetID:  budget.ID.Hex(),
			Category:  budget.Category,
			Limit:     utils.RoundMoney(budget.Amount, scope.Currency),
			Spent:     spent,
			Remaining: utils.RoundMoney(budget.Amount-spent, scope.Currency),
			Percent:   percent,
			Status:    status,
			Threshold: budget.AlertThreshold,
		})
	}
	return alerts, nil
}

func buildInsights(expenseTotal, incomeTotal float64, expenseCount int, alerts []BudgetAlert) []string {
	insights := make([]string, 0, 4)
	if incomeTotal > 0 {
		rate := (incomeTotal - expenseTotal) / incomeTotal
		insights = append(insights, fmt.Sprintf("Savings rate is %.1f%% for this period.", rate*100))
	}
	if expenseCount > 0 {
		insights = append(insights, fmt.Sprintf("Average net spending per expense is %.2f.", expenseTotal/float64(expenseCount)))
	}
	if len(alerts) > 0 {
		insights = append(insights, fmt.Sprintf("%d budget alert(s) need attention.", len(alerts)))
	}
	if len(insights) == 0 {
		insights = append(insights, "Add income, expenses, and budgets to unlock financial insights.")
	}
	return insights
}

func savingsPercentage(incomeTotal, expenseTotal float64) float64 {
	if incomeTotal <= 0 {
		return 0
	}
	return (incomeTotal - expenseTotal) / incomeTotal
}

// Gross purchases by named merchant. Refunds lack reliable merchant linkage,
// so they remain in category/net analytics rather than being guessed here.
func (s *AnalyticsService) merchantBreakdown(ctx context.Context, userID primitive.ObjectID, start, end time.Time, scope ReportScope) ([]MerchantBreakdown, error) {
	match := scope.match(userID, "expense")
	match["date"] = bson.M{"$gte": start, "$lt": end}
	match["merchant"] = bson.M{"$type": "string", "$ne": ""}
	cursor, err := s.expenses.Collection().Aggregate(ctx, mongo.Pipeline{
		{{Key: "$match", Value: match}},
		{{Key: "$sort", Value: bson.D{{Key: "date", Value: -1}, {Key: "_id", Value: -1}}}},
		{{Key: "$group", Value: bson.M{"_id": bson.M{"$toLower": "$merchant"}, "merchant": bson.M{"$first": "$merchant"}, "total": bson.M{"$sum": "$amount"}, "count": bson.M{"$sum": 1}}}},
		{{Key: "$sort", Value: bson.D{{Key: "total", Value: -1}, {Key: "_id", Value: 1}}}},
		{{Key: "$limit", Value: 20}},
	})
	if err != nil {
		return nil, err
	}
	defer cursor.Close(ctx)
	var out []MerchantBreakdown
	if err := cursor.All(ctx, &out); err != nil {
		return nil, err
	}
	for i := range out {
		out[i].Total = utils.RoundMoney(out[i].Total, scope.Currency)
	}
	return out, nil
}
