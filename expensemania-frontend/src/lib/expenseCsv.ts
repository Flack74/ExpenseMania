import {normalizeCategories} from './categories';
import type {Category} from './types';

export type CsvExpense = {amount:number;date:string;category:string;merchant?:string;note?:string;currency:string;paymentMethod?:string;tags:string[];kind:'expense'|'transfer'};
export type CsvImportRow = {row:number;expense:CsvExpense|null;error?:string};
const headers=['date','category','merchant','note','amount','currency','payment method','tags','type'];
const MAX_ROWS=250;
export const MAX_CSV_BYTES=1024*1024;
function readRows(raw:string):string[][] {
 if(raw.length>MAX_CSV_BYTES)throw Error('CSV exceeds 1 MB.');
 raw=raw.replace(/^\uFEFF/,'');
 if(raw.includes('\0'))throw Error('CSV contains invalid characters.');
 const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
 function endField(){row.push(field);field='';closed=false;}
 function endRow(){endField();if(row.some(s=>s.trim()!=='')){rows.push(row);if(rows.length>MAX_ROWS+1)throw Error('Import at most 250 rows per file.');}row=[];}
 for(let i=0;i<raw.length;i++){
  const c=raw[i];
  if(quoted){if(c==='"'){if(raw[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
  if(c===','){endField();continue;}
  if(c==='\n'||c==='\r'){if(c==='\r'&&raw[i+1]==='\n')i++;endRow();continue;}
  if(closed)throw Error('Unexpected characters after a quoted CSV field.');
  if(c==='"'){if(field!=='')throw Error('Unexpected quote in a CSV field.');quoted=true;}else field+=c;
 }
 if(quoted)throw Error('CSV contains an unclosed quoted field.');
 if(field||row.length||closed)endRow();
 return rows;
}
function textField(value:string,limit:number,name:string):string{
 const val=value.trim();
 if(/^\s*[=+@-]|^[\t\r\n]/.test(value))throw Error(name+' contains a spreadsheet formula-like value.');
 if(val.length>limit)throw Error(name+' is too long (max '+limit+' characters).');
 return val;
}
function dateField(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error('Date must be YYYY-MM-DD.');const d=new Date(value+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)throw Error('Invalid calendar date.');return value;}
export function parseExpenseCsv(raw:string,categories?:Category[]):CsvImportRow[]{
 const rows=readRows(raw);if(rows.length<2)throw Error('CSV must include a header and at least one expense.');
 const actual=rows[0].map(s=>s.trim().toLowerCase());
 if(actual.length!==headers.length||new Set(actual).size!==headers.length||!headers.every(h=>actual.includes(h)))throw Error('Use the Expense Mania export headers: Date, Category, Merchant, Note, Amount, Currency, Payment method, Tags, Type.');
 const idx=Object.fromEntries(actual.map((h,i)=>[h,i]));
 const options=normalizeCategories(categories,'expense'),seen=new Set<string>();
 return rows.slice(1).map((cells,index)=>{
  const row=index+2;
  try{
   if(cells.length!==headers.length)throw Error('Expected 9 columns.');
   const val=(name:string)=>cells[idx[name]];
   const date=dateField(val('date').trim());
   const categoryValue=textField(val('category'),80,'Category').toLowerCase();
   const matches=options.filter(c=>c.id.toLowerCase()===categoryValue||c.label.toLowerCase()===categoryValue);
   const slugs=[...new Set(matches.map(c=>c.id))];if(slugs.length!==1)throw Error('Category is unknown or ambiguous. Use an existing category name or slug.');
   const a=val('amount').trim();if(!/^\d+(?:\.\d{1,2})?$/.test(a))throw Error('Amount must be a positive decimal (no currency symbol or thousands separators).');
   const amount=Number(a);if(!Number.isFinite(amount)||amount<=0||amount>1e9)throw Error('Amount outside supported range.');
   const currency=val('currency').trim().toUpperCase();if(!/^[A-Z]{3}$/.test(currency))throw Error('Currency must be a three-letter code.');
   const kind=val('type').trim().toLowerCase();if(kind!=='expense'&&kind!=='transfer')throw Error('Type must be expense or transfer.');
   const tags=val('tags').split(';').filter(x=>x.trim()).map(x=>textField(x,40,'Tag'));if(tags.length>20)throw Error('At most 20 tags per row.');
   const expense:CsvExpense={date,category:slugs[0],amount,currency,kind,merchant:textField(val('merchant'),120,'Merchant'),note:textField(val('note'),280,'Note'),paymentMethod:textField(val('payment method'),80,'Payment method'),tags};
   const key=JSON.stringify(expense);if(seen.has(key))throw Error('Duplicate of another CSV row.');seen.add(key);
   return{row,expense};
  }catch(e){return{row,expense:null,error:e instanceof Error?e.message:'Invalid row.'};}
 });
}
