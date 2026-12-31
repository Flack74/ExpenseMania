import { useEffect, useMemo, useState } from "react";
import { categoryStyle, normalizeCategories } from "@/lib/categories";
import { api } from "@/lib/api";
import type { Budget, Category } from "@/lib/types";
import {useAuthStore} from "@/stores/auth";
import {monthKeyNow} from "@/lib/date";
import { TOTAL_CATEGORY } from "@/lib/budgets";
import { toast } from "sonner";
import { Save, Trash2, Repeat, Calendar, Bell } from "lucide-react";
import {EntryDialog} from "@/components/EntryDialog";

export function BudgetSheet({
  open,
  onClose,
  onSaved,
  budget,
  categories,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  budget?: Budget | null;
  categories?: Category[];
}) {
  const isEdit = !!budget;
  const user=useAuthStore(s=>s.user);
  const currency=budget?.currency||user?.currencyPreference||"INR", timezone=user?.timezone||"Asia/Kolkata";
  const allCategories = useMemo(
    () => [{ id: TOTAL_CATEGORY, label: "Overall (all categories)", emoji: "💎" }, ...normalizeCategories(categories, "expense")],
    [categories],
  );
  const [category, setCategory] = useState<string>(TOTAL_CATEGORY);
  const [amount, setAmount] = useState("");
  const [recurring, setRecurring] = useState(true);
  const [startMonth, setStartMonth] = useState(() => monthKeyNow(timezone));
  const [endMonth, setEndMonth] = useState<string>("");
  const [threshold, setThreshold] = useState(80);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (budget) {
      setCategory(budget.category);
      setAmount(String(budget.amount));
      setRecurring(budget.recurring);
      setStartMonth(budget.startMonth);
      setEndMonth(budget.endMonth || "");
      setThreshold(Math.round((budget.alertThreshold ?? 0.8) * 100));
    } else {
      setCategory(TOTAL_CATEGORY);
      setAmount("");
      setRecurring(true);
      setStartMonth(monthKeyNow(timezone));
      setEndMonth("");
      setThreshold(80);
    }
  }, [open, budget,timezone]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseFloat(amount);
    if (!Number.isFinite(n) || n <= 0) return toast.error("Enter a valid amount");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth)) return toast.error("Pick a start month");
    if (endMonth && endMonth < startMonth) return toast.error("End month must be after start");
    setBusy(true);
    try {
      const payload = {
        category,
        amount: n,
        period: "monthly" as const,
        currency,
        recurring,
        startMonth,
        endMonth: endMonth || null,
        alertThreshold: Math.max(0, Math.min(1, threshold / 100)),
      };
      if (isEdit && budget) {
        await api.updateBudget(budget.id, payload);
        toast.success("Budget updated");
      } else {
        await api.createBudget(payload);
        toast.success("Budget created");
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!budget) return;
    if (!confirm("Delete this budget?")) return;
    try {
      await api.deleteBudget(budget.id);
      toast.success("Budget deleted");
      onSaved();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    }
  }

  return <EntryDialog open={open} busy={busy} onClose={onClose} title={isEdit?"Edit budget":"New budget"} description="Set monthly limits and stay on track." onSubmit={submit} footer={<div className="flex gap-2">{isEdit&&<button type="button" onClick={handleDelete} className="finance-btn text-destructive"><Trash2 size={16}/> Delete</button>}<button type="submit" disabled={busy} className="finance-btn primary flex-1"><Save size={16}/> {busy?"Saving…":isEdit?"Save changes":"Create budget"}</button></div>}>
          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Category</label>
            <div className="expense-category-grid">
              {allCategories.map((c) => {
                const active = category === c.id;
                return (
                  <button
                    type="button"
                    key={c.id}
                    onClick={() => setCategory(c.id)}
                    aria-pressed={active}
                    className={`expense-category-option ${
                      active ? "border-primary/60 bg-primary/15 shadow-glow-primary" : "border-border bg-muted/30 hover:bg-muted/60"
                    }`}
                    style={active && "color" in c ? categoryStyle(c) : undefined}
                  >
                    <span className="text-base">{c.emoji}</span>
                    <span className={`expense-category-label ${active ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                      {c.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="expense-amount-box">
            <label htmlFor="budget-amount" className="mb-1 block text-xs font-medium text-muted-foreground">Monthly limit</label>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground font-medium">{currency}</span>
              <input
                id="budget-amount" type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="expense-amount-input w-full min-w-0 bg-transparent font-display font-semibold tabular-nums outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <Calendar className="h-3 w-3" /> Start month
              </label>
              <input
                type="month"
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                className="w-full rounded-xl border border-border bg-input px-3 py-2.5 text-sm outline-none focus:border-primary/60"
              />
            </div>
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <Calendar className="h-3 w-3" /> End month <span className="normal-case text-muted-foreground/70">(optional)</span>
              </label>
              <input
                type="month"
                value={endMonth}
                onChange={(e) => setEndMonth(e.target.value)}
                disabled={!recurring}
                className="w-full rounded-xl border border-border bg-input px-3 py-2.5 text-sm outline-none focus:border-primary/60 disabled:opacity-50"
              />
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-2xl border border-border bg-muted/30 p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={recurring}
              onChange={(e) => setRecurring(e.target.checked)}
              className="mt-1 h-4 w-4 accent-primary"
            />
            <div className="flex-1">
              <div className="flex items-center gap-1.5 font-medium text-sm">
                <Repeat className="h-4 w-4 text-primary" /> Repeat every month
              </div>
              <p className="text-xs text-muted-foreground">
                {recurring ? "Applies to every month from start (until end month if set)." : "Applies only to the start month."}
              </p>
            </div>
          </label>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Bell className="h-3 w-3" /> Alert threshold: <span className="text-foreground font-semibold">{threshold}%</span>
            </label>
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={threshold}
              onChange={(e) => setThreshold(parseInt(e.target.value, 10))}
              className="w-full accent-primary"
            />
            <p className="mt-1 text-[11px] text-muted-foreground">Show a warning when spending crosses this percent of your limit.</p>
          </div>

  </EntryDialog>;
}
