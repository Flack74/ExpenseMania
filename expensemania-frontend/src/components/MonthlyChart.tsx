import {useMemo,useState} from "react";
import type { TrendPoint } from "@/lib/types";
import { formatCurrency } from "@/lib/categories";

// Native CSS bars avoid loading the analytics chart library on the dashboard.
export function MonthlyChart({trend,month,currency="INR"}:{trend:TrendPoint[];month:string;currency?:string}){
 const [mode,setMode]=useState<"spending"|"cash">("spending");
 const data=useMemo(()=>{
  const [year,m]=month.split("-").map(Number),days=new Date(Date.UTC(year,m,0)).getUTCDate();
  const points=new Map(trend.map(t=>[t.period,t]));
  return Array.from({length:days},(_,i)=>{const day=i+1,p=points.get(month+"-"+String(day).padStart(2,"0"));return {day,expense:p?.expense??0,income:p?.income??0};});
 },[trend,month]);
 const series=mode==="cash"?["expense","income"] as const:["expense"] as const;
 const values=data.flatMap(d=>series.map(k=>d[k]));
 const max=Math.max(0,...values),min=Math.min(0,...values);
 const magnitude=Math.max(1,Math.abs(min),max),step=10**Math.floor(Math.log10(magnitude/3)),hi=Math.max(step,Math.ceil(max/step)*step),lo=Math.floor(min/step)*step,span=hi-lo;
 const ticks=[hi,hi-span/3,hi-span*2/3,lo];
 const compact=(n:number)=>Intl.NumberFormat("en-IN",{notation:"compact",maximumFractionDigits:1}).format(n);
 return <div className="daily-chart">
   <div className="daily-chart-controls" role="group" aria-label="Chart series">
    <button type="button" aria-pressed={mode==="spending"} onClick={()=>setMode("spending")}>Spending</button>
    <button type="button" aria-pressed={mode==="cash"} onClick={()=>setMode("cash")}>Cash flow</button>
   </div>
   <div className="daily-chart-grid" role="img" aria-label={mode==="cash"?"Daily recorded income and spending":"Daily recorded spending"}>
    <div className="daily-axis" aria-hidden="true">{ticks.map((t,i)=><span key={i}>{compact(t)}</span>)}</div>
    <div className="daily-plot" aria-hidden="true">
      <div className="daily-zero" style={{bottom:`${(0-lo)/span*100}%`}}/>
      {data.map(d=><div key={d.day} className="daily-column">
        {series.map(k=>{const value=d[k],bottom=(Math.min(0,value)-lo)/span*100,height=Math.abs(value)/span*100;return <span key={k} className={"daily-bar daily-"+k} style={{bottom:`${bottom}%`,height:`${height}%`,width:series.length===2?"40%":"70%",left:series.length===2?(k==="expense"?"6%":"54%"):"15%"}} title={`Day ${d.day}: ${k==="expense"?"Spending":"Income"} ${formatCurrency(value,currency)}`}/>})}
      </div>)}
    </div>
    <div className="daily-labels" aria-hidden="true">{[1,Math.round(data.length/3),Math.round(data.length*2/3),data.length].map((d,i)=><span key={i}>{d}</span>)}</div>
   </div>
   <div className="daily-legend"><span><i className="daily-expense"/> Spending</span>{mode==="cash"&&<span><i className="daily-income"/> Income</span>}</div>
   <span className="sr-only">{data.map(d=>`Day ${d.day}: spending ${formatCurrency(d.expense,currency)}${mode==="cash"?", income "+formatCurrency(d.income,currency):""}.`).join(" ")}</span>
 </div>
}
