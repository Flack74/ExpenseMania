import {lazy,Suspense,useMemo,useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {ArrowDownLeft,ArrowUpRight,CalendarDays,ChevronLeft,ChevronRight,Download,Plus,Target,Wallet} from "lucide-react";
import {Link} from "react-router-dom";
import {toast} from "sonner";
import {AppShell} from "@/components/AppShell";
import {AddExpenseSheet} from "@/components/AddExpenseSheet";
import {AddIncomeSheet} from "@/components/AddIncomeSheet";
import {BudgetList} from "@/components/BudgetList";
import {BudgetSheet} from "@/components/BudgetSheet";
import {ConfirmDialog} from "@/components/ConfirmDialog";
import {ExpenseRow} from "@/components/ExpenseRow";
import {RecurringBills} from "@/components/RecurringBills";
const MonthlyChart=lazy(()=>import("@/components/MonthlyChart").then(m=>({default:m.MonthlyChart})));
import {Skeleton} from "@/components/ui/skeleton";
import {useCategories} from "@/hooks/useCategories";
import {api} from "@/lib/api";
import {activeBudgetsForMonth,TOTAL_CATEGORY} from "@/lib/budgets";
import {exportAllExpenses} from "@/lib/csv";
import {formatCurrency,getCategory,categoryStyle} from "@/lib/categories";
import {monthKeyNow,monthLabel,monthShift,monthRange} from "@/lib/date";
import type {Budget,Expense} from "@/lib/types";
import {useAuthStore} from "@/stores/auth";

export default function DashboardPage(){
 const user=useAuthStore(s=>s.user),timezone=user?.timezone||"Asia/Kolkata",currency=user?.currencyPreference||"INR";
 const [month,setMonth]=useState(()=>monthKeyNow(timezone));
 const [expenseOpen,setExpenseOpen]=useState(false),[incomeOpen,setIncomeOpen]=useState(false),[budgetOpen,setBudgetOpen]=useState(false),[editingExpense,setEditingExpense]=useState<Expense|null>(null),[editingBudget,setEditingBudget]=useState<Budget|null>(null),[confirmDelete,setConfirmDelete]=useState<Expense|null>(null),[category,setCategory]=useState<string|undefined>(),[exporting,setExporting]=useState(false);
 const qc=useQueryClient();
 const {categories:expenseCategories,options}=useCategories("expense");
 const {categories:incomeCategories}=useCategories("income");
 const [year,monthNo]=month.split("-").map(Number);
 const summary=useQuery({queryKey:["analytics","monthly",month,timezone,currency],queryFn:()=>api.monthlyAnalytics({year,month:monthNo,timezone,currency})});
 const list=useQuery({queryKey:["expenses","recent",month,timezone],queryFn:()=>api.listExpenseHistory({limit:7,...monthRange(month),timezone,sortBy:"date",sortOrder:"desc"})});
 const budgets=useQuery({queryKey:["budgets"],queryFn:api.listBudgets});
 const a=summary.data, recent=list.data?.expenses||[];
 const cap=useMemo(()=>activeBudgetsForMonth((budgets.data||[]).filter(b=>(b.currency||"INR")===currency),month).find(b=>b.category===TOTAL_CATEGORY),[budgets.data,month,currency]);
 const net=a?.netSavings;
 const money=(v:number)=>formatCurrency(v,currency);
 const byCategory=(a?.categoryBreakdown||[]).map(c=>({...c,...getCategory(c.category,expenseCategories,"expense")})).sort((x,y)=>y.total-x.total);
 function openExpense(c?:string){setEditingExpense(null);setCategory(c);setExpenseOpen(true);}
 async function refreshAll(){await Promise.all(["expenses","income","budgets","dashboard","analytics","recurring"].map(k=>qc.invalidateQueries({queryKey:[k]})));}
 async function deleteExpense(){if(!confirmDelete)return;try{await api.deleteExpense(confirmDelete.id);const deleted=confirmDelete;setConfirmDelete(null);toast("Expense deleted",{action:{label:"Undo",onClick:async()=>{try{await api.createExpense({amount:deleted.amount,category:deleted.category,note:deleted.note,date:deleted.date,merchant:deleted.merchant,paymentMethod:deleted.paymentMethod,tags:deleted.tags,currency:deleted.currency,kind:deleted.kind,isRecurring:deleted.isRecurring});await refreshAll();}catch(e){toast.error(e instanceof Error?e.message:"Restore failed")}}}});await refreshAll();}catch(err){toast.error(err instanceof Error?err.message:"Delete failed");}}
 async function exportCsv(){setExporting(true);try{await exportAllExpenses(expenseCategories,timezone);toast.success("CSV exported");}catch(err){toast.error(err instanceof Error?err.message:"Export failed");}finally{setExporting(false);}}
 return <AppShell eyebrow="Personal finance" title="Overview">
   <div className="overview-intro"><div><h2>Your money, in focus.</h2><p>See where your money goes and stay on top of your month.</p></div>
   <div className="overview-period"><button type="button" className="finance-btn icon-only" aria-label="Previous month" onClick={()=>setMonth(m=>monthShift(m,-1))}><ChevronLeft size={17}/></button><label className="finance-month-label"><CalendarDays size={16}/><span>{monthLabel(month)}</span><input type="month" aria-label="Select month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value)}}/></label><button type="button" className="finance-btn icon-only" aria-label="Next month" disabled={month>=monthKeyNow(timezone)} onClick={()=>setMonth(m=>monthShift(m,1))}><ChevronRight size={17}/></button></div></div>
   <div className="overview-actions"><button className="finance-btn primary" onClick={()=>openExpense()}><Plus size={19}/> Add expense</button><button className="finance-btn" onClick={()=>setIncomeOpen(true)}><ArrowDownLeft size={18}/> Add income</button><button className="finance-btn hidden sm:inline-flex" onClick={exportCsv} disabled={exporting}><Download size={17}/>{exporting?"Exporting…":"Export CSV"}</button></div>
   {summary.isError?<div className="finance-error flex flex-wrap items-center justify-between gap-3">Monthly totals could not load. No values have been estimated.<button className="finance-btn" onClick={()=>summary.refetch()}>Retry</button></div>:<div className="overview-kpis">
    <Kpi label="Spent this month" value={a?money(a.expenseTotal):undefined} detail={a?`${a.expenseCount} recorded expenses`:undefined} icon={<ArrowUpRight size={17}/>} color="expense" featured/>
    <Kpi label="Income" value={a?money(a.incomeTotal):undefined} detail="Recorded income" icon={<ArrowDownLeft size={17}/>} color="income"/>
    <Kpi label="Net savings" value={net!==undefined?money(net):undefined} detail="Income minus spending" icon={<Wallet size={17}/>} color={net!==undefined&&net<0?"expense":"income"}/>
    <Kpi label={cap?"Budget remaining":"Budget"} value={cap&&a?money(cap.amount-a.expenseTotal):a?"Not set":undefined} detail={cap?money(cap.amount)+" monthly limit":"Set a monthly cap"} icon={<Target size={17}/>} />
   </div>}
   <div className="overview-grid">
    <section className="finance-panel overview-trend"><div className="finance-panel-header"><div><h2 className="finance-panel-title">Daily spending</h2><p className="text-xs text-muted-foreground">Recorded activity in the selected month</p></div><Link to="/analytics" className="finance-text-link">View analytics</Link></div>
    {a?<Suspense fallback={<Skeleton className="h-40"/>}><MonthlyChart trend={a.trend} month={month} currency={currency}/></Suspense>:summary.isError?<div className="finance-empty">Monthly chart unavailable</div>:<Skeleton className="h-40"/>}</section>
    <section className="finance-panel overview-category"><div className="finance-panel-header"><div><h2 className="finance-panel-title">Where it went</h2><p className="text-xs text-muted-foreground">Spending by category</p></div><Link to="/analytics" className="finance-text-link">Details</Link></div>
    {a?byCategory.length? <div className="overview-category-list">{byCategory.slice(0,6).map(c=><div key={c.category}><div className="flex justify-between items-center gap-2 text-sm"><div className="flex items-center gap-2 min-w-0"><span className="rounded-lg w-8 h-8 grid place-items-center shrink-0" style={categoryStyle(c)}>{c.emoji}</span><span className="truncate font-medium">{c.label}</span></div><span className="font-semibold tabular-nums">{money(c.total)}</span></div><div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary" style={{width:`${Math.max(0,Math.min(100,a.expenseTotal>0?c.total/a.expenseTotal*100:0))}%`}}/></div></div>)}</div>:<div className="finance-empty">No expenses in this month yet.</div>:summary.isError?<div className="finance-empty">Categories unavailable.</div>:<Skeleton className="h-40"/>}
    </section>
    <section className="finance-panel overview-recent"><div className="finance-panel-header"><div><h2 className="finance-panel-title">Recent expenses</h2><p className="text-xs text-muted-foreground">{monthLabel(month)}</p></div><Link to="/history" className="finance-text-link">All transactions</Link></div>{list.isLoading?<Skeleton className="h-36"/>:list.isError?<div className="finance-error">Could not load expenses. <button className="underline" onClick={()=>list.refetch()}>Retry</button></div>:recent.length?<div className="grid gap-2">{recent.map(e=><ExpenseRow key={e.id} expense={e} categories={expenseCategories} currency={currency} onEdit={v=>{setEditingExpense(v);setExpenseOpen(true)}} onDelete={()=>setConfirmDelete(e)}/>)}</div>:<div className="finance-empty">Nothing recorded this month. Add your first expense.</div>}</section>
    <section className="finance-panel overview-budget">
    {budgets.isError?<div className="finance-error">Couldn't load budgets. <button className="underline" onClick={()=>budgets.refetch()}>Retry</button></div>:a?<BudgetList budgets={(budgets.data||[]).filter(b=>(b.currency||"INR")===currency)} expenses={[]} summary={a} monthKey={month} currency={currency} categories={expenseCategories} onAdd={()=>{setEditingBudget(null);setBudgetOpen(true)}} onEdit={b=>{setEditingBudget(b);setBudgetOpen(true)}}/>:<Skeleton className="h-44"/>}
    </section>
   </div>
   <section className="finance-panel mt-4"><div className="finance-panel-header"><div><h2 className="finance-panel-title">Quick entry</h2><p className="text-xs text-muted-foreground">Choose a category to log an expense.</p></div></div><div className="flex flex-wrap gap-2">{options.slice(0,8).map(c=><button key={c.id} className="finance-btn" onClick={()=>openExpense(c.id)}><span>{c.emoji}</span>{c.label}</button>)}</div></section>
   <RecurringBills timezone={timezone} currency={currency} categories={expenseCategories}/>
   {a&&a.insights?.length>0&&<section className="finance-panel mt-4"><h2 className="finance-panel-title">Monthly insights</h2><ul className="mt-3 text-sm space-y-2 text-muted-foreground">{a.insights.slice(0,4).map((i,j)=><li key={j}>{i}</li>)}</ul></section>}
   <AddExpenseSheet open={expenseOpen} expense={editingExpense} initialCategory={category} categories={expenseCategories} onClose={()=>setExpenseOpen(false)} onSaved={refreshAll}/>
   <AddIncomeSheet open={incomeOpen} categories={incomeCategories} onClose={()=>setIncomeOpen(false)} onSaved={refreshAll}/>
   <BudgetSheet open={budgetOpen} budget={editingBudget} categories={expenseCategories} onClose={()=>setBudgetOpen(false)} onSaved={refreshAll}/>
   <ConfirmDialog open={!!confirmDelete} title="Delete expense?" description={confirmDelete?money(confirmDelete.amount)+" · "+(confirmDelete.note||confirmDelete.category):null} onCancel={()=>setConfirmDelete(null)} onConfirm={deleteExpense}/>
 </AppShell>
}
function Kpi({label,value,detail,icon,color,featured=false}:{label:string;value?:string;detail?:string;icon:React.ReactNode;color?:"income"|"expense";featured?:boolean}){
 return <section className={"finance-kpi "+(featured?"overview-featured":"")}><div className="finance-kpi-label">{icon}{label}</div>{value!==undefined?<><strong className={"finance-kpi-value "+(color?"finance-"+color:"")}>{value}</strong><p className="finance-kpi-detail">{detail}</p></>:<Skeleton className="h-9"/>}</section>
}
