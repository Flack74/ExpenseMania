import type {Category,Expense} from "./types";
import {getCategory} from "./categories";
import {dateKey} from "./date";
import {api} from "./api";
function esc(v:unknown){
 let s=String(v??"");if(typeof v==="string"&&/^\s*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;
 return /[",\r\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;
}
export function exportExpensesCsv(expenses:Expense[],filename="expenses.csv",categories?:Category[],timezone="Asia/Kolkata"){
 const headers=["Date","Category","Merchant","Note","Amount","Currency","Payment method","Tags","Type"];
 const rows=expenses.slice().sort((a,b)=>+new Date(b.date)-+new Date(a.date)).map(e=>[dateKey(e.date,timezone),getCategory(e.category,categories,"expense").label,e.merchant,e.note,e.amount,e.currency||"INR",e.paymentMethod,e.tags?.join("; "),e.kind||"expense"].map(esc).join(","));
 const blob=new Blob(["\uFEFF"+[headers.join(","),...rows].join("\r\n")],{type:"text/csv;charset=utf-8;"}),url=URL.createObjectURL(blob);
 const a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function exportAllExpenses(categories?:Category[],timezone="Asia/Kolkata"){
 let page=1;const records=new Map<string,Expense>();
 for(;;){const result=await api.listExpenseHistory({page,limit:200,sortBy:"date",sortOrder:"desc",timezone});for(const item of result.expenses||[])records.set(item.id,item);if(!result.pagination?.hasNext)break;page++;if(page>10000)throw new Error("Export exceeds supported record count.");}
 if(!records.size)throw new Error("No expenses to export.");
 exportExpensesCsv([...records.values()],`expensemania-${dateKey(new Date(),timezone)}.csv`,categories,timezone);
}
