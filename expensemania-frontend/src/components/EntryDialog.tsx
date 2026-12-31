import {useEffect,useState,type CSSProperties,type FormEvent,type ReactNode} from "react";
import {Dialog,DialogContent,DialogDescription,DialogTitle} from "@/components/ui/dialog";

// One entry surface for expenses, income, and budgets. The native visual
// viewport shrinks when the software keyboard appears, even where vh does not.
export function EntryDialog({open,busy,onClose,title,description,onSubmit,footer,children}:{open:boolean;busy?:boolean;onClose:()=>void;title:string;description:string;onSubmit:(e:FormEvent)=>void;footer:ReactNode;children:ReactNode}){
 const [viewport,setViewport]=useState({height:typeof window==="undefined"?720:window.innerHeight,top:0});
 useEffect(()=>{
  if(!open)return;
  const vv=window.visualViewport;
  const update=()=>setViewport({height:vv?.height||window.innerHeight,top:vv?.offsetTop||0});
  update();window.addEventListener("resize",update);vv?.addEventListener("resize",update);vv?.addEventListener("scroll",update);
  return()=>{window.removeEventListener("resize",update);vv?.removeEventListener("resize",update);vv?.removeEventListener("scroll",update)};
 },[open]);
 const style={"--entry-vh":viewport.height+"px","--entry-vtop":viewport.top+"px"} as CSSProperties;
 return <Dialog open={open} onOpenChange={v=>{if(!v&&!busy)onClose()}}><DialogContent className="expense-entry-dialog" style={style} onOpenAutoFocus={e=>{if(window.matchMedia("(max-width:700px)").matches){e.preventDefault();(document.querySelector(".expense-entry-dialog") as HTMLElement|null)?.focus({preventScroll:true})}}}>
   <div className="expense-entry-head"><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></div>
   <form className="expense-entry-form" onSubmit={onSubmit}><div className="expense-entry-scroll">{children}</div><div className="expense-entry-footer">{footer}</div></form>
 </DialogContent></Dialog>
}
