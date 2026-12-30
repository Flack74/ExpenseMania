import {useEffect,useState} from "react";
import {toast} from "sonner";
import {api} from "@/lib/api";
import {normalizeCategories} from "@/lib/categories";
import type {Category,Income} from "@/lib/types";
import {dateKey} from "@/lib/date";
import {useAuthStore} from "@/stores/auth";
import {useCategories} from "@/hooks/useCategories";
import {Dialog,DialogContent,DialogDescription,DialogTitle} from "@/components/ui/dialog";
export function AddIncomeSheet({open,onClose,onSaved,income,categories}:{open:boolean;onClose:()=>void;onSaved:()=>void;income?:Income|null;categories?:Category[]}){
 const user=useAuthStore(s=>s.user),timezone=user?.timezone||"Asia/Kolkata",defaultCurrency=user?.currencyPreference||"INR";
 const {categories:expenseCategories}=useCategories("expense");
 const [kind,setKind]=useState<NonNullable<Income["kind"]>>("income"),[amount,setAmount]=useState(""),[source,setSource]=useState(""),[category,setCategory]=useState("salary"),[note,setNote]=useState(""),[date,setDate]=useState(dateKey(new Date(),timezone)),[currency,setCurrency]=useState(defaultCurrency),[tags,setTags]=useState(""),[recurring,setRecurring]=useState(false),[busy,setBusy]=useState(false);
 const refund=kind==="refund"||kind==="reimbursement";
 const options=normalizeCategories(refund?expenseCategories:categories,refund?"expense":"income");
 useEffect(()=>{if(!open)return;setKind(income?.kind||"income");setAmount(income?String(income.amount):"");setSource(income?.source||"");setCategory(income?.category||"salary");setNote(income?.note||"");setDate(income?dateKey(income.date,timezone):dateKey(new Date(),timezone));setCurrency(income?.currency||defaultCurrency);setTags(income?.tags?.join(", ")||"");setRecurring(!!income?.isRecurring)},[open,income,timezone,defaultCurrency]);
 async function save(e:React.FormEvent){e.preventDefault();const n=Number(amount);if(!Number.isFinite(n)||n<=0||!source.trim()||!date){toast.error("Enter amount, source and date.");return;}setBusy(true);try{const payload={amount:n,source:source.trim(),category,note:note.trim(),date,currency,kind,tags:tags.split(",").map(t=>t.trim()).filter(Boolean).slice(0,20),isRecurring:recurring};if(income)await api.updateIncome(income.id,payload,timezone);else await api.createIncome(payload,timezone);toast.success(income?"Record updated":"Money received recorded");onSaved();onClose();}catch(e){toast.error(e instanceof Error?e.message:"Unable to save")}finally{setBusy(false)}}
 return <Dialog open={open} onOpenChange={v=>{if(!v&&!busy)onClose()}}><DialogContent className="max-h-[92svh] overflow-y-auto w-[calc(100vw-20px)] max-w-lg rounded-xl p-4 sm:p-6"><DialogTitle>{income?"Edit incoming transaction":"Record incoming money"}</DialogTitle><DialogDescription>Income, refunds, reimbursements and account transfers are tracked separately.</DialogDescription>
  <form onSubmit={save} className="space-y-4">
   <label className="block text-sm font-semibold">Transaction type<select className="premium-input mt-1" value={kind} onChange={e=>{const k=e.target.value as NonNullable<Income["kind"]>;setKind(k);setCategory(k==="refund"||k==="reimbursement"?"other":"salary")}}><option value="income">Income</option><option value="refund">Refund (reduces spending)</option><option value="reimbursement">Reimbursement (reduces spending)</option><option value="transfer">Transfer between my accounts</option></select></label>
   <div className="rounded-xl border bg-muted/30 p-3"><label htmlFor="incoming-amount" className="block text-xs font-semibold text-muted-foreground">Amount</label><div className="flex gap-2 items-center"><select aria-label="Currency" className="rounded-md bg-card border px-2 py-2 text-sm" value={currency} onChange={e=>setCurrency(e.target.value)}>{[...new Set([currency,"INR","USD","EUR","GBP","JPY","AUD","CAD","SGD","AED"])].map(c=><option key={c}>{c}</option>)}</select><input id="incoming-amount" type="number" inputMode="decimal" min=".01" step=".01" required className="bg-transparent min-w-0 w-full text-[34px] font-semibold tabular-nums outline-none" placeholder="0.00" value={amount} onChange={e=>setAmount(e.target.value)}/></div></div>
   <label className="block text-sm font-medium">Source<input value={source} required onChange={e=>setSource(e.target.value)} className="premium-input mt-1" maxLength={120} placeholder={refund?"e.g. Merchant refund":"e.g. Salary"}/></label>
   <label className="block text-sm font-medium">{refund?"Original expense category":"Category"}<select className="premium-input mt-1" value={category} onChange={e=>setCategory(e.target.value)}>{options.map(c=><option value={c.id} key={c.id}>{c.emoji} {c.label}</option>)}</select></label>
   <label className="block text-sm font-medium">Date<input type="date" required value={date} onChange={e=>setDate(e.target.value)} className="premium-input mt-1"/></label>
   <label className="block text-sm font-medium">Note (optional)<input value={note} onChange={e=>setNote(e.target.value)} className="premium-input mt-1" maxLength={120}/></label>
   <label className="block text-sm font-medium">Tags (optional)<input value={tags} onChange={e=>setTags(e.target.value)} className="premium-input mt-1" placeholder="Office, travel" maxLength={240}/></label>
   {kind==="income"&&<label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={recurring} onChange={e=>setRecurring(e.target.checked)} className="accent-primary"/> Mark as recurring income</label>}
   <button className="finance-btn primary w-full" disabled={busy} type="submit">{busy?"Saving…":income?"Save changes":"Add record"}</button>
  </form></DialogContent></Dialog>
}
