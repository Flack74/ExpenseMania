import {useEffect,useState} from "react";
import {useQuery,useQueryClient} from "@tanstack/react-query";
import {ChevronLeft,ChevronRight,Download,Plus,Search} from "lucide-react";
import {useSearchParams} from "react-router-dom";
import {toast} from "sonner";
import {AppShell} from "@/components/AppShell";
import {ExpenseCsvImport} from "@/components/ExpenseCsvImport";
import {AddExpenseSheet} from "@/components/AddExpenseSheet";
import {ConfirmDialog} from "@/components/ConfirmDialog";
import {ExpenseRow} from "@/components/ExpenseRow";
import {Skeleton} from "@/components/ui/skeleton";
import {useCategories} from "@/hooks/useCategories";
import {api} from "@/lib/api";
import {exportAllExpenses} from "@/lib/csv";
import {dateKey,monthRange,monthKeyNow} from "@/lib/date";
import type {Expense} from "@/lib/types";
import {useAuthStore} from "@/stores/auth";
export default function HistoryPage(){
 const qc=useQueryClient(),user=useAuthStore(s=>s.user),timezone=user?.timezone||"Asia/Kolkata",currency=user?.currencyPreference||"INR";
 const {categories,options}=useCategories("expense");
 const [url]=useSearchParams();
 const [search,setSearch]=useState(url.get("search")||""),[q,setQ]=useState(search),[page,setPage]=useState(1),[category,setCategory]=useState(""),[paymentMethod,setPaymentMethod]=useState(""),[tag,setTag]=useState(""),[sortBy,setSortBy]=useState("newest"),[from,setFrom]=useState(""),[to,setTo]=useState(""),[min,setMin]=useState(""),[max,setMax]=useState(""),[filters,setFilters]=useState(false),[editing,setEditing]=useState<Expense|null>(null),[repeat,setRepeat]=useState<Expense|null>(null),[sheet,setSheet]=useState(false),[deleting,setDeleting]=useState<Expense|null>(null),[busy,setBusy]=useState(false),[exporting,setExporting]=useState(false);
 useEffect(()=>{const id=setTimeout(()=>{setQ(search);setPage(1)},250);return()=>clearTimeout(id)},[search]);
 const params={page,limit:15,search:q,category,paymentMethod,tags:tag,sortBy,from,to,minAmount:min?Number(min):undefined,maxAmount:max?Number(max):undefined,timezone};
 const query=useQuery({queryKey:["expenses","history",params],queryFn:()=>api.listExpenseHistory(params)});
 const rows=query.data?.expenses||[],pagination=query.data?.pagination;
 async function refresh(){await Promise.all(["expenses","analytics","dashboard","recurring"].map(k=>qc.invalidateQueries({queryKey:[k]}))); }
 function openNew(){setRepeat(null);setEditing(null);setSheet(true)}
 function clear(){setSearch("");setQ("");setCategory("");setPaymentMethod("");setTag("");setFrom("");setTo("");setMin("");setMax("");setPage(1)}
 async function remove(){if(!deleting)return;setBusy(true);const item=deleting;try{await api.deleteExpense(item.id);setDeleting(null);toast("Expense deleted",{action:{label:"Undo",onClick:async()=>{try{await api.createExpense({amount:item.amount,category:item.category,date:item.date,note:item.note,currency:item.currency,kind:item.kind,merchant:item.merchant,paymentMethod:item.paymentMethod,tags:item.tags,isRecurring:item.isRecurring});await refresh();}catch(e){toast.error(e instanceof Error?e.message:"Could not restore");}}}});await refresh();}catch(e){toast.error(e instanceof Error?e.message:"Delete failed")}finally{setBusy(false)}}
 async function exportCsv(){setExporting(true);try{await exportAllExpenses(categories,timezone);toast.success("CSV exported")}catch(e){toast.error(e instanceof Error?e.message:"Export failed")}finally{setExporting(false)}}
 return <AppShell eyebrow="Spending" title="Transactions">
  <div className="overview-intro"><div><h2>Every expense, accounted for.</h2><p>Browse, search and manage your spending.</p></div><div className="flex gap-2 flex-wrap"><button className="finance-btn primary" onClick={openNew}><Plus size={18}/> Add expense</button><button className="finance-btn" disabled={exporting} onClick={exportCsv}><Download size={16}/>{exporting?"Exporting…":"Export CSV"}</button><ExpenseCsvImport categories={categories} timezone={timezone} onImported={refresh}/></div></div>
  <section className="finance-panel">
  <div className="flex flex-col gap-3 sm:flex-row sm:items-center"><label className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18}/><input className="premium-input pl-11" aria-label="Search transactions" placeholder="Search merchant, note or category" value={search} onChange={e=>setSearch(e.target.value)}/></label><select className="finance-btn" aria-label="Sort transactions" value={sortBy} onChange={e=>{setSortBy(e.target.value);setPage(1)}}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest amount</option><option value="lowest">Lowest amount</option></select><button className="finance-btn" onClick={()=>setFilters(!filters)} aria-expanded={filters}>Filters</button></div>
  <div className="flex gap-2 flex-wrap pt-3"><button className="finance-btn" onClick={()=>{const d=dateKey(new Date(),timezone);setFrom(d);setTo(d);setPage(1)}}>Today</button><button className="finance-btn" onClick={()=>{const r=monthRange(monthKeyNow(timezone));setFrom(r.from);setTo(r.to);setPage(1)}}>This month</button><button className="finance-btn" onClick={clear}>Clear filters</button></div>
  {filters&&<div className="grid gap-3 pt-4 sm:grid-cols-2 xl:grid-cols-3"><label className="text-sm font-medium">Category<select className="premium-input mt-1" value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}}><option value="">All categories</option>{options.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label className="text-sm font-medium">From<input type="date" className="premium-input mt-1" value={from} onChange={e=>{setFrom(e.target.value);setPage(1)}}/></label><label className="text-sm font-medium">To<input type="date" className="premium-input mt-1" value={to} onChange={e=>{setTo(e.target.value);setPage(1)}}/></label><label className="text-sm font-medium">Payment method<select className="premium-input mt-1" value={paymentMethod} onChange={e=>{setPaymentMethod(e.target.value);setPage(1)}}><option value="">All methods</option>{["UPI","Cash","Debit card","Credit card","Bank transfer","Other"].map(x=><option key={x}>{x}</option>)}</select></label><label className="text-sm font-medium">Tag<input className="premium-input mt-1" value={tag} onChange={e=>{setTag(e.target.value);setPage(1)}} placeholder="e.g. travel"/></label><label className="text-sm font-medium">Minimum amount<input type="number" min="0" className="premium-input mt-1" value={min} onChange={e=>{setMin(e.target.value);setPage(1)}}/></label><label className="text-sm font-medium">Maximum amount<input type="number" min="0" className="premium-input mt-1" value={max} onChange={e=>{setMax(e.target.value);setPage(1)}}/></label></div>}
  </section><section className="finance-panel mt-4"><div className="finance-panel-header"><h2 className="finance-panel-title">Expense records</h2><span className="text-xs text-muted-foreground">{pagination?pagination.total+" records":""}</span></div>
  {query.isLoading?<Skeleton className="h-48"/>:query.isError?<div className="finance-error">Could not load expenses. <button onClick={()=>query.refetch()} className="underline">Retry</button></div>:rows.length?<div className="grid gap-2">{rows.map(e=><ExpenseRow expense={e} key={e.id} categories={categories} currency={currency} onEdit={e=>{setRepeat(null);setEditing(e);setSheet(true)}} onRepeat={e=>{setEditing(null);setRepeat(e);setSheet(true)}} onDelete={()=>setDeleting(e)}/>)}</div>:<div className="finance-empty">No transactions match. <button className="text-primary font-semibold" onClick={openNew}>Add an expense.</button></div>}
  {pagination&&pagination.totalPages>1&&<div className="flex items-center justify-between gap-2 pt-4 text-sm"><button className="finance-btn" disabled={!pagination.hasPrev} onClick={()=>setPage(p=>Math.max(1,p-1))}><ChevronLeft size={16}/> Previous</button><span>Page {page} of {pagination.totalPages}</span><button className="finance-btn" disabled={!pagination.hasNext} onClick={()=>setPage(p=>p+1)}>Next <ChevronRight size={16}/></button></div>}
  </section><AddExpenseSheet open={sheet} expense={editing} repeat={repeat} categories={categories} onClose={()=>setSheet(false)} onSaved={refresh}/>
  <ConfirmDialog open={!!deleting} title="Delete this expense?" description={deleting?.merchant||deleting?.note||"You can undo immediately after deleting."} onCancel={()=>setDeleting(null)} onConfirm={remove} busy={busy}/>
 </AppShell>
}
