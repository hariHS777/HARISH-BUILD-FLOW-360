# BuildFlow 360 — Design. Build. Manage. Grow.

A complete luxury architecture studio and futuristic construction management SaaS platform built with **HTML5**, **CSS3**, **Vanilla ES6+ JavaScript**, and **Supabase (PostgreSQL + Auth + Row Level Security)**.

## Three Connected Experiences

1. **Public Website** (`index.html`, `about.html`, `services.html`, `projects.html`, `project-details.html`, `journal.html`, `contact.html`)
   - Full-screen twilight architectural hero, services showcase, filterable portfolio, interactive BIM-to-Reality Before/After comparison slider, cost & timeline estimator, and live CRM intake form.
2. **Business Dashboard** (`dashboard/*.html`)
   - 19 operational modules: Overview, CRM & Leads, Customers, Projects, Architecture Studio & Drawing Revisions, Interior Design Studio, Client Approvals, Task Management Kanban, Site Management, Procurement, Suppliers, Inventory, BOQ & Estimates, Finance, Employees, Marketing, AI Assistant, Reports, and Settings.
3. **Client Portal** (`portal/*.html`)
   - Authorized client view for Project Progress, Milestones, Drawings & Documents, Design Approvals, Material Selections, Direct Messaging, and Profile.

## Supabase Setup (PostgreSQL + RLS)

1. Open your Supabase project's **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql) to create all tables and organization/client Row Level Security policies.
2. Copy your **Project URL** and **Public Anon Key** into [`js/supabase-config.js`](js/supabase-config.js).
   - Never expose `service_role` or secret keys in browser JavaScript.
3. Serve the `BuildFlow360/` directory over HTTP (for example `python -m http.server 8080`) and open `http://localhost:8080`.
