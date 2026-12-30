import {useEffect,useRef,useState} from 'react';
import {ScanLine, ImagePlus, Loader2, X} from 'lucide-react';
import {parseReceiptText,type ReceiptDraft} from '@/lib/receipt';
import type {Worker} from 'tesseract.js';
const seenReferences=new Set<string>();
const mobileQuery='(max-width: 767px) and (pointer: coarse)';
export function ReceiptImport({onReview,disabled=false}:{onReview:(draft:ReceiptDraft)=>void;disabled?:boolean}){
 const [draft,setDraft]=useState<ReceiptDraft|null>(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [mobile,setMobile]=useState(()=>typeof window!=='undefined'&&window.matchMedia(mobileQuery).matches);
 useEffect(()=>{const mq=window.matchMedia(mobileQuery);const change=()=>setMobile(mq.matches);mq.addEventListener('change',change);return()=>mq.removeEventListener('change',change);},[]);
 const run=useRef(0),workerRef=useRef<Worker|null>(null),input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{run.current++;void workerRef.current?.terminate().catch(()=>{});},[]);
 useEffect(()=>{if(!mobile){run.current++;void workerRef.current?.terminate().catch(()=>{});workerRef.current=null;setBusy(false);setDraft(null);setStatus('');setError('');}},[mobile]);
 async function scan(file?:File){if(!file||disabled||busy||!mobile)return;setDraft(null);setError('');if(!['image/png','image/jpeg','image/webp','image/bmp'].includes(file.type)||file.size>10*1024*1024){setError('Choose a PNG, JPEG, WebP, or BMP image under 10 MB.');return;} const ticket=++run.current;setBusy(true);setStatus('Preparing private scanner…');let worker:Worker|null=null;
 try {const {createWorker}=await import('tesseract.js');if(ticket!==run.current)return;
 const base=new URL(import.meta.env.BASE_URL,window.location.origin).href.replace(/\/$/,'')+'/ocr';
 worker=await createWorker('eng',1,{workerPath:base+'/worker.min.js',corePath:base+'/core',langPath:base+'/lang',workerBlobURL:false,logger:m=>{if(ticket===run.current&&m.status==='recognizing text')setStatus('Reading image… '+Math.round(m.progress*100)+'%');}});
 if(ticket!==run.current)return;workerRef.current=worker;
 const result=await worker.recognize(file);if(ticket!==run.current)return;const parsed=parseReceiptText(result.data.text);
 if(parsed.reference&&seenReferences.has(parsed.reference)){parsed.amount=null;parsed.currency=null;parsed.note='';parsed.merchant=null;parsed.category=null;parsed.date=null;parsed.blocked=true;parsed.warnings.push('This UPI reference was already reviewed in this app session. Check your expense history before entering anything again.');}
 setDraft(parsed);setStatus('Review the suggested details before using them.');
 }catch{if(ticket===run.current){setError('Could not read the image. Try a clearer image, or enter the expense manually.');setStatus('');}}
 finally{if(worker){await worker.terminate().catch(()=>{});if(workerRef.current===worker)workerRef.current=null;}if(ticket===run.current)setBusy(false);}
 }
 function cancel(){run.current++;void workerRef.current?.terminate().catch(()=>{});workerRef.current=null;setBusy(false);setStatus('');setDraft(null);}
 if(!mobile||import.meta.env.VITE_EXPERIMENTAL_RECEIPT_IMPORT!=='true')return null;
 return <section className="rounded-xl border border-border bg-muted/30 p-3 space-y-3" aria-label="Import expense from receipt or payment screenshot" tabIndex={0} onPaste={e=>{const f=Array.from(e.clipboardData.files).find(f=>f.type.startsWith('image/'));if(f){e.preventDefault();void scan(f);}}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void scan(e.dataTransfer.files[0]);}}>
 <div className="flex gap-2 items-start"><ScanLine size={19} className="text-primary mt-0.5 shrink-0"/><div><p className="text-sm font-semibold">Scan receipt or UPI screenshot · Experimental</p><p className="text-xs text-muted-foreground mt-1">Choose an image. Preview suggestions carefully; OCR may be wrong. Text is read privately on this device; nothing is saved until you confirm.</p></div></div>
 <input className="sr-only" ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/bmp" onChange={e=>{void scan(e.target.files?.[0]);e.target.value='';}} aria-label="Choose receipt image" disabled={busy||disabled}/>
 <div className="flex flex-wrap gap-2"><button type="button" onClick={()=>input.current?.click()} disabled={busy||disabled} className="finance-btn">{busy?<Loader2 size={16} className="animate-spin"/>:<ImagePlus size={16}/>} {busy?'Scanning…':'Choose image'}</button>{busy&&<button type="button" className="finance-btn" onClick={cancel}><X size={15}/> Cancel</button>}</div>
 {status&&<p role="status" className="text-xs text-muted-foreground" aria-live="polite">{status}</p>}{error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 {draft&&<div className="rounded-lg bg-background border border-border p-3 space-y-2"><dl className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-x-3 gap-y-1 text-sm"><dt className="text-muted-foreground">Amount</dt><dd>{draft.amount===null?'Not found':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(draft.amount)}</dd><dt className="text-muted-foreground">Merchant / note</dt><dd className="break-words">{draft.note||'Not found'}</dd><dt className="text-muted-foreground">Category</dt><dd className="capitalize">{draft.category||'Choose manually'}</dd><dt className="text-muted-foreground">Date</dt><dd>{draft.date||'Confirm manually'}</dd></dl>{draft.warnings.length>0&&<ul className="list-disc pl-4 text-xs text-muted-foreground">{draft.warnings.map(w=><li key={w}>{w}</li>)}</ul>}<div className="flex flex-wrap gap-3"><button type="button" onClick={()=>{if(draft.reference)seenReferences.add(draft.reference);onReview({...draft,reference:null});setDraft(null);setStatus('Suggestions added. Review the form before saving.');}} className="finance-btn primary" disabled={disabled||draft.blocked||(!draft.amount&&!draft.note&&!draft.category&&!draft.date)}>Use suggestions</button><button type="button" onClick={()=>{setDraft(null);setStatus('');}} className="finance-btn">Discard</button></div></div>}
 </section>;
}
