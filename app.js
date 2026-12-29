/* VESMORA BUSINESS MANAGEMENT APP
   Existing Supabase authentication, workspace, billing and goat tables are retained.
   Other business modules use the existing public.business_records table.
*/

window.VESMORA_CONFIG = {
  SUPABASE_URL: "https://lkyuhgszrfndyqukcowh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_8kvP0FeHeYRzyJQboUn5-g_R5lw4z3S"
};

const ALLOWED_EMAILS = ["harryyy0509@gmail.com", "vsmglobal5@gmail.com"];

const MODULES = [
  ["dashboard", "Dashboard", "▦"], ["goats", "Goat farming", "🐐"],
  ["poultry", "Poultry farming", "🐓"], ["dairy", "Dairy & milk", "🥛"],
  ["crops", "Agriculture & crops", "🌱"], ["production", "Production", "⚙"],
  ["inventory", "Inventory & stock", "📦"], ["purchases", "Purchases", "🛒"],
  ["sales", "Sales", "₹"], ["expenses", "Expenses", "🧾"],
  ["customers", "Customers", "👥"], ["suppliers", "Suppliers", "🚚"],
  ["exports", "Export business", "🚢"], ["employees", "Employees", "🧑‍💼"],
  ["reports", "Reports", "📊"], ["billing", "Billing & invoices", "🧾"]
];

const $ = id => document.getElementById(id);

let supabaseClient = null;
let user = null;
let companyId = null;
let selected = "dashboard";
let records = [];

const money = n => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2
}).format(Number(n) || 0);

const today = () => new Date().toISOString().slice(0, 10);

const isAllowedEmail = email =>
  ALLOWED_EMAILS.includes((email || "").trim().toLowerCase());

const configured = () =>
  !!(window.VESMORA_CONFIG?.SUPABASE_URL &&
     window.VESMORA_CONFIG?.SUPABASE_ANON_KEY);

const esc = v => String(v ?? "").replace(/[&<>"']/g, x => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[x]));

// Module-specific fields stored in business_records.payload.

const MODULE_FIELDS = {
  poultry: [
    ["batch_name", "Batch / flock name", "text", true],
    ["breed", "Breed / strain", "text"],
    ["purpose", "Purpose", "select", false, ["Egg production", "Meat", "Breeding", "Chicks"]],
    ["birds_placed", "Birds placed", "number"],
    ["current_birds", "Current live birds", "number"],
    ["placement_date", "Placement date", "date"],
    ["eggs_collected", "Eggs collected", "number"],
    ["mortality", "Mortality", "number"],
    ["feed_kg", "Feed used (kg)", "number"],
    ["sales_amount", "Sales amount (₹)", "number"],
    ["notes", "Notes", "textarea"]
  ],

  dairy: [
    ["entry_type", "Record type", "select", true, ["Milk collection", "Milk production", "Milk processing", "Milk sale"]],
    ["product", "Milk / product name", "text", true],
    ["quantity", "Quantity (litres / units)", "number"],
    ["fat_percent", "Fat (%)", "number"],
    ["snf_percent", "SNF (%)", "number"],
    ["processed_quantity", "Processed quantity", "number"],
    ["buyer", "Buyer / customer", "text"],
    ["amount", "Amount (₹)", "number"],
    ["notes", "Notes", "textarea"]
  ],

  crops: [
    ["crop_name", "Crop name", "text", true],
    ["plot", "Plot / field", "text"],
    ["area_acres", "Area (acres)", "number"],
    ["activity", "Activity", "select", false, ["Land preparation", "Sowing", "Irrigation", "Fertilising", "Pest control", "Harvesting"]],
    ["seed_quantity", "Seed quantity", "number"],
    ["sowing_date", "Sowing date", "date"],
    ["harvest_quantity", "Harvest quantity", "number"],
    ["unit", "Unit", "select", false, ["kg", "quintal", "tonne", "bundle", "litre"]],
    ["cost", "Cost (₹)", "number"],
    ["notes", "Notes", "textarea"]
  ],

  production: [
    ["product_name", "Product name", "text", true],
    ["batch_number", "Batch number", "text"],
    ["raw_material", "Raw material", "text"],
    ["input_quantity", "Input quantity", "number"],
    ["output_quantity", "Output quantity", "number"],
    ["unit", "Unit", "text"],
    ["production_date", "Production date", "date"],
    ["cost", "Production cost (₹)", "number"],
    ["status", "Status", "select", false, ["Planned", "In progress", "Completed", "On hold"]],
    ["notes", "Notes", "textarea"]
  ],

  inventory: [
    ["item_name", "Item / product name", "text", true],
    ["sku", "SKU / item code", "text"],
    ["category", "Category", "text"],
    ["movement", "Stock movement", "select", false, ["Opening stock", "Stock received", "Stock issued", "Adjustment"]],
    ["quantity", "Quantity", "number"],
    ["unit", "Unit", "select", false, ["piece", "kg", "gram", "litre", "bag", "box", "packet", "dozen"]],
    ["reorder_level", "Reorder level", "number"],
    ["unit_cost", "Unit cost (₹)", "number"],
    ["supplier", "Supplier", "text"],
    ["notes", "Notes", "textarea"]
  ],

  purchases: [
    ["supplier", "Supplier name", "text", true],
    ["item_name", "Item purchased", "text", true],
    ["invoice_number", "Supplier invoice number", "text"],
    ["quantity", "Quantity", "number"],
    ["unit", "Unit", "text"],
    ["unit_price", "Unit price (₹)", "number"],
    ["amount", "Total amount (₹)", "number"],
    ["payment_status", "Payment status", "select", false, ["Unpaid", "Part paid", "Paid"]],
    ["due_date", "Due date", "date"],
    ["notes", "Notes", "textarea"]
  ],

  sales: [
    ["customer", "Customer name", "text", true],
    ["product", "Product / service", "text", true],
    ["quantity", "Quantity", "number"],
    ["unit", "Unit", "text"],
    ["unit_price", "Unit price (₹)", "number"],
    ["amount", "Total sale amount (₹)", "number", true],
    ["payment_status", "Payment status", "select", false, ["Unpaid", "Part paid", "Paid"]],
    ["payment_method", "Payment method", "select", false, ["Cash", "UPI", "Bank transfer", "Credit", "Other"]],
    ["notes", "Notes", "textarea"]
  ],

  expenses: [
    ["category", "Expense category", "select", true, ["Feed", "Medicine / veterinary", "Labour", "Transport", "Utilities", "Equipment", "Seeds / fertiliser", "Packaging", "Rent", "Other"]],
    ["description", "Description", "text", true],
    ["vendor", "Paid to / vendor", "text"],
    ["amount", "Amount (₹)", "number", true],
    ["payment_method", "Payment method", "select", false, ["Cash", "UPI", "Bank transfer", "Card", "Other"]],
    ["reference", "Bill / reference number", "text"],
    ["notes", "Notes", "textarea"]
  ],

  customers: [
    ["name", "Customer name", "text", true],
    ["phone", "Phone", "tel"],
    ["email", "Email", "email"],
    ["customer_type", "Customer type", "select", false, ["Retail", "Wholesale", "Distributor", "Exporter", "Other"]],
    ["gstin", "GSTIN", "text"],
    ["state", "State", "text"],
    ["address", "Address", "textarea"],
    ["notes", "Notes", "textarea"]
  ],

  suppliers: [
    ["name", "Supplier name", "text", true],
    ["contact_person", "Contact person", "text"],
    ["phone", "Phone", "tel"],
    ["email", "Email", "email"],
    ["category", "Supply category", "text"],
    ["gstin", "GSTIN", "text"],
    ["state", "State", "text"],
    ["address", "Address", "textarea"],
    ["notes", "Notes", "textarea"]
  ],

  exports: [
    ["buyer", "Overseas buyer", "text", true],
    ["country", "Destination country", "text", true],
    ["product", "Export product", "text", true],
    ["quantity", "Quantity", "number"],
    ["unit", "Unit", "text"],
    ["currency", "Currency", "select", false, ["USD", "EUR", "GBP", "AED", "INR"]],
    ["order_value", "Order value (₹)", "number"],
    ["shipment_date", "Shipment date", "date"],
    ["status", "Order status", "select", false, ["Inquiry", "Confirmed", "Processing", "Shipped", "Delivered"]],
    ["documents", "Documents / notes", "textarea"]
  ],

  employees: [
    ["name", "Employee name", "text", true],
    ["employee_code", "Employee ID", "text"],
    ["role", "Job role", "text"],
    ["phone", "Phone", "tel"],
    ["joining_date", "Joining date", "date"],
    ["salary", "Monthly salary (₹)", "number"],
    ["status", "Employment status", "select", false, ["Active", "On leave", "Inactive"]],
    ["attendance_status", "Attendance", "select", false, ["Present", "Absent", "Half day", "Leave"]],
    ["notes", "Notes", "textarea"]
  ]
};
function setAuthMessage(message){ if($("authMsg")) $("authMsg").textContent=message; }
function showSetup(){ if($("setupNotice")){ $("setupNotice").classList.remove("hidden"); $("setupNotice").innerHTML="<b>Setup required:</b> Check Supabase configuration, database schema and JavaScript CDN connection."; } }
function setupLoginScreen(){
  const input=$("password"); if(input){ input.type="password"; input.placeholder="Enter your 6-digit access code"; input.maxLength=6; input.inputMode="numeric"; input.autocomplete="off"; input.addEventListener("input",()=>input.value=input.value.replace(/\D/g,"").slice(0,6)); const label=document.querySelector('label[for="password"]'); if(label)label.textContent="6-digit access code"; }
  if($("signup")){ $("signup").classList.add("hidden"); $("signup").disabled=true; }
}

function moduleButton([id,name,ico]){ const b=document.createElement("button"); b.className="module"+(selected===id?" active":""); b.innerHTML=`<span>${ico}</span><b>${esc(name)}</b>`; b.onclick=()=>openModule(id); return b; }
function renderModules(){ if($("modules")) $("modules").replaceChildren(...MODULES.map(moduleButton)); if($("moduleTitle"))$("moduleTitle").textContent=MODULES.find(m=>m[0]===selected)?.[1]||selected; }
function hideLegacy(){ ["recordForm","records","addRecord","refresh"].forEach(id=>{if($(id))$(id).classList.add("hidden")}); }
function showLegacy(){ ["recordForm","records","addRecord","refresh"].forEach(id=>{if($(id))$(id).classList.remove("hidden")}); }
function moduleHost(){ let p=$("modulePanel"); if(!p){p=document.createElement("section");p.id="modulePanel";p.className="hidden";$("workspace").append(p);} return p; }
function hideModulePanel(){const p=$("modulePanel");if(p)p.classList.add("hidden");}
function appStyles(){if($("vesmoraModuleStyles"))return;const s=document.createElement("style");s.id="vesmoraModuleStyles";s.textContent=`#modulePanel{margin-top:18px;color:#183c30}#modulePanel .vm-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#modulePanel button{font:inherit;cursor:pointer;border:1px solid #cbd5ce;border-radius:9px;padding:9px 13px;background:#f6f5ef;color:#183c30}#modulePanel button.primary{background:#245b45;color:#fff;border-color:#245b45}#modulePanel .vm-card{background:#fff;border:1px solid #dce4dc;border-radius:12px;padding:14px;margin:10px 0}#modulePanel .vm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px}#modulePanel label{display:block;font-size:13px;margin:8px 0 4px}#modulePanel input,#modulePanel select,#modulePanel textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5ce;border-radius:8px;background:#fff;color:#183c30;font:inherit}#modulePanel textarea{min-height:76px}#modulePanel .vm-muted{color:#66756c}#modulePanel .vm-row{display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap}#modulePanel .vm-table{width:100%;border-collapse:collapse}#modulePanel .vm-table th,#modulePanel .vm-table td{padding:9px;border-bottom:1px solid #e2e8e2;text-align:left;font-size:13px}#modulePanel .vm-scroll{overflow-x:auto}#modulePanel .vm-stat{font-size:22px;font-weight:700;margin:7px 0 0}`;document.head.append(s);}

async function openModule(id){ selected=id; renderModules(); hideGoatFarm(); hideBilling(); hideModulePanel(); if(id==="goats"){showLegacy();await showGoatFarm();return;} if(id==="billing"){showLegacy();await showBilling();return;} hideLegacy(); appStyles(); const p=moduleHost();p.classList.remove("hidden"); if(!companyId){p.innerHTML='<p class="vm-muted">Business workspace is not configured.</p>';return;} if(id==="dashboard"){await renderDashboard();return;} if(id==="reports"){await renderReports();return;} await loadRecords(); renderCustomModule(); }

async function authState(session) {
  const incoming = session?.user || null;

  if (incoming && !isAllowedEmail(incoming.email)) {
    user = null;
    companyId = null;
    records = [];

    $("auth").classList.remove("hidden");
    $("workspace").classList.add("hidden");
    $("logout").classList.add("hidden");

    setAuthMessage("Access denied. This account is not authorized.");

    await supabaseClient.auth.signOut();
    return;
  }

  user = incoming;

  $("auth").classList.toggle("hidden", !!user);
  $("workspace").classList.toggle("hidden", !user);
  $("logout").classList.toggle("hidden", !user);

  if (user) {
    $("userEmail").textContent = user.email || "";

    await loadCompany();

    syncOfflineRecords();
  } else {
    companyId = null;
    records = [];
  }
}
async function loadCompany() {
  const cacheKey = "vesmora_company_" + user.id;

  const { data, error } = await supabaseClient
    .from("company_members")
    .select("company_id,role,companies(name)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error("Company loading:", error);

    const cachedCompany = localStorage.getItem(cacheKey);

    if (cachedCompany) {
      try {
        const saved = JSON.parse(cachedCompany);

        companyId = saved.company_id;

        if ($("companyTitle")) {
          $("companyTitle").textContent =
            saved.company_name || "VESMORA (Offline)";
        }

        await openModule(selected);
        return;
      } catch (e) {
        console.error("Offline company cache error:", e);
      }
    }

    if ($("records")) {
      $("records").textContent =
        "Cannot load workspace. Connect to the internet first.";
    }

    return;
  }

  if (!data) {
    localStorage.removeItem(cacheKey);
    companyId = null;

    if ($("companyTitle")) {
      $("companyTitle").textContent = "No business workspace";
    }

    if ($("records")) {
      $("records").innerHTML =
        '<p class="muted">Your account is not yet linked to a business workspace.</p>';
    }

    return;
  }

  companyId = data.company_id;

  const companyName = data.companies?.name || "VESMORA";

  localStorage.setItem(
    cacheKey,
    JSON.stringify({
      company_id: companyId,
      company_name: companyName
    })
  );

  if ($("companyTitle")) {
    $("companyTitle").textContent = companyName;
  }

  await openModule(selected);
}
async function loadRecords() {
  if (!companyId) return;

  let serverRecords = [];
  let pendingRecords = [];

  // Get records waiting for offline sync
  try {
    const offlineRecords = await getOfflineRecords();

    pendingRecords = offlineRecords.filter(record =>
      record.company_id === companyId &&
      record.module === selected &&
      record.created_by === user.id
    );
  } catch (error) {
    console.error("Offline records loading:", error);
  }

  // Get records from Supabase
  const { data, error } = await supabaseClient
    .from("business_records")
    .select("*")
    .eq("company_id", companyId)
    .eq("module", selected)
    .order("record_date", { ascending: false })
    .limit(300);

  if (error) {
    console.warn("Supabase records unavailable:", error);

    if (pendingRecords.length === 0) {
      moduleHost().innerHTML =
        `<p class="vm-muted">Could not load records: ${esc(error.message)}</p>`;
      records = [];
      return;
    }
  } else {
    serverRecords = data || [];
  }

  // Combine online and offline records without duplicate IDs
  const combined = new Map();

  serverRecords.forEach(record => {
    combined.set(record.id, record);
  });

  pendingRecords.forEach(record => {
    combined.set(record.id, record);
  });

  records = Array.from(combined.values()).sort((a, b) =>
    String(b.record_date || "").localeCompare(
      String(a.record_date || "")
    )
  );
}
function getRecordTitle(p){return p.name||p.batch_name||p.product_name||p.item_name||p.crop_name||p.customer||p.supplier||p.buyer||p.description||"Untitled record";}
function renderCustomModule(){const p=moduleHost(),name=MODULES.find(m=>m[0]===selected)?.[1]||selected,fields=MODULE_FIELDS[selected]||[];const total=records.reduce((a,r)=>a+Number(r.payload?.amount??r.payload?.order_value??r.payload?.sales_amount??r.payload?.cost??0),0);p.innerHTML=`<h2>${esc(name)}</h2><p class="vm-muted">Manage ${esc(name.toLowerCase())} records for your VESMORA workspace.</p><div class="vm-grid"><div class="vm-card"><small>Total records</small><div class="vm-stat">${records.length}</div></div><div class="vm-card"><small>Recorded value (₹)</small><div class="vm-stat">${money(total)}</div></div><div class="vm-card"><small>Latest entry</small><div class="vm-stat" style="font-size:16px">${esc(records[0]?.record_date||"—")}</div></div></div><div class="vm-row"><h3>Records</h3><button class="primary" id="vmAdd">+ Add ${esc(name.replace(/s$/,""))} record</button></div><div id="vmForm" class="vm-card hidden"></div><div class="vm-card"><div class="vm-row"><b>Saved records (${records.length})</b><input id="vmSearch" placeholder="Search records" style="max-width:240px"></div><div id="vmList"></div></div>`;$("vmAdd").onclick=()=>showCustomForm();$("vmSearch").oninput=renderCustomList;renderCustomList();}
function showCustomForm(){const box=$("vmForm"),fields=MODULE_FIELDS[selected]||[];box.classList.remove("hidden");box.innerHTML=`<h3>Add ${esc(MODULES.find(m=>m[0]===selected)?.[1]||"record")} record</h3><label>Record date *</label><input id="vmDate" type="date" value="${today()}"><div class="vm-grid">${fields.map(f=>{const [key,label,type,required,options]=f;let control;if(type==="textarea")control=`<textarea id="vm_${key}"></textarea>`;else if(type==="select")control=`<select id="vm_${key}"><option value="">Select</option>${(options||[]).map(o=>`<option>${esc(o)}</option>`).join("")}</select>`;else control=`<input id="vm_${key}" type="${type}" ${type==="number"?'step="any"':''}>`;return `<div><label>${esc(label)}${required?" *":""}</label>${control}</div>`;}).join("")}</div><p id="vmMessage" class="vm-muted"></p><div class="vm-tabs"><button class="primary" id="vmSave">Save record</button><button id="vmCancel">Cancel</button></div>`;$("vmSave").onclick=saveCustomRecord;$("vmCancel").onclick=()=>box.classList.add("hidden");}
// OFFLINE RECORD STORAGE
const VESMORA_DB_NAME = "vesmora_offline_db";
const VESMORA_STORE = "pending_records";

function openVesmoraDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(VESMORA_DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(VESMORA_STORE)) {
        db.createObjectStore(VESMORA_STORE, {
          keyPath: "id"
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveOfflineRecord(record) {
  const db = await openVesmoraDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(VESMORA_STORE, "readwrite");

    transaction.objectStore(VESMORA_STORE).put(record);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function syncOfflineRecords() {
  if (!navigator.onLine || !user || !companyId || vesmoraSyncRunning) {
    return;
  }

  vesmoraSyncRunning = true;

  try {
    const pending = await getOfflineRecords();

    for (const record of pending) {
      if (
        record.company_id !== companyId ||
        record.created_by !== user.id
      ) {
        continue;
      }

      const { error } = await supabaseClient
        .from("business_records")
        .upsert(record, {
          onConflict: "id",
          ignoreDuplicates: true
        });

      if (!error) {
        await deleteOfflineRecord(record.id);
      } else {
        console.error("Record sync failed:", error);
      }
    }

    if (
      selected !== "dashboard" &&
      selected !== "reports" &&
      selected !== "billing" &&
      selected !== "goats"
    ) {
      await loadRecords();
      renderCustomModule();
    }

  } catch (error) {
    console.error("VESMORA offline sync:", error);

  } finally {
    vesmoraSyncRunning = false;
  }
}

window.addEventListener("online", syncOfflineRecords);
window.addEventListener("focus", syncOfflineRecords);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncOfflineRecords();
});
async function saveCustomRecord() {
  const fields = MODULE_FIELDS[selected] || [];
  const payload = {};

  for (const f of fields) {
    const [key, label, type, required] = f;
    const el = $("vm_" + key);
    let value = el ? el.value.trim() : "";

    if (required && !value) {
      $("vmMessage").textContent =
        `Please enter ${label.toLowerCase()}.`;
      return;
    }

    if (type === "number") {
      value = value === "" ? null : Number(value);
    }

    payload[key] = value === "" ? null : value;
  }

  payload.name = getRecordTitle(payload);

  const record = {
    id: crypto.randomUUID(),
    company_id: companyId,
    module: selected,
    record_date: $("vmDate").value || today(),
    payload,
    created_by: user.id
  };

  // Save locally when offline
  if (!navigator.onLine) {
    try {
      await saveOfflineRecord(record);
      await loadRecords();
      renderCustomModule();

      $("vmMessage")?.textContent;
      return;
    } catch (error) {
      alert("Offline save failed: " + error.message);
      return;
    }
  }

  // Try saving to Supabase
  const { error } = await supabaseClient
    .from("business_records")
    .insert(record);

  if (error) {
    // Keep failed network saves locally
    const networkError =
      !navigator.onLine ||
      error.message?.toLowerCase().includes("fetch") ||
      error.message?.toLowerCase().includes("network");

    if (networkError) {
      try {
        await saveOfflineRecord(record);
        await loadRecords();
        renderCustomModule();
        return;
      } catch (offlineError) {
        alert("Could not save record: " + offlineError.message);
        return;
      }
    }

    $("vmMessage").textContent = error.message;
    return;
  }

  await loadRecords();
  renderCustomModule();
}
function renderCustomList(){const list=$("vmList");if(!list)return;const query=($("vmSearch")?.value||"").toLowerCase();const rows=records.filter(r=>JSON.stringify(r.payload||{}).toLowerCase().includes(query));if(!rows.length){list.innerHTML='<p class="vm-muted">No matching records yet. Add your first record above.</p>';return;}list.innerHTML=`<div class="vm-scroll"><table class="vm-table"><thead><tr><th>Date</th><th>Record</th><th>Details</th><th>Value</th><th></th></tr></thead><tbody>${rows.map(r=>{const p=r.payload||{},details=Object.entries(p).filter(([k,v])=>v!==null&&v!==""&&!['name','notes','amount','order_value','sales_amount','cost'].includes(k)).slice(0,3).map(([k,v])=>`${k.replace(/_/g," ")}: ${v}`).join(" · ");const value=p.amount??p.order_value??p.sales_amount??p.cost;return `<tr><td>${esc(r.record_date||"—")}</td><td><b>${esc(getRecordTitle(p))}</b>${p.notes?`<br><small>${esc(p.notes)}</small>`:""}</td><td>${esc(details||"—")}</td><td>${value===null||value===undefined?"—":money(value)}</td><td><button data-del="${esc(r.id)}">Delete</button></td></tr>`;}).join("")}</tbody></table></div>`;list.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>deleteRecord(b.dataset.del));}
async function deleteRecord(id){if(!user||!isAllowedEmail(user.email)){alert("Access denied.");return;}if(!confirm("Delete this record?"))return;const {error}=await supabaseClient.from("business_records").delete().eq("id",id).eq("company_id",companyId);if(error)alert(error.message);else{await loadRecords();if(selected==="reports")await renderReports();else renderCustomModule();}}
async function fetchAllBusinessRecords(){const {data,error}=await supabaseClient.from("business_records").select("module,record_date,payload").eq("company_id",companyId).order("record_date",{ascending:false}).limit(2000);if(error)throw error;return data||[];}
async function renderDashboard(){const p=moduleHost();p.innerHTML="<h2>Business dashboard</h2><p class='vm-muted'>A summary of activity recorded in your VESMORA workspace.</p><p>Loading business summary...</p>";try{const rows=await fetchAllBusinessRecords();const sales=rows.filter(r=>r.module==="sales"),expenses=rows.filter(r=>r.module==="expenses");const salesTotal=sales.reduce((a,r)=>a+Number(r.payload?.amount||0),0),expenseTotal=expenses.reduce((a,r)=>a+Number(r.payload?.amount||0),0);const count=id=>rows.filter(r=>r.module===id).length;p.innerHTML=`<h2>Business dashboard</h2><p class="vm-muted">A summary of activity recorded in your VESMORA workspace.</p><div class="vm-grid"><div class="vm-card"><small>Sales records</small><div class="vm-stat">${sales.length}</div><b>${money(salesTotal)}</b></div><div class="vm-card"><small>Expense records</small><div class="vm-stat">${expenses.length}</div><b>${money(expenseTotal)}</b></div><div class="vm-card"><small>Net recorded sales less expenses</small><div class="vm-stat">${money(salesTotal-expenseTotal)}</div></div><div class="vm-card"><small>Total business records</small><div class="vm-stat">${rows.length}</div></div></div><div class="vm-card"><h3>Module activity</h3><div class="vm-grid">${MODULES.filter(m=>!['dashboard','reports','billing','goats'].includes(m[0])).map(m=>`<div><b>${esc(m[1])}</b><div>${count(m[0])} records</div></div>`).join("")}</div></div><div class="vm-card"><h3>Quick access</h3><div class="vm-tabs">${MODULES.filter(m=>!['dashboard','reports'].includes(m[0])).map(m=>`<button data-go="${m[0]}">${m[2]} ${esc(m[1])}</button>`).join("")}</div></div>`;p.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>openModule(b.dataset.go));if($("salesCount"))$("salesCount").textContent=sales.length;if($("salesTotal"))$("salesTotal").textContent=money(salesTotal);if($("expenseTotal"))$("expenseTotal").textContent=money(expenseTotal);if($("netTotal"))$("netTotal").textContent=money(salesTotal-expenseTotal);}catch(e){p.innerHTML=`<p>Dashboard error: ${esc(e.message)}</p>`;}}
async function renderReports(){const p=moduleHost();p.innerHTML="<h2>Business reports</h2><p class='vm-muted'>Loading reports...</p>";try{const rows=await fetchAllBusinessRecords();const modules=[...new Set(rows.map(r=>r.module))];p.innerHTML=`<h2>Business reports</h2><p class="vm-muted">Summary of records currently saved in your workspace. Values are based on entries provided by you.</p><div class="vm-card"><div class="vm-scroll"><table class="vm-table"><thead><tr><th>Module</th><th>Records</th><th>Recorded value</th></tr></thead><tbody>${modules.map(id=>{const list=rows.filter(r=>r.module===id),value=list.reduce((a,r)=>a+Number(r.payload?.amount??r.payload?.order_value??r.payload?.sales_amount??r.payload?.cost??0),0);return `<tr><td>${esc(MODULES.find(m=>m[0]===id)?.[1]||id)}</td><td>${list.length}</td><td>${money(value)}</td></tr>`;}).join("")||'<tr><td colspan="3">No records available.</td></tr>'}</tbody></table></div></div><div class="vm-card"><h3>Recent business entries</h3>${rows.slice(0,30).map(r=>`<p>${esc(r.record_date)} · <b>${esc(MODULES.find(m=>m[0]===r.module)?.[1]||r.module)}</b> · ${esc(getRecordTitle(r.payload||{}))}</p>`).join("")||"No records yet."}</div>`;}catch(e){p.innerHTML=`<p>Reports error: ${esc(e.message)}</p>`;}}
async function loginWithCode(){const email=$("email").value.trim().toLowerCase(),code=$("password").value.trim();if(!isAllowedEmail(email)){setAuthMessage("This email address is not authorized.");return;}if(!/^\d{6}$/.test(code)){setAuthMessage("Enter your complete 6-digit access code.");return;}$("signin").disabled=true;setAuthMessage("Verifying your access code...");try{const {data,error}=await supabaseClient.functions.invoke("vesmora-login",{body:{email,code}});if(error){let message=error.message;try{const response=await error.context.json();message=response.error||message;}catch(_){}setAuthMessage(message);return;}if(!data?.success||!data?.token_hash){setAuthMessage(data?.error||"Login verification failed.");return;}const {data:sessionData,error:sessionError}=await supabaseClient.auth.verifyOtp({token_hash:data.token_hash,type:"magiclink"});if(sessionError){setAuthMessage(sessionError.message);return;}if(!isAllowedEmail(sessionData.user?.email)){await supabaseClient.auth.signOut();setAuthMessage("Unauthorized account.");return;}setAuthMessage("Login successful.");}catch(e){console.error(e);setAuthMessage("Unable to connect. Please try again.");}finally{$("signin").disabled=false;}}
// Billing module (existing billing tables and workflow)
let billingCustomers=[],billingInvoices=[],billingSettings=null,billingTab="overview";
function billingStyles(){if($("billingStyles"))return;const st=document.createElement("style");st.id="billingStyles";st.textContent=`#billingPanel{margin-top:18px;color:#183c30}#billingPanel .bill-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}#billingPanel button,#billingPanel input,#billingPanel select,#billingPanel textarea{font:inherit}#billingPanel .bill-tabs button,#billingPanel .bill-action{border:1px solid #cbd5ce;border-radius:9px;padding:9px 13px;background:#f6f5ef;color:#183c30;cursor:pointer}#billingPanel .bill-tabs button.active,#billingPanel .bill-primary{background:#245b45;color:white;border-color:#245b45}#billingPanel .bill-card{background:#fff;border:1px solid #dce4dc;border-radius:12px;padding:14px;margin:10px 0}#billingPanel .bill-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}#billingPanel label{display:block;font-size:13px;margin:8px 0 4px}#billingPanel input,#billingPanel select,#billingPanel textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5ce;border-radius:8px;background:white;color:#183c30}#billingPanel table{width:100%;border-collapse:collapse;margin:10px 0}#billingPanel th,#billingPanel td{padding:8px;border-bottom:1px solid #e2e8e2;text-align:left;font-size:13px}#billingPanel .muted{color:#66756c}#billingPanel .bill-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#billingPanel .bill-row>*{flex:1}`;document.head.append(st);}
function billingHost(){let p=$("billingPanel");if(!p){p=document.createElement("section");p.id="billingPanel";p.className="hidden";$("workspace").append(p);}return p;}
function hideBilling(){const p=$("billingPanel");if(p)p.classList.add("hidden");}
async function showBilling(){if(!companyId){alert("Business workspace is not configured.");return;}hideLegacy();billingStyles();billingHost().classList.remove("hidden");await loadBillingData();renderBilling();}
async function loadBillingData(){const [c,i,s]=await Promise.all([supabaseClient.from("billing_customers").select("*").eq("company_id",companyId).order("name"),supabaseClient.from("billing_invoices").select("*").eq("company_id",companyId).order("invoice_date",{ascending:false}).limit(100),supabaseClient.from("billing_settings").select("*").eq("company_id",companyId).maybeSingle()]);if(c.error||i.error||s.error){alert("Billing data error: "+(c.error||i.error||s.error).message);return;}billingCustomers=c.data||[];billingInvoices=i.data||[];billingSettings=s.data||null;}
function billEsc(v){return esc(v);}
function renderBilling(){const p=billingHost(),total=billingInvoices.reduce((a,x)=>a+Number(x.grand_total||0),0);p.innerHTML=`<h2>Billing & invoices</h2><p class="muted">Create invoices, record payments and track outstanding balances.</p><div class="bill-tabs">${["overview","new invoice","customers","invoices","settings"].map(t=>`<button class="${billingTab===t?"active":""}" data-tab="${t}">${t.replace(/^./,x=>x.toUpperCase())}</button>`).join("")}</div><div id="billContent"></div>`;p.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{billingTab=b.dataset.tab;renderBilling();});const c=$("billContent");
if(billingTab==="overview")c.innerHTML=`<div class="bill-grid"><div class="bill-card"><small>Invoices</small><h2>${billingInvoices.length}</h2></div><div class="bill-card"><small>Invoice value</small><h2>${money(total)}</h2></div><div class="bill-card"><small>Customers</small><h2>${billingCustomers.length}</h2></div></div><div class="bill-card"><h3>GST registration reminder</h3><p class="muted">Use non-GST bills until your GST registration is effective. Do not issue GST invoices before that date.</p><button class="bill-primary" id="billStart">Create new invoice</button></div>`;
else if(billingTab==="new invoice")c.innerHTML=`<div class="bill-card"><h3>Create invoice</h3><div class="bill-grid"><div><label>Invoice type</label><select id="biType"><option value="non_gst">Non-GST bill</option><option value="gst">GST tax invoice</option></select></div><div><label>Invoice date</label><input id="biDate" type="date" value="${today()}"></div><div><label>Due date</label><input id="biDue" type="date"></div><div><label>Existing customer</label><select id="biCustomer"><option value="">New / enter manually</option>${billingCustomers.map(x=>`<option value="${x.id}">${billEsc(x.name)}</option>`).join("")}</select></div><div><label>Customer name *</label><input id="biName"></div><div><label>Customer phone</label><input id="biPhone"></div></div><h3>Items</h3><div id="biItems"><div class="bill-grid bill-item"><div><label>Item / service *</label><input class="itName"></div><div><label>Qty</label><input class="itQty" type="number" min="0.001" step="0.001" value="1"></div><div><label>Unit price (₹)</label><input class="itPrice" type="number" min="0" step="0.01" value="0"></div><div><label>GST %</label><select class="itGst"><option>0</option><option>5</option><option>12</option><option>18</option><option>28</option></select></div></div></div><button class="bill-action" id="biAdd">+ Add item</button><label>Notes</label><textarea id="biNotes"></textarea><p id="biMsg" class="muted"></p><button class="bill-primary" id="biSave">Save invoice</button></div>`;
else if(billingTab==="customers")c.innerHTML=`<div class="bill-card"><h3>Add customer</h3><div class="bill-grid"><div><label>Name *</label><input id="bcName"></div><div><label>Phone</label><input id="bcPhone"></div><div><label>Email</label><input id="bcEmail"></div><div><label>GSTIN</label><input id="bcGstin"></div><div><label>State</label><input id="bcState"></div></div><label>Address</label><textarea id="bcAddress"></textarea><button class="bill-primary" id="bcSave">Save customer</button></div><div class="bill-card"><h3>Customers</h3>${billingCustomers.map(x=>`<p><b>${billEsc(x.name)}</b> · ${billEsc(x.phone||"")} · ${billEsc(x.state||"")}</p>`).join("")||"No customers added yet."}</div>`;
else if(billingTab==="invoices")c.innerHTML=`<div class="bill-card"><h3>Invoices</h3><div class="vm-scroll"><table><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Total</th><th>Status</th><th>Actions</th></tr></thead><tbody>${billingInvoices.map(x=>`<tr><td>${billEsc(x.invoice_number)}</td><td>${billEsc(x.invoice_date)}</td><td>${billEsc(x.customer_name)}</td><td>${money(x.grand_total)}</td><td>${billEsc(x.status)}</td><td><button data-print="${x.id}">Print</button> <button data-pay="${x.id}">Record payment</button></td></tr>`).join("")||'<tr><td colspan="6">No invoices created yet.</td></tr>'}</tbody></table></div></div>`;
else c.innerHTML=`<div class="bill-card"><h3>Business invoice settings</h3><div class="bill-grid"><div><label>Business name</label><input id="bsName" value="${billEsc(billingSettings?.business_name||"VESMORA")}"></div><div><label>Phone</label><input id="bsPhone" value="${billEsc(billingSettings?.phone||"")}"></div><div><label>Email</label><input id="bsEmail" value="${billEsc(billingSettings?.email||"")}"></div><div><label>GSTIN (leave blank until active)</label><input id="bsGstin" value="${billEsc(billingSettings?.gstin||"")}"></div><div><label>State</label><input id="bsState" value="${billEsc(billingSettings?.state||"")}"></div><div><label>Invoice prefix</label><input id="bsPrefix" value="${billEsc(billingSettings?.invoice_prefix||"VES")}"></div><div><label>UPI ID</label><input id="bsUpi" value="${billEsc(billingSettings?.upi_id||"")}"></div><div><label>UPI payee name</label><input id="bsPayee" value="${billEsc(billingSettings?.upi_payee_name||"")}"></div></div><label>Business address</label><textarea id="bsAddress">${billEsc(billingSettings?.business_address||"")}</textarea><button class="bill-action bill-primary" id="bsSave">Save settings</button></div>`;
if($("billStart"))$("billStart").onclick=()=>{billingTab="new invoice";renderBilling();};if($("bcSave"))$("bcSave").onclick=saveBillingCustomer;if($("biAdd"))$("biAdd").onclick=()=>{const d=document.createElement("div");d.className="bill-grid bill-item";d.innerHTML='<div><label>Item / service *</label><input class="itName"></div><div><label>Qty</label><input class="itQty" type="number" min="0.001" step="0.001" value="1"></div><div><label>Unit price (₹)</label><input class="itPrice" type="number" min="0" step="0.01" value="0"></div><div><label>GST %</label><select class="itGst"><option>0</option><option>5</option><option>12</option><option>18</option><option>28</option></select></div>';$("biItems").append(d);};if($("biCustomer"))$("biCustomer").onchange=e=>{const x=billingCustomers.find(z=>z.id===e.target.value);if(x){$("biName").value=x.name;$("biPhone").value=x.phone||"";}};if($("biSave"))$("biSave").onclick=saveBillingInvoice;if($("bsSave"))$("bsSave").onclick=saveBillingSettings;c.querySelectorAll("[data-print]").forEach(b=>b.onclick=()=>printBillingInvoice(b.dataset.print));c.querySelectorAll("[data-pay]").forEach(b=>b.onclick=()=>recordBillingPayment(b.dataset.pay));}
async function saveBillingCustomer(){const name=$("bcName").value.trim();if(!name)return alert("Enter customer name.");const row={company_id:companyId,name,phone:$("bcPhone").value.trim(),email:$("bcEmail").value.trim(),gstin:$("bcGstin").value.trim(),state:$("bcState").value.trim(),address:$("bcAddress").value.trim(),created_by:user.id};const {error}=await supabaseClient.from("billing_customers").insert(row);if(error)return alert(error.message);await loadBillingData();renderBilling();}
async function saveBillingSettings(){const row={company_id:companyId,business_name:$("bsName").value.trim()||"VESMORA",phone:$("bsPhone").value.trim(),email:$("bsEmail").value.trim(),gstin:$("bsGstin").value.trim()||null,state:$("bsState").value.trim(),invoice_prefix:$("bsPrefix").value.trim()||"VES",upi_id:$("bsUpi").value.trim(),upi_payee_name:$("bsPayee").value.trim(),business_address:$("bsAddress").value.trim()};const q=billingSettings?supabaseClient.from("billing_settings").update(row).eq("company_id",companyId):supabaseClient.from("billing_settings").insert(row);const {error}=await q;if(error)return alert(error.message);await loadBillingData();alert("Settings saved.");}
async function saveBillingInvoice(){const msg=$("biMsg"),type=$("biType").value,name=$("biName").value.trim();if(!name){msg.textContent="Enter customer name.";return;}if(type==="gst"&&!billingSettings?.gstin){msg.textContent="Add your active GSTIN in Settings before issuing a GST invoice.";return;}if(type==="gst"){msg.textContent="Confirm your GST registration is effective and tax details are correct before issuing.";if(!confirm("Is your GST registration effective and are the GST details correct?"))return;}const items=[...document.querySelectorAll(".bill-item")].map(e=>({name:e.querySelector(".itName").value.trim(),qty:Number(e.querySelector(".itQty").value||0),price:Number(e.querySelector(".itPrice").value||0),rate:type==="gst"?Number(e.querySelector(".itGst").value||0):0}));if(!items.length||items.some(x=>!x.name||x.qty<=0||x.price<0)){msg.textContent="Enter valid item names, quantities and prices.";return;}const subtotal=items.reduce((a,x)=>a+x.qty*x.price,0);const customer=billingCustomers.find(x=>x.id===$("biCustomer").value);const sameState=customer?customer.state===billingSettings?.state:true;let cgst=0,sgst=0,igst=0;const itemRows=items.map(x=>{const taxable=x.qty*x.price,tax=taxable*x.rate/100,c=type==="gst"&&sameState?tax/2:0,g=type==="gst"&&sameState?tax/2:0,i=type==="gst"&&!sameState?tax:0;cgst+=c;sgst+=g;igst+=i;return {...x,taxable,c,g,i,total:taxable+tax};});const next=billingInvoices.length+1,prefix=billingSettings?.invoice_prefix||"VES",invoiceNumber=`${prefix}-${new Date().getFullYear()}-${String(next).padStart(4,"0")}`;const invoice={company_id:companyId,customer_id:customer?.id||null,invoice_number:invoiceNumber,invoice_type:type,invoice_date:$("biDate").value,due_date:$("biDue").value||null,customer_name:name,customer_phone:$("biPhone").value.trim(),customer_address:customer?.address||null,customer_gstin:customer?.gstin||null,place_of_supply:customer?.state||null,subtotal,discount_total:0,taxable_total:subtotal,cgst_total:cgst,sgst_total:sgst,igst_total:igst,grand_total:subtotal+cgst+sgst+igst,notes:$("biNotes").value.trim(),status:"issued",created_by:user.id};const {data,error}=await supabaseClient.from("billing_invoices").insert(invoice).select().single();if(error){msg.textContent=error.message;return;}const rows=itemRows.map(x=>({company_id:companyId,invoice_id:data.id,product_name:x.name,quantity:x.qty,unit:"unit",unit_price:x.price,discount_amount:0,taxable_amount:x.taxable,gst_rate:x.rate,cgst_amount:x.c,sgst_amount:x.g,igst_amount:x.i,total_amount:x.total}));const ins=await supabaseClient.from("billing_invoice_items").insert(rows);if(ins.error){msg.textContent="Invoice saved, but item saving failed: "+ins.error.message;return;}await loadBillingData();billingTab="invoices";renderBilling();alert("Invoice created: "+invoiceNumber);}
async function recordBillingPayment(id){const amount=prompt("Payment amount (₹):");if(amount===null)return;const n=Number(amount);if(!Number.isFinite(n)||n<=0)return alert("Enter a valid amount.");const method=(prompt("Payment method: cash, upi, bank, other","upi")||"upi").toLowerCase();if(!["cash","upi","bank","other"].includes(method))return alert("Invalid payment method.");const {error}=await supabaseClient.from("billing_payments").insert({company_id:companyId,invoice_id:id,amount:n,payment_method:method,received_by:user.id});if(error)return alert(error.message);alert("Payment recorded.");}
async function printBillingInvoice(id){const inv=billingInvoices.find(x=>x.id===id);if(!inv)return;const [it,pay]=await Promise.all([supabaseClient.from("billing_invoice_items").select("*").eq("invoice_id",id).eq("company_id",companyId),supabaseClient.from("billing_payments").select("amount").eq("invoice_id",id).eq("company_id",companyId)]);if(it.error||pay.error)return alert((it.error||pay.error).message);const paid=(pay.data||[]).reduce((a,x)=>a+Number(x.amount),0),w=window.open("","_blank");if(!w)return alert("Allow pop-ups to print the invoice.");w.document.write(`<html><head><title>${billEsc(inv.invoice_number)}</title><style>body{font:14px Arial;margin:35px;color:#222}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:8px;text-align:left}.right{text-align:right}</style></head><body><h1>${billEsc(billingSettings?.business_name||"VESMORA")}</h1><p>${billEsc(billingSettings?.business_address||"")}<br>${billEsc(billingSettings?.phone||"")} ${billEsc(billingSettings?.email||"")}<br>${inv.invoice_type==="gst"?"GSTIN: "+billEsc(billingSettings?.gstin||""):"NON-GST BILL"}</p><hr><h2>Invoice ${billEsc(inv.invoice_number)}</h2><p>Date: ${billEsc(inv.invoice_date)}<br>Bill to: ${billEsc(inv.customer_name)}<br>${billEsc(inv.customer_address||"")}</p><table><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Tax %</th><th>Total</th></tr>${(it.data||[]).map(x=>`<tr><td>${billEsc(x.product_name)}</td><td>${x.quantity}</td><td>${money(x.unit_price)}</td><td>${x.gst_rate}</td><td>${money(x.total_amount)}</td></tr>`).join("")}</table><h3 class="right">Total: ${money(inv.grand_total)}</h3><p>Paid: ${money(paid)}<br>Balance: ${money(Number(inv.grand_total)-paid)}</p><p>${billEsc(inv.notes||"")}</p><button onclick="window.print()">Print / Save as PDF</button></body></html>`);w.document.close();}

// Goat farming module: retains the existing goat_animals and goat_breeding tables.
let goatAnimals=[],goatTab="overview";
function goatStyles(){if($("goatStyles"))return;const s=document.createElement("style");s.id="goatStyles";s.textContent=`#goatPanel{margin-top:18px;color:#183c30}#goatPanel .goat-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}#goatPanel button{padding:10px 14px;border:1px solid #cbd5ce;border-radius:9px;cursor:pointer}#goatPanel .goat-tabs button{background:#f6f5ef;color:#183c30}#goatPanel .goat-tabs button.active,#goatPanel .goat-primary{background:#245b45;color:white}#goatPanel .goat-card{background:white;border:1px solid #dce4dc;border-radius:12px;padding:15px;margin:10px 0}#goatPanel .goat-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}#goatPanel label{display:block;margin:9px 0 4px;font-size:13px}#goatPanel input,#goatPanel select,#goatPanel textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5ce;border-radius:8px;background:white;color:#183c30}#goatPanel .goat-muted{color:#66756c}`;document.head.append(s);}
function goatHost(){let p=$("goatPanel");if(!p){p=document.createElement("section");p.id="goatPanel";p.className="hidden";$("workspace").append(p);}return p;}
function hideGoatFarm(){const p=$("goatPanel");if(p)p.classList.add("hidden");}
async function showGoatFarm(){if(!companyId){alert("Business workspace is not configured.");return;}hideLegacy();goatStyles();goatHost().classList.remove("hidden");await loadGoatData();}
async function loadGoatData(){const {data,error}=await supabaseClient.from("goat_animals").select("*").eq("company_id",companyId).order("animal_tag");if(error){goatHost().textContent="Goat data error: "+error.message;return;}goatAnimals=data||[];renderGoatFarm();}
function renderGoatFarm(){const p=goatHost(),does=goatAnimals.filter(x=>x.animal_type==="doe"&&x.status==="active").length,bucks=goatAnimals.filter(x=>x.animal_type==="buck"&&x.status==="active").length,kids=goatAnimals.filter(x=>x.animal_type==="kid"&&x.status==="active").length;p.innerHTML=`<h2>🐐 Goat Farm Management</h2><p class="goat-muted">Manage your herd, breeding, health, feeding and farm records.</p><div class="goat-tabs">${["overview","animals","breeding","health","feed","reports"].map(t=>`<button class="${goatTab===t?"active":""}" data-goattab="${t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join("")}</div><div id="goatContent"></div>`;p.querySelectorAll("[data-goattab]").forEach(b=>b.onclick=()=>{goatTab=b.dataset.goattab;renderGoatFarm();});const c=$("goatContent");
if(goatTab==="overview")c.innerHTML=`<div class="goat-grid"><div class="goat-card"><small>Female goats</small><h2>${does}</h2></div><div class="goat-card"><small>Male goats</small><h2>${bucks}</h2></div><div class="goat-card"><small>Kids</small><h2>${kids}</h2></div><div class="goat-card"><small>Total herd</small><h2>${goatAnimals.filter(x=>x.status==="active").length}</h2></div></div><div class="goat-card"><h3>Initial farm plan</h3><p>10 female goats + 1 breeding buck</p><p class="goat-muted">Planned starting capacity, not actual registered animals.</p><button class="goat-primary" id="goatOpenAnimals">Register animals</button></div>`;
else if(goatTab==="animals")c.innerHTML=`<div class="goat-card"><h3>Register a new animal</h3><div class="goat-grid"><div><label>Animal ID / Tag *</label><input id="gaTag" placeholder="e.g. GOAT-001"></div><div><label>Animal type *</label><select id="gaType"><option value="doe">Female goat</option><option value="buck">Male breeding goat</option><option value="kid">Kid</option></select></div><div><label>Breed</label><input id="gaBreed"></div><div><label>Date of birth</label><input id="gaDob" type="date"></div><div><label>Purchase date</label><input id="gaPurchaseDate" type="date"></div><div><label>Purchase price (₹)</label><input id="gaPrice" type="number" min="0"></div><div><label>Weight (kg)</label><input id="gaWeight" type="number" min="0" step="0.1"></div></div><label>Notes</label><textarea id="gaNotes"></textarea><p><button class="goat-primary" id="gaSave">Save animal</button></p><p id="gaMessage" class="goat-muted"></p></div><div class="goat-card"><h3>Animal register (${goatAnimals.length})</h3><div id="goatAnimalList"></div></div>`;
else if(goatTab==="breeding"){const doeOptions=goatAnimals.filter(a=>a.animal_type==="doe"&&a.status==="active").map(a=>`<option value="${a.id}">${esc(a.animal_tag)}</option>`).join(""),buckOptions=goatAnimals.filter(a=>a.animal_type==="buck"&&a.status==="active").map(a=>`<option value="${a.id}">${esc(a.animal_tag)}</option>`).join("");c.innerHTML=`<div class="goat-card"><h3>Record mating</h3><label>Female goat (Doe) *</label><select id="gbDoe"><option value="">Select female goat</option>${doeOptions}</select><label>Male goat (Buck)</label><select id="gbBuck"><option value="">Select buck</option>${buckOptions}</select><label>Mating date</label><input id="gbMating" type="date"><label>Expected kidding date</label><input id="gbExpected" type="date"><label>Actual kidding date</label><input id="gbActual" type="date"><label>Number of kids born</label><input id="gbKids" type="number" min="0" value="0"><label>Notes</label><textarea id="gbNotes"></textarea><button class="goat-primary" id="gbSave">Save breeding record</button><p id="gbMessage"></p></div><div class="goat-card"><h3>Breeding history</h3><div id="gbHistory">Loading...</div></div>`;$("gbSave").onclick=async()=>{const doe=$("gbDoe").value;if(!doe){$("gbMessage").textContent="Please select a female goat.";return;}const {error}=await supabaseClient.from("goat_breeding").insert({company_id:companyId,doe_id:doe,buck_id:$("gbBuck").value||null,mating_date:$("gbMating").value||null,expected_kidding_date:$("gbExpected").value||null,actual_kidding_date:$("gbActual").value||null,kids_born:Number($("gbKids").value||0),notes:$("gbNotes").value.trim()||null,created_by:user.id});if(error){$("gbMessage").textContent=error.message;return;}$("gbMessage").textContent="Breeding record saved.";loadGoatBreedingHistory();};loadGoatBreedingHistory();}
else c.innerHTML=`<div class="goat-card"><h3>${goatTab[0].toUpperCase()+goatTab.slice(1)}</h3><p class="goat-muted">This section is not connected to a dedicated database table yet. No health or feed entries are being saved in this section.</p></div>`;
if(goatTab==="overview")$("goatOpenAnimals").onclick=()=>{goatTab="animals";renderGoatFarm();};if(goatTab==="animals"){$("gaSave").onclick=saveGoatAnimal;$("goatAnimalList").innerHTML=goatAnimals.map(a=>`<div class="goat-card"><b>${esc(a.animal_tag)}</b><p>${esc(a.animal_type)} · ${esc(a.breed||"Breed not entered")}</p><p class="goat-muted">Weight: ${a.weight_kg??"—"} kg · Status: ${esc(a.status)}</p></div>`).join("")||"<p>No animals registered yet.</p>";}}
async function saveGoatAnimal(){const tag=$("gaTag").value.trim();if(!tag){$("gaMessage").textContent="Enter an animal ID.";return;}const row={company_id:companyId,animal_tag:tag,animal_type:$("gaType").value,breed:$("gaBreed").value.trim()||null,date_of_birth:$("gaDob").value||null,purchase_date:$("gaPurchaseDate").value||null,purchase_price:Number($("gaPrice").value||0),weight_kg:$("gaWeight").value?Number($("gaWeight").value):null,notes:$("gaNotes").value.trim()||null,created_by:user.id};const {error}=await supabaseClient.from("goat_animals").insert(row);if(error){$("gaMessage").textContent=error.message;return;}goatTab="animals";await loadGoatData();}
async function loadGoatBreedingHistory(){const box=$("gbHistory");if(!box)return;const {data,error}=await supabaseClient.from("goat_breeding").select("*").eq("company_id",companyId).order("mating_date",{ascending:false});if(error){box.textContent=error.message;return;}box.innerHTML=(data||[]).map(r=>{const doe=goatAnimals.find(a=>a.id===r.doe_id),buck=goatAnimals.find(a=>a.id===r.buck_id);return `<div class="goat-card"><b>Doe: ${esc(doe?.animal_tag||"Unknown")}</b><p>Buck: ${esc(buck?.animal_tag||"Not recorded")}</p><p>Mating: ${esc(r.mating_date||"—")}</p><p>Expected kidding: ${esc(r.expected_kidding_date||"—")}</p><p>Actual kidding: ${esc(r.actual_kidding_date||"—")}</p><p>Kids born: ${Number(r.kids_born||0)}</p></div>`;}).join("")||"No breeding records yet.";}

async function init(){if(!configured()){showSetup();return;}if(!window.supabase?.createClient){showSetup();if($("setupNotice"))$("setupNotice").textContent="Could not load Supabase client. Check your internet connection and script tags.";return;}supabaseClient=window.supabase.createClient(window.VESMORA_CONFIG.SUPABASE_URL,window.VESMORA_CONFIG.SUPABASE_ANON_KEY);setupLoginScreen();$("password").value = "";
$("password").setAttribute("autocomplete", "one-time-code");

const rememberedEmail = localStorage.getItem("vesmora_remembered_email");
if (rememberedEmail) $("email").value = rememberedEmail;

$("rememberEmail").onchange = () => {
  if (!$("rememberEmail").checked) {
    localStorage.removeItem("vesmora_remembered_email");
  } else {
    localStorage.setItem("vesmora_remembered_email", $("email").value.trim());
  }
};

$("email").addEventListener("input", () => {
  if ($("rememberEmail").checked) {
    localStorage.setItem("vesmora_remembered_email", $("email").value.trim());
  }
});

$("signin").onclick=loginWithCode;if($("signup")){$("signup").classList.add("hidden");$("signup").disabled=true;$("signup").onclick=null;}$("logout").onclick=async()=>{const {error}=await supabaseClient.auth.signOut();if(error)setAuthMessage(error.message);};if($("addRecord"))$("addRecord").onclick=()=>openModule(selected);if($("cancelRecord"))$("cancelRecord").onclick=()=>closeForm();if($("saveRecord"))$("saveRecord").onclick=()=>saveRecord();if($("refresh"))$("refresh").onclick=()=>openModule(selected);renderModules();const {data,error}=await supabaseClient.auth.getSession();if(error){showSetup();return;}await authState(data.session);supabaseClient.auth.onAuthStateChange((_event,session)=>setTimeout(()=>authState(session),0));}
function closeForm(){if($("recordForm"))$("recordForm").classList.add("hidden");}
async function saveRecord(){alert("Use the Add record form inside the selected business module.");}
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(e=>console.error(e)));
init();
