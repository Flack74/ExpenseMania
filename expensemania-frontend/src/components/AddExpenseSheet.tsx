import {useEffect,useMemo,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {categoryStyle,normalizeCategories,formatCurrency} from "@/lib/categories";
import {api} from "@/lib/api";
import type {Category,Expense} from "@/lib/types";
import {dateKey} from "@/lib/date";
import {toast} from "sonner";
import {useAuthStore} from "@/stores/auth";
import {Dialog,DialogContent,DialogDescription,DialogTitle} from "@/components/ui/dialog";
import {ReceiptImport} from "@/components/ReceiptImport";
export function AddExpenseSheet({open,onClose,onSaved,expense,categories,initialCategory,repeat}:{open:boolean;onClose:()=>void;onSaved:()=>void;expense?:Expense|null;categories?:Category[];initialCategory?:string;repeat?:Expense|null}){
 const user=useAuthStore(s=>s.user),timezone=user?.timezone||"Asia/Kolkata",defaultCurrency=user?.currencyPreference||"INR";
 const options=useMemo(()=>normalizeCategories(categories,"expense"),[categories]);
 const [amount,setAmount]=useState(""),[category,setCategory]=useState(initialCategory||"food"),[note,setNote]=useState(""),[date,setDate]=useState(dateKey(new Date(),timezone)),[merchant,setMerchant]=useState(""),[method,setMethod]=useState(""),[tags,setTags]=useState(""),[kind,setKind]=useState<"expense"|"transfer">("expense"),[recurring,setRecurring]=useState(false),[busy,setBusy]=useState(false),[duplicate,setDuplicate]=useState<Expense[]>([]),[more,setMore]=useState(false),[currency,setCurrency]=useState(defaultCurrency);
 const merchants=useQuery({queryKey:["merchant-suggestions",merchant],queryFn:()=>api.merchantSuggestions(merchant.trim()),enabled:open&&merchant.trim().length>=2,staleTime:60000,retry:false});
 useEffect(()=>{if(!open)return;const base=expense||repeat;setAmount(base?String(base.amount):"");setCategory(base?.category||initialCategory||"food");setNote(base?.note||"");setDate(expense?dateKey(expense.date,timezone):dateKey(new Date(),timezone));setMerchant(base?.merchant||"");setMethod(base?.paymentMethod||"");setTags(base?.tags?.join(", ")||"");setKind(base?.kind||"expense");setRecurring(!!base?.isRecurring);setCurrency(base?.currency||defaultCurrency);setDuplicate([]);setMore(!!(expense?.paymentMethod||expense?.tags?.length||expense?.isRecurring||expense?.kind==="transfer"));},[open,expense,repeat,initialCategory,timezone,defaultCurrency]);
 useEffect(()=>setDuplicate([]),[amount,date,merchant,currency]);
 async function save(skipDuplicate=false){
  const n=Number(amount);
  if(!Number.isFinite(n)||n<=0||!date||!category){toast.error("Enter an amount, category and date.");return;}
  setBusy(true);
  try{
   if(!expense&&!skipDuplicate){const matches=await api.duplicateExpenses({amount:n,date,currency,merchant:merchant.trim()||undefined,timezone});if(matches.length){setDuplicate(matches);return;}}
   const data={amount:n,category,note:note.trim(),date,merchant:merchant.trim(),paymentMethod:method,tags:tags.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20),currency,kind,isRecurring:recurring};
   if(expense)await api.updateExpense(expense.id,data,timezone);else await api.createExpense(data,timezone);
   toast.success(expense?"Expense updated":"Expense added");onSaved();onClose();
  }catch(err){toast.error(err instanceof Error?err.message:"Could not save expense");}
  finally{setBusy(false);}
 }
 return <Dialog open={open} onOpenChange={v=>{if(!v&&!busy)onClose()}}><DialogContent className="max-h-[92svh] overflow-y-auto w-[calc(100vw-20px)] max-w-lg rounded-xl p-4 sm:p-6">
  <DialogTitle>{expense?"Edit transaction":"Add expense"}</DialogTitle><DialogDescription>Amount, category and date are all you need.</DialogDescription>
  {!expense&&<ReceiptImport disabled={busy} onReview={d=>{if(d.amount!=null)setAmount(String(d.amount));if(d.currency)setCurrency(d.currency);if(d.merchant)setMerchant(d.merchant);if(d.note)setNote(d.note);if(d.date)setDate(d.date);if(d.category&&options.some(c=>c.id===d.category))setCategory(d.category);}}/>}
  <form className="space-y-4" onSubmit={e=>{e.preventDefault();void save();}}>
   <div className="rounded-xl border bg-muted/30 p-3"><label htmlFor="expense-amount" className="block text-xs text-muted-foreground font-semibold">Amount</label><div className="flex gap-2 items-center"><select aria-label="Currency" value={currency} onChange={e=>setCurrency(e.target.value)} className="rounded-md bg-card border px-2 py-2 text-sm">{[...new Set([currency,"INR","USD","EUR","GBP","JPY","AUD","CAD","SGD","AED"])].map(c=><option key={c}>{c}</option>)}</select><input id="expense-amount" className="bg-transparent min-w-0 w-full text-[34px] font-semibold tabular-nums outline-none" required type="number" min=".01" step=".01" inputMode="decimal" placeholder="0.00" value={amount} onChange={e=>setAmount(e.target.value)}/></div></div>
   <fieldset><legend className="text-sm font-semibold mb-2">Category</legend><div className="grid grid-cols-3 sm:grid-cols-4 gap-2">{options.map(c=><button key={c.id} type="button" aria-pressed={category===c.id} onClick={()=>setCategory(c.id)} className={"flex flex-col gap-1 min-h-[56px] items-center justify-center rounded-lg border text-xs font-medium px-1 py-2 "+(category===c.id?"border-primary bg-accent":"bg-card")}><span style={categoryStyle(c)} className="grid place-items-center w-7 h-7 rounded-md text-base">{c.emoji}</span><span className="max-w-full truncate">{c.label}</span></button>)}</div></fieldset>
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-3"><label className="text-sm font-medium">Date<input type="date" value={date} onChange={e=>setDate(e.target.value)} className="premium-input mt-1" required/></label><label className="text-sm font-medium">Merchant <span className="font-normal text-muted-foreground">(optional)</span><input value={merchant} onChange={e=>setMerchant(e.target.value)} placeholder="e.g. MTC, Swiggy" maxLength={120} className="premium-input mt-1"/></label></div>
   {merchant.trim().length>=2&&merchants.data?.length? <div className="flex flex-wrap gap-2" aria-label="Merchant suggestions">{merchants.data.slice(0,4).map(m=><button key={m.merchant} className="finance-btn" type="button" onClick={()=>{setMerchant(m.merchant);if(options.some(c=>c.id===m.category))setCategory(m.category)}}>{m.merchant} · {options.find(c=>c.id===m.category)?.label||m.category}</button>)}</div>:null}
   <label className="block text-sm font-medium">Note <span className="font-normal text-muted-foreground">(optional)</span><input value={note} onChange={e=>setNote(e.target.value)} placeholder="What was this for?" maxLength={120} className="premium-input mt-1"/></label>
   <button className="finance-btn w-full" type="button" aria-expanded={more} onClick={()=>setMore(v=>!v)}>{more?"Hide":"Show"} optional details</button>
   {more&&<div className="space-y-3"><label className="block text-sm font-medium">Payment method<select value={method} onChange={e=>setMethod(e.target.value)} className="premium-input mt-1">{[...new Set(["",method,"UPI","Cash","Debit card","Credit card","Bank transfer","Other"])].map(v=><option key={v} value={v}>{v||"Not specified"}</option>)}</select></label><label className="block text-sm font-medium">Tags <input value={tags} onChange={e=>setTags(e.target.value)} placeholder="Trip, groceries, office" className="premium-input mt-1" maxLength={240}/></label><label className="block text-sm font-medium">Type<select value={kind} onChange={e=>setKind(e.target.value as "expense"|"transfer")} className="premium-input mt-1"><option value="expense">Expense</option><option value="transfer">Transfer between my accounts (excluded from spending)</option></select></label><label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={recurring} onChange={e=>setRecurring(e.target.checked)} className="accent-primary"/> Mark as recurring expense</label></div>}
   {duplicate.length>0&&<div className="finance-error space-y-2" role="alert"><b>Possible duplicate expense</b><p>{duplicate.length} matching recorded expense(s), including {formatCurrency(duplicate[0].amount,duplicate[0].currency||currency)} {duplicate[0].merchant||duplicate[0].note||""}. Check before saving another.</p><button type="button" className="finance-btn" disabled={busy} onClick={()=>void save(true)}>Save anyway</button></div>}
   <button className="finance-btn primary w-full" disabled={busy||duplicate.length>0} type="submit">{busy?"Saving…":expense?"Save changes":"Add expense"}</button>
  </form>
 </DialogContent></Dialog>
}
