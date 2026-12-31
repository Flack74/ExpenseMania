export type ReceiptDraft={amount:number|null;currency:'INR'|null;merchant:string|null;note:string;category:string|null;date:string|null;warnings:string[]; reference:string|null; blocked:boolean};
export function parseReceiptText(raw:string):ReceiptDraft {
 const lines=raw.normalize('NFKC').replace(/[\u200b-\u200d\ufeff]/g,'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,250), text=lines.join('\n');
 const warnings:string[]=[];
 const paymentApp=/\b(?:UPI|PhonePe|GPay|Google Pay|Paytm|BharatPe|BHIM|paid to|transaction id|UTR)\b/i.test(text);
 const negative=/\b(?:failed|pending|declined|cancelled|canceled|unsuccessful|processing|in progress|awaiting|reversed|refunded|refund|cashback|money received|payment received|amount credited|received from|credited to|collect request|payment request|request money|requested from|not successful)\b/i.test(text);
 const qrOnly=/\b(?:scan(?:\s+(?:this|the|and))?\s+(?:QR|to pay)|pay using UPI|UPI QR|QR code|pay now)\b/i.test(text);
 const successful=/\b(?:success(?:ful|fully)?|completed|paid successfully|payment done|sent successfully|payment complete)\b/i.test(text);
 const outgoing=/\b(?:paid to|sent to|payee|recipient|debited|paid successfully|payment successful|payment complete|payment done|transfer successful)\b/i.test(text);
 const refs=[...text.matchAll(/\b(?:UPI\s+(?:ref(?:erence)?(?:\s*(?:no\.?|number))?|transaction\s+id)|(?:bank\s+)?UTR(?:\s*(?:no\.?|number))?|RRN)\s*[:#-]?\s*(?:\n\s*)?([0-9]{10,14})\b/ig)].map(m=>m[1]);
 const uniqueRefs=[...new Set(refs)];
 const multiple=uniqueRefs.length>1;
 const invalid=negative||(paymentApp&&(!successful||!outgoing))||(qrOnly&&!successful)||multiple;
 const foreign=/[$€£]|\b(?:USD|EUR|GBP|AED)\b/i.test(text);
 if(invalid)warnings.push(multiple?'Multiple transaction references found. Import one completed outgoing payment at a time.':qrOnly&&!successful?'This appears to be a payment QR or request, not a completed expense.':'A completed outgoing payment could not be verified. Enter the expense manually if appropriate.');
 if(foreign)warnings.push('A non-INR currency may be present. Check the amount manually.');
  const currency=/(?:₹|\b(?:INR|Rs\.?|Rupees)\b)/i;
 const excluded=/\b(?:sub\s*total|discount|tax|GST|CGST|SGST|IGST|tip|change|balance|cash tendered|quantity|qty|item count|UTR|reference|ref\s*(?:no|id)|transaction id|txn id|account|IFSC|invoice no|date|time|phone|mobile)\b/i;
 const strong=/\b(?:grand\s*total|amount\s*(?:paid|debited|transferred|payable)|total\s*(?:amount|paid|payable)|net\s*(?:payable|amount|total)|final amount)\b/i,weak=/\b(?:total|paid|amount|payable)\b/i;
 const num='(?:[0-9]{1,2}(?:,[0-9]{2})+,[0-9]{3}|[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\\.[0-9]{1,2})?';
 const exact=new RegExp('^(?:(?:₹|INR|Rs\\.?|Rupees)\\s*)?('+num+')\\s*(?:INR|Rs\\.?)?$', 'i');
 const marked=new RegExp('(?:₹|\\bINR|\\bRs\\.?|\\bRupees)\\s*('+num+')(?![0-9,.])','ig');
 const trailing=new RegExp('('+num+')\\s*(?:INR|Rs\\.?)?\\s*$','i');
 const candidates:{value:number;score:number}[]=[];
 function push(token:string,score:number){const v=Number(token.replace(/,/g,''));if(Number.isFinite(v)&&v>0&&v<=1e9)candidates.push({value:v,score});}
 lines.forEach((line,i)=>{if(excluded.test(line)||/^-|(?:₹|INR|Rs\.?)\s*-/.test(line))return;const rank=strong.test(line)?4:weak.test(line)?3:currency.test(line)?2:0;if(!rank)return;const marks=[...line.matchAll(marked)];if(marks.length){marks.forEach(m=>push(m[1],rank));return;}if(rank>=3&&!/^(?:paid|sent) to\b/i.test(line)){const m=line.match(trailing);if(m&&!/\d{7,}$/.test(m[1])){push(m[1],rank);return;}const next=lines[i+1]?.match(exact);if(next)push(next[1],rank);}});
 candidates.sort((a,b)=>b.score-a.score);const best=candidates[0],conflict=best&&candidates.some(c=>c.score===best.score&&c.value!==best.value);const amount=invalid||foreign||!best||conflict?null:best.value;
 if(conflict)warnings.push('Several possible totals were found. Choose the correct amount.');if(!best&&!invalid&&!foreign)warnings.push('No reliable amount found. OCR can confuse currency symbols with digits; enter the amount manually.');
 const privateText=/@|\b(?:UTR|IFSC|UPI ID|account|reference|txn id|transaction id|GSTIN|PAN)\b|\b\d{7,}\b/i;
 const generic=/^(?:payment\s+(?:successful|success|completed)|transaction\s+(?:successful|success|completed)|success(?:ful)?|receipt|tax invoice|invoice|bill|phonepe|google pay|gpay|paytm|bhim|thank you|welcome|paid|scan|date|time|total|amount|upi|payment details|cash memo)\b/i;
 function clean(v:string|undefined):string|null{const s=(v||'').replace(/^[\s:–—-]+|[\s:–—-]+$/g,'').trim();return s.length>=2&&s.length<=120&&/\p{L}/u.test(s)&&!privateText.test(s)&&!currency.test(s)&&!generic.test(s)&&!strong.test(s)&&!/^\d|[<>]/.test(s)?s:null;}
 let merchant:string|null=null,explicitNote:string|null=null;
 for(let i=0;i<lines.length;i++){const a=lines[i].match(/^(?:paid to|sent to|payee|merchant|merchant name|recipient|payment to|to)\s*(?:[:–—-]\s*|\s+|$)(.*)$/i);if(a&&!merchant)merchant=clean(a[1]||lines[i+1]);const b=lines[i].match(/^(?:note|remarks?|description|memo|for)\s*[:–—-]\s*(.*)$/i);if(b&&!explicitNote)explicitNote=clean(b[1]||lines[i+1]);}
 if(!merchant&&!paymentApp)merchant=lines.slice(0,5).map(clean).find(x=>x&&!excluded.test(x)&&!/\b(?:invoice|address|road|street|www|tax|GST|pin code)\b/i.test(x))||null;
 if(!merchant&&paymentApp&&successful&&outgoing&&!lines.some(x=>/^(?:paid to|sent to|payee|merchant|recipient|payment to|to)(?:\s|:|$)/i.test(x))){
  const label=lines.findIndex(x=>/^(?:payment successful|transaction successful|paid successfully|completed|successful)\s*$/i.test(x));
  if(label>=0)merchant=lines.slice(label+1,label+5).map(clean).find(x=>x&&!excluded.test(x)&&!/\b(?:bank|payment|share|view|details|help|note|memo|remarks|description|sent|received|bharatpe)\b/i.test(x))||null;
 }
 const note=[merchant,explicitNote].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(' · ').slice(0,120);
 const rules:Record<string,RegExp>={food:/\b(?:food|swiggy|zomato|cafe|coffee|biryani|tiffin|restaurant|meal|dosa|idli|pizza|grocery|groceries|supermarket|bakery|breakfast|lunch|dinner|canteen|tea|blinkit|zepto)\b/ig,transport:/\b(?:uber|ola|rapido|metro|fuel|petrol|diesel|cab|taxi|bus|parking|toll|auto rickshaw)\b/ig,shopping:/\b(?:amazon|flipkart|myntra|clothes|clothing|fashion|electronics|shopping|retail|shoes)\b/ig,bills:/\b(?:electricity|water bill|internet|broadband|rent|recharge|utility|gas bill|jio|airtel)\b/ig,entertainment:/\b(?:netflix|prime video|cinema|movie|concert|gaming|entertainment|bookmyshow|spotify)\b/ig,health:/\b(?:pharmacy|chemist|clinic|hospital|doctor|medicine|health|diagnostic)\b/ig,education:/\b(?:course|tuition|school|college|education|udemy|books|exam fee|training)\b/ig,travel:/\b(?:flight|airline|hotel|resort|travel|irctc|railway|airbnb|makemytrip)\b/ig};
 const evidence=note||lines.filter(x=>!privateText.test(x)&&!excluded.test(x)&&!generic.test(x)).slice(0,20).join(' ');
 const scored=Object.entries(rules).map(([name,re])=>({name,score:[...evidence.matchAll(re)].length})).sort((a,b)=>b.score-a.score);const category=!invalid&&scored[0].score>0&&scored[0].score!==scored[1].score?scored[0].name:null;if(!category)warnings.push('Choose the category that best describes this expense.');
 const dates=new Set<string>();function addDate(y:number,m:number,d:number){if(y<2000||y>2100||m<1||m>12||d<1||d>31)return;const s=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'),dt=new Date(s+'T00:00:00Z');if(!Number.isNaN(dt.getTime())&&dt.toISOString().slice(0,10)===s)dates.add(s);}
 for(const m of text.matchAll(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/g))addDate(+m[1],+m[2],+m[3]);for(const m of text.matchAll(/\b(\d{1,2})[-/](\d{1,2})[-/](20\d{2})\b/g))addDate(+m[3],+m[2],+m[1]);const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];for(const m of text.matchAll(/\b(\d{1,2})\s+([a-z]{3,9})\s*,?\s*(20\d{2})\b/ig))addDate(+m[3],months.indexOf(m[2].slice(0,3).toLowerCase())+1,+m[1]);for(const m of text.matchAll(/\b([a-z]{3,9})\s+(\d{1,2})\s*,?\s*(20\d{2})\b/ig))addDate(+m[3],months.indexOf(m[1].slice(0,3).toLowerCase())+1,+m[2]);if(dates.size>1)warnings.push('Several dates were found. Check the payment date.');
 if(invalid||foreign)return{amount:null,currency:null,merchant:null,note:'',category:null,date:null,warnings,reference:null,blocked:true};
 return{amount,currency:amount===null?null:'INR',merchant,note,category,date:dates.size===1?[...dates][0]:null,warnings,reference:uniqueRefs[0]||null,blocked:false};
}
