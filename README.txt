VESMORA — FREE-FIRST BUSINESS APP STARTER
==========================================

WHAT THIS IS
A starter Progressive Web App (PWA) for VESMORA. It has sign-in, a business workspace, module navigation, and basic record capture. It is intentionally a starter, not a complete accounting, inventory, livestock or export ERP yet.

COST
The source code is free. GitHub and Cloudflare Pages have free tiers. Supabase has a free tier with quotas and service limits. "100% free forever" cannot be guaranteed. No paid API or service-role key is required by this starter.

PART A — CREATE THE FREE DATABASE
1. Go to https://supabase.com/ and create a free project.
2. Choose a strong database password and keep it private.
3. In the project, open SQL Editor > New query.
4. Open supabase_schema.sql from this folder, copy all its contents, paste into SQL Editor and click Run.
5. Open Project Settings > API (or Data API / API Keys depending on dashboard version).
6. Copy the Project URL and anon/public key. NEVER copy or expose the service_role/secret key.
7. Open config.js and replace:
   PASTE_SUPABASE_PROJECT_URL
   PASTE_SUPABASE_ANON_PUBLIC_KEY
   Save the file.

PART B — CREATE THE OWNER ACCOUNT
1. Run the app on a local web server or deploy it (Part C). Do not just double-click index.html.
2. Open the app URL. Enter your email and a strong password; click Create account.
3. If email confirmation is enabled, confirm the email.
4. Sign in.
5. In Supabase > SQL Editor, run this once to create the owner workspace:
   select public.create_vesmora_company('VESMORA');
6. Refresh the app. Your VESMORA workspace should appear.

PART C — FREE HOSTING WITH CLOUDFLARE PAGES
1. Create a GitHub account at https://github.com/ if needed.
2. Create a new repository named vesmora-business-app.
3. Upload all files in this folder to the repository root (including config.js).
4. Create/sign in at https://dash.cloudflare.com/
5. Workers & Pages > Create > Pages > Connect to Git.
6. Select your repository. Framework preset: None. Build command: leave blank. Build output directory: / (or repository root, depending on the screen).
7. Deploy. Use the free pages.dev address initially. A custom domain is optional and may cost money.

PART D — EMPLOYEE ACCESS
1. Each employee opens the app and creates their own account using their own email.
2. After they have signed up, find their user UUID and email in Supabase Dashboard > Authentication > Users.
3. As the owner, run this SQL, replacing the values:
   insert into public.company_members(company_id,user_id,email,role)
   values(
     'YOUR_COMPANY_UUID',
     'EMPLOYEE_AUTH_USER_UUID',
     'employee@example.com',
     'employee'
   );
   Find YOUR_COMPANY_UUID with:
   select id,name from public.companies;
4. Roles accepted: owner, manager, sales, accountant, employee.
5. IMPORTANT: this starter currently gives all company members basic record access. Before real employee use, implement role-specific policies and screens. Do not store sensitive payroll, identity documents, bank credentials or regulated personal data in this starter.

PART E — INSTALL ON PHONES
Android: open the deployed HTTPS address in Chrome > menu > Install app / Add to Home screen.
iPhone: open in Safari > Share > Add to Home Screen.
Computer: open the HTTPS address in a browser.

CURRENT LIMITATIONS — READ BEFORE BUSINESS USE
- The app currently captures simple generic records with title, date, quantity, amount and notes.
- Module-specific fields, validated inventory workflows, production-to-stock posting, animal health/vaccination, poultry batch management, invoices, GST, export documentation, role permissions, audit logs, backups and accounting-grade profit calculations still need to be built.
- Dashboard amounts are simple totals from entered sales and expenses, not cash-basis/revenue recognition accounting.
- Do not treat this as GST-compliant billing or statutory accounting software.
- The service worker caches the app shell only; data requires internet.
- Configure Supabase email confirmation, password reset, backups and access policies before production.
- Never expose Supabase service_role keys in browser code or GitHub.

NEXT BUILD MILESTONES
1. Replace generic records with separate typed tables/forms for animal register, poultry batches, milk/egg production, crops, stock ledger, purchase and sales line items.
2. Add stock validation and prevent negative stock.
3. Add role-based permissions and audit trail.
4. Add invoice PDFs and GST fields after confirming the required workflow with an accountant.
5. Add exports: buyer, country, currency, Incoterms, shipment, documents and payment tracking.
