
/* VESMORA BUSINESS MANAGEMENT APP */

// Supabase configuration
window.VESMORA_CONFIG = {
  SUPABASE_URL: "https://lkyuhgszrfndyqukcowh.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_8kvP0FeHeYRzyJQboUn5-g_R5lw4z3S"
};

// Business modules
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
  ["reports", "Reports", "📊"]
];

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

function showSetup() {
  $("setupNotice").classList.remove("hidden");
  $("setupNotice").innerHTML =
    '<b>Setup required:</b> Check your Supabase configuration, database schema and JavaScript CDN connection. See README.';
}

function setAuthMessage(message) {
  $("authMsg").textContent = message;
}

function moduleButton([id, name, ico]) {
  const b = document.createElement("button");
  b.className = "module" + (selected === id ? " active" : "");
  b.innerHTML = `<span>${ico}</span><b>${name}</b>`;

  b.onclick = () => {
    selected = id;
    renderModules();
    loadRecords();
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

async function authState(session) {
  user = session?.user || null;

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
      '<p class="muted">Your account is not yet linked to a business. Create your first business workspace using the database setup instructions.</p>';
    return;
  }

  companyId = data.company_id;
  $("companyTitle").textContent =
    data.companies?.name || "VESMORA";

  await loadRecords();
}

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

function openForm() {
  $("recordForm").classList.remove("hidden");
  $("recordDate").value =
    new Date().toISOString().slice(0, 10);
  $("recordName").focus();
}

function closeForm() {
  $("recordForm").classList.add("hidden");

  ["recordName", "recordQty", "recordAmount", "recordNotes"]
    .forEach(id => $(id).value = "");

  $("formMsg").textContent = "";
}

async function saveRecord() {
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

async function deleteRecord(id) {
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
    VESMORA_CONFIG.SUPABASE_URL,
    VESMORA_CONFIG.SUPABASE_ANON_KEY
  );

  $("signin").onclick = async () => {
    const { error } = await supabaseClient.auth
      .signInWithPassword({
        email: $("email").value.trim(),
        password: $("password").value
      });

    setAuthMessage(error?.message || "Signed in.");
  };

  $("signup").onclick = async () => {
    const { data, error } = await supabaseClient.auth
      .signUp({
        email: $("email").value.trim(),
        password: $("password").value
      });

    setAuthMessage(
      error?.message ||
      (data.session
        ? "Account created."
        : "Check your email to confirm your account.")
    );
  };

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
      setTimeout(() => authState(session), 0);
    }
  );
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js")
      .catch(error => console.error(error));
  });
}

init();
