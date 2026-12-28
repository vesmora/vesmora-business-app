
/* VESMORA BUSINESS MANAGEMENT APP */

// ==========================================
// 1. SUPABASE CONFIGURATION
// ==========================================

window.VESMORA_CONFIG = {
  SUPABASE_URL: "https://lkyuhgszrfndyqukcowh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_8kvP0FeHeYRzyJQboUn5-g_R5lw4z3S"
};

// ==========================================
// 2. AUTHORIZED ACCOUNTS
// ==========================================

const ALLOWED_EMAILS = [
  "harryyy0509@gmail.com",
  "vsmglobal5@gmail.com"
];

function isAllowedEmail(email) {
  return ALLOWED_EMAILS.includes(
    (email || "").trim().toLowerCase()
  );
}

// ==========================================
// 3. BUSINESS MODULES
// ==========================================

const MODULES = [
  ["dashboard", "Dashboard", "▦"],
  ["goats", "Goat farming", "🐐"],
  ["poultry", "Poultry farming", "🐓"],
  ["dairy", "Dairy & milk", "🥛"],
  ["crops", "Agriculture & crops", "🌱"],
  ["production", "Production", "⚙"],
  ["inventory", "Inventory & stock", "📦"],
  ["purchases", "Purchases", "🛒"],
  ["sales", "Sales", "₹"],
  ["expenses", "Expenses", "🧾"],
  ["customers", "Customers", "👥"],
  ["suppliers", "Suppliers", "🚚"],
  ["exports", "Export business", "🚢"],
  ["employees", "Employees", "🔐"],
  ["reports", "Reports", "📊"],
  ["billing", "Billing & invoices", "🧾"]
];

// ==========================================
// 4. APPLICATION STATE
// ==========================================

const $ = id => document.getElementById(id);

let supabaseClient = null;
let user = null;
let companyId = null;
let selected = "sales";
let records = [];

const money = n =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2
  }).format(Number(n) || 0);

const configured = () =>
  !!(
    window.VESMORA_CONFIG?.SUPABASE_URL &&
    window.VESMORA_CONFIG?.SUPABASE_ANON_KEY
  );

// ==========================================
// 5. MESSAGES
// ==========================================

function setAuthMessage(message) {
  $("authMsg").textContent = message;
}

function showSetup() {
  $("setupNotice").classList.remove("hidden");
  $("setupNotice").innerHTML =
    "<b>Setup required:</b> Check Supabase configuration, database schema and JavaScript CDN connection.";
}

// ==========================================
// 6. LOGIN SCREEN
// ==========================================

function setupLoginScreen() {
  const codeInput = $("password");

  if (codeInput) {
    codeInput.type = "password";
    codeInput.placeholder = "Enter your 6-digit access code";
    codeInput.maxLength = 6;
    codeInput.inputMode = "numeric";
    codeInput.autocomplete = "off";

    codeInput.addEventListener("input", () => {
      codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
    });

    const label = document.querySelector('label[for="password"]');

    if (label) {
      label.textContent = "6-digit access code";
    }
  }

  // No public registration.
  if ($("signup")) {
    $("signup").classList.add("hidden");
    $("signup").disabled = true;
  }
}

// ==========================================
// 7. MODULE DISPLAY
// ==========================================

function moduleButton([id, name, ico]) {
  const b = document.createElement("button");

  b.className =
    "module" + (selected === id ? " active" : "");

  b.innerHTML = `<span>${ico}</span><b>${name}</b>`;

  b.onclick = () => {
  selected = id;
  renderModules();
  hideGoatFarm();

  if (id === "billing") {
    hideBilling();
    showBilling();
  } else if (id === "goats") {
    hideBilling();
    showGoatFarm();
  } else {
    hideBilling();
    loadRecords();
  }
};

  return b;
}

function renderModules() {
  $("modules").replaceChildren(
    ...MODULES
      .filter(m =>
        !["dashboard", "reports", "employees"].includes(m[0])
      )
      .map(moduleButton)
  );

  $("moduleTitle").textContent =
    MODULES.find(m => m[0] === selected)?.[1] || selected;
}

// ==========================================
// 8. AUTHENTICATION STATE
// ==========================================

async function authState(session) {
  const incomingUser = session?.user || null;

  if (incomingUser && !isAllowedEmail(incomingUser.email)) {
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

  user = incomingUser;

  $("auth").classList.toggle("hidden", !!user);
  $("workspace").classList.toggle("hidden", !user);
  $("logout").classList.toggle("hidden", !user);

  if (user) {
    $("userEmail").textContent = user.email || "";
    await loadCompany();
  } else {
    companyId = null;
    records = [];
  }
}

// ==========================================
// 9. LOAD BUSINESS WORKSPACE
// ==========================================

async function loadCompany() {
  const { data, error } = await supabaseClient
    .from("company_members")
    .select("company_id,role,companies(name)")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error(error);
    $("records").textContent = error.message;
    return;
  }

  if (!data) {
    companyId = null;

    $("companyTitle").textContent = "No business workspace";

    $("records").innerHTML =
      '<p class="muted">Your account is not yet linked to a business workspace.</p>';

    return;
  }

  companyId = data.company_id;

  $("companyTitle").textContent =
    data.companies?.name || "VESMORA";

  await loadRecords();
}

// ==========================================
// 10. LOAD RECORDS
// ==========================================

async function loadRecords() {
  if (!companyId) return;

  $("moduleTitle").textContent =
    MODULES.find(m => m[0] === selected)?.[1] || selected;

  const { data, error } = await supabaseClient
    .from("business_records")
    .select("*")
    .eq("company_id", companyId)
    .eq("module", selected)
    .order("record_date", { ascending: false })
    .limit(100);

  if (error) {
    $("records").textContent = error.message;
    return;
  }

  records = data || [];

  renderRecords();
  await updateStats();
}

// ==========================================
// 11. DISPLAY RECORDS
// ==========================================

function renderRecords() {
  if (!records.length) {
    $("records").innerHTML =
      '<p class="muted">No records yet. Select "Add record" to enter your first record.</p>';

    return;
  }

  $("records").replaceChildren(
    ...records.map(r => {
      const el = document.createElement("article");
      el.className = "record";

      const p = r.payload || {};

      el.innerHTML = `
        <div class="recordTop">
          <b></b>
          <span class="muted small"></span>
        </div>
        <div class="recordMeta"></div>
        <p class="muted small"></p>
        <button class="delete secondary">Delete</button>
      `;

      el.querySelector(".recordTop b").textContent =
        p.name || "Untitled record";

      el.querySelector(".recordTop span").textContent =
        r.record_date || "";

      el.querySelector(".recordMeta").textContent =
        `Qty: ${p.quantity ?? "—"} · Amount: ${money(p.amount)}`;

      el.querySelector("p").textContent = p.notes || "";

      el.querySelector(".delete").onclick =
        () => deleteRecord(r.id);

      return el;
    })
  );
}

// ==========================================
// 12. DASHBOARD STATISTICS
// ==========================================

async function updateStats() {
  const { data, error } = await supabaseClient
    .from("business_records")
    .select("module,payload")
    .eq("company_id", companyId);

  if (error) {
    console.error(error);
    return;
  }

  const rows = data || [];

  const sales = rows.filter(x => x.module === "sales");
  const expenses = rows.filter(x => x.module === "expenses");

  const st = sales.reduce(
    (a, x) => a + Number(x.payload?.amount || 0), 0
  );

  const ex = expenses.reduce(
    (a, x) => a + Number(x.payload?.amount || 0), 0
  );

  $("salesCount").textContent = sales.length;
  $("salesTotal").textContent = money(st);
  $("expenseTotal").textContent = money(ex);
  $("netTotal").textContent = money(st - ex);
}

// ==========================================
// 13. RECORD FORM
// ==========================================

function openForm() {
  $("recordForm").classList.remove("hidden");

  $("recordDate").value =
    new Date().toISOString().slice(0, 10);

  $("recordName").focus();
}

function closeForm() {
  $("recordForm").classList.add("hidden");

  [
    "recordName",
    "recordQty",
    "recordAmount",
    "recordNotes"
  ].forEach(id => {
    $(id).value = "";
  });

  $("formMsg").textContent = "";
}

// ==========================================
// 14. SAVE RECORD
// ==========================================

async function saveRecord() {
  if (!user || !isAllowedEmail(user.email)) {
    $("formMsg").textContent = "Access denied.";
    return;
  }

  if (!companyId) {
    $("formMsg").textContent =
      "Business workspace is not configured yet.";
    return;
  }

  const payload = {
    name: $("recordName").value.trim(),
    quantity: Number($("recordQty").value || 0),
    amount: Number($("recordAmount").value || 0),
    notes: $("recordNotes").value.trim()
  };

  if (!payload.name) {
    $("formMsg").textContent = "Enter a record title.";
    return;
  }

  const { error } = await supabaseClient
    .from("business_records")
    .insert({
      company_id: companyId,
      module: selected,
      record_date:
        $("recordDate").value ||
        new Date().toISOString().slice(0, 10),
      payload,
      created_by: user.id
    });

  if (error) {
    $("formMsg").textContent = error.message;
    return;
  }

  closeForm();
  await loadRecords();
}

// ==========================================
// 15. DELETE RECORD
// ==========================================

async function deleteRecord(id) {
  if (!user || !isAllowedEmail(user.email)) {
    alert("Access denied.");
    return;
  }

  if (!confirm("Delete this record?")) return;

  const { error } = await supabaseClient
    .from("business_records")
    .delete()
    .eq("id", id)
    .eq("company_id", companyId);

  if (error) {
    alert(error.message);
  } else {
    await loadRecords();
  }
}

// ==========================================
// 16. CUSTOM SIX-DIGIT CODE LOGIN
// ==========================================

async function loginWithCode() {
  const email = $("email").value.trim().toLowerCase();
  const code = $("password").value.trim();

  if (!isAllowedEmail(email)) {
    setAuthMessage("This email address is not authorized.");
    return;
  }

  if (!/^\d{6}$/.test(code)) {
    setAuthMessage("Enter your complete 6-digit access code.");
    return;
  }

  $("signin").disabled = true;
  setAuthMessage("Verifying your access code...");

  try {
    // Verify access code using the secure Edge Function.
    const { data, error } = await supabaseClient.functions.invoke(
      "vesmora-login",
      {
        body: {
          email,
          code
        }
      }
    );

    if (error) {
      let message = error.message;

      try {
        const response = await error.context.json();
        message = response.error || message;
      } catch (_) {}

      setAuthMessage(message);
      return;
    }

    if (!data?.success || !data?.token_hash) {
      setAuthMessage(data?.error || "Login verification failed.");
      return;
    }

    // Exchange the one-time token for a Supabase session.
    const { data: sessionData, error: sessionError } =
      await supabaseClient.auth.verifyOtp({
        token_hash: data.token_hash,
        type: "magiclink"
      });

    if (sessionError) {
      setAuthMessage(sessionError.message);
      return;
    }

    if (!isAllowedEmail(sessionData.user?.email)) {
      await supabaseClient.auth.signOut();
      setAuthMessage("Unauthorized account.");
      return;
    }

    setAuthMessage("Login successful.");

  } catch (error) {
    console.error(error);
    setAuthMessage("Unable to connect. Please try again.");
  } finally {
    $("signin").disabled = false;
  }
}

// ==========================================
// 17. INITIALIZE APPLICATION
// ==========================================

async function init() {
  if (!configured()) {
    showSetup();
    return;
  }

  if (!window.supabase?.createClient) {
    showSetup();

    $("setupNotice").textContent =
      "Could not load Supabase client. Check your internet connection and script tags.";

    return;
  }

  supabaseClient = window.supabase.createClient(
    window.VESMORA_CONFIG.SUPABASE_URL,
    window.VESMORA_CONFIG.SUPABASE_ANON_KEY
  );

  setupLoginScreen();

  $("signin").onclick = loginWithCode;

  // Public registration disabled.
  if ($("signup")) {
    $("signup").classList.add("hidden");
    $("signup").disabled = true;
    $("signup").onclick = null;
  }

  $("logout").onclick = async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      setAuthMessage(error.message);
    }
  };

  $("addRecord").onclick = openForm;
  $("cancelRecord").onclick = closeForm;
  $("saveRecord").onclick = saveRecord;
  $("refresh").onclick = loadRecords;

  renderModules();

  const { data, error } =
    await supabaseClient.auth.getSession();

  if (error) {
    showSetup();
    return;
  }

  await authState(data.session);

  supabaseClient.auth.onAuthStateChange(
    (_event, session) => {
      setTimeout(() => {
        authState(session);
      }, 0);
    }
  );
}

// ==========================================
// 18. SERVICE WORKER
// ==========================================

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(error => console.error(error));
  });
}

// ==========================================
// 19. START APPLICATION
// ==========================================

init();

// ==========================================
// 20. BILLING & INVOICES (integrated module)
// ==========================================
let billingCustomers = [];
let billingInvoices = [];
let billingSettings = null;
let billingTab = "overview";

function billingStyles() {
  if ($("billingStyles")) return;
  const st = document.createElement("style"); st.id = "billingStyles";
  st.textContent = `
  #billingPanel{margin-top:18px;color:var(--text,#183c30)} #billingPanel .bill-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
  #billingPanel button,#billingPanel input,#billingPanel select,#billingPanel textarea{font:inherit}
  #billingPanel .bill-tabs button,#billingPanel .bill-action{border:1px solid #cbd5ce;border-radius:9px;padding:9px 13px;background:#f6f5ef;color:#183c30;cursor:pointer}
  #billingPanel .bill-tabs button.active,#billingPanel .bill-primary{background:#245b45;color:white;border-color:#245b45}
  #billingPanel .bill-card{background:#fff;border:1px solid #dce4dc;border-radius:12px;padding:14px;margin:10px 0}
  #billingPanel .bill-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}
  #billingPanel label{display:block;font-size:13px;margin:8px 0 4px} #billingPanel input,#billingPanel select,#billingPanel textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5ce;border-radius:8px;background:white;color:#183c30}
  #billingPanel table{width:100%;border-collapse:collapse;margin:10px 0} #billingPanel th,#billingPanel td{padding:8px;border-bottom:1px solid #e2e8e2;text-align:left;font-size:13px}
  #billingPanel .muted{color:#66756c} #billingPanel .bill-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap} #billingPanel .bill-row>*{flex:1}
  `; document.head.append(st);
}
function billingHost() {
  let panel = $("billingPanel");
  if (!panel) { panel=document.createElement("section"); panel.id="billingPanel"; panel.className="hidden"; $("workspace").append(panel); }
  return panel;
}
function hideBilling(){ const p=$("billingPanel"); if(p)p.classList.add("hidden"); ["recordForm","records","addRecord","refresh"].forEach(id=>{const e=$(id);if(e)e.classList.remove("hidden")}); }
async function showBilling(){
  if(!companyId){alert("Business workspace is not configured.");return;}
  billingStyles(); const p=billingHost(); p.classList.remove("hidden");
  ["recordForm","records","addRecord","refresh"].forEach(id=>{const e=$(id);if(e)e.classList.add("hidden")});
  await loadBillingData(); renderBilling();
}
async function loadBillingData(){
  const [c,i,s] = await Promise.all([
    supabaseClient.from("billing_customers").select("*").eq("company_id",companyId).order("name"),
    supabaseClient.from("billing_invoices").select("*").eq("company_id",companyId).order("invoice_date",{ascending:false}).limit(100),
    supabaseClient.from("billing_settings").select("*").eq("company_id",companyId).maybeSingle()
  ]);
  if(c.error||i.error||s.error){alert("Billing data error: "+(c.error||i.error||s.error).message);return;}
  billingCustomers=c.data||[]; billingInvoices=i.data||[]; billingSettings=s.data||null;
}
function billEsc(v){return String(v??"").replace(/[&<>"']/g,x=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[x]));}
function renderBilling(){
 const p=billingHost(); const total=billingInvoices.reduce((a,x)=>a+Number(x.grand_total||0),0);
 p.innerHTML=`<h2>Billing & invoices</h2><p class="muted">Create invoices, record payments and track outstanding balances.</p>
 <div class="bill-tabs">${["overview","new invoice","customers","invoices","settings"].map(t=>`<button class="${billingTab===t?"active":""}" data-tab="${t}">${t.replace(/^./,x=>x.toUpperCase())}</button>`).join("")}</div><div id="billContent"></div>`;
 p.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{billingTab=b.dataset.tab;renderBilling()});
 const c=$("billContent");
 if(billingTab==="overview") c.innerHTML=`<div class="bill-grid"><div class="bill-card"><small>Invoices</small><h2>${billingInvoices.length}</h2></div><div class="bill-card"><small>Invoice value</small><h2>${money(total)}</h2></div><div class="bill-card"><small>Customers</small><h2>${billingCustomers.length}</h2></div></div><div class="bill-card"><b>GST note</b><p class="muted">Your GST registration is currently pending. Use non-GST bills until registration is effective. Do not issue GST tax invoices before then.</p></div><button class="bill-action bill-primary" id="billStart">Create invoice</button>`;
 else if(billingTab==="customers") c.innerHTML=`<div class="bill-card"><h3>Add customer</h3><div class="bill-grid"><div><label>Name *</label><input id="bcName"></div><div><label>Phone</label><input id="bcPhone"></div><div><label>Email</label><input id="bcEmail"></div><div><label>GSTIN</label><input id="bcGstin"></div><div><label>State</label><input id="bcState"></div></div><label>Address</label><textarea id="bcAddress"></textarea><p><button class="bill-action bill-primary" id="bcSave">Save customer</button></p></div><div class="bill-card"><h3>Customers (${billingCustomers.length})</h3>${billingCustomers.map(x=>`<p><b>${billEsc(x.name)}</b> · ${billEsc(x.phone||"")} · ${billEsc(x.gstin||"")}</p>`).join("")||"No customers yet."}</div>`;
 else if(billingTab==="new invoice") c.innerHTML=`<div class="bill-card"><h3>New invoice</h3><div class="bill-grid"><div><label>Invoice type</label><select id="biType"><option value="non_gst">Non-GST bill</option><option value="gst">GST invoice (only after registration is effective)</option></select></div><div><label>Customer</label><select id="biCustomer"><option value="">Walk-in / enter below</option>${billingCustomers.map(x=>`<option value="${x.id}">${billEsc(x.name)}</option>`).join("")}</select></div><div><label>Customer name *</label><input id="biName"></div><div><label>Phone</label><input id="biPhone"></div><div><label>Invoice date</label><input id="biDate" type="date" value="${new Date().toISOString().slice(0,10)}"></div><div><label>Due date</label><input id="biDue" type="date"></div></div><h4>Items</h4><div id="biItems"><div class="bill-grid bill-item"><div><label>Item / service *</label><input class="itName"></div><div><label>Qty</label><input class="itQty" type="number" min="0.001" step="0.001" value="1"></div><div><label>Unit price (₹)</label><input class="itPrice" type="number" min="0" step="0.01" value="0"></div><div><label>GST %</label><select class="itGst"><option>0</option><option>5</option><option>12</option><option>18</option><option>28</option></select></div></div></div><button class="bill-action" id="biAdd">+ Add item</button><label>Notes</label><textarea id="biNotes"></textarea><p class="muted">GST calculations are split into CGST/SGST or IGST using the configured business state and customer state. Verify tax treatment before issuing.</p><button class="bill-action bill-primary" id="biSave">Save & issue invoice</button><p id="biMsg" class="muted"></p></div>`;
 else if(billingTab==="invoices") c.innerHTML=`<div class="bill-card"><h3>Invoices</h3>${billingInvoices.map(x=>`<div class="bill-row" style="border-bottom:1px solid #ddd;padding:9px 0"><div><b>${billEsc(x.invoice_number)}</b><br><small>${billEsc(x.customer_name)} · ${billEsc(x.invoice_date)}</small></div><div>${money(x.grand_total)}</div><button class="bill-action" data-print="${x.id}">PDF / Print</button><button class="bill-action" data-pay="${x.id}">Add payment</button></div>`).join("")||"No invoices yet."}</div>`;
 else c.innerHTML=`<div class="bill-card"><h3>Business invoice settings</h3><div class="bill-grid"><div><label>Business name</label><input id="bsName" value="${billEsc(billingSettings?.business_name||"VESMORA")}"></div><div><label>Phone</label><input id="bsPhone" value="${billEsc(billingSettings?.phone||"")}"></div><div><label>Email</label><input id="bsEmail" value="${billEsc(billingSettings?.email||"")}"></div><div><label>GSTIN (leave blank until active)</label><input id="bsGstin" value="${billEsc(billingSettings?.gstin||"")}"></div><div><label>State</label><input id="bsState" value="${billEsc(billingSettings?.state||"")}"></div><div><label>Invoice prefix</label><input id="bsPrefix" value="${billEsc(billingSettings?.invoice_prefix||"VES")}"></div><div><label>UPI ID</label><input id="bsUpi" value="${billEsc(billingSettings?.upi_id||"")}"></div><div><label>UPI payee name</label><input id="bsPayee" value="${billEsc(billingSettings?.upi_payee_name||"")}"></div></div><label>Business address</label><textarea id="bsAddress">${billEsc(billingSettings?.business_address||"")}</textarea><button class="bill-action bill-primary" id="bsSave">Save settings</button></div>`;
 if($("billStart"))$("billStart").onclick=()=>{billingTab="new invoice";renderBilling()};
 if($("bcSave"))$("bcSave").onclick=saveBillingCustomer;
 if($("biAdd"))$("biAdd").onclick=()=>{const d=document.createElement("div");d.className="bill-grid bill-item";d.innerHTML='<div><label>Item / service *</label><input class="itName"></div><div><label>Qty</label><input class="itQty" type="number" min="0.001" step="0.001" value="1"></div><div><label>Unit price (₹)</label><input class="itPrice" type="number" min="0" step="0.01" value="0"></div><div><label>GST %</label><select class="itGst"><option>0</option><option>5</option><option>12</option><option>18</option><option>28</option></select></div>';$("biItems").append(d)};
 if($("biCustomer"))$("biCustomer").onchange=e=>{const x=billingCustomers.find(z=>z.id===e.target.value);if(x){$("biName").value=x.name;$("biPhone").value=x.phone||""}};
 if($("biSave"))$("biSave").onclick=saveBillingInvoice;
 if($("bsSave"))$("bsSave").onclick=saveBillingSettings;
 c.querySelectorAll("[data-print]").forEach(b=>b.onclick=()=>printBillingInvoice(b.dataset.print));
 c.querySelectorAll("[data-pay]").forEach(b=>b.onclick=()=>recordBillingPayment(b.dataset.pay));
}
async function saveBillingCustomer(){const name=$("bcName").value.trim();if(!name)return alert("Enter customer name.");const row={company_id:companyId,name,phone:$("bcPhone").value.trim(),email:$("bcEmail").value.trim(),gstin:$("bcGstin").value.trim(),state:$("bcState").value.trim(),address:$("bcAddress").value.trim(),created_by:user.id};const {error}=await supabaseClient.from("billing_customers").insert(row);if(error)return alert(error.message);await loadBillingData();renderBilling();}
async function saveBillingSettings(){const row={company_id:companyId,business_name:$("bsName").value.trim()||"VESMORA",phone:$("bsPhone").value.trim(),email:$("bsEmail").value.trim(),gstin:$("bsGstin").value.trim()||null,state:$("bsState").value.trim(),invoice_prefix:$("bsPrefix").value.trim()||"VES",upi_id:$("bsUpi").value.trim(),upi_payee_name:$("bsPayee").value.trim(),business_address:$("bsAddress").value.trim()};const q=billingSettings?supabaseClient.from("billing_settings").update(row).eq("company_id",companyId):supabaseClient.from("billing_settings").insert(row);const {error}=await q;if(error)return alert(error.message);await loadBillingData();alert("Settings saved.");}
async function saveBillingInvoice(){
 const msg=$("biMsg"),type=$("biType").value,name=$("biName").value.trim();if(!name){msg.textContent="Enter customer name.";return;}
 if(type==="gst"&&!billingSettings?.gstin){msg.textContent="Add your active GSTIN in Settings before issuing a GST invoice.";return;}
 if(type==="gst"){msg.textContent="Confirm your GST registration is effective and tax details are correct before issuing.";if(!confirm("Is your GST registration effective and are the GST details correct?"))return;}
 const items=[...document.querySelectorAll(".bill-item")].map(e=>({name:e.querySelector(".itName").value.trim(),qty:Number(e.querySelector(".itQty").value||0),price:Number(e.querySelector(".itPrice").value||0),rate:type==="gst"?Number(e.querySelector(".itGst").value||0):0}));if(!items.length||items.some(x=>!x.name||x.qty<=0||x.price<0)){msg.textContent="Enter valid item names, quantities and prices.";return;}
 const subtotal=items.reduce((a,x)=>a+x.qty*x.price,0);const sameState=($("biCustomer").value?billingCustomers.find(x=>x.id===$("biCustomer").value)?.state===billingSettings?.state:true);let cgst=0,sgst=0,igst=0;
 const itemRows=items.map(x=>{const taxable=x.qty*x.price;const tax=taxable*x.rate/100;const c=type==="gst"&&sameState?tax/2:0,g=type==="gst"&&sameState?tax/2:0,i=type==="gst"&&!sameState?tax:0;cgst+=c;sgst+=g;igst+=i;return {...x,taxable,c,g,i,total:taxable+tax}});
 const next= billingInvoices.length+1;const prefix=billingSettings?.invoice_prefix||"VES";const invoiceNumber=`${prefix}-${new Date().getFullYear()}-${String(next).padStart(4,"0")}`;
 const customer=billingCustomers.find(x=>x.id===$("biCustomer").value);const invoice={company_id:companyId,customer_id:customer?.id||null,invoice_number:invoiceNumber,invoice_type:type,invoice_date:$("biDate").value, due_date:$("biDue").value||null,customer_name:name,customer_phone:$("biPhone").value.trim(),customer_address:customer?.address||null,customer_gstin:customer?.gstin||null,place_of_supply:customer?.state||null,subtotal,discount_total:0,taxable_total:subtotal,cgst_total:cgst,sgst_total:sgst,igst_total:igst,grand_total:subtotal+cgst+sgst+igst,notes:$("biNotes").value.trim(),status:"issued",created_by:user.id};
 const {data,error}=await supabaseClient.from("billing_invoices").insert(invoice).select().single();if(error){msg.textContent=error.message;return;}
 const rows=itemRows.map(x=>({company_id:companyId,invoice_id:data.id,product_name:x.name,quantity:x.qty,unit:"unit",unit_price:x.price,discount_amount:0,taxable_amount:x.taxable,gst_rate:x.rate,cgst_amount:x.c,sgst_amount:x.g,igst_amount:x.i,total_amount:x.total}));const ins=await supabaseClient.from("billing_invoice_items").insert(rows);if(ins.error){msg.textContent="Invoice saved, but item saving failed: "+ins.error.message;return;}
 await loadBillingData();billingTab="invoices";renderBilling();alert("Invoice created: "+invoiceNumber);
}
async function recordBillingPayment(id){const amount=prompt("Payment amount (₹):");if(amount===null)return;const n=Number(amount);if(!Number.isFinite(n)||n<=0)return alert("Enter a valid amount.");const method=(prompt("Payment method: cash, upi, bank, other","upi")||"upi").toLowerCase();if(!["cash","upi","bank","other"].includes(method))return alert("Invalid payment method.");const {error}=await supabaseClient.from("billing_payments").insert({company_id:companyId,invoice_id:id,amount:n,payment_method:method,received_by:user.id});if(error)return alert(error.message);alert("Payment recorded.");}
async function printBillingInvoice(id){const inv=billingInvoices.find(x=>x.id===id);if(!inv)return;const [it,pay]=await Promise.all([supabaseClient.from("billing_invoice_items").select("*").eq("invoice_id",id).eq("company_id",companyId),supabaseClient.from("billing_payments").select("amount").eq("invoice_id",id).eq("company_id",companyId)]);if(it.error||pay.error)return alert((it.error||pay.error).message);const paid=(pay.data||[]).reduce((a,x)=>a+Number(x.amount),0);const w=window.open("","_blank");if(!w)return alert("Allow pop-ups to print the invoice.");w.document.write(`<html><head><title>${billEsc(inv.invoice_number)}</title><style>body{font:14px Arial;margin:35px;color:#222}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:8px;text-align:left}.right{text-align:right}</style></head><body><h1>${billEsc(billingSettings?.business_name||"VESMORA")}</h1><p>${billEsc(billingSettings?.business_address||"")}<br>${billEsc(billingSettings?.phone||"")} ${billEsc(billingSettings?.email||"")}<br>${inv.invoice_type==="gst"?"GSTIN: "+billEsc(billingSettings?.gstin||""):"NON-GST BILL"}</p><hr><h2>Invoice ${billEsc(inv.invoice_number)}</h2><p>Date: ${billEsc(inv.invoice_date)}<br>Bill to: ${billEsc(inv.customer_name)}<br>${billEsc(inv.customer_address||"")}</p><table><tr><th>Item</th><th>Qty</th><th>Rate</th><th>Tax %</th><th>Total</th></tr>${(it.data||[]).map(x=>`<tr><td>${billEsc(x.product_name)}</td><td>${x.quantity}</td><td>${money(x.unit_price)}</td><td>${x.gst_rate}</td><td>${money(x.total_amount)}</td></tr>`).join("")}</table><h3 class="right">Total: ${money(inv.grand_total)}</h3><p>Paid: ${money(paid)}<br>Balance: ${money(Number(inv.grand_total)-paid)}</p><p>${billEsc(inv.notes||"")}</p><button onclick="window.print()">Print / Save as PDF</button></body></html>`);w.document.close();}
// ==========================================
// 21. GOAT FARMING MODULE
// ==========================================

let goatAnimals = [];
let goatTab = "overview";

function goatStyles() {
  if ($("goatStyles")) return;

  const s = document.createElement("style");
  s.id = "goatStyles";
  s.textContent = `
    #goatPanel { margin-top:18px; color:#183c30; }
    #goatPanel .goat-tabs {
      display:flex; gap:8px; flex-wrap:wrap; margin:15px 0;
    }
    #goatPanel button {
      padding:10px 14px; border:1px solid #cbd5ce;
      border-radius:9px; cursor:pointer;
    }
    #goatPanel .goat-tabs button {
      background:#f6f5ef; color:#183c30;
    }
    #goatPanel .goat-tabs button.active,
    #goatPanel .goat-primary {
      background:#245b45; color:white;
    }
    #goatPanel .goat-card {
      background:white; border:1px solid #dce4dc;
      border-radius:12px; padding:15px; margin:10px 0;
    }
    #goatPanel .goat-grid {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(150px,1fr));
      gap:10px;
    }
    #goatPanel label {
      display:block; margin:9px 0 4px; font-size:13px;
    }
    #goatPanel input,#goatPanel select,#goatPanel textarea {
      width:100%; box-sizing:border-box; padding:10px;
      border:1px solid #cbd5ce; border-radius:8px;
      background:white; color:#183c30;
    }
    #goatPanel .goat-muted { color:#66756c; }
  `;
  document.head.append(s);
}

function goatHost() {
  let p = $("goatPanel");

  if (!p) {
    p = document.createElement("section");
    p.id = "goatPanel";
    p.className = "hidden";
    $("workspace").append(p);
  }

  return p;
}

function hideGoatFarm() {
  const p = $("goatPanel");
  if (p) p.classList.add("hidden");
}
async function showGoatFarm() {
  if (!companyId) {
    alert("Business workspace is not configured.");
    return;
  }

  goatStyles();

  const p = goatHost();
  p.classList.remove("hidden");

  ["recordForm", "records", "addRecord", "refresh"]
    .forEach(id => {
      const e = $(id);
      if (e) e.classList.add("hidden");
    });

  await loadGoatData();
}

async function loadGoatData() {
  const { data, error } = await supabaseClient
    .from("goat_animals")
    .select("*")
    .eq("company_id", companyId)
    .order("animal_tag");

  if (error) {
    goatHost().textContent = "Goat data error: " + error.message;
    return;
  }

  goatAnimals = data || [];
  renderGoatFarm();
}

function renderGoatFarm() {
  const p = goatHost();

  const does = goatAnimals.filter(x =>
    x.animal_type === "doe" && x.status === "active"
  ).length;

  const bucks = goatAnimals.filter(x =>
    x.animal_type === "buck" && x.status === "active"
  ).length;

  const kids = goatAnimals.filter(x =>
    x.animal_type === "kid" && x.status === "active"
  ).length;

  p.innerHTML = `
    <h2>🐐 Goat Farm Management</h2>
    <p class="goat-muted">
      Manage your herd, breeding, health, feeding and farm records.
    </p>

    <div class="goat-tabs">
      ${["overview","animals","breeding","health","feed","reports"]
        .map(t => `
          <button class="${goatTab === t ? "active" : ""}"
            data-goattab="${t}">
            ${t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        `).join("")}
    </div>

    <div id="goatContent"></div>
  `;

  p.querySelectorAll("[data-goattab]").forEach(b => {
    b.onclick = () => {
      goatTab = b.dataset.goattab;
      renderGoatFarm();
    };
  });

  const c = $("goatContent");

  if (goatTab === "overview") {
    c.innerHTML = `
      <div class="goat-grid">
        <div class="goat-card">
          <small>Female goats</small><h2>${does}</h2>
        </div>
        <div class="goat-card">
          <small>Male goats</small><h2>${bucks}</h2>
        </div>
        <div class="goat-card">
          <small>Kids</small><h2>${kids}</h2>
        </div>
        <div class="goat-card">
          <small>Total herd</small><h2>${goatAnimals.filter(x => x.status === "active").length}</h2>
        </div>
      </div>

      <div class="goat-card">
        <h3>Initial farm plan</h3>
        <p>10 female goats + 1 breeding buck</p>
        <p class="goat-muted">
          This is your planned starting capacity, not actual registered animals.
        </p>
        <button class="goat-primary" id="goatOpenAnimals">
          Register animals
        </button>
      </div>
    `;

    $("goatOpenAnimals").onclick = () => {
      goatTab = "animals";
      renderGoatFarm();
    };
  }

  else if (goatTab === "animals") {
    c.innerHTML = `
      <div class="goat-card">
        <h3>Register a new animal</h3>

        <div class="goat-grid">
          <div>
            <label>Animal ID / Tag *</label>
            <input id="gaTag" placeholder="e.g. GOAT-001">
          </div>
          <div>
            <label>Animal type *</label>
            <select id="gaType">
              <option value="doe">Female goat</option>
              <option value="buck">Male breeding goat</option>
              <option value="kid">Kid</option>
            </select>
          </div>
          <div>
            <label>Breed</label>
            <input id="gaBreed" placeholder="Breed name">
          </div>
          <div>
            <label>Date of birth</label>
            <input id="gaDob" type="date">
          </div>
          <div>
            <label>Purchase date</label>
            <input id="gaPurchaseDate" type="date">
          </div>
          <div>
            <label>Purchase price (₹)</label>
            <input id="gaPrice" type="number" min="0">
          </div>
          <div>
            <label>Weight (kg)</label>
            <input id="gaWeight" type="number" min="0" step="0.1">
          </div>
        </div>

        <label>Notes</label>
        <textarea id="gaNotes"></textarea>

        <p>
          <button class="goat-primary" id="gaSave">
            Save animal
          </button>
        </p>
        <p id="gaMessage" class="goat-muted"></p>
      </div>

      <div class="goat-card">
        <h3>Animal register (${goatAnimals.length})</h3>
        <div id="goatAnimalList"></div>
      </div>
    `;

    $("gaSave").onclick = saveGoatAnimal;

    $("goatAnimalList").innerHTML =
      goatAnimals.map(a => `
        <div class="goat-card">
          <b>${goatEscape(a.animal_tag)}</b>
          <p>${goatEscape(a.animal_type)} · ${goatEscape(a.breed || "Breed not entered")}</p>
          <p class="goat-muted">
            Weight: ${a.weight_kg ?? "—"} kg ·
            Status: ${goatEscape(a.status)}
          </p>
        </div>
      `).join("") || "<p>No animals registered yet.</p>";
  }

 else if (goatTab === "breeding") {
  const doeOptions = goatAnimals
    .filter(a => a.animal_type === "doe" && a.status === "active")
    .map(a => `<option value="${a.id}">${goatEscape(a.animal_tag)}</option>`)
    .join("");

  const buckOptions = goatAnimals
    .filter(a => a.animal_type === "buck" && a.status === "active")
    .map(a => `<option value="${a.id}">${goatEscape(a.animal_tag)}</option>`)
    .join("");

  c.innerHTML = `
    <div class="goat-card">
      <h3>Record mating</h3>

      <label>Female goat (Doe) *</label>
      <select id="gbDoe">
        <option value="">Select female goat</option>
        ${doeOptions}
      </select>

      <label>Male goat (Buck)</label>
      <select id="gbBuck">
        <option value="">Select buck</option>
        ${buckOptions}
      </select>

      <label>Mating date</label>
      <input id="gbMating" type="date">

      <label>Expected kidding date</label>
      <input id="gbExpected" type="date">

      <label>Actual kidding date</label>
      <input id="gbActual" type="date">

      <label>Number of kids born</label>
      <input id="gbKids" type="number" min="0" value="0">

      <label>Notes</label>
      <textarea id="gbNotes"></textarea>

      <button class="goat-primary" id="gbSave">Save breeding record</button>
      <p id="gbMessage"></p>
    </div>

    <div class="goat-card">
      <h3>Breeding history</h3>
      <div id="gbHistory">Loading...</div>
    </div>
  `;

  $("gbSave").onclick = async () => {
    const doe = $("gbDoe").value;

    if (!doe) {
      $("gbMessage").textContent = "Please select a female goat.";
      return;
    }

    const { error } = await supabaseClient
      .from("goat_breeding")
      .insert({
        company_id: companyId,
        doe_id: doe,
        buck_id: $("gbBuck").value || null,
        mating_date: $("gbMating").value || null,
        expected_kidding_date: $("gbExpected").value || null,
        actual_kidding_date: $("gbActual").value || null,
        kids_born: Number($("gbKids").value || 0),
        notes: $("gbNotes").value.trim() || null,
        created_by: user.id
      });

    if (error) {
      $("gbMessage").textContent = error.message;
      return;
    }

    $("gbMessage").textContent = "Breeding record saved!";
    loadGoatBreedingHistory();
  };

  loadGoatBreedingHistory();
}

else {
  c.innerHTML = `
    <div class="goat-card">
      <h3>${goatTab.charAt(0).toUpperCase() + goatTab.slice(1)}</h3>
      <p class="goat-muted">
        This section will be connected to its dedicated records next.
      </p>
    </div>
  `;
}
}

function goatEscape(v) {
  return String(v ?? "").replace(/[&<>"']/g, x => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",
    '"':"&quot;","'":"&#39;"
  }[x]));
}

async function saveGoatAnimal() {
  const tag = $("gaTag").value.trim();

  if (!tag) {
    $("gaMessage").textContent = "Enter an animal ID.";
    return;
  }

  const row = {
    company_id: companyId,
    animal_tag: tag,
    animal_type: $("gaType").value,
    breed: $("gaBreed").value.trim() || null,
    date_of_birth: $("gaDob").value || null,
    purchase_date: $("gaPurchaseDate").value || null,
    purchase_price: Number($("gaPrice").value || 0),
    weight_kg: $("gaWeight").value
      ? Number($("gaWeight").value) : null,
    notes: $("gaNotes").value.trim() || null,
    created_by: user.id
  };

  const { error } = await supabaseClient
    .from("goat_animals")
    .insert(row);

  if (error) {
    $("gaMessage").textContent = error.message;
    return;
  }

  goatTab = "animals";
  await loadGoatData();
}
async function loadGoatBreedingHistory() {
  const box = $("gbHistory");
  if (!box) return;

  const { data, error } = await supabaseClient
    .from("goat_breeding")
    .select("*")
    .eq("company_id", companyId)
    .order("mating_date", { ascending: false });

  if (error) {
    box.textContent = error.message;
    return;
  }

  box.innerHTML = (data || []).map(r => {
    const doe = goatAnimals.find(a => a.id === r.doe_id);
    const buck = goatAnimals.find(a => a.id === r.buck_id);

    return `
      <div class="goat-card">
        <b>Doe: ${goatEscape(doe?.animal_tag || "Unknown")}</b>
        <p>Buck: ${goatEscape(buck?.animal_tag || "Not recorded")}</p>
        <p>Mating: ${goatEscape(r.mating_date || "—")}</p>
        <p>Expected kidding: ${goatEscape(r.expected_kidding_date || "—")}</p>
        <p>Actual kidding: ${goatEscape(r.actual_kidding_date || "—")}</p>
        <p>Kids born: ${r.kids_born}</p>
      </div>
    `;
  }).join("") || "No breeding records yet.";
}
