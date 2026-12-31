// Render the production build with deterministic, synthetic API fixtures. No real accounts or writes.
const { chromium }=require("playwright"), assert=require("node:assert/strict"), http=require("node:http"), fs=require("node:fs"), path=require("node:path");
const dist=path.resolve(__dirname,"../dist"), month=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit"}).format(new Date()).replace(/^(\d{2})\/(\d{4})$/,"$2-$1");
const m=/^\d{4}-\d{2}$/.test(month)?month:new Date().toISOString().slice(0,7);
const user={id:"test",name:"Test Workspace",email:"test@example.invalid",currencyPreference:"INR",timezone:"Asia/Kolkata"};
const expenses=[{id:"1",merchant:"MTC",category:"transport",note:"Bus ticket",amount:15,currency:"INR",date:m+"-01T09:00:00Z",paymentMethod:"Cash"},{id:"2",merchant:"A long merchant name for wrapping",category:"food",note:"Dinner and a longer note to test the layout",amount:650,currency:"INR",date:m+"-01T09:00:00Z"},{id:"3",merchant:"PG rent",category:"bills",note:"Rent",amount:8500,currency:"INR",date:m+"-01T09:00:00Z"}];
const income=[{id:"i1",source:"Salary",category:"salary",amount:35000,note:"Monthly salary",date:m+"-01T09:00:00Z",currency:"INR"}];
const pagination={page:1,limit:15,total:expenses.length,totalPages:1,hasNext:false,hasPrev:false};
const summary={period:"month",currency:"INR",start:m+"-01",end:m+"-31",expenseTotal:18450,incomeTotal:35000,netSavings:16550,savingsPercentage:0.473,expenseCount:3,incomeCount:1,categoryBreakdown:[{category:"bills",total:8500,count:1,percent:0.46},{category:"food",total:6750,count:1,percent:0.37},{category:"transport",total:2200,count:1,percent:0.12},{category:"other",total:1000,count:1,percent:0.05}],incomeDistribution:[{category:"salary",total:35000,count:1,percent:1}],trend:[{period:m+"-01",income:35000,expense:8500,net:26500},{period:m+"-02",income:0,expense:650,net:-650},{period:m+"-03",income:0,expense:-150,net:150}],insights:["Your highest spending category is Bills."],merchantBreakdown:[{merchant:"MTC",total:15,count:1}],refundTotal:150};
const budgets=[{id:"b1",category:"__total__",amount:20000,period:"monthly",recurring:true,startMonth:m,currency:"INR"}];
const recurringExpenses=[{id:"r1",amount:499,category:"bills",note:"Internet",currency:"INR",frequency:"monthly",interval:1,startDate:m+"-01",nextRunAt:m+"-15",active:true,paidOccurrences:[]}];
const contentTypes={".html":"text/html",".js":"application/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".ico":"image/x-icon"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost"),target=path.join(dist,u.pathname);const file=fs.existsSync(target)&&fs.statSync(target).isFile()?target:path.join(dist,"index.html");res.setHeader("Content-Type",contentTypes[path.extname(file)]||"application/octet-stream");res.end(fs.readFileSync(file))});
const sizes=[[320,568],[360,640],[375,812],[390,844],[412,915],[430,932],[600,960],[700,500],[768,1024],[820,1180],[844,390],[1024,600],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440]];
const views=[["/","Overview"],["/history","Transactions"],["/income","Income & refunds"],["/analytics","Analytics"],["/categories","Expense and income categories"],["/settings","Settings"]];
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port;
 let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox"],headless:true});
 const page=await browser.newPage({reducedMotion:"reduce"}),errors=[],unexpected=[];let postedExpense;
 page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/api/v1/**",async route=>{
   const req=route.request(),u=new URL(req.url()),p=u.pathname.replace("/api/v1","");
   if(u.origin!==base){unexpected.push("API is not same-origin");return route.abort()}
   let body;
   if(p==="/auth/me"||p==="/user/profile")body={user};
   else if(p.startsWith("/analytics"))body=summary;
   else if(p==="/expenses"){if(req.method()==="POST"){postedExpense=req.postDataJSON();body={expense:{...postedExpense,id:"new"}}}else body={expenses,pagination};}
   else if(p==="/income")body={income,pagination:{...pagination,total:1}};
   else if(p==="/budgets")body={budgets};
   else if(p==="/categories")body={categories:[]};
   else if(p==="/recurring-expenses")body={recurringExpenses};
   else if(p==="/expenses/duplicates")body={matches:[]};
   else if(p==="/dashboard")body={totalBalance:16550,monthlySpending:18450,monthlyIncome:35000,totalIncome:35000,savings:16550,spendingChart:summary.trend,categoryBreakdown:summary.categoryBreakdown};
   else if(p==="/expenses/merchants")body={merchants:[]};
   else {unexpected.push(p);body={};}
   await route.fulfill({status:req.method()==="POST"&&p==="/expenses"?201:200,contentType:"application/json",body:JSON.stringify(body)});
 });
 await page.goto(base);await page.locator("main#page-content").waitFor();await page.getByRole("button",{name:"Spending",exact:true}).waitFor();assert.equal(await page.evaluate(()=>performance.getEntriesByType("resource").some(e=>/AnalyticsPage-|charts-/.test(e.name))),false,"Analytics chart bundle loaded on overview");
 const out=process.env.EXPENSE_SCREENSHOTS;if(out)fs.mkdirSync(out,{recursive:true});
 let count=0;
 for(const theme of ["light","dark"]){
  await page.evaluate(t=>localStorage.setItem("expensemania-theme",t),theme);
  for(const [url,title] of views){
   await page.goto(base+url);await page.getByRole("heading",{name:title,exact:true}).waitFor();await page.locator("main#page-content").waitFor();await page.waitForTimeout(80);
   for(const [w,h] of sizes){
    await page.setViewportSize({width:w,height:h});await page.waitForTimeout(120);
    const v=await page.evaluate(()=>{
     const main=document.querySelector("main"), intro=main.querySelector(".overview-intro"), top=document.querySelector(".finance-topbar"), r=main.getBoundingClientRect(),ir=intro?.getBoundingClientRect(),t=top.getBoundingClientRect(),pad=parseFloat(getComputedStyle(main).paddingLeft),hp=parseFloat(getComputedStyle(top).paddingLeft),cta=main.querySelector(".overview-actions .primary"),c=cta?.getBoundingClientRect();
     const nav=document.querySelector(".finance-mobile-nav"),nr=nav.getBoundingClientRect();
     return {overflow:document.documentElement.scrollWidth>innerWidth+1,aligned:!ir||Math.abs(ir.left-(r.left+pad))<2,header:Math.abs(t.left+hp-r.left-pad)<2,cta:c?c.bottom:null,nav:nr.height?nr.top:innerHeight,visible:!c||c.top>=0&&c.bottom<=innerHeight};
    });
    assert(!v.overflow,theme+" "+url+" "+w+"x"+h+" overflow");assert(v.aligned&&v.header,theme+" "+url+" "+w+"x"+h+" grid alignment");
    if(url==="/")assert(v.visible&&v.cta<=v.nav+1,"Add expense not on first viewport at "+w+"x"+h);
    if(out&&[320,390,412,844,1024,1366,1920].includes(w))await page.screenshot({path:path.join(out,theme+"-"+w+"x"+h+"-"+(url==="/"?"overview":url.slice(1))+".png")});
    count++;
   }
  }
 }
 let sheetChecks=0;
 async function ensureSheet(w,h){
  await page.getByRole("dialog").waitFor();
  await page.waitForTimeout(60);
  const r=await page.locator(".expense-entry-dialog").evaluate(el=>{
   const rect=el.getBoundingClientRect(),footer=el.querySelector(".expense-entry-footer").getBoundingClientRect(),scroll=el.querySelector(".expense-entry-scroll");
   return {x:rect.x,y:rect.y,right:rect.right,bottom:rect.bottom,footerTop:footer.top,footerBottom:footer.bottom,overflow:scroll.scrollWidth>scroll.clientWidth+1,scrollHeight:scroll.clientHeight};
  });
  assert(r.x>=-1&&r.right<=w+1&&r.y>=-1&&r.bottom<=h+1&&r.footerTop>=0&&r.footerBottom<=h+1&&!r.overflow&&r.scrollHeight>0,"Entry sheet does not fit "+w+"x"+h+" "+JSON.stringify(r));
  sheetChecks++;
 }
 for(const theme of ["light","dark"]){
   await page.evaluate(t=>localStorage.setItem("expensemania-theme",t),theme);
   await page.goto(base);await page.getByRole("heading",{name:"Overview",exact:true}).waitFor();
   for(const [w,h] of sizes){
    await page.setViewportSize({width:w,height:h});
    await page.getByRole("button",{name:"Add expense",exact:true}).click();
    await ensureSheet(w,h);
    if(out&&[320,390,412,844,1366].includes(w))await page.screenshot({path:path.join(out,theme+"-"+w+"x"+h+"-expense-sheet.png")});
    if([320,390,412].includes(w)){
     await page.locator("#expense-amount").focus();
     await page.setViewportSize({width:w,height:Math.min(440,h-150)});
     await page.waitForTimeout(120);
     await ensureSheet(w,Math.min(440,h-150));
     if(out&&w===390)await page.screenshot({path:path.join(out,theme+"-keyboard-sized-expense-sheet.png")});
     await page.setViewportSize({width:w,height:h});
    }
    await page.getByRole("button",{name:"Close",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});
   }
   for(const [w,h] of [[320,568],[390,844],[844,390],[1366,768]]){
    await page.setViewportSize({width:w,height:h});
    await page.getByRole("button",{name:"Add income",exact:true}).click();await ensureSheet(w,h);
    if(w<=700){await page.locator("#incoming-amount").focus();await page.setViewportSize({width:w,height:420});await page.waitForTimeout(120);await ensureSheet(w,420);await page.setViewportSize({width:w,height:h})}
    await page.getByRole("button",{name:"Close",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});
    await page.getByRole("button",{name:"New budget",exact:true}).click();await ensureSheet(w,h);
    if(w<=700){await page.locator("#budget-amount").focus();await page.setViewportSize({width:w,height:420});await page.waitForTimeout(120);await ensureSheet(w,420);await page.setViewportSize({width:w,height:h})}
    await page.getByRole("button",{name:"Close",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});
   }
 }
 // Exercise actual mobile form logic, including the keyboard-sized viewport and saving.
 await page.setViewportSize({width:390,height:844});await page.goto(base);await page.getByRole("button",{name:"Add expense",exact:true}).click();await page.locator("#expense-amount").fill("15");
 await page.getByRole("button",{name:/Transport/}).filter({has:page.locator(".expense-category-label")}).click();
 await page.getByPlaceholder("e.g. MTC, Swiggy").fill("MTC");
 await page.setViewportSize({width:390,height:420});await page.waitForTimeout(120);await ensureSheet(390,420);
 await page.getByRole("dialog").getByRole("button",{name:"Add expense",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});
 assert(postedExpense&&postedExpense.amount===15&&postedExpense.merchant==="MTC"&&postedExpense.category==="transport","Expense payload not saved");
 await page.setViewportSize({width:390,height:844});await page.getByRole("button",{name:"Actions for MTC"}).click();await page.getByRole("menuitem",{name:"Edit"}).click();await page.getByRole("dialog").waitFor();await page.getByRole("button",{name:"Close",exact:true}).click();await page.getByRole("dialog").waitFor({state:"hidden"});
 console.log(sheetChecks+" entry sheet and keyboard-sized viewport checks passed.");
 const authPage=await browser.newPage({reducedMotion:"reduce"});authPage.on("pageerror",e=>errors.push(e.message));
 await authPage.route("**/api/v1/**",route=>route.fulfill({status:401,contentType:"application/json",body:JSON.stringify({message:"Not authenticated"})}));
 let authChecks=0;
 for(const theme of ["light","dark"]){
  await authPage.goto(base+"/login");await authPage.evaluate(t=>localStorage.setItem("expensemania-theme",t),theme);
  for(const [url,title] of [["/login","Welcome back"],["/register","Create your account"],["/forgot-password","Reset your password"],["/reset-password?token=test","Set a new password"]]){
   await authPage.goto(base+url);await authPage.getByRole("heading",{name:title,exact:true}).waitFor();
   for(const [w,h] of [[320,568],[390,844],[412,915],[844,390],[1024,600],[1366,768],[1920,1080]]){
    await authPage.setViewportSize({width:w,height:h});await authPage.waitForTimeout(50);
    assert(await authPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Auth overflow "+url+" "+w+"x"+h);
    if(url==="/login"&&w>=1024) assert(await authPage.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),"Login should fit desktop normal zoom "+w+"x"+h);
    const submit=authPage.locator('button[type="submit"]');await submit.scrollIntoViewIfNeeded();assert(await submit.evaluate(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1}),"Auth submit unreachable");
    if(out&&[390,1366].includes(w))await authPage.screenshot({path:path.join(out,theme+"-"+w+"x"+h+"-"+url.split("?")[0].slice(1)+".png")});
    authChecks++;
   }
  }
 }
 await authPage.close();console.log(authChecks+" responsive authentication layout checks passed.");
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);console.log(count+" responsive page checks with aligned headers and reachable primary action; mobile add/edit interaction passed.");
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
