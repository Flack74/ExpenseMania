import type { AnalyticsSummary, Budget, Category, Expense } from "@/lib/types";
import { activeBudgetsForMonth, computeProgress, TOTAL_CATEGORY } from "@/lib/budgets";
import { categoryStyle, formatCurrency, getCategory } from "@/lib/categories";
import { AlertTriangle, Pencil, Plus, Repeat, Target } from "lucide-react";

export function BudgetList({
  budgets,
  expenses,
  summary,
  monthKey,
  onAdd,
  onEdit,
  currency = "INR",
  categories,
}: {
  budgets: Budget[];
  expenses: Expense[];
  summary?: AnalyticsSummary;
  monthKey: string;
  onAdd: () => void;
  onEdit: (b: Budget) => void;
  currency?: string;
  categories?: Category[];
}) {
  const active = activeBudgetsForMonth(budgets, monthKey);
  const progress = active.map((b) => {
    if(!summary) return computeProgress(b,expenses,monthKey);
    const spent=b.category===TOTAL_CATEGORY?summary.expenseTotal:summary.categoryBreakdown.find(c=>c.category===b.category)?.total??0;
    const pct=b.amount>0?spent/b.amount:0;
    const status: "over"|"warn"|"ok"=pct>=1?"over":pct>=(b.alertThreshold??.8)?"warn":"ok";
    return {budget:b,spent,remaining:b.amount-spent,pct,status};
  });

  // Sort: total first, then highest pct
  progress.sort((a, b) => {
    if (a.budget.category === TOTAL_CATEGORY) return -1;
    if (b.budget.category === TOTAL_CATEGORY) return 1;
    return b.pct - a.pct;
  });

  return (
    <section className="finance-budget-list">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Target className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold">Budgets</h3>
          <span className="text-xs text-muted-foreground">· {monthKey}</span>
        </div>
        <button
          onClick={onAdd}
          className="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20"
        >
          <Plus className="h-3.5 w-3.5" /> New budget
        </button>
      </div>

      {progress.length === 0 ? (
        <div className="finance-empty flex flex-col items-start gap-2 text-left">
          
          <p className="font-medium">No budgets for this month</p>
          <p className="text-sm text-muted-foreground">Create a budget to track spending against limits.</p>
          <button onClick={onAdd} className="finance-btn primary mt-1">
            Create your first budget
          </button>
        </div>
      ) : (
        <div className="finance-budget-rows">
          {progress.map((p) => {
            const isTotal = p.budget.category === TOTAL_CATEGORY;
            const cat = isTotal
              ? { label: "Overall", emoji: "💎", hue: 260 }
              : getCategory(p.budget.category, categories, "expense");
            const pct = Math.max(0,Math.min(100, p.pct * 100));
            const barColor =
              p.status === "over"
                ? "from-destructive to-destructive"
                : p.status === "warn"
                ? "from-amber-500 to-orange-500"
                : "from-primary to-secondary";
            return (
              <div
                key={p.budget.id}
                className={`finance-budget-row group relative overflow-hidden ${
                  p.status === "over" ? "border-destructive/40" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xl"
                      style={"color" in cat ? categoryStyle(cat) : { background: "hsl(260 80% 60% / 0.18)" }}
                    >
                      {cat.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-medium">{cat.label}</p>
                        {p.budget.recurring && (
                          <Repeat className="h-3 w-3 text-muted-foreground" aria-label="Recurring" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(p.spent, currency)} of {formatCurrency(p.budget.amount, currency)}
                      </p>
                    </div>
                  </div>
                  <button
                    aria-label="Edit budget"
                    onClick={() => onEdit(p.budget)}
                    className="rounded-lg p-1.5 text-muted-foreground opacity-100 hover:bg-primary/15 hover:text-primary "
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted/60">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={`flex items-center gap-1 font-medium tabular-nums ${
                      p.status === "over"
                        ? "text-destructive"
                        : p.status === "warn"
                        ? "text-amber-500"
                        : "text-muted-foreground"
                    }`}
                  >
                    {p.status !== "ok" && <AlertTriangle className="h-3 w-3" />}
                    {(p.pct * 100).toFixed(0)}% used
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {p.remaining >= 0
                      ? `${formatCurrency(p.remaining, currency)} left`
                      : `${formatCurrency(Math.abs(p.remaining), currency)} over`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
