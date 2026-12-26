const MODULES = [
  ["dashboard","Dashboard","▦"],["goats","Goat farming","🐐"],["poultry","Poultry farming","🐓"],
  ["dairy","Dairy & milk","🥛"],["crops","Agriculture & crops","🌱"],["production","Production","⚙"],
  ["inventory","Inventory & stock","📦"],["purchases","Purchases","🛒"],["sales","Sales","₹"],
  ["expenses","Expenses","🧾"],["customers","Customers","👥"],["suppliers","Suppliers","🚚"],
  ["exports","Export business","🚢"],["employees","Employees","🔐"],["reports","Reports","📊"]
];
const $ = id => document.getElementById(id);
let supabaseClientClient=null, user=null, companyId=null, selected="sales", records=[];
const money = n => new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:2}).format(Number(n)||0);
const configured = () => window.VESMORA_CONFIG && !window.VESMORA_CONFIG.supabaseClientClient_URL.startsWith("PASTE_") && !window.VESMORA_CONFIG.supabaseClientClient_ANON_KEY.startsWith("PASTE_");
function showSetup(){
  $("setupNotice").classList.remove("hidden");
  $("setupNotice").innerHTML='<b>Setup required:</b> Create a free supabaseClientClient project, run <code>supabaseClientClient_schema.sql</code> in its SQL Editor, then paste the Project URL and anon key into <code>config.js</code>. See README.';
}
function setAuthMessage(t){$("authMsg").textContent=t;}
function moduleButton([id,name,ico]){
 const b=document.createElement("button"); b.className="module"+(selected===id?" active":""); b.innerHTML=`<span>${ico}</span><b>${name}</b>`;
 b.onclick=()=>{selected=id;renderModules();loadRecords();}; return b;
}
function renderModules(){ $("modules").replaceChildren(...MODULES.filter(m=>m[0]!=="dashboard"&&m[0]!=="reports"&&m[0]!=="employees").map(moduleButton)); $("moduleTitle").textContent=(MODULES.find(m=>m[0]===selected)||[])[1]||selected; }
async function authState(session){
 user=session?.user||null;
 $("auth").classList.toggle("hidden",!!user); $("workspace").classList.toggle("hidden",!user); $("logout").classList.toggle("hidden",!user);
 if(user){$("userEmail").textContent=user.email||""; await loadCompany(); }
}
async function loadCompany(){
 const {data,error}=await supabaseClientClient.from("company_members").select("company_id,role,companies(name)").eq("user_id",user.id).limit(1).maybeSingle();
 if(error){console.error(error);return;}
 if(!data){$("companyTitle").textContent="No business workspace";$("records").innerHTML='<p class="muted">Your account is not yet linked to a business. The first account can create the business using the SQL setup instructions in README.</p>';return;}
 companyId=data.company_id;$("companyTitle").textContent=data.companies?.name||"VESMORA";await loadRecords();
}
async function loadRecords(){
 if(!companyId)return;
 $("moduleTitle").textContent=(MODULES.find(m=>m[0]===selected)||[])[1]||selected;
 const {data,error}=await supabaseClientClient.from("business_records").select("*").eq("company_id",companyId).eq("module",selected).order("record_date",{ascending:false}).limit(100);
 if(error){$("records").textContent=error.message;return;}
 records=data||[];renderRecords();updateStats();
}
function renderRecords(){
 if(!records.length){$("records").innerHTML='<p class="muted">No records yet. Select “Add record” to enter your first record.</p>';return;}
 $("records").replaceChildren(...records.map(r=>{
  const el=document.createElement("article");el.className="record";
  const p=r.payload||{};el.innerHTML=`<div class="recordTop"><b></b><span class="muted small"></span></div><div class="recordMeta"></div><p class="muted small"></p><button class="delete secondary">Delete</button>`;
  el.querySelector(".recordTop b").textContent=p.name||"Untitled record";
  el.querySelector(".recordTop span").textContent=r.record_date||"";
  el.querySelector(".recordMeta").textContent=`Qty: ${p.quantity??"—"} · Amount: ${money(p.amount)}`;
  el.querySelector("p").textContent=p.notes||"";
  el.querySelector(".delete").onclick=()=>deleteRecord(r.id);
  return el;
 }));
}
async function updateStats(){
 const {data,error}=await supabaseClientClient.from("business_records").select("module,payload").eq("company_id",companyId);
 if(error)return;const rows=data||[];
 const sales=rows.filter(x=>x.module==="sales"), expenses=rows.filter(x=>x.module==="expenses");
 const st=sales.reduce((a,x)=>a+Number(x.payload?.amount||0),0), ex=expenses.reduce((a,x)=>a+Number(x.payload?.amount||0),0);
 $("salesCount").textContent=sales.length;$("salesTotal").textContent=money(st);$("expenseTotal").textContent=money(ex);$("netTotal").textContent=money(st-ex);
}
function openForm(){ $("recordForm").classList.remove("hidden");$("recordDate").value=new Date().toISOString().slice(0,10);$("recordName").focus();}
function closeForm(){ $("recordForm").classList.add("hidden");["recordName","recordQty","recordAmount","recordNotes"].forEach(id=>$(id).value="");$("formMsg").textContent="";}
async function saveRecord(){
 if(!companyId){$("formMsg").textContent="Business workspace is not configured yet.";return;}
 const payload={name:$("recordName").value.trim(),quantity:Number($("recordQty").value||0),amount:Number($("recordAmount").value||0),notes:$("recordNotes").value.trim()};
 if(!payload.name){$("formMsg").textContent="Enter a record title.";return;}
 const {error}=await supabaseClientClient.from("business_records").insert({company_id:companyId,module:selected,record_date:$("recordDate").value||new Date().toISOString().slice(0,10),payload,created_by:user.id});
 if(error){$("formMsg").textContent=error.message;return;}closeForm();await loadRecords();
}
async function deleteRecord(id){if(!confirm("Delete this record?"))return;const {error}=await supabaseClientClient.from("business_records").delete().eq("id",id);if(error)alert(error.message);else await loadRecords();}
async function init(){
 if(!configured()){showSetup();return;}
 if(!window.supabaseClientClient){showSetup();$("setupNotice").textContent="Could not load supabaseClientClient client. Check internet connection.";return;}
 supabaseClientClient=window.supabaseClientClient.createClient(VESMORA_CONFIG.supabaseClientClient_URL,VESMORA_CONFIG.supabaseClientClient_ANON_KEY);
 $("signin").onclick=async()=>{const {error}=await supabaseClientClient.auth.signInWithPassword({email:$("email").value,password:$("password").value});setAuthMessage(error?.message||"Signed in.");};
 $("signup").onclick=async()=>{const {data,error}=await supabaseClientClient.auth.signUp({email:$("email").value,password:$("password").value});setAuthMessage(error?.message||(data.session?"Account created.":"Check your email to confirm your account."));};
 $("logout").onclick=async()=>{await supabaseClientClient.auth.signOut();companyId=null;};
 $("addRecord").onclick=openForm;$("cancelRecord").onclick=closeForm;$("saveRecord").onclick=saveRecord;$("refresh").onclick=loadRecords;
 renderModules();const {data}=await supabaseClientClient.auth.getSession();await authState(data.session);
 supabaseClientClient.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>authState(session),0);});
}
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
init();
