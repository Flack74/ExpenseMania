import type { Expense } from "@/lib/types";
import type { Category } from "@/lib/types";
import { categoryStyle, formatCurrency, getCategory } from "@/lib/categories";
import { Pencil, Trash2, CopyPlus, MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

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
  const name=expense.merchant || expense.note || cat.label;
  return (
    <div className="finance-expense-row">
      <div className="finance-expense-icon" style={categoryStyle(cat)}>{cat.emoji}</div>
      <div className="finance-expense-copy">
        <p className="font-medium finance-expense-name" title={name}>{name}</p>
        <p className="finance-expense-meta">{expense.kind==="transfer"?"Transfer":cat.label}{expense.merchant&&expense.note?" · "+expense.note:""}</p>
        {expense.paymentMethod&&<p className="finance-expense-meta">{expense.paymentMethod}</p>}
      </div>
      <div className="finance-expense-value"><strong className="font-display tabular-nums">{formatCurrency(expense.amount, expense.currency || currency)}</strong><span>{date}</span></div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><button type="button" className="finance-row-action" aria-label={"Actions for "+name}><MoreHorizontal size={19}/></button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={()=>onEdit(expense)}><Pencil className="mr-2 h-4 w-4"/> Edit</DropdownMenuItem>
          {onRepeat&&<DropdownMenuItem onSelect={()=>onRepeat(expense)}><CopyPlus className="mr-2 h-4 w-4"/> Repeat expense</DropdownMenuItem>}
          <DropdownMenuItem onSelect={()=>onDelete(expense.id)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4"/> Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
