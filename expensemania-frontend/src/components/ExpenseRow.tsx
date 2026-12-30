import type { Expense } from "@/lib/types";
import type { Category } from "@/lib/types";
import { categoryStyle, formatCurrency, getCategory } from "@/lib/categories";
import { Pencil, Trash2, CopyPlus } from "lucide-react";

export function ExpenseRow({
  expense,
  onDelete,
  onEdit,
  onRepeat,
  currency = "INR",
  categories,
}: {
  expense: Expense;
  onDelete: (id: string) => void;
  onEdit: (e: Expense) => void;
  onRepeat?: (e: Expense) => void;
  currency?: string;
  categories?: Category[];
}) {
  const cat = getCategory(expense.category, categories, "expense");
  const date = new Date(expense.date).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  return (
    <div className="finance-expense-row group flex items-center gap-2 sm:gap-3 rounded-lg border border-border bg-card p-2.5 transition-colors hover:bg-muted/30">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg sm:h-11 sm:w-11 sm:text-xl"
        style={categoryStyle(cat)}
      >
        {cat.emoji}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
          <p className="truncate font-medium">{expense.merchant || expense.note || cat.label}</p>
          <p className="break-words font-display text-sm font-semibold tabular-nums sm:text-base">{formatCurrency(expense.amount, expense.currency || currency)}</p>
        </div>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{expense.kind==="transfer"?"Transfer":cat.label}{expense.merchant&&expense.note?" · "+expense.note:""}</span>
          {expense.paymentMethod&&<span>{expense.paymentMethod}</span>}
          <span>{date}</span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-center gap-0 sm:flex-row">
        {onRepeat&&<button type="button" aria-label="Repeat expense" title="Repeat expense" onClick={()=>onRepeat(expense)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-primary/15 hover:text-primary"><CopyPlus className="h-4 w-4"/></button>}
        <button
          aria-label="Edit"
          onClick={() => onEdit(expense)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-primary/15 hover:text-primary sm:p-2"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          aria-label="Delete"
          onClick={() => onDelete(expense.id)}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/15 hover:text-destructive sm:p-2"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
