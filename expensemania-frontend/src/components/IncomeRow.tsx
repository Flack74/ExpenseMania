import { Pencil, Trash2, MoreHorizontal } from "lucide-react";
import { categoryStyle, formatCurrency, getCategory } from "@/lib/categories";
import type { Category, Income } from "@/lib/types";
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem} from "@/components/ui/dropdown-menu";

export function IncomeRow({
  income,
  onEdit,
  onDelete,
  currency = "INR",
  categories,
}: {
  income: Income;
  onEdit: (income: Income) => void;
  onDelete: (id: string) => void;
  currency?: string;
  categories?: Category[];
}) {
  const category = getCategory(income.category || "other", categories, "income");
  const date = new Date(income.date).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

  const name=income.source || category.label;
  return (
    <div className="finance-expense-row">
      <div className="finance-expense-icon" style={categoryStyle(category)}>{category.emoji}</div>
      <div className="finance-expense-copy">
        <p className="font-medium finance-expense-name" title={name}>{name}</p>
        <p className="finance-expense-meta">{income.kind==="refund"?"Refund":income.kind==="reimbursement"?"Reimbursement":income.kind==="transfer"?"Transfer":category.label}{income.note?" · "+income.note:""}</p>
      </div>
      <div className="finance-expense-value"><strong className="font-display finance-income tabular-nums">{formatCurrency(income.amount,income.currency||currency)}</strong><span>{date}</span></div>
      <DropdownMenu><DropdownMenuTrigger asChild><button type="button" className="finance-row-action" aria-label={"Actions for "+name}><MoreHorizontal size={19}/></button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={()=>onEdit(income)}><Pencil className="mr-2 h-4 w-4"/> Edit income</DropdownMenuItem><DropdownMenuItem onSelect={()=>onDelete(income.id)} className="text-destructive"><Trash2 className="mr-2 h-4 w-4"/> Delete income</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
    </div>
  );
}
