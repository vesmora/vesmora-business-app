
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
  ["reports", "Reports", "📊"]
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
