export function dateKey(date:Date|string=new Date(),timezone="Asia/Kolkata"){
 let parts:Intl.DateTimeFormatPart[];
 try{parts=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(date));}catch{parts=new Intl.DateTimeFormat("en-CA",{timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(date));}
 const get=(type:string)=>parts.find(p=>p.type===type)?.value||"";
 return `${get("year")}-${get("month")}-${get("day")}`;
}
export function monthKeyNow(timezone="Asia/Kolkata"){return dateKey(new Date(),timezone).slice(0,7);}
export function monthShift(month:string,delta:number){const [y,m]=month.split("-").map(Number); const d=new Date(Date.UTC(y,m-1+delta,1));return d.toISOString().slice(0,7)}
export function monthLabel(month:string){return new Intl.DateTimeFormat("en-IN",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(month+"-01T00:00:00Z"))}
export function monthRange(month:string){const end=new Date(monthShift(month,1)+"-01T00:00:00Z");end.setUTCDate(0);return {from:month+"-01",to:end.toISOString().slice(0,10)}}
