import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import type { TrendPoint } from "@/lib/types";
import { formatCurrency } from "@/lib/categories";
export function MonthlyChart({trend,month,currency="INR"}:{trend:TrendPoint[];month:string;currency?:string}){
 const [year,m]=month.split("-").map(Number);
 const days=new Date(Date.UTC(year,m,0)).getUTCDate();
 const data=Array.from({length:days},(_,i)=>{const day=i+1;const p=trend.find(t=>t.period===month+"-"+String(day).padStart(2,"0"));return {day,expense:p?.expense??0,income:p?.income??0};});
 return <div className="h-56 w-full" role="img" aria-label="Daily recorded income and expenses for the selected month">
  <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{top:6,right:3,left:-7,bottom:0}}>
   <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false}/>
   <XAxis dataKey="day" tick={{fill:"hsl(var(--muted-foreground))",fontSize:11}} tickLine={false} axisLine={false} interval={Math.floor(days/7)}/>
   <YAxis width={45} tick={{fill:"hsl(var(--muted-foreground))",fontSize:10}} tickLine={false} axisLine={false} tickFormatter={n=>Intl.NumberFormat("en",{notation:"compact"}).format(n)}/>
   <Tooltip cursor={{fill:"hsl(var(--muted))"}} contentStyle={{background:"hsl(var(--popover))",border:"1px solid hsl(var(--border))",borderRadius:8,fontSize:12}} formatter={(v:number,n:string)=>[formatCurrency(v,currency),n==="expense"?"Expense":"Income"]} labelFormatter={d=>`Day ${d}`}/>
   <Legend wrapperStyle={{fontSize:12}}/><Bar name="Income" dataKey="income" fill="hsl(var(--income))" radius={[3,3,0,0]} isAnimationActive={false}/><Bar name="Expenses" dataKey="expense" fill="hsl(var(--expense))" radius={[3,3,0,0]} isAnimationActive={false}/>
  </BarChart></ResponsiveContainer></div>;
}
