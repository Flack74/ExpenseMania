import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Percent, PiggyBank, Store, ArrowRight, Lightbulb, Receipt } from "lucide-react";
import { useState, useMemo } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine } from "recharts";
import { AppShell } from "@/components/AppShell";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/hooks/useCategories";
import { api } from "@/lib/api";
import { formatCurrency, getCategory } from "@/lib/categories";
import { monthKeyNow, monthLabel, monthShift } from "@/lib/date";
import { useAuthStore } from "@/stores/auth";
import type { AnalyticsSummary, CategoryBreakdown, TrendPoint } from "@/lib/types";

type Mode="month"|"year";
type Merchant={merchant:string;total:number;count:number};
type PeriodData=AnalyticsSummary & {merchantBreakdown?:Merchant[];refundTotal?:number;currency?:string};

export function periodTrend(mode:Mode,selection:string,points:TrendPoint[]){
  const [y,m]=selection.split("-").map(Number),n=mode==="month"?new Date(Date.UTC(y,m,0)).getUTCDate():12;
  const byDate=new Map(points.map(p=>[p.period,p]));
  return Array.from({length:n},(_,i)=>{
    const date=mode==="month"?selection+"-"+String(i+1).padStart(2,"0"):selection.slice(0,4)+"-"+String(i+1).padStart(2,"0");
    const point=byDate.get(date);
    const label=mode==="month"?String(i+1):new Intl.DateTimeFormat("en",{month:"short",timeZone:"UTC"}).format(new Date(Date.UTC(y,i,1)));
    return {period:date,label,income:point?.income??0,expense:point?.expense??0,net:point?.net??0};
  });
}

export default function AnalyticsPage(){
  const user=useAuthStore(s=>s.user);
  const currency=user?.currencyPreference||"INR",timezone=user?.timezone||"Asia/Kolkata";
  const today=monthKeyNow(timezone);
  const [mode,setMode]=useState<Mode>("month");
  const [month,setMonth]=useState(()=>today);
  const [year,setYear]=useState(()=>Number(today.slice(0,4)));
  const selection=mode==="month"?month:String(year);
  const {categories}=useCategories("expense");
  const [monthYear,monthNo]=month.split("-").map(Number);
  const summary=useQuery({
    queryKey:mode==="month"?["analytics","monthly",month,timezone,currency]:["analytics","yearly",year,timezone,currency],
    queryFn:()=>mode==="month"?api.monthlyAnalytics({year:monthYear,month:monthNo,timezone,currency}):api.yearlyAnalytics({year,timezone,currency}),
  });
  const data=summary.data as PeriodData|undefined;
  const money=(amount:number)=>formatCurrency(amount,currency);
  const trend=useMemo(()=>periodTrend(mode,selection,data?.trend||[]),[mode,selection,data?.trend]);
  const canNext=mode==="month"?month<today:year<Number(today.slice(0,4));
  const complete=mode==="month"?month<today:year<Number(today.slice(0,4));
  const previousMonth=monthShift(month,-1);
  const [py,pm]=previousMonth.split("-").map(Number);
  const previous=useQuery({
    queryKey:mode==="month"?["analytics","monthly",previousMonth,timezone,currency]:["analytics","yearly",year-1,timezone,currency],
    queryFn:()=>mode==="month"?api.monthlyAnalytics({year:py,month:pm,timezone,currency}):api.yearlyAnalytics({year:year-1,timezone,currency}),
    enabled:complete&&!!data&&!summary.isError,
  });
  function shift(delta:number){
    if(mode==="month")setMonth(v=>monthShift(v,delta));
    else setYear(v=>v+delta);
  }
  const title=mode==="month"?monthLabel(month):String(year);
  const hasActivity=!!data&&((data.expenseCount||0)>0||(data.incomeCount||0)>0||!!data.refundTotal||data.expenseTotal!==0||data.incomeTotal!==0);
  const merchants=(data?.merchantBreakdown||[]).filter(x=>x.merchant&&Number.isFinite(x.total)).sort((a,b)=>b.total-a.total);
  return <AppShell eyebrow="REPORTS" title="Analytics">
    <div className="space-y-5">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div><p className="finance-eyebrow">YOUR FINANCIAL PICTURE</p><h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Money in, money out.</h2><p className="mt-1 text-sm text-muted-foreground">See how your recorded income, spending and savings change over time.</p></div>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-1" aria-label="Report period">
            {(["month","year"] as const).map(m=><button type="button" key={m} aria-pressed={mode===m} onClick={()=>setMode(m)} className={"rounded-md px-4 py-2 text-sm font-semibold "+(mode===m?"bg-primary text-primary-foreground":"text-muted-foreground hover:bg-muted")}>{m==="month"?"Monthly":"Yearly"}</button>)}
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:flex-none">
            <button className="finance-btn icon-only" type="button" aria-label={"Previous "+mode} disabled={mode==="year"?year<=1900:month<="1900-01"} onClick={()=>shift(-1)}><ChevronLeft size={18}/></button>
            {mode==="month"?<label className="finance-month-label flex-1 justify-center whitespace-nowrap"><CalendarDays size={16}/><span>{title}</span><input type="month" aria-label="Select analytics month" value={month} max={today} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value)&&e.target.value<=today)setMonth(e.target.value)}}/></label>:<label className="flex min-h-11 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-2 text-sm"><CalendarDays size={16}/><select aria-label="Analytics year" value={year} onChange={e=>setYear(Number(e.target.value))} className="w-20 bg-card text-center font-bold">{Array.from({length:Number(today.slice(0,4))-1899},(_,i)=>Number(today.slice(0,4))-i).map(y=><option key={y} value={y}>{y}</option>)}</select></label>}
            <button className="finance-btn icon-only" type="button" aria-label={"Next "+mode} disabled={!canNext} onClick={()=>shift(1)}><ChevronRight size={18}/></button>
          </div>
        </div>
      </section>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="rounded-full bg-accent px-3 py-1.5 font-semibold text-accent-foreground">{title}</span><span>Currency: {currency}</span><span aria-hidden="true">·</span><span>{timezone}</span>{!complete&&<span className="rounded-full bg-muted px-3 py-1">Current period · in progress</span>}</div>
      {summary.isError?<div role="alert" className="finance-error flex flex-wrap items-center justify-between gap-3"><span>Could not load this period. No totals have been estimated.</span><button className="finance-btn" onClick={()=>void summary.refetch()}>Retry</button></div>:summary.isLoading||!data?<Loading/>:<>
        <section aria-label="Period totals" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Kpi label="Net expenses" value={money(data.expenseTotal)} detail={data.refundTotal?money(data.refundTotal)+" in refunds deducted":data.expenseCount+" purchase records"} icon={<ArrowUpRight size={17}/>} className="finance-expense"/>
          <Kpi label="Income" value={money(data.incomeTotal)} detail={data.incomeCount+" income records"} icon={<ArrowDownLeft size={17}/>} className="finance-income"/>
          <Kpi label="Net savings" value={money(data.netSavings)} detail="Income minus net expenses" icon={<PiggyBank size={17}/>} className={data.netSavings<0?"finance-expense":"finance-income"}/>
          <Kpi label="Savings rate" value={data.incomeTotal>0?(data.savingsPercentage*100).toFixed(1)+"%":"—"} detail={data.incomeTotal>0?"Share of recorded income":"Requires recorded income"} icon={<Percent size={17}/>} />
        </section>
        {complete&&previous.data&&<div className="finance-panel"><p className="finance-eyebrow">COMPARED WITH PREVIOUS {mode.toUpperCase()}</p><div className="mt-2 grid gap-3 sm:grid-cols-3">{[["Net expenses",data.expenseTotal-previous.data.expenseTotal],["Income",data.incomeTotal-previous.data.incomeTotal],["Net savings",data.netSavings-previous.data.netSavings]].map(([label,delta])=><div key={String(label)}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-bold tabular-nums">{Number(delta)>0?"+":""}{money(Number(delta))}</p></div>)}</div><p className="mt-2 text-xs text-muted-foreground">Compared with {mode==="month"?monthLabel(previousMonth):year-1}. Full calendar periods, in {currency}.</p></div>}
        {!hasActivity&&<div className="finance-empty">No recorded transactions for {title}. Choose another period or add a transaction.</div>}
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <section className="finance-panel">
            <div className="finance-panel-header"><div><p className="finance-eyebrow">CASH FLOW</p><h3 className="finance-panel-title">{mode==="month"?"Daily activity":"Monthly activity"}</h3></div><span className="text-xs text-muted-foreground">Net expenses</span></div>
            {!hasActivity?<div className="finance-empty">No activity to chart for this period.</div>:<><div className="h-64 w-full sm:h-72" role="img" aria-label={"Income and net expense chart for "+title}><ResponsiveContainer width="100%" height="100%"><BarChart data={trend} margin={{top:4,left:0,right:7,bottom:0}}><CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))"/><XAxis dataKey="label" tickLine={false} axisLine={false} interval={mode==="month"?Math.floor(trend.length/7):0} tick={{fontSize:10,fill:"hsl(var(--muted-foreground))"}}/><YAxis width={45} tickLine={false} axisLine={false} tickFormatter={n=>Intl.NumberFormat("en",{notation:"compact"}).format(n)} tick={{fontSize:10,fill:"hsl(var(--muted-foreground))"}}/><ReferenceLine y={0} stroke="hsl(var(--border))"/><Tooltip contentStyle={{borderRadius:8,background:"hsl(var(--popover))",border:"1px solid hsl(var(--border))",fontSize:12}} formatter={(v:number,n:string)=>[money(v),n]}/><Legend wrapperStyle={{fontSize:12}}/><Bar dataKey="income" name="Income" fill="hsl(var(--income))" radius={[3,3,0,0]} isAnimationActive={false}/><Bar dataKey="expense" name="Net expenses" fill="hsl(var(--expense))" radius={[3,3,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div>
            <details className="mt-2 text-sm"><summary className="cursor-pointer font-semibold text-primary">View chart values</summary><div className="mt-3 max-h-72 overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-card"><tr><th className="p-2 text-left">Period</th><th className="p-2 text-right">Income</th><th className="p-2 text-right">Net expenses</th></tr></thead><tbody>{trend.map(t=><tr key={t.period} className="border-t border-border"><td className="p-2">{t.period}</td><td className="p-2 text-right">{money(t.income)}</td><td className="p-2 text-right">{money(t.expense)}</td></tr>)}</tbody></table></div></details></>}
          </section>
          <section className="finance-panel"><div className="finance-panel-header"><div><p className="finance-eyebrow">WHERE INCOME COMES FROM</p><h3 className="finance-panel-title">Income sources</h3></div><ArrowDownLeft size={20} className="finance-income"/></div><Breakdown items={data.incomeDistribution||[]} money={money} label={x=>x.category} income/></section>
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <section className="finance-panel"><div className="finance-panel-header"><div><p className="finance-eyebrow">SPENDING MIX</p><h3 className="finance-panel-title">Expense categories</h3></div><Receipt size={20} className="finance-expense"/></div><p className="mb-4 text-xs text-muted-foreground">Net after refunds. Shares refer to positive net categories; credits are shown separately.</p><Breakdown items={data.categoryBreakdown||[]} money={money} label={x=>{const cat=getCategory(x.category,categories,"expense");return cat.id==="other"&&x.category.toLowerCase()!=="other"?x.category:cat.label}}/></section>
          <section className="finance-panel"><div className="finance-panel-header"><div><p className="finance-eyebrow">PURCHASE ACTIVITY</p><h3 className="finance-panel-title">Top merchants</h3></div><Store size={20} className="text-primary"/></div><p className="mb-4 text-xs text-muted-foreground">Gross purchases at named merchants, before refunds. Up to 20 merchants. Select a merchant to search your transactions.</p>
            {merchants.length?<div className="divide-y divide-border">{merchants.map(m=><Link key={m.merchant} to={"/history?"+new URLSearchParams({search:m.merchant}).toString()} className="flex min-w-0 items-center gap-3 py-3 hover:text-primary"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Store size={17}/></span><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{m.merchant}</strong><small className="text-muted-foreground">{m.count} {m.count===1?"purchase":"purchases"}</small></span><strong className="shrink-0 text-sm tabular-nums">{money(m.total)}</strong><ArrowRight className="shrink-0 text-muted-foreground" size={14}/></Link>)}</div>:<div className="finance-empty">No named merchants in this period.</div>}
          </section>
        </div>
        {!!data.insights?.length&&<section className="finance-panel"><div className="finance-panel-header"><div><p className="finance-eyebrow">PERIOD TAKEAWAYS</p><h3 className="finance-panel-title">Insights</h3></div><Lightbulb size={20} className="text-primary"/></div><ul className="grid gap-3 md:grid-cols-2">{data.insights.slice(0,4).map((line,i)=><li key={i} className="rounded-lg border border-border bg-background p-3 text-sm">{line}</li>)}</ul></section>}
      </>}
    </div>
  </AppShell>;
}
function Kpi({label,value,detail,icon,className=""}:{label:string;value:string;detail:string;icon:ReactNode;className?:string}){return <article className="finance-kpi"><div className="finance-kpi-label"><span className={className}>{icon}</span>{label}</div><div className={"finance-kpi-value "+className}>{value}</div><p className="finance-kpi-detail">{detail}</p></article>}
function Loading(){return <div role="status" aria-label="Loading analytics"><div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{[0,1,2,3].map(n=><Skeleton key={n} className="h-28"/>)}</div><Skeleton className="mt-5 h-72"/></div>}
function Breakdown({items,money,label,income=false}:{items:CategoryBreakdown[];money:(x:number)=>string;label:(x:CategoryBreakdown)=>string;income?:boolean}){
  if(!items.length)return <div className="finance-empty">No {income?"income":"expense"} distribution in this period.</div>;
  return <div className="space-y-4">{items.map(item=>{
    const fraction=Number.isFinite(item.percent)?Math.max(0,Math.min(1,item.percent)):0;
    return <div key={item.category}><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="break-words text-sm font-semibold">{label(item)}</p><p className="text-xs text-muted-foreground">{item.total<0?"Net credit":item.count+" records"}</p></div><div className="shrink-0 text-right"><p className="text-sm font-bold tabular-nums">{money(item.total)}</p>{item.total>0&&<small className="text-muted-foreground">{(fraction*100).toFixed(1)}%</small>}</div></div>{item.total>0&&<div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className={"h-full rounded-full "+(income?"bg-[hsl(var(--income))]":"bg-[hsl(var(--expense))]")} style={{width:fraction*100+"%"}}/></div>}</div>;
  })}</div>;
}
