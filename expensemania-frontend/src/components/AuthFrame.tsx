import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, ShieldCheck, Wallet } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export function AuthFrame({title,description,children}:{title:string;description:string;children:ReactNode}) {
  return <main className="min-h-[100svh] bg-background text-foreground">
    <div className="mx-auto grid min-h-[100svh] max-w-[1600px] lg:grid-cols-[minmax(0,.94fr)_minmax(0,1.06fr)]">
      <aside className="finance-auth-aside relative hidden min-h-[100svh] flex-col overflow-hidden bg-[#142735] p-12 text-white lg:flex xl:p-16">
        <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#a4e5d5] text-[#142735]"><Wallet size={25}/></span><div><strong className="text-xl tracking-tight">ExpenseMania<span className="text-[#a4e5d5]">.</span></strong><p className="text-[10px] tracking-[.15em] text-[#b7cbd2]">PERSONAL FINANCE</p></div></div>
        <div className="finance-auth-story relative z-10 my-auto py-12"><p className="mb-4 text-xs font-semibold tracking-[.16em] text-[#a4e5d5]">A CLEARER FINANCIAL PICTURE</p><h2 className="max-w-lg text-5xl font-bold leading-[1.06] tracking-[-.05em] xl:text-6xl">Know where<br/>your money<br/>goes<span className="text-[#a4e5d5]">.</span></h2>
        <p className="mt-5 max-w-sm text-base text-[#c7d8df]">Track spending, income and budgets in one private workspace.</p>
        <div aria-hidden="true" className="finance-auth-chart mt-10 max-w-md rounded-2xl border border-white/15 bg-white/5 p-5"><div className="flex justify-between text-xs text-[#b7cbd2]"><span>MONTHLY OVERVIEW</span><span>ILLUSTRATIVE</span></div><div className="mt-5 grid h-24 grid-cols-8 items-end gap-2">{[27,48,38,64,52,84,67,96].map((v,i)=><div key={i} style={{height:v+"%"}} className={"rounded-t-md "+(i===7?"bg-[#a4e5d5]":"bg-[#426876]")}/>)}</div><div className="mt-5 grid grid-cols-2 gap-3"><div className="rounded-xl border border-white/10 bg-[#203744] p-3"><ArrowDownLeft size={18} className="mb-2 text-[#a4e5d5]"/><small className="text-[#b7cbd2]">Income</small></div><div className="rounded-xl border border-white/10 bg-[#203744] p-3"><ArrowUpRight size={18} className="mb-2 text-[#e9a99c]"/><small className="text-[#b7cbd2]">Expenses</small></div></div></div></div>
        <p className="flex items-center gap-2 text-xs text-[#b7cbd2]"><ShieldCheck size={15} className="text-[#a4e5d5]"/>Your personal workspace</p>
      </aside>
      <section className="finance-auth-form flex flex-col px-6 py-5 sm:px-10">
        <header className="flex items-center justify-between"><div className="flex items-center gap-2 lg:invisible"><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground"><Wallet size={22}/></span><strong className="tracking-tight">ExpenseMania<span className="text-primary">.</span></strong></div><ThemeToggle/></header>
        <div className="finance-auth-content flex flex-1 items-center justify-center py-9"><div className="w-full max-w-md"><p className="finance-eyebrow">YOUR WORKSPACE</p><h1 className="mt-2 text-[clamp(2rem,4vw,3rem)] font-bold tracking-[-.045em]">{title}</h1><p className="mb-8 mt-2 text-sm text-muted-foreground">{description}</p>{children}</div></div>
        <footer className="pb-2 text-center text-xs text-muted-foreground">ExpenseMania · Personal finance, simplified</footer>
      </section>
    </div>
  </main>;
}
