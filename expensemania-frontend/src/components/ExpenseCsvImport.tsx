import {useRef,useState} from 'react';
import {Upload,Loader2} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '@/components/ui/dialog';
import {api} from '@/lib/api';
import {parseExpenseCsv,MAX_CSV_BYTES,type CsvImportRow} from '@/lib/expenseCsv';
import type {Category} from '@/lib/types';

export function ExpenseCsvImport({categories,timezone='Asia/Kolkata',onImported}:{categories?:Category[];timezone?:string;onImported?:()=>void}){
 const input=useRef<HTMLInputElement>(null);
 const [open,setOpen]=useState(false),[rows,setRows]=useState<CsvImportRow[]>([]),[problem,setProblem]=useState(''),[busy,setBusy]=useState(false),[confirmed,setConfirmed]=useState(false),[result,setResult]=useState(''),[skipped,setSkipped]=useState<number[]>([]);
 const valid=rows.filter(r=>r.expense!==null),invalid=rows.filter(r=>r.expense===null);
 function reset(){setRows([]);setProblem('');setConfirmed(false);setResult('');setSkipped([]);}
 async function choose(file?:File){reset();if(!file)return;if(!file.name.toLowerCase().endsWith('.csv')||file.size>MAX_CSV_BYTES){setProblem('Choose a CSV file under 1 MB.');return;}try{setRows(parseExpenseCsv(await file.text(),categories));}catch(e){setProblem(e instanceof Error?e.message:'Could not read CSV.');}}
 async function importRows(){
  if(busy||!confirmed||!valid.length||result)return;
  setBusy(true);setProblem('');let imported=0,duplicate=0,attempted=0;const duplicateRows:number[]=[];
  try{
   for(const row of valid){
    const expense=row.expense!;
    const matches=await api.duplicateExpenses({amount:expense.amount,date:expense.date,currency:expense.currency,merchant:expense.merchant||undefined,timezone});
    if(matches.length){duplicate++;duplicateRows.push(row.row);attempted++;continue;}
    await api.createExpense(expense,timezone);imported++;attempted++;
   }
  }catch{
   setProblem('Import stopped after a request failed. Check the transaction history before retrying; the last attempted row may have saved.');
  }finally{
   setSkipped(duplicateRows);setResult(`${imported} imported · ${duplicate} possible duplicates skipped · ${invalid.length} invalid rows skipped · ${valid.length-attempted} remaining/unconfirmed`);setBusy(false);
   onImported?.();
  }
 }
 return <><button type="button" className="finance-btn" onClick={()=>{reset();setOpen(true)}}><Upload size={16}/> Import CSV</button>
 <Dialog open={open} onOpenChange={v=>{if(!busy)setOpen(v)}}><DialogContent className="max-h-[90svh] overflow-y-auto w-[calc(100vw-20px)] max-w-2xl">
 <DialogTitle>Import expenses</DialogTitle><DialogDescription>Choose an Expense Mania CSV export. We'll preview locally first, then check for possible duplicates before saving each approved expense.</DialogDescription>
 <input ref={input} className="sr-only" type="file" accept=".csv,text/csv" aria-label="Choose CSV file" disabled={busy} onChange={e=>{void choose(e.target.files?.[0]);e.target.value='';}}/>
 <button type="button" disabled={busy} className="finance-btn" onClick={()=>input.current?.click()}>Choose CSV file</button>
 {problem&&<p role="alert" className="finance-error">{problem}</p>}
 {rows.length>0&&<><p className="text-sm font-semibold">{valid.length} valid · {invalid.length} rejected</p><div className="max-h-72 overflow-auto rounded-lg border"><table className="w-full text-xs"><thead><tr className="text-muted-foreground"><th className="p-2 text-left">Row</th><th className="p-2 text-left">Date</th><th className="p-2 text-left">Details</th><th className="p-2 text-right">Amount</th></tr></thead><tbody>{rows.map(r=><tr key={r.row} className="border-t"><td className="p-2 align-top">{r.row}</td>{r.expense?<><td className="p-2 align-top whitespace-nowrap">{r.expense.date}</td><td className="p-2 align-top break-words">{r.expense.category} · {r.expense.merchant||r.expense.note||'No note'} <small className="block text-muted-foreground">{r.expense.kind}</small></td><td className="p-2 align-top text-right whitespace-nowrap">{r.expense.currency} {r.expense.amount.toFixed(2)}</td></>:<td colSpan={3} className="p-2 text-destructive">{r.error}</td>}</tr>)}</tbody></table></div>
 {!result&&<><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy||!valid.length} onChange={e=>setConfirmed(e.target.checked)} className="mt-1"/> I reviewed the valid rows. Import them and skip potentially duplicate transactions.</label><button type="button" className="finance-btn primary" disabled={busy||!confirmed||!valid.length} onClick={()=>void importRows()}>{busy&&<Loader2 size={16} className="animate-spin"/>}{busy?'Importing…':`Import ${valid.length} valid rows`}</button></>}
 {result&&<div role="status" className="rounded-lg border p-3 text-sm"><b>{result}</b>{skipped.length>0&&<p className="mt-1">Possible duplicates skipped on CSV rows: {skipped.join(', ')}.</p>}</div>}</>}
 </DialogContent></Dialog></>;
}
